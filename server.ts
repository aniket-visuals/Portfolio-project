import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response, NextFunction } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_EMAIL = 'aniketrajcargal123@gmail.com';
const GOOGLE_CERTS_URL =
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

// Read Firebase projectId from firebase-applet-config.json
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let FIREBASE_PROJECT_ID = '';
try {
    const rawConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    if (typeof rawConfig.projectId === 'string') {
        FIREBASE_PROJECT_ID = rawConfig.projectId;
    }
} catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
}

// --- Firebase ID Token Verification (RS256 against Google public X.509 certs, no IAM required) ---
interface CertCache {
    certs: Record<string, string>;
    expiresAt: number;
}

let certCache: CertCache | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
    if (certCache && Date.now() < certCache.expiresAt) {
        return certCache.certs;
    }
    const resp = await fetch(GOOGLE_CERTS_URL, {
        signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) {
        throw new Error(`Failed to fetch Google public certs: ${resp.status}`);
    }
    const cacheControl = resp.headers.get('cache-control') || '';
    const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
    const maxAgeSec = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 21600) : 3600;
    const certs = (await resp.json()) as Record<string, string>;
    certCache = {
        certs,
        expiresAt: Date.now() + maxAgeSec * 1000,
    };
    return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(padded, 'base64').toString('utf-8');
    return JSON.parse(json) as T;
}

interface VerifiedFirebaseToken {
    aud: string;
    iss: string;
    sub: string;
    exp: number;
    iat: number;
    email?: string;
    email_verified?: boolean;
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseToken> {
    if (!FIREBASE_PROJECT_ID) {
        throw new Error('Firebase project ID is not configured.');
    }
    const parts = token.split('.');
    if (parts.length !== 3) {
        throw new Error('Malformed token.');
    }
    const [headerB64, payloadB64, signatureB64] = parts;
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
    if (header.alg !== 'RS256' || !header.kid) {
        throw new Error('Unsupported token algorithm.');
    }

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) {
        throw new Error('Unknown token signing key.');
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();

    const sigBuf = Buffer.from(
        signatureB64.replace(/-/g, '+').replace(/_/g, '/'),
        'base64'
    );
    const valid = verifier.verify(cert, sigBuf);
    if (!valid) {
        throw new Error('Invalid token signature.');
    }

    const payload = decodeBase64UrlJson<VerifiedFirebaseToken>(payloadB64);
    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

    if (payload.aud !== FIREBASE_PROJECT_ID) {
        throw new Error('Invalid token audience.');
    }
    if (payload.iss !== expectedIssuer) {
        throw new Error('Invalid token issuer.');
    }
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
        throw new Error('Invalid token subject.');
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
        throw new Error('Token expired.');
    }
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
        throw new Error('Token issued in the future.');
    }
    return payload;
}

async function requireVerifiedAdmin(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
    }
    const token = authHeader.slice(7).trim();
    if (!token || token.length > 8192) {
        res.status(401).json({ error: 'Invalid authorization token.' });
        return;
    }
    try {
        const claims = await verifyFirebaseIdToken(token);
        if (claims.email !== ADMIN_EMAIL || claims.email_verified !== true) {
            res.status(403).json({ error: 'Admin access required.' });
            return;
        }
        next();
    } catch {
        res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    }
}

// --- SSRF-Hardened Social Host Allowlist & Network Guards ---
const ALLOWED_SOCIAL_HOSTS = new Set<string>([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'youtu.be',
    'instagram.com',
    'www.instagram.com',
    'x.com',
    'www.x.com',
    'twitter.com',
    'www.twitter.com',
    'publish.twitter.com',
    'tiktok.com',
    'www.tiktok.com',
    'linkedin.com',
    'www.linkedin.com',
    'twitch.tv',
    'www.twitch.tv',
    'threads.net',
    'www.threads.net',
    'threads.com',
    'www.threads.com',
    'kick.com',
    'www.kick.com',
    'github.com',
    'www.github.com',
    'api.github.com',
    'behance.net',
    'www.behance.net',
    'facebook.com',
    'www.facebook.com',
]);

function isPrivateOrBlockedIp(rawIp: string): boolean {
    const ip = rawIp.toLowerCase().replace(/^::ffff:/, '');
    const version = net.isIP(ip);
    if (version === 4) {
        const parts = ip.split('.').map(Number);
        if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
        const [a, b] = parts;
        if (a === 0) return true; // 0.0.0.0/8
        if (a === 10) return true; // 10.0.0.0/8
        if (a === 127) return true; // 127.0.0.0/8 loopback
        if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
        if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
        if (a === 192 && b === 168) return true; // 192.168.0.0/16
        if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
        if (a >= 224) return true; // multicast / reserved
        return false;
    }
    if (version === 6) {
        if (ip === '::1' || ip === '::') return true;
        if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // ULA fc00::/7
        if (ip.startsWith('fe8') || ip.startsWith('fe9') || ip.startsWith('fea') || ip.startsWith('feb')) {
            return true; // link-local fe80::/10
        }
        return false;
    }
    return true;
}

