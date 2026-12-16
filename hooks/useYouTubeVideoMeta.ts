import { useEffect, useMemo, useState } from 'react';
import type { VideoItem } from './usePortfolioData';

export interface YouTubeVideoMeta {
    videoId: string;
    channelName: string;
    channelUrl: string;
    channelAvatar: string;
    views: number | null;
    viewsFormatted: string;
}

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;
const clientMetaCache = new Map<string, YouTubeVideoMeta>();

// Verified baseline metadata so default Long Form & Podcast cards still show
// channel name, logo, and views immediately even if a cloud host IP is throttled by YouTube.
const KNOWN_VIDEO_META_FALLBACK: Record<string, YouTubeVideoMeta> = {
    VhxSYVyopy8: {
        videoId: 'VhxSYVyopy8',
        channelName: 'Virlo',
        channelUrl: 'https://www.youtube.com/channel/UCHsDiW3P_nRqB2zqCzhhPNw',
        channelAvatar:
            'https://yt3.ggpht.com/_46gU26DZK4GTI2vYPMbpMSqVD8RhcCTjcjCjlVBKzpfksAIFyszWQOfB4UI3bGAS7yfm5o9_A=s176-c-k-c0x00ffffff-no-rj',
        views: 1570,
        viewsFormatted: '1.6K views',
    },
    'BsHi-N_Gamw': {
        videoId: 'BsHi-N_Gamw',
        channelName: 'exceed',
        channelUrl: 'https://www.youtube.com/channel/UCAM5oKJbvLD91fZAP5N68MQ',
        channelAvatar:
            'https://yt3.ggpht.com/f4tSjFzzgNssGNH7yAxDtb6E6WTasbs4flav-TpZMGWOh9ElDOMSlElTJo4BSnb7SHRGKQrEBw=s176-c-k-c0x00ffffff-no-rj',
        views: 426,
        viewsFormatted: '426 views',
    },
    tZSaGhFoEXc: {
        videoId: 'tZSaGhFoEXc',
        channelName: 'Mohammed Adris',
        channelUrl: 'https://www.youtube.com/channel/UCpyn3cl5xNspAAPySvsjU1A',
        channelAvatar:
            'https://yt3.ggpht.com/3KsHfQHq4eSMa3jQf01GfkYiysi1q7aWAQ6AsacI4hMRhg2ytGifoN0WyaekUWHf81QYE8l0d8A=s176-c-k-c0x00ffffff-no-rj',
        views: 1061,
        viewsFormatted: '1.1K views',
    },
    We9n4yZDdKA: {
        videoId: 'We9n4yZDdKA',
        channelName: 'Editorsraj',
        channelUrl: 'https://www.youtube.com/channel/UCGova-XEwIypiyUHRKBZJwA',
        channelAvatar:
            'https://yt3.ggpht.com/Z6Sk4QLhC0dWoLjJ9w2gb4M_TC8L3P4-5kHhqDKNz0MGhmdjRXvIgAtLa9LxhwbyXwE4G_58=s176-c-k-c0x00ffffff-no-rj',
        views: 6,
        viewsFormatted: '6 views',
    },
    DbiVatmJg6g: {
        videoId: 'DbiVatmJg6g',
        channelName: 'ATTENTN',
        channelUrl: 'https://www.youtube.com/channel/UCk4qpzJOvduogn0BEgnwiLQ',
        channelAvatar:
            'https://yt3.ggpht.com/6hAXml3pTqDJlhuex3BztrH7IgpxTR9_FOD_CGJs2FeDCSP-pY-8n4eGlL6cpvhC4VfX7AEbCg=s88-c-k-c0x00ffffff-no-rj',
        views: 367769,
        viewsFormatted: '368K views',
    },
    ItIw3BdKTT8: {
        videoId: 'ItIw3BdKTT8',
        channelName: 'ATTENTN',
        channelUrl: 'https://www.youtube.com/channel/UCk4qpzJOvduogn0BEgnwiLQ',
        channelAvatar:
            'https://yt3.ggpht.com/6hAXml3pTqDJlhuex3BztrH7IgpxTR9_FOD_CGJs2FeDCSP-pY-8n4eGlL6cpvhC4VfX7AEbCg=s88-c-k-c0x00ffffff-no-rj',
        views: 197706,
        viewsFormatted: '198K views',
    },
    _2QLT30h9LM: {
        videoId: '_2QLT30h9LM',
        channelName: 'ATTENTN',
        channelUrl: 'https://www.youtube.com/channel/UCk4qpzJOvduogn0BEgnwiLQ',
        channelAvatar:
            'https://yt3.ggpht.com/6hAXml3pTqDJlhuex3BztrH7IgpxTR9_FOD_CGJs2FeDCSP-pY-8n4eGlL6cpvhC4VfX7AEbCg=s176-c-k-c0x00ffffff-no-rj',
        views: 24169,
        viewsFormatted: '24.2K views',
    },
    d9JyL3jzNww: {
        videoId: 'd9JyL3jzNww',
        channelName: 'ATTENTN',
        channelUrl: 'https://www.youtube.com/channel/UCk4qpzJOvduogn0BEgnwiLQ',
        channelAvatar:
            'https://yt3.ggpht.com/6hAXml3pTqDJlhuex3BztrH7IgpxTR9_FOD_CGJs2FeDCSP-pY-8n4eGlL6cpvhC4VfX7AEbCg=s88-c-k-c0x00ffffff-no-rj',
        views: 5500,
        viewsFormatted: '5.5K views',
    },
};

