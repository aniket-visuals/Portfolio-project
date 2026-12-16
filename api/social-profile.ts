import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
    body?: unknown;
}

interface VercelResponse extends ServerResponse {
    status?: (code: number) => VercelResponse;
    json?: (body: unknown) => void;
}

const ADMIN_EMAIL = 'aniketrajcargal123@gmail.com';
const GOOGLE_CERTS_URL =
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
const MAX_BODY_BYTES = 16 * 1024;

function resolveFirebaseProjectId(): string {
    const envId = (process.env.FIREBASE_PROJECT_ID || '').trim();
    if (envId) return envId;
    try {
        const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
        if (fs.existsSync(cfgPath)) {
            const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
            if (typeof parsed.projectId === 'string' && parsed.projectId.trim()) {
                return parsed.projectId.trim();
            }
        }
    } catch {
        // Ignore
    }
    return 'exemplary-wares-x83b3';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();
let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;

function sendJson(res: VercelResponse, statusCode: number, body: unknown): void {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    if (typeof res.status === 'function' && typeof res.json === 'function') {
        res.status(statusCode).json(body);
        return;
    }
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(body));
}

async function getGooglePublicCerts(): Promise<Record<string, string>> {
    if (certCache && Date.now() < certCache.expiresAt) return certCache.certs;
    const resp = await fetch(GOOGLE_CERTS_URL, { signal: AbortSignal.timeout(6000) });
    if (!resp.ok) throw new Error(`Failed to fetch Google certs: ${resp.status}`);
    const maxAgeMatch = (resp.headers.get('cache-control') || '').match(/max-age=(\d+)/i);
    const maxAgeSec = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 21600) : 3600;
    const certs = (await resp.json()) as Record<string, string>;
    certCache = { certs, expiresAt: Date.now() + maxAgeSec * 1000 };
    return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(Buffer.from(padded, 'base64').toString('utf-8')) as T;
}

async function verifyAdminBearerHeader(authHeaderInput: string | string[] | undefined): Promise<void> {
    const authHeader = Array.isArray(authHeaderInput)
        ? authHeaderInput[0] || ''
        : authHeaderInput || '';
    if (!authHeader.startsWith('Bearer ')) {
        throw { status: 401, message: 'Authentication required.' };
    }
    const token = authHeader.slice(7).trim();
    if (!token || token.length > 8192) {
        throw { status: 401, message: 'Invalid authorization token.' };
    }
    const parts = token.split('.');
    if (parts.length !== 3) throw { status: 401, message: 'Malformed token.' };
    const [headerB64, payloadB64, signatureB64] = parts;
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
    if (header.alg !== 'RS256' || !header.kid) {
        throw { status: 401, message: 'Unsupported token algorithm.' };
    }
    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) throw { status: 401, message: 'Unknown token signing key.' };

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigBuf = Buffer.from(signatureB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    if (!verifier.verify(cert, sigBuf)) {
        throw { status: 401, message: 'Invalid token signature.' };
    }

    const payload = decodeBase64UrlJson<{
        aud: string;
        iss: string;
        sub: string;
        exp: number;
        iat: number;
        email?: string;
        email_verified?: boolean;
    }>(payloadB64);
    const nowSec = Math.floor(Date.now() / 1000);
    if (
        payload.aud !== FIREBASE_PROJECT_ID ||
        payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
        !payload.sub ||
        typeof payload.exp !== 'number' ||
        payload.exp <= nowSec ||
        typeof payload.iat !== 'number' ||
        payload.iat > nowSec + 300
    ) {
        throw { status: 401, message: 'Invalid or expired session. Please sign in again.' };
    }
    if (payload.email !== ADMIN_EMAIL || payload.email_verified !== true) {
        throw { status: 403, message: 'Admin access required.' };
    }
}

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
        if (a === 0 || a === 10 || a === 127 || a >= 224) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 100 && b >= 64 && b <= 127) return true;
        return false;
    }
    if (version === 6) {
        if (ip === '::1' || ip === '::') return true;
        if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
        if (/^fe[89ab]/.test(ip)) return true;
        return false;
    }
    return true;
}