function normalizeAndValidateSocialUrl(rawInput: string): URL {
    const trimmed = rawInput.trim();
    if (!trimmed || trimmed.length > 500) {
        throw new Error('Please enter a valid social profile URL.');
    }
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    let parsed: URL;
    try {
        parsed = new URL(withScheme);
    } catch {
        throw new Error('That does not look like a valid URL.');
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Only http and https links are supported.');
    }
    if (parsed.username || parsed.password) {
        throw new Error('URLs with embedded credentials are not allowed.');
    }
    if (parsed.port && parsed.port !== '443' && parsed.port !== '80') {
        throw new Error('Custom ports are not allowed.');
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
        net.isIP(hostname) !== 0 ||
        hostname === 'localhost' ||
        hostname.endsWith('.local') ||
        hostname.endsWith('.internal') ||
        !ALLOWED_SOCIAL_HOSTS.has(hostname)
    ) {
        throw new Error(
            'Unsupported domain. Paste a profile link from YouTube, Instagram, X, TikTok, LinkedIn, Twitch, Kick, Threads, Behance, Facebook, or GitHub.'
        );
    }
    parsed.protocol = 'https:';
    parsed.hash = '';
    return parsed;
}

async function assertPublicDns(hostname: string): Promise<void> {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
        throw new Error('Could not resolve host.');
    }
    for (const rec of records) {
        if (isPrivateOrBlockedIp(rec.address)) {
            throw new Error('Blocked destination address.');
        }
    }
}

async function readResponseTextLimited(resp: globalThis.Response, maxBytes = 4_000_000): Promise<string> {
    if (!resp.body) {
        const text = await resp.text();
        return text.slice(0, maxBytes);
    }
    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
            total += value.byteLength;
            if (total > maxBytes) {
                chunks.push(value.slice(0, Math.max(0, maxBytes - (total - value.byteLength))));
                await reader.cancel();
                break;
            }
            chunks.push(value);
        }
    }
    return Buffer.concat(chunks).toString('utf-8');
}

async function safeFetchSocial(
    initialUrl: URL,
    headers: Record<string, string> = {},
    maxRedirects = 3
): Promise<{ status: number; finalUrl: string; body: string; contentType: string }> {
    let currentUrl = initialUrl;
    for (let i = 0; i <= maxRedirects; i++) {
        await assertPublicDns(currentUrl.hostname);
        const resp = await fetch(currentUrl.toString(), {
            method: 'GET',
            redirect: 'manual',
            headers: {
                'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
                'Accept-Language': 'en-US,en;q=0.9',
                Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
                ...headers,
            },
            signal: AbortSignal.timeout(8000),
        });

        if (resp.status >= 300 && resp.status < 400) {
            const location = resp.headers.get('location');
            if (!location) {
                return {
                    status: resp.status,
                    finalUrl: currentUrl.toString(),
                    body: '',
                    contentType: '',
                };
            }
            const nextRaw = new URL(location, currentUrl).toString();
            currentUrl = normalizeAndValidateSocialUrl(nextRaw);
            continue;
        }

        const body = await readResponseTextLimited(resp);
        return {
            status: resp.status,
            finalUrl: currentUrl.toString(),
            body,
            contentType: resp.headers.get('content-type') || '',
        };
    }
    throw new Error('Too many redirects while fetching profile.');
}

// --- Metadata Parsing Helpers ---
function decodeHtmlEntities(input: string): string {
    return input
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#x27;/g, "'")
        .replace(/&#x2F;/g, '/')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&#(\d+);/g, (_, num) => {
            const code = Number(num);
            return Number.isFinite(code) && code > 0 && code < 0x10ffff
                ? String.fromCodePoint(code)
                : '';
        })
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
            const code = parseInt(hex, 16);
            return Number.isFinite(code) && code > 0 && code < 0x10ffff
                ? String.fromCodePoint(code)
                : '';
        });
}

function getMetaContent(html: string, key: string): string {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patterns = [
        new RegExp(
            `<meta[^>]+(?:property|name|itemprop)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
            'i'
        ),
        new RegExp(
            `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name|itemprop)=["']${escaped}["']`,
            'i'
        ),
    ];
    for (const pattern of patterns) {
        const match = html.match(pattern);
        if (match && match[1]) {
            return decodeHtmlEntities(match[1].trim());
        }
    }
    return '';
}

function getPageTitle(html: string): string {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match && match[1] ? decodeHtmlEntities(match[1].trim()) : '';
}

