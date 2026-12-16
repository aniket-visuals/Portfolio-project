import dns from 'node:dns/promises';
import net from 'node:net';

export const ALLOWED_SOCIAL_HOSTS = new Set<string>([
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

export function isPrivateOrBlockedIp(rawIp: string): boolean {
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
        if (
            ip.startsWith('fe8') ||
            ip.startsWith('fe9') ||
            ip.startsWith('fea') ||
            ip.startsWith('feb')
        ) {
            return true; // link-local fe80::/10
        }
        return false;
    }
    return true;
}

export function normalizeAndValidateSocialUrl(rawInput: string): URL {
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

export async function assertPublicDns(hostname: string): Promise<void> {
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

export async function readResponseTextLimited(
    resp: globalThis.Response,
    maxBytes = 4_000_000
): Promise<string> {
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

export async function safeFetchSocial(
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

export function decodeHtmlEntities(input: string): string {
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

export function getMetaContent(html: string, key: string): string {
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

export function getPageTitle(html: string): string {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match && match[1] ? decodeHtmlEntities(match[1].trim()) : '';
}

export function formatCompactCount(count: number): string {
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

export function sanitizeHttpsImageUrl(raw: string): string {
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
