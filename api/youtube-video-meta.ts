import type { IncomingMessage, ServerResponse } from 'node:http';
import {
    YOUTUBE_VIDEO_ID_RE,
    fetchYouTubeVideoMetaBatch,
} from '../lib/server/youtubeMeta';

interface VercelRequest extends IncomingMessage {
    query?: Record<string, string | string[] | undefined>;
}

interface VercelResponse extends ServerResponse {
    status?: (code: number) => VercelResponse;
    json?: (body: unknown) => void;
}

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
        const { items, allComplete } = await fetchYouTubeVideoMetaBatch(uniqueIds);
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