function formatCompactCount(count: number): string {
    if (!Number.isFinite(count) || count < 0) return '';
    if (count >= 1_000_000_000) {
        return `${(count / 1_000_000_000).toFixed(count >= 10_000_000_000 ? 0 : 1).replace(/\.0$/, '')}B`;
    }
    if (count >= 1_000_000) {
        return `${(count / 1_000_000).toFixed(count >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
    }
    if (count >= 1_000) {
        return `${(count / 1_000).toFixed(count >= 100_000 ? 0 : 1).replace(/\.0$/, '')}K`;
    }
    return String(Math.round(count));
}

function normalizeStatText(raw: string): string {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned) return '';
    const match = cleaned.match(
        /^([\d,.]+)\s*([KMBkmb])?\s*(subscribers?|followers?|connections?|fans?)$/i
    );
    if (!match) return cleaned.slice(0, 60);
    const num = match[1];
    const suffix = match[2] ? match[2].toUpperCase() : '';
    const unitRaw = match[3].toLowerCase();
    let unit = 'Followers';
    if (unitRaw.startsWith('subscriber')) unit = 'Subscribers';
    else if (unitRaw.startsWith('connection')) unit = 'Connections';
    else if (unitRaw.startsWith('fan')) unit = 'Fans';
    return `${num}${suffix} ${unit}`;
}

function extractStatFromText(text: string): string {
    if (!text) return '';
    const match = text.match(
        /([\d,.]+\s*[KMBkmb]?)\s+(subscribers?|followers?|connections?)/i
    );
    if (!match) return '';
    return normalizeStatText(`${match[1]} ${match[2]}`);
}

function sanitizeHttpsImageUrl(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 1000) return '';
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:') return '';
        return parsed.toString();
    } catch {
        return '';
    }
}

function detectPlatform(hostname: string): string {
    const h = hostname.toLowerCase();
    if (h.includes('youtube.com') || h === 'youtu.be') return 'YouTube';
    if (h.includes('instagram.com')) return 'Instagram';
    if (h.includes('x.com') || h.includes('twitter.com')) return 'X';
    if (h.includes('tiktok.com')) return 'TikTok';
    if (h.includes('linkedin.com')) return 'LinkedIn';
    if (h.includes('twitch.tv')) return 'Twitch';
    if (h.includes('threads.net') || h.includes('threads.com')) return 'Threads';
    if (h.includes('kick.com')) return 'Kick';
    if (h.includes('github.com')) return 'GitHub';
    if (h.includes('behance.net')) return 'Behance';
    if (h.includes('facebook.com')) return 'Facebook';
    return 'Social';
}

function extractHandleFromUrl(url: URL, platform: string): string {
    const segments = url.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);
    if (segments.length === 0) return '';
    if (platform === 'YouTube') {
        if (segments[0].startsWith('@')) return segments[0].slice(1);
        if (['c', 'user', 'channel'].includes(segments[0].toLowerCase()) && segments[1]) {
            return segments[1];
        }
        return segments[0];
    }
    if (platform === 'LinkedIn') {
        if (['in', 'company'].includes(segments[0].toLowerCase()) && segments[1]) {
            return segments[1];
        }
    }
    return segments[0].replace(/^@/, '');
}

function humanizeHandle(handle: string): string {
    if (!handle) return '';
    return handle
        .replace(/^@/, '')
        .replace(/[._-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
        .slice(0, 80);
}

interface ExtractedProfile {
    name: string;
    stat: string;
    img: string;
    profileUrl: string;
    platform: string;
    partial: boolean;
    note: string;
}

// --- Platform-Specific Extractors ---
async function extractYouTubeProfile(url: URL): Promise<ExtractedProfile> {
    let channelUrl = url;
    let fallbackName = '';

    // If user pasted a YouTube video/shorts URL, resolve its channel via official oEmbed
    const isVideoLink =
        url.hostname === 'youtu.be' ||
        url.pathname.startsWith('/watch') ||
        url.pathname.startsWith('/shorts/');
    if (isVideoLink) {
        try {
            const oembedUrl = new URL(
                `https://www.youtube.com/oembed?url=${encodeURIComponent(url.toString())}&format=json`
            );
            const oembedResp = await safeFetchSocial(oembedUrl);
            if (oembedResp.status === 200) {
                const json = JSON.parse(oembedResp.body) as {
                    author_name?: string;
                    author_url?: string;
                };
                if (json.author_name) fallbackName = json.author_name.trim();
                if (json.author_url) {
                    channelUrl = normalizeAndValidateSocialUrl(json.author_url);
                }
            }
        } catch {
            // Continue with original URL
        }
    }

    const res = await safeFetchSocial(channelUrl, {
        Cookie: 'SOCS=CAI; CONSENT=YES+cb',
    });
    const html = res.body;

    let name =
        getMetaContent(html, 'og:title') ||
        getMetaContent(html, 'name') ||
        getPageTitle(html) ||
        fallbackName;
    name = name.replace(/\s*-\s*YouTube$/i, '').trim();

    let img = getMetaContent(html, 'og:image');
    let stat = '';

    // Parse ytInitialData JSON if present
    const initialDataMatch = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
    const jsonBlob = initialDataMatch ? initialDataMatch[1] : html;

    // 1) Classic subscriberCountText
    const classicSubMatch = jsonBlob.match(
        /"subscriberCountText"\s*:\s*\{[^}]*?"simpleText"\s*:\s*"([^"]+)"/
    );
    if (classicSubMatch?.[1]) {
        stat = normalizeStatText(classicSubMatch[1]);
    }

    // 2) Modern pageHeaderRenderer metadataParts
    if (!stat) {
        const modernSubMatch = jsonBlob.match(
            /"content"\s*:\s*"([\d.,]+\s*[KMBkmb]?\s+subscribers?)"/i
        );
        if (modernSubMatch?.[1]) {
            stat = normalizeStatText(modernSubMatch[1]);
        }
    }

    // 3) Accessibility label fallback
    if (!stat) {
        const ariaSubMatch = jsonBlob.match(
            /"label"\s*:\s*"([\d.,]+\s*[KMBkmb]?\s+subscribers?)"/i
        );
        if (ariaSubMatch?.[1]) {
            stat = normalizeStatText(ariaSubMatch[1]);
        }
    }

    // Channel metadata name/avatar override from ytInitialData when cleaner
    const channelTitleMatch = jsonBlob.match(
        /"channelMetadataRenderer"\s*:\s*\{\s*"title"\s*:\s*"([^"]+)"/
    );
    if (channelTitleMatch?.[1]) {
        try {
            name = JSON.parse(`"${channelTitleMatch[1]}"`).trim();
        } catch {
            name = channelTitleMatch[1].trim();
        }
    }

    if (!img) {
        const avatarMatch = jsonBlob.match(
            /"avatar"\s*:\s*\{\s*"thumbnails"\s*:\s*\[\s*\{\s*"url"\s*:\s*"(https:\/\/yt3\.[^"]+)"/
        );
        if (avatarMatch?.[1]) {
            img = avatarMatch[1];
        }
    }

    if (!name) {
        name = humanizeHandle(extractHandleFromUrl(channelUrl, 'YouTube'));
    }

    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('subscriber count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: channelUrl.toString(),
        platform: 'YouTube',
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? 'Fetched channel name, avatar, and subscriber count from YouTube.'
                : `Fetched from YouTube. You can fill in the ${missing.join(' and ')} manually.`,
    };
}