function mergeMeta(
    videoId: string,
    live?: YouTubeVideoMeta,
    itemFallback?: VideoItem
): YouTubeVideoMeta | undefined {
    const known = KNOWN_VIDEO_META_FALLBACK[videoId];
    const channelName =
        live?.channelName || itemFallback?.channelName || known?.channelName || '';
    const channelUrl =
        live?.channelUrl || itemFallback?.channelUrl || known?.channelUrl || '';
    const channelAvatar =
        live?.channelAvatar || itemFallback?.channelAvatar || known?.channelAvatar || '';
    const viewsFormatted =
        live?.viewsFormatted || itemFallback?.viewsFormatted || known?.viewsFormatted || '';
    const views = live?.views ?? known?.views ?? null;

    if (!channelName && !viewsFormatted && !channelAvatar) {
        return undefined;
    }

    return {
        videoId,
        channelName,
        channelUrl,
        channelAvatar,
        views,
        viewsFormatted,
    };
}

export function useYouTubeVideoMeta(videoIds: string[], fallbackItems?: VideoItem[]) {
    const cleanIds = useMemo(
        () =>
            Array.from(
                new Set(
                    videoIds
                        .map((id) => (id || '').trim())
                        .filter((id) => YOUTUBE_ID_RE.test(id))
                )
            ),
        [videoIds.join(',')]
    );

    const fallbackById = useMemo(() => {
        const map = new Map<string, VideoItem>();
        for (const item of fallbackItems || []) {
            const vid = (item.videoId || '').trim();
            if (YOUTUBE_ID_RE.test(vid) && !map.has(vid)) {
                map.set(vid, item);
            }
        }
        return map;
    }, [fallbackItems]);

    const buildSnapshot = () => {
        const next: Record<string, YouTubeVideoMeta> = {};
        for (const id of cleanIds) {
            const merged = mergeMeta(id, clientMetaCache.get(id), fallbackById.get(id));
            if (merged) next[id] = merged;
        }
        return next;
    };

    const [metaMap, setMetaMap] = useState<Record<string, YouTubeVideoMeta>>(buildSnapshot);
    const [loading, setLoading] = useState<boolean>(() =>
        cleanIds.some((id) => !clientMetaCache.has(id) && !mergeMeta(id, undefined, fallbackById.get(id)))
    );

    useEffect(() => {
        setMetaMap(buildSnapshot());

        const missing = cleanIds.filter((id) => !clientMetaCache.has(id));
        if (missing.length === 0) {
            setLoading(false);
            return;
        }

        let cancelled = false;
        const hasAnyPreloaded = cleanIds.every((id) =>
            Boolean(mergeMeta(id, clientMetaCache.get(id), fallbackById.get(id)))
        );
        if (!hasAnyPreloaded) {
            setLoading(true);
        }

        const fetchMeta = async () => {
            try {
                const chunks: string[][] = [];
                for (let i = 0; i < missing.length; i += 24) {
                    chunks.push(missing.slice(i, i + 24));
                }

                for (const chunk of chunks) {
                    const resp = await fetch(
                        `/api/youtube-video-meta?v=2&ids=${encodeURIComponent(chunk.join(','))}`
                    );
                    if (!resp.ok) continue;
                    const ct = resp.headers.get('content-type') || '';
                    if (!ct.includes('application/json')) continue;
                    const payload = (await resp.json()) as {
                        items?: Record<string, YouTubeVideoMeta>;
                    };
                    if (payload?.items) {
                        for (const [id, info] of Object.entries(payload.items)) {
                            const merged = mergeMeta(id, info, fallbackById.get(id));
                            if (merged) {
                                clientMetaCache.set(id, merged);
                            }
                        }
                    }
                }
            } catch {
                // Silent fallback — merged Firestore/baseline metadata remains visible
            } finally {
                if (!cancelled) {
                    setMetaMap(buildSnapshot());
                    setLoading(false);
                }
            }
        };

        fetchMeta();

        return () => {
            cancelled = true;
        };
    }, [cleanIds, fallbackById]);

    return { metaMap, loading };
}
