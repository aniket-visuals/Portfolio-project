import {
    decodeHtmlEntities,
    formatCompactCount,
    getMetaContent,
    normalizeAndValidateSocialUrl,
    safeFetchSocial,
    sanitizeHttpsImageUrl,
} from './network';

export const YOUTUBE_VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const VIDEO_META_TTL_MS = 60 * 60 * 1000; // 1 hour for complete metadata
const VIDEO_META_PARTIAL_TTL_MS = 30 * 1000; // 30s for partial metadata so transient issues recover quickly
const MAX_VIDEO_META_CACHE = 500;

export interface YouTubeVideoMeta {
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
        const videosResp = await fetch(videosEndpoint, {
            signal: AbortSignal.timeout(8000),
        });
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
            const channelsResp = await fetch(channelsEndpoint, {
                signal: AbortSignal.timeout(8000),
            });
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
        // Fall through to scraper for any unresolved IDs
    }

    return results;
}

async function fetchSingleYouTubeVideoMeta(videoId: string): Promise<YouTubeVideoMeta> {
    const cached = videoMetaCache.get(videoId);
    if (cached && Date.now() < cached.expiresAt) {
        return cached.data;
    }

    let channelName = '';
    let channelUrl = '';
    let channelAvatar = '';
    let channelId = '';
    let views: number | null = null;
    let shortViewsFallback = '';

    // 1. Fetch public YouTube watch page for exact author, avatar logo, and viewCount
    try {
        const watchUrl = normalizeAndValidateSocialUrl(
            `https://www.youtube.com/watch?v=${videoId}&hl=en`
        );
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

        const ownerUrlMatch = html.match(
            /"ownerProfileUrl"\s*:\s*"(https?:\\?\/\\?\/www\.youtube\.com\\?\/[^"]+)"/
        );
        if (ownerUrlMatch?.[1]) {
            channelUrl = sanitizeYouTubeChannelUrl(
                decodeJsonEscapedString(ownerUrlMatch[1])
            );
        }
        const canonicalMatch = html.match(/"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{20,})"/);
        if (canonicalMatch?.[1]) {
            channelId = canonicalMatch[1];
            if (!channelUrl) {
                channelUrl = sanitizeYouTubeChannelUrl(`/channel/${channelId}`);
            }
        }
    } catch {
        // Fall through to oEmbed / RSS
    }

    // 2. Fallback to YouTube channel RSS feed for views when video is in channel's recent uploads
    if (views === null && !shortViewsFallback && channelId) {
        try {
            const rssUrl = normalizeAndValidateSocialUrl(
                `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`
            );
            const rssRes = await safeFetchSocial(rssUrl, { Accept: 'application/xml,text/xml' });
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

    // 3. Fallback to official YouTube oEmbed if channelName or channelUrl is missing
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

    // 4. Fallback: if channelAvatar is still missing but channelUrl exists, grab channel og:image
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

    setCachedMeta(result);
    return result;
}

export async function fetchYouTubeVideoMetaBatch(
    uniqueIds: string[]
): Promise<{ items: Record<string, YouTubeVideoMeta>; allComplete: boolean }> {
    const results: Record<string, YouTubeVideoMeta> = {};
    const unresolved: string[] = [];

    for (const id of uniqueIds) {
        const cached = videoMetaCache.get(id);
        if (cached && Date.now() < cached.expiresAt) {
            results[id] = cached.data;
        } else {
            unresolved.push(id);
        }
    }

    const apiKey = (process.env.YOUTUBE_API_KEY || '').trim();
    if (apiKey && unresolved.length > 0) {
        const apiResults = await fetchViaYouTubeDataApi(unresolved, apiKey);
        Object.assign(results, apiResults);
    }

    const remaining = unresolved.filter((id) => !results[id]);
    const batchSize = 4;
    for (let i = 0; i < remaining.length; i += batchSize) {
        const slice = remaining.slice(i, i + batchSize);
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

    return { items: results, allComplete };
}