async function extractInstagramProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'Instagram');
    const canonicalUrl = handle
        ? normalizeAndValidateSocialUrl(`https://www.instagram.com/${handle}/`)
        : url;

    let name = '';
    let stat = '';
    let img = '';

    // Try standard crawler UA first (Instagram reliably sends OG tags to social crawlers)
    const strategies: Record<string, string>[] = [
        {
            'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        },
        {
            'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
    ];

    for (const headers of strategies) {
        try {
            const res = await safeFetchSocial(canonicalUrl, headers);
            const html = res.body;
            const ogTitle = getMetaContent(html, 'og:title') || getPageTitle(html);
            const ogDesc =
                getMetaContent(html, 'og:description') || getMetaContent(html, 'description');
            const ogImage = getMetaContent(html, 'og:image');

            if (!name && ogTitle && !/^instagram$/i.test(ogTitle)) {
                // Typical format: "Moe Hayek (@moehayek) • Instagram photos and videos"
                const cleaned = ogTitle
                    .replace(/\(@[^)]+\).*$/i, '')
                    .replace(/[•|·-]\s*Instagram.*$/i, '')
                    .trim();
                if (cleaned && !/^login/i.test(cleaned)) {
                    name = cleaned;
                }
            }
            if (!stat && ogDesc) {
                stat = extractStatFromText(ogDesc);
            }
            if (!img && ogImage) {
                img = ogImage;
            }
            if (name && stat && img) break;
        } catch {
            // Try next strategy
        }
    }

    if (!name) {
        name = humanizeHandle(handle);
    }
    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('follower count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: canonicalUrl.toString(),
        platform: 'Instagram',
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? 'Fetched profile name, avatar, and followers from Instagram.'
                : `Instagram limited public access for ${missing.join(' and ')} — you can edit those fields right below.`,
    };
}

async function extractTikTokProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'TikTok');
    const canonicalUrl = handle
        ? normalizeAndValidateSocialUrl(`https://www.tiktok.com/@${handle}`)
        : url;

    const res = await safeFetchSocial(canonicalUrl);
    const html = res.body;

    let name = '';
    let stat = '';
    let img = '';

    // Parse TikTok universal hydration payload
    const universalMatch = html.match(
        /<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/i
    );
    if (universalMatch?.[1]) {
        try {
            const parsed = JSON.parse(universalMatch[1]);
            const userInfo = parsed?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo;
            if (userInfo?.user?.nickname) {
                name = String(userInfo.user.nickname).trim();
            }
            const avatar =
                userInfo?.user?.avatarMedium ||
                userInfo?.user?.avatarLarger ||
                userInfo?.user?.avatarThumb;
            if (avatar) {
                img = String(avatar);
            }
            const followerCount = Number(userInfo?.stats?.followerCount);
            if (Number.isFinite(followerCount) && followerCount > 0) {
                stat = `${formatCompactCount(followerCount)} Followers`;
            }
        } catch {
            // Fall through to OG tags
        }
    }

    if (!name) {
        const ogTitle = getMetaContent(html, 'og:title') || getPageTitle(html);
        name = ogTitle
            .replace(/\(@[^)]+\).*$/i, '')
            .replace(/\|\s*TikTok$/i, '')
            .trim();
    }
    if (!stat) {
        const desc = getMetaContent(html, 'og:description') || getMetaContent(html, 'description');
        stat = extractStatFromText(desc);
    }
    if (!img) {
        img = getMetaContent(html, 'og:image');
    }
    if (!name) {
        name = humanizeHandle(handle);
    }

    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('follower count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: canonicalUrl.toString(),
        platform: 'TikTok',
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? 'Fetched profile name, avatar, and followers from TikTok.'
                : `Fetched from TikTok. Fill in the ${missing.join(' and ')} manually if needed.`,
    };
}

