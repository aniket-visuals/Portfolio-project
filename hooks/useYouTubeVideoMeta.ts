import { useEffect, useMemo, useState } from 'react';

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

export function useYouTubeVideoMeta(videoIds: string[]) {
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

    const [metaMap, setMetaMap] = useState<Record<string, YouTubeVideoMeta>>(() => {
        const initial: Record<string, YouTubeVideoMeta> = {};
        for (const id of cleanIds) {
            const cached = clientMetaCache.get(id);
            if (cached) initial[id] = cached;
        }
        return initial;
    });

    const [loading, setLoading] = useState<boolean>(() =>
        cleanIds.some((id) => !clientMetaCache.has(id))
    );

    useEffect(() => {
        const missing = cleanIds.filter((id) => !clientMetaCache.has(id));
        if (missing.length === 0) {
            const snapshot: Record<string, YouTubeVideoMeta> = {};
            for (const id of cleanIds) {
                const cached = clientMetaCache.get(id);
                if (cached) snapshot[id] = cached;
            }
            setMetaMap(snapshot);
            setLoading(false);
            return;
        }

        let cancelled = false;
        setLoading(true);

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
                            clientMetaCache.set(id, info);
                        }
                    }
                }
            } catch {
                // Silent fallback — UI stays clean even if network is offline
            } finally {
                if (!cancelled) {
                    const next: Record<string, YouTubeVideoMeta> = {};
                    for (const id of cleanIds) {
                        const cached = clientMetaCache.get(id);
                        if (cached) next[id] = cached;
                    }
                    setMetaMap(next);
                    setLoading(false);
                }
            }
        };

        fetchMeta();

        return () => {
            cancelled = true;
        };
    }, [cleanIds]);

    return { metaMap, loading };
}
