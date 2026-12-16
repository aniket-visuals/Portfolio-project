import dns from 'node:dns/promises';
import net from 'node:net';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
    query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse extends ServerResponse {
    status?: (code: number) => VercelResponse;
    json?: (body: unknown) => void;
}

interface YouTubeVideoMeta {
    videoId: string;
    channelName: string;
    channelUrl: string;
    channelAvatar: string;
    views: number | null;
    viewsFormatted: string;
}

const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIDEO_META_TTL_MS = 60 * 60 * 1000;
const VIDEO_META_PARTIAL_TTL_MS = 30 * 1000;
const MAX_VIDEO_META_CACHE = 500;
const ALLOWED_HOSTS = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'youtu.be',
]);

const videoMetaCache = new Map<string, { data: YouTubeVideoMeta; expiresAt: number }>();

function sendJson(res: VercelResponse, statusCode: number, body: unknown): void {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (typeof res.status === 'function' && typeof res.json === 'function') {
        res.status(statusCode).json(body);
        return;
    }
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(body));
}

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

function normalizeYouTubeUrl(rawInput: string): URL {
    const parsed = new URL(rawInput);
    if (parsed.protocol !== 'https:') throw new Error('HTTPS required.');
    const host = parsed.hostname.toLowerCase();
    if (net.isIP(host) !== 0 || !ALLOWED_HOSTS.has(host)) {
        throw new Error('Disallowed host.');
    }
    parsed.hash = '';
    return parsed;
}

async function assertPublicDns(hostname: string): Promise<void> {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) throw new Error('DNS lookup failed.');
    for (const rec of records) {
        if (isPrivateOrBlockedIp(rec.address)) throw new Error('Blocked IP.');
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

async function safeFetchYouTube(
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
            signal: AbortSignal.timeout(7000),
        });
        if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get('location');
            if (!loc) return { status: resp.status, body: '' };
            currentUrl = normalizeYouTubeUrl(new URL(loc, currentUrl).toString());
            continue;
        }
        return { status: resp.status, body: await readLimited(resp) };
    }
    throw new Error('Too many redirects.');
}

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

function decodeJsonEscapedString(raw: string): string {
    try {
        return JSON.parse(`"${raw.replace(/"/g, '\\"')}"`);
    } catch {
        return decodeHtmlEntities(raw.replace(/\\\//g, '/'));
    }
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
        if (match?.[1]) return decodeHtmlEntities(match[1].trim());
    }
    return '';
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
        if (
            parsed.protocol !== 'https:' ||
            (host !== 'www.youtube.com' && host !== 'youtube.com')
        ) {
            return '';
        }
        return parsed.toString();
    } catch {
        return '';
    }
}