async function extractGitHubProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'GitHub');
    let name = '';
    let stat = '';
    let img = '';

    if (handle && /^[a-zA-Z0-9-]+$/.test(handle)) {
        const apiUrl = normalizeAndValidateSocialUrl(`https://api.github.com/users/${handle}`);
        const res = await safeFetchSocial(apiUrl, {
            Accept: 'application/vnd.github+json',
        });
        if (res.status === 200) {
            const json = JSON.parse(res.body) as {
                name?: string;
                login?: string;
                avatar_url?: string;
                followers?: number;
            };
            name = (json.name || json.login || '').trim();
            img = json.avatar_url || '';
            if (typeof json.followers === 'number') {
                stat = `${formatCompactCount(json.followers)} Followers`;
            }
        }
    }

    if (!name) name = humanizeHandle(handle);
    const cleanImg = sanitizeHttpsImageUrl(img);

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: url.toString(),
        platform: 'GitHub',
        partial: !stat || !cleanImg,
        note:
            stat && cleanImg
                ? 'Fetched profile name, avatar, and followers from GitHub.'
                : 'Fetched partial GitHub profile details — edit any missing fields below.',
    };
}

async function extractKickProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'Kick');
    let name = '';
    let stat = '';
    let img = '';

    if (handle && /^[a-zA-Z0-9_-]+$/.test(handle)) {
        try {
            const apiUrl = normalizeAndValidateSocialUrl(
                `https://kick.com/api/v2/channels/${handle}`
            );
            const res = await safeFetchSocial(apiUrl, { Accept: 'application/json' });
            if (res.status === 200) {
                const json = JSON.parse(res.body) as {
                    user?: { username?: string; profile_pic?: string };
                    followers_count?: number;
                };
                name = json.user?.username || '';
                img = json.user?.profile_pic || '';
                if (typeof json.followers_count === 'number') {
                    stat = `${formatCompactCount(json.followers_count)} Followers`;
                }
            }
        } catch {
            // Fall back to handle
        }
    }

    if (!name) name = humanizeHandle(handle);
    const cleanImg = sanitizeHttpsImageUrl(img);

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: url.toString(),
        platform: 'Kick',
        partial: !stat || !cleanImg,
        note:
            stat && cleanImg
                ? 'Fetched channel name, avatar, and followers from Kick.'
                : 'Kick limited public metadata — edit any missing fields below.',
    };
}