function normalizeAndValidateSocialUrl(rawInput: string): URL {
    const trimmed = rawInput.trim();
    if (!trimmed || trimmed.length > 500) throw new Error('Please enter a valid social profile URL.');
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
    if (parsed.username || parsed.password) throw new Error('URLs with credentials are not allowed.');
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
        throw new Error('Unsupported social domain.');
    }
    parsed.protocol = 'https:';
    parsed.hash = '';
    return parsed;
}

async function assertPublicDns(hostname: string): Promise<void> {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) throw new Error('Could not resolve host.');
    for (const rec of records) {
        if (isPrivateOrBlockedIp(rec.address)) throw new Error('Blocked destination address.');
    }
}

async function readLimited(resp: globalThis.Response, maxBytes = 4_000_000): Promise<string> {
    if (!resp.body) return (await resp.text()).slice(0, maxBytes);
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
): Promise<{ status: number; body: string }> {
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
            const loc = resp.headers.get('location');
            if (!loc) return { status: resp.status, body: '' };
            currentUrl = normalizeAndValidateSocialUrl(new URL(loc, currentUrl).toString());
            continue;
        }
        return { status: resp.status, body: await readLimited(resp) };
    }
    throw new Error('Too many redirects while fetching profile.');
}

function decodeHtmlEntities(input: string): string {
    return input
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&#x27;/g, "'")
        .replace(/&#x2F;/g, '/')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');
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
    for (const p of patterns) {
        const m = html.match(p);
        if (m?.[1]) return decodeHtmlEntities(m[1].trim());
    }
    return '';
}

function getPageTitle(html: string): string {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match?.[1] ? decodeHtmlEntities(match[1].trim()) : '';
}

function formatCompactCount(count: number): string {
    if (!Number.isFinite(count) || count < 0) return '';
    if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
    if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (count >= 1_000) return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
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
    const match = text.match(/([\d,.]+\s*[KMBkmb]?)\s+(subscribers?|followers?|connections?)/i);
    return match ? normalizeStatText(`${match[1]} ${match[2]}`) : '';
}

function sanitizeHttpsImageUrl(raw: string): string {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 1000) return '';
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'https:' ? parsed.toString() : '';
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
    const segments = url.pathname.split('/').map((s) => s.trim()).filter(Boolean);
    if (segments.length === 0) return '';
    if (platform === 'YouTube') {
        if (segments[0].startsWith('@')) return segments[0].slice(1);
        if (['c', 'user', 'channel'].includes(segments[0].toLowerCase()) && segments[1]) return segments[1];
        return segments[0];
    }
    if (platform === 'LinkedIn' && ['in', 'company'].includes(segments[0].toLowerCase()) && segments[1]) {
        return segments[1];
    }
    return segments[0].replace(/^@/, '');
}