function sanitizeYouTubeAvatarUrl(raw: string): string {
    const trimmed = raw.replace(/\\\//g, '/').trim();
    if (!trimmed || trimmed.length > 1000) return '';
    try {
        const parsed = new URL(trimmed);
        const host = parsed.hostname.toLowerCase();
        if (
            parsed.protocol === 'https:' &&
            (host === 'yt3.ggpht.com' ||
                host === 'yt3.googleusercontent.com' ||
                host.endsWith('.ggpht.com') ||
                host.endsWith('.googleusercontent.com'))
        ) {
            return parsed.toString();
        }
        return '';
    } catch {
        return '';
    }
}

function setCachedMeta(meta: YouTubeVideoMeta): void {
    const isComplete = Boolean(meta.channelName && meta.channelAvatar && meta.viewsFormatted);
    if (videoMetaCache.size >= MAX_VIDEO_META_CACHE) {
        const oldestKey = videoMetaCache.keys().next().value;
        if (oldestKey) videoMetaCache.delete(oldestKey);
    }
    videoMetaCache.set(meta.videoId, {
        data: meta,
        expiresAt: Date.now() + (isComplete ? VIDEO_META_TTL_MS : VIDEO_META_PARTIAL_TTL_MS),
    });
}

async function fetchViaYouTubeDataApi(
    videoIds: string[],
    apiKey: string
): Promise<Record<string, YouTubeVideoMeta>> {
    const results: Record<string, YouTubeVideoMeta> = {};
    if (!apiKey || videoIds.length === 0) return results;
    try {
        const videosEndpoint = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(
            videoIds.join(',')
        )}&key=${encodeURIComponent(apiKey)}`;
        const videosResp = await fetch(videosEndpoint, { signal: AbortSignal.timeout(7000) });
        if (!videosResp.ok) return results;
        const videosPayload = (await videosResp.json()) as {
            items?: Array<{
                id?: string;
                snippet?: { channelId?: string; channelTitle?: string };
                statistics?: { viewCount?: string };
            }>;
        };
        const items = videosPayload.items || [];
        const channelIds = Array.from(
            new Set(
                items
                    .map((v) => v.snippet?.channelId || '')
                    .filter((cid) => /^UC[a-zA-Z0-9_-]{20,}$/.test(cid))
            )
        );
        const channelMap = new Map<string, { avatar: string; url: string; title: string }>();
        if (channelIds.length > 0) {
            const channelsEndpoint = `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${encodeURIComponent(
                channelIds.join(',')
            )}&key=${encodeURIComponent(apiKey)}`;
            const channelsResp = await fetch(channelsEndpoint, { signal: AbortSignal.timeout(7000) });
            if (channelsResp.ok) {
                const channelsPayload = (await channelsResp.json()) as {
                    items?: Array<{
                        id?: string;
                        snippet?: {
                            title?: string;
                            customUrl?: string;
                            thumbnails?: {
                                default?: { url?: string };
                                medium?: { url?: string };
                                high?: { url?: string };
                            };
                        };
                    }>;
                };
                for (const ch of channelsPayload.items || []) {
                    if (!ch.id) continue;
                    const thumb =
                        ch.snippet?.thumbnails?.medium?.url ||
                        ch.snippet?.thumbnails?.high?.url ||
                        ch.snippet?.thumbnails?.default?.url ||
                        '';
                    const customPath = ch.snippet?.customUrl
                        ? `/${ch.snippet.customUrl.replace(/^\/+/, '')}`
                        : `/channel/${ch.id}`;
                    channelMap.set(ch.id, {
                        avatar: sanitizeYouTubeAvatarUrl(thumb),
                        url: sanitizeYouTubeChannelUrl(customPath),
                        title: (ch.snippet?.title || '').trim(),
                    });
                }
            }
        }
        for (const item of items) {
            const vid = item.id || '';
            if (!YOUTUBE_VIDEO_ID_RE.test(vid)) continue;
            const channelId = item.snippet?.channelId || '';
            const chInfo = channelMap.get(channelId);
            const rawViews = item.statistics?.viewCount;
            const parsedViews =
                typeof rawViews === 'string' && /^\d+$/.test(rawViews) ? Number(rawViews) : null;
            const views = parsedViews !== null && Number.isFinite(parsedViews) ? parsedViews : null;
            const meta: YouTubeVideoMeta = {
                videoId: vid,
                channelName: (chInfo?.title || item.snippet?.channelTitle || '').slice(0, 100),
                channelUrl:
                    chInfo?.url ||
                    (channelId ? sanitizeYouTubeChannelUrl(`/channel/${channelId}`) : ''),
                channelAvatar: chInfo?.avatar || '',
                views,
                viewsFormatted: formatViewCount(views),
            };
            results[vid] = meta;
            setCachedMeta(meta);
        }
    } catch {
        // Fall through to scraper
    }
    return results;
}

async function fetchSingleYouTubeVideoMeta(videoId: string): Promise<YouTubeVideoMeta> {
    const cached = videoMetaCache.get(videoId);
    if (cached && Date.now() < cached.expiresAt) return cached.data;

    let channelName = '';
    let channelUrl = '';
    let channelAvatar = '';
    let channelId = '';
    let views: number | null = null;
    let shortViewsFallback = '';

    try {
        const watchUrl = normalizeYouTubeUrl(`https://www.youtube.com/watch?v=${videoId}&hl=en`);
        const res = await safeFetchYouTube(watchUrl, { Cookie: 'SOCS=CAI; CONSENT=YES+cb' });
        const html = res.body;

        const parseNumericViews = (raw: string): number | null => {
            const digits = raw.replace(/,/g, '').trim();
            if (!/^\d+$/.test(digits)) return null;
            const n = Number(digits);
            return Number.isFinite(n) && n >= 0 ? n : null;
        };

        const patterns = [
            /"videoViewCountRenderer"\s*:\s*\{\s*"viewCount"\s*:\s*\{\s*"simpleText"\s*:\s*"([\d,]+)\s+views?"/i,
            /"videoViewCountRenderer"\s*:\s*\{\s*"viewCount"\s*:\s*\{\s*"runs"\s*:\s*\[\s*\{\s*"text"\s*:\s*"([\d,]+)"/i,
            /"originalViewCount"\s*:\s*"([\d,]+)"/,
            /"videoDetails"\s*:\s*\{[\s\S]{0,2000}?"viewCount"\s*:\s*"([\d,]+)"/,
            /"viewCount"\s*:\s*"([\d,]+)"/,
            /"text"\s*:\s*"([\d,]+)\s+views?"/i,
        ];
        for (const p of patterns) {
            const m = html.match(p);
            if (m?.[1]) {
                views = parseNumericViews(m[1]);
                if (views !== null) break;
            }
        }
        if (views === null) {
            const metaInteraction = getMetaContent(html, 'interactionCount');
            if (metaInteraction) views = parseNumericViews(metaInteraction);
        }
        if (views === null) {
            const shortMatch = html.match(
                /"(?:extraShortViewCount|shortViewCount)"\s*:\s*\{\s*"simpleText"\s*:\s*"([\d.,]+\s*[KMBkmb]?\s+views?)"/i
            );
            if (shortMatch?.[1]) shortViewsFallback = shortMatch[1].trim();
        }

        const vdAuthorMatch = html.match(
            /"videoDetails"\s*:\s*\{[\s\S]{0,2000}?"author"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/
        );
        if (vdAuthorMatch?.[1]) channelName = decodeJsonEscapedString(vdAuthorMatch[1]).trim();
        if (!channelName) {
            const ownerMatch = html.match(/"ownerChannelName"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
            if (ownerMatch?.[1]) channelName = decodeJsonEscapedString(ownerMatch[1]).trim();
        }
        if (!channelName) {
            const linkNameMatch = html.match(
                /<link[^>]+itemprop=["']name["'][^>]+content=["']([^"']+)["']/i
            );
            if (linkNameMatch?.[1]) channelName = decodeHtmlEntities(linkNameMatch[1].trim());
        }

        const ownerThumbsMatch = html.match(
            /"videoOwnerRenderer"\s*:\s*\{\s*"thumbnail"\s*:\s*\{\s*"thumbnails"\s*:\s*\[([^\]]+)\]/
        );
        if (ownerThumbsMatch?.[1]) {
            const urls = Array.from(
                ownerThumbsMatch[1].matchAll(/"url"\s*:\s*"(https:\/\/yt3\.[^"]+)"/g),
                (m) => m[1]
            );
            if (urls.length > 0) channelAvatar = sanitizeYouTubeAvatarUrl(urls[urls.length - 1]);
        }
        if (!channelAvatar) {
            const avatarVmMatch = html.match(
                /"avatarViewModel"\s*:\s*\{\s*"image"\s*:\s*\{\s*"sources"\s*:\s*\[\s*\{\s*"url"\s*:\s*"(https:\/\/yt3\.[^"]+)"/
            );
            if (avatarVmMatch?.[1]) channelAvatar = sanitizeYouTubeAvatarUrl(avatarVmMatch[1]);
        }

        const ownerUrlMatch = html.match(
            /"ownerProfileUrl"\s*:\s*"(https?:\\?\/\\?\/www\.youtube\.com\\?\/[^"]+)"/
        );
        if (ownerUrlMatch?.[1]) {
            channelUrl = sanitizeYouTubeChannelUrl(decodeJsonEscapedString(ownerUrlMatch[1]));
        }
        const canonicalMatch = html.match(/"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{20,})"/);
        if (canonicalMatch?.[1]) {
            channelId = canonicalMatch[1];
            if (!channelUrl) channelUrl = sanitizeYouTubeChannelUrl(`/channel/${channelId}`);
        }
    } catch {
        // Fall through
    }

    if (views === null && !shortViewsFallback && channelId) {
        try {
            const rssUrl = normalizeYouTubeUrl(
                `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`
            );
            const rssRes = await safeFetchYouTube(rssUrl, { Accept: 'application/xml,text/xml' });
            if (rssRes.status === 200) {
                const escapedId = videoId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const entryMatch = rssRes.body.match(
                    new RegExp(`<yt:videoId>${escapedId}</yt:videoId>[\\s\\S]{0,2000}?views="(\\d+)"`)
                );
                if (entryMatch?.[1]) {
                    const n = Number(entryMatch[1]);
                    if (Number.isFinite(n) && n >= 0) views = n;
                }
            }
        } catch {
            // Ignore
        }
    }

    if (!channelName || !channelUrl) {
        try {
            const oembedUrl = normalizeYouTubeUrl(
                `https://www.youtube.com/oembed?url=${encodeURIComponent(
                    `https://www.youtube.com/watch?v=${videoId}`
                )}&format=json`
            );
            const oembedRes = await safeFetchYouTube(oembedUrl, { Accept: 'application/json' });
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
            // Ignore
        }
    }

    if (!channelAvatar && channelUrl) {
        try {
            const chUrl = normalizeYouTubeUrl(channelUrl);
            const chRes = await safeFetchYouTube(chUrl, { Cookie: 'SOCS=CAI; CONSENT=YES+cb' });
            const ogImg = getMetaContent(chRes.body, 'og:image');
            if (ogImg) channelAvatar = sanitizeYouTubeAvatarUrl(ogImg);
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
    setCachedMeta(result);
    return result;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
    if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        sendJson(res, 405, { error: 'Method not allowed.' });
        return;
    }

    let rawIds = '';
    if (req.query && req.query.ids !== undefined) {
        rawIds = Array.isArray(req.query.ids)
            ? req.query.ids.join(',')
            : String(req.query.ids);
    } else if (req.url) {
        try {
            const parsed = new URL(req.url, 'http://localhost');
            rawIds = parsed.searchParams.get('ids') || '';
        } catch {
            rawIds = '';
        }
    }

    const uniqueIds = Array.from(
        new Set(
            rawIds
                .split(',')
                .map((s) => s.trim())
                .filter((s) => YOUTUBE_VIDEO_ID_RE.test(s))
        )
    ).slice(0, 24);

    if (uniqueIds.length === 0) {
        sendJson(res, 400, { error: 'Provide at least one valid YouTube video ID.' });
        return;
    }

    try {
        const items: Record<string, YouTubeVideoMeta> = {};
        const unresolved: string[] = [];

        for (const id of uniqueIds) {
            const cached = videoMetaCache.get(id);
            if (cached && Date.now() < cached.expiresAt) {
                items[id] = cached.data;
            } else {
                unresolved.push(id);
            }
        }

        const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
        if (apiKey && unresolved.length > 0) {
            const apiResults = await fetchViaYouTubeDataApi(unresolved, apiKey);
            Object.assign(items, apiResults);
        }

        const remaining = unresolved.filter((id) => !items[id]);
        for (let i = 0; i < remaining.length; i += 4) {
            const slice = remaining.slice(i, i + 4);
            const settled = await Promise.all(slice.map((id) => fetchSingleYouTubeVideoMeta(id)));
            for (const meta of settled) {
                items[meta.videoId] = meta;
            }
        }

        const allComplete = Object.values(items).every(
            (m) => Boolean(m.channelName && m.channelAvatar && m.viewsFormatted)
        );
        res.setHeader(
            'Cache-Control',
            allComplete
                ? 'public, max-age=300, s-maxage=300, stale-while-revalidate=600'
                : 'no-store'
        );
        sendJson(res, 200, { items });
    } catch {
        res.setHeader('Cache-Control', 'no-store');
        sendJson(res, 500, { error: 'Unable to fetch video metadata right now.' });
    }
}