async function extractXProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'X');
    const canonicalUrl = handle
        ? normalizeAndValidateSocialUrl(`https://x.com/${handle}`)
        : url;

    let name = '';
    let stat = '';
    let img = '';

    // Official publish.twitter.com oEmbed often returns exact display name
    if (handle && /^[a-zA-Z0-9_]+$/.test(handle)) {
        try {
            const oembedUrl = normalizeAndValidateSocialUrl(
                `https://publish.twitter.com/oembed?url=${encodeURIComponent(
                    `https://twitter.com/${handle}`
                )}`
            );
            const oembedRes = await safeFetchSocial(oembedUrl, { Accept: 'application/json' });
            if (oembedRes.status === 200) {
                const json = JSON.parse(oembedRes.body) as { author_name?: string };
                if (json.author_name) {
                    name = json.author_name.trim();
                }
            }
        } catch {
            // Continue
        }
    }

    // Attempt OG tags
    try {
        const res = await safeFetchSocial(canonicalUrl);
        const html = res.body;
        const ogTitle = getMetaContent(html, 'og:title');
        const ogDesc =
            getMetaContent(html, 'og:description') || getMetaContent(html, 'description');
        const ogImg = getMetaContent(html, 'og:image');

        if (!name && ogTitle && !/^x$/i.test(ogTitle)) {
            const cleaned = ogTitle
                .replace(/\(@[^)]+\).*$/i, '')
                .replace(/\s*\/\s*X$/i, '')
                .trim();
            if (cleaned) name = cleaned;
        }
        if (!stat && ogDesc) {
            stat = extractStatFromText(ogDesc);
        }
        if (!img && ogImg && !ogImg.includes('twitter_logo')) {
            img = ogImg;
        }
    } catch {
        // Ignore
    }

    if (!name) name = humanizeHandle(handle);
    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('follower count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: canonicalUrl.toString(),
        platform: 'X',
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? 'Fetched profile details from X.'
                : `X restricts public scraping for ${missing.join(' and ')} — client added with profile link so you can quickly fill them in.`,
    };
}

async function extractGenericSocialProfile(
    url: URL,
    platform: string
): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, platform);
    let name = '';
    let stat = '';
    let img = '';

    try {
        const res = await safeFetchSocial(url);
        const html = res.body;
        const ogTitle = getMetaContent(html, 'og:title') || getPageTitle(html);
        const ogDesc =
            getMetaContent(html, 'og:description') || getMetaContent(html, 'description');
        const ogImage = getMetaContent(html, 'og:image');

        if (ogTitle) {
            name = ogTitle
                .replace(/\s*[|•·-]\s*(LinkedIn|Twitch|Threads|Facebook|Behance).*$/i, '')
                .replace(/\(@[^)]+\).*$/i, '')
                .replace(/\s+on\s+(Threads|Behance|Instagram|Twitch).*$/i, '')
                .trim();
        }
        if (ogDesc) {
            stat = extractStatFromText(ogDesc);
        }
        if (ogImage) {
            img = ogImage;
        }
    } catch {
        // Gracefully fall back to handle
    }

    if (!name || /^(sign in|log in|join)/i.test(name)) {
        name = humanizeHandle(handle);
    }

    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('follower count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: url.toString(),
        platform,
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? `Fetched profile details from ${platform}.`
                : `${platform} limited public access for ${missing.join(' and ')} — you can edit those fields right below.`,
    };
}

async function fetchSocialProfile(rawUrl: string): Promise<ExtractedProfile> {
    const url = normalizeAndValidateSocialUrl(rawUrl);
    const platform = detectPlatform(url.hostname);

    switch (platform) {
        case 'YouTube':
            return extractYouTubeProfile(url);
        case 'Instagram':
            return extractInstagramProfile(url);
        case 'TikTok':
            return extractTikTokProfile(url);
        case 'GitHub':
            return extractGitHubProfile(url);
        case 'Kick':
            return extractKickProfile(url);
        case 'X':
            return extractXProfile(url);
        default:
            return extractGenericSocialProfile(url, platform);
    }
}

// --- YouTube Video Metadata (Channel Name, Logo & Views) ---
const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIDEO_META_TTL_MS = 60 * 60 * 1000; // 1 hour for complete metadata
const VIDEO_META_PARTIAL_TTL_MS = 30 * 1000; // 30s for partial metadata so transient failures recover fast
const MAX_VIDEO_META_CACHE = 500;

interface YouTubeVideoMeta {
    videoId: string;
    channelName: string;
    channelUrl: string;
    channelAvatar: string;
    views: number | null;
    viewsFormatted: string;
}

const videoMetaCache = new Map<string, { data: YouTubeVideoMeta; expiresAt: number }>();

function decodeJsonEscapedString(raw: string): string {
    try {
        return JSON.parse(`"${raw.replace(/"/g, '\\"')}"`);
    } catch {
        return decodeHtmlEntities(raw.replace(/\\\//g, '/'));
    }
}

function formatViewCount(views: number | null): string {
    if (views === null || !Number.isFinite(views) || views < 0) return '';
    if (views === 1) return '1 view';
    return `${formatCompactCount(views)} views`;
}

function sanitizeYouTubeChannelUrl(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    const candidate = trimmed.startsWith('/')
        ? `https://www.youtube.com${trimmed}`
        : trimmed.replace(/^http:\/\//i, 'https://');
    try {
        const parsed = new URL(candidate);
        const host = parsed.hostname.toLowerCase();
        if (parsed.protocol !== 'https:' || (host !== 'www.youtube.com' && host !== 'youtube.com')) {
            return '';
        }
        return parsed.toString();
    } catch {
        return '';
    }
}

function sanitizeYouTubeAvatarUrl(raw: string): string {
    const clean = sanitizeHttpsImageUrl(raw.replace(/\\\//g, '/'));
    if (!clean) return '';
    try {
        const parsed = new URL(clean);
        const host = parsed.hostname.toLowerCase();
        if (
            host === 'yt3.ggpht.com' ||
            host === 'yt3.googleusercontent.com' ||
            host.endsWith('.ggpht.com') ||
            host.endsWith('.googleusercontent.com')
        ) {
            return clean;
        }
        return '';
    } catch {
        return '';
    }
}

async function fetchSingleYouTubeVideoMeta(videoId: string): Promise<YouTubeVideoMeta> {
    const cached = videoMetaCache.get(videoId);
    if (cached && Date.now() < cached.expiresAt) {
        return cached.data;
    }

    let channelName = '';
    let channelUrl = '';
    let channelAvatar = '';
    let views: number | null = null;
    let shortViewsFallback = '';

    // 1. Fetch public YouTube watch page for exact author, avatar logo, and viewCount
    try {
        const watchUrl = normalizeAndValidateSocialUrl(`https://www.youtube.com/watch?v=${videoId}`);
        const res = await safeFetchSocial(watchUrl, {
            Cookie: 'SOCS=CAI; CONSENT=YES+cb',
        });
        const html = res.body;

        const parseNumericViews = (raw: string): number | null => {
            const digits = raw.replace(/,/g, '').trim();
            if (!/^\d+$/.test(digits)) return null;
            const n = Number(digits);
            return Number.isFinite(n) && n >= 0 ? n : null;
        };

        // Extract viewCount from all known YouTube watch page structures
        const rendererViewMatch = html.match(
            /"videoViewCountRenderer"\s*:\s*\{\s*"viewCount"\s*:\s*\{\s*"simpleText"\s*:\s*"([\d,]+)\s+views?"/i
        );
        if (rendererViewMatch?.[1]) {
            views = parseNumericViews(rendererViewMatch[1]);
        }
        if (views === null) {
            const rendererRunsMatch = html.match(
                /"videoViewCountRenderer"\s*:\s*\{\s*"viewCount"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([\d,]+)"/i
            );
            if (rendererRunsMatch?.[1]) {
                views = parseNumericViews(rendererRunsMatch[1]);
            }
        }
        if (views === null) {
            const originalViewMatch = html.match(/"originalViewCount"\s*:\s*"([\d,]+)"/);
            if (originalViewMatch?.[1]) {
                views = parseNumericViews(originalViewMatch[1]);
            }
        }
        if (views === null) {
            const vdViewMatch = html.match(
                /"videoDetails"\s*:\s*\{[\s\S]{0,2000}?"viewCount"\s*:\s*"([\d,]+)"/
            );
            if (vdViewMatch?.[1]) {
                views = parseNumericViews(vdViewMatch[1]);
            }
        }
        if (views === null) {
            const metaInteraction = getMetaContent(html, 'interactionCount');
            if (metaInteraction) {
                views = parseNumericViews(metaInteraction);
            }
        }
        if (views === null) {
            const anyViewMatch = html.match(/"viewCount"\s*:\s*"([\d,]+)"/);
            if (anyViewMatch?.[1]) {
                views = parseNumericViews(anyViewMatch[1]);
            }
        }
        if (views === null) {
            const subtitleViewsMatch = html.match(/"text"\s*:\s*"([\d,]+)\s+views?"/i);
            if (subtitleViewsMatch?.[1]) {
                views = parseNumericViews(subtitleViewsMatch[1]);
            }
        }
        if (views === null) {
            const shortMatch = html.match(
                /"(?:extraShortViewCount|shortViewCount)"\s*:\s*\{\s*"simpleText"\s*:\s*"([\d.,]+\s*[KMBkmb]?\s+views?)"/i
            );
            if (shortMatch?.[1]) {
                shortViewsFallback = shortMatch[1].trim();
            }
        }

        // Extract channel / author name
        const vdAuthorMatch = html.match(
            /"videoDetails"\s*:\s*\{[\s\S]{0,2000}?"author"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/
        );
        if (vdAuthorMatch?.[1]) {
            channelName = decodeJsonEscapedString(vdAuthorMatch[1]).trim();
        }
        if (!channelName) {
            const ownerMatch = html.match(/"ownerChannelName"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
            if (ownerMatch?.[1]) {
                channelName = decodeJsonEscapedString(ownerMatch[1]).trim();
            }
        }
        if (!channelName) {
            const linkNameMatch = html.match(
                /<link[^>]+itemprop=["']name["'][^>]+content=["']([^"']+)["']/i
            );
            if (linkNameMatch?.[1]) {
                channelName = decodeHtmlEntities(linkNameMatch[1].trim());
            }
        }

        // Extract channel avatar logo from videoOwnerRenderer or modern avatarViewModel
        const ownerThumbsMatch = html.match(
            /"videoOwnerRenderer"\s*:\s*\{\s*"thumbnail"\s*:\s*\{\s*"thumbnails"\s*:\s*\[([^\]]+)\]/
        );
        if (ownerThumbsMatch?.[1]) {
            const urls = Array.from(
                ownerThumbsMatch[1].matchAll(/"url"\s*:\s*"(https:\/\/yt3\.[^"]+)"/g),
                (m) => m[1]
            );
            if (urls.length > 0) {
                channelAvatar = sanitizeYouTubeAvatarUrl(urls[urls.length - 1]);
            }
        }
        if (!channelAvatar) {
            const avatarVmMatch = html.match(
                /"avatarViewModel"\s*:\s*\{\s*"image"\s*:\s*\{\s*"sources"\s*:\s*\[\s*\{\s*"url"\s*:\s*"(https:\/\/yt3\.[^"]+)"/
            );
            if (avatarVmMatch?.[1]) {
                channelAvatar = sanitizeYouTubeAvatarUrl(avatarVmMatch[1]);
            }
        }

        // Extract channel URL
        const ownerUrlMatch = html.match(
            /"ownerProfileUrl"\s*:\s*"(https?:\\?\/\\?\/www\.youtube\.com\\?\/[^"]+)"/
        );
        if (ownerUrlMatch?.[1]) {
            channelUrl = sanitizeYouTubeChannelUrl(
                decodeJsonEscapedString(ownerUrlMatch[1])
            );
        }
        if (!channelUrl) {
            const canonicalMatch = html.match(
                /"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{20,})"/
            );
            if (canonicalMatch?.[1]) {
                channelUrl = sanitizeYouTubeChannelUrl(`/channel/${canonicalMatch[1]}`);
            }
        }
    } catch {
        // Fall through to oEmbed
    }

    // 2. Fallback to official YouTube oEmbed if channelName or channelUrl is missing
    if (!channelName || !channelUrl) {
        try {
            const oembedUrl = normalizeAndValidateSocialUrl(
                `https://www.youtube.com/oembed?url=${encodeURIComponent(
                    `https://www.youtube.com/watch?v=${videoId}`
                )}&format=json`
            );
            const oembedRes = await safeFetchSocial(oembedUrl, { Accept: 'application/json' });
            if (oembedRes.status === 200) {
                const json = JSON.parse(oembedRes.body) as {
                    author_name?: string;
                    author_url?: string;
                };
                if (!channelName && typeof json.author_name === 'string') {
                    channelName = json.author_name.trim();
                }
                if (!channelUrl && typeof json.author_url === 'string') {
                    channelUrl = sanitizeYouTubeChannelUrl(json.author_url);
                }
            }
        } catch {
            // Keep whatever we have
        }
    }

    // 3. Fallback: if channelAvatar is still missing but channelUrl exists, grab channel og:image
    if (!channelAvatar && channelUrl) {
        try {
            const chUrl = normalizeAndValidateSocialUrl(channelUrl);
            const chRes = await safeFetchSocial(chUrl, {
                Cookie: 'SOCS=CAI; CONSENT=YES+cb',
            });
            const ogImg = getMetaContent(chRes.body, 'og:image');
            if (ogImg) {
                channelAvatar = sanitizeYouTubeAvatarUrl(ogImg);
            }
        } catch {
            // Ignore
        }
    }

    const result: YouTubeVideoMeta = {
        videoId,
        channelName: channelName.slice(0, 100),
        channelUrl,
        channelAvatar,
        views: views !== null && Number.isFinite(views) ? views : null,
        viewsFormatted: formatViewCount(views) || shortViewsFallback.slice(0, 40),
    };

    const isComplete = Boolean(result.channelName && result.channelAvatar && result.viewsFormatted);

    if (videoMetaCache.size >= MAX_VIDEO_META_CACHE) {
        const oldestKey = videoMetaCache.keys().next().value;
        if (oldestKey) videoMetaCache.delete(oldestKey);
    }
    videoMetaCache.set(videoId, {
        data: result,
        expiresAt: Date.now() + (isComplete ? VIDEO_META_TTL_MS : VIDEO_META_PARTIAL_TTL_MS),
    });

    return result;
}

// --- Express App Setup ---
async function startServer() {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '16kb' }));

    // Public read-only route: batched YouTube channel name, avatar logo & view counts for validated 11-char IDs
    app.get('/api/youtube-video-meta', async (req: Request, res: Response) => {
        const rawIds = typeof req.query.ids === 'string' ? req.query.ids : '';
        const uniqueIds = Array.from(
            new Set(
                rawIds
                    .split(',')
                    .map((s) => s.trim())
                    .filter((s) => YOUTUBE_VIDEO_ID_RE.test(s))
            )
        ).slice(0, 24);

        if (uniqueIds.length === 0) {
            res.status(400).json({ error: 'Provide at least one valid YouTube video ID.' });
            return;
        }

        const results: Record<string, YouTubeVideoMeta> = {};
        const batchSize = 4;
        for (let i = 0; i < uniqueIds.length; i += batchSize) {
            const slice = uniqueIds.slice(i, i + batchSize);
            const settled = await Promise.all(
                slice.map((id) => fetchSingleYouTubeVideoMeta(id))
            );
            for (const meta of settled) {
                results[meta.videoId] = meta;
            }
        }

        const allComplete = Object.values(results).every(
            (m) => Boolean(m.channelName && m.channelAvatar && m.viewsFormatted)
        );
        res.setHeader(
            'Cache-Control',
            allComplete ? 'public, max-age=300' : 'no-store'
        );
        res.json({ items: results });
    });

    // Protected Admin API route: auto-fetch social profile metadata
    app.post(
        '/api/social-profile',
        requireVerifiedAdmin,
        async (req: Request, res: Response) => {
            const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
            if (!rawUrl.trim()) {
                res.status(400).json({ error: 'Please paste a social profile link.' });
                return;
            }
            try {
                const profile = await fetchSocialProfile(rawUrl);
                res.json(profile);
            } catch (err) {
                const message =
                    err instanceof Error
                        ? err.message
                        : 'Could not read details from that link.';
                res.status(400).json({ error: message });
            }
        }
    );

    if (process.env.NODE_ENV !== 'production') {
        const { createServer: createViteServer } = await import('vite');
        const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: 'spa',
        });
        app.use(vite.middlewares);
    } else {
        const distDir = path.resolve(__dirname, 'dist');
        app.use(express.static(distDir));
        app.get('*', (_req, res) => {
            res.sendFile(path.join(distDir, 'index.html'));
        });
    }

    app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server listening on http://0.0.0.0:${PORT}`);
    });
}

startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
});