function humanizeHandle(handle: string): string {
    return handle
        .replace(/^@/, '')
        .replace(/[._-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
        .slice(0, 80);
}

async function fetchSocialProfile(rawUrl: string) {
    const url = normalizeAndValidateSocialUrl(rawUrl);
    const platform = detectPlatform(url.hostname);
    const handle = extractHandleFromUrl(url, platform);

    if (platform === 'YouTube') {
        let channelUrl = url;
        let fallbackName = '';
        if (url.hostname === 'youtu.be' || url.pathname.startsWith('/watch') || url.pathname.startsWith('/shorts/')) {
            try {
                const oe = await safeFetchSocial(
                    new URL(`https://www.youtube.com/oembed?url=${encodeURIComponent(url.toString())}&format=json`)
                );
                if (oe.status === 200) {
                    const j = JSON.parse(oe.body) as { author_name?: string; author_url?: string };
                    if (j.author_name) fallbackName = j.author_name.trim();
                    if (j.author_url) channelUrl = normalizeAndValidateSocialUrl(j.author_url);
                }
            } catch {
                // Ignore
            }
        }
        const res = await safeFetchSocial(channelUrl, { Cookie: 'SOCS=CAI; CONSENT=YES+cb' });
        const html = res.body;
        let name = (getMetaContent(html, 'og:title') || getMetaContent(html, 'name') || getPageTitle(html) || fallbackName)
            .replace(/\s*-\s*YouTube$/i, '')
            .trim();
        let img = getMetaContent(html, 'og:image');
        let stat = '';
        const m1 = html.match(/"subscriberCountText"\s*:\s*\{[^}]*?"simpleText"\s*:\s*"([^"]+)"/);
        if (m1?.[1]) stat = normalizeStatText(m1[1]);
        if (!stat) {
            const m2 = html.match(/"content"\s*:\s*"([\d.,]+\s*[KMBkmb]?\s+subscribers?)"/i);
            if (m2?.[1]) stat = normalizeStatText(m2[1]);
        }
        if (!name) name = humanizeHandle(handle);
        const cleanImg = sanitizeHttpsImageUrl(img);
        const missing: string[] = [];
        if (!stat) missing.push('subscriber count');
        if (!cleanImg) missing.push('avatar');
        return {
            name: name.slice(0, 80),
            stat: stat.slice(0, 60),
            img: cleanImg,
            profileUrl: channelUrl.toString(),
            platform,
            partial: missing.length > 0,
            note:
                missing.length === 0
                    ? 'Fetched channel name, avatar, and subscriber count from YouTube.'
                    : `Fetched from YouTube. You can fill in the ${missing.join(' and ')} manually.`,
        };
    }

    if (platform === 'GitHub' && handle && /^[a-zA-Z0-9-]+$/.test(handle)) {
        const res = await safeFetchSocial(
            normalizeAndValidateSocialUrl(`https://api.github.com/users/${handle}`),
            { Accept: 'application/vnd.github+json' }
        );
        if (res.status === 200) {
            const j = JSON.parse(res.body) as { name?: string; login?: string; avatar_url?: string; followers?: number };
            const cleanImg = sanitizeHttpsImageUrl(j.avatar_url || '');
            const stat = typeof j.followers === 'number' ? `${formatCompactCount(j.followers)} Followers` : '';
            return {
                name: (j.name || j.login || humanizeHandle(handle)).slice(0, 80),
                stat,
                img: cleanImg,
                profileUrl: url.toString(),
                platform,
                partial: !stat || !cleanImg,
                note: stat && cleanImg ? 'Fetched profile details from GitHub.' : 'Fetched partial GitHub details.',
            };
        }
    }

    let name = '';
    let stat = '';
    let img = '';
    try {
        const res = await safeFetchSocial(url, platform === 'Instagram' ? { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)' } : {});
        const ogTitle = getMetaContent(res.body, 'og:title') || getPageTitle(res.body);
        const ogDesc = getMetaContent(res.body, 'og:description') || getMetaContent(res.body, 'description');
        const ogImage = getMetaContent(res.body, 'og:image');
        if (ogTitle) {
            name = ogTitle
                .replace(/\(@[^)]+\).*$/i, '')
                .replace(/\s*[|•·-]\s*(Instagram|LinkedIn|Twitch|Threads|Facebook|Behance|TikTok|X).*$/i, '')
                .trim();
        }
        if (ogDesc) stat = extractStatFromText(ogDesc);
        if (ogImage) img = ogImage;
    } catch {
        // Fallback
    }
    if (!name || /^(sign in|log in|join|instagram|x)$/i.test(name)) name = humanizeHandle(handle);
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

async function parseJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        return req.body as Record<string, unknown>;
    }
    if (typeof req.body === 'string') {
        if (Buffer.byteLength(req.body, 'utf-8') > MAX_BODY_BYTES) throw new Error('Request payload too large.');
        const parsed = JSON.parse(req.body);
        return typeof parsed === 'object' && parsed !== null ? parsed : {};
    }
    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of req) {
        const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
        total += buf.byteLength;
        if (total > MAX_BODY_BYTES) throw new Error('Request payload too large.');
        chunks.push(buf);
    }
    if (chunks.length === 0) return {};
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
    }
    try {
        await verifyAdminBearerHeader(req.headers.authorization);
    } catch (err: any) {
        sendJson(res, typeof err?.status === 'number' ? err.status : 401, {
            error: typeof err?.message === 'string' ? err.message : 'Unauthorized.',
        });
        return;
    }
    let body: Record<string, unknown>;
    try {
        body = await parseJsonBody(req);
    } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid JSON body.' });
        return;
    }
    const rawUrl = typeof body.url === 'string' ? body.url : '';
    if (!rawUrl.trim()) {
        sendJson(res, 400, { error: 'Please paste a social profile link.' });
        return;
    }
    try {
        const profile = await fetchSocialProfile(rawUrl);
        sendJson(res, 200, profile);
    } catch (err) {
        sendJson(res, 400, {
            error: err instanceof Error ? err.message : 'Could not read details from that link.',
        });
    }
}
