import type { IncomingMessage, ServerResponse } from 'node:http';
import {
    AuthVerificationError,
    verifyAdminBearerHeader,
} from '../lib/server/firebaseAuth';
import { fetchSocialProfile } from '../lib/server/socialProfile';

interface VercelRequest extends IncomingMessage {
    body?: unknown;
}

interface VercelResponse extends ServerResponse {
    status?: (code: number) => VercelResponse;
    json?: (body: unknown) => void;
}

const MAX_BODY_BYTES = 16 * 1024;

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

async function parseJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
        return req.body as Record<string, unknown>;
    }
    if (typeof req.body === 'string') {
        if (Buffer.byteLength(req.body, 'utf-8') > MAX_BODY_BYTES) {
            throw new Error('Request payload too large.');
        }
        const parsed = JSON.parse(req.body);
        return typeof parsed === 'object' && parsed !== null ? parsed : {};
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of req) {
        const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
        total += buf.byteLength;
        if (total > MAX_BODY_BYTES) {
            throw new Error('Request payload too large.');
        }
        chunks.push(buf);
    }
    if (chunks.length === 0) return {};
    const raw = Buffer.concat(chunks).toString('utf-8');
    const parsed = JSON.parse(raw);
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
    } catch (err) {
        if (err instanceof AuthVerificationError) {
            sendJson(res, err.status, { error: err.message });
            return;
        }
        sendJson(res, 401, { error: 'Invalid or expired session. Please sign in again.' });
        return;
    }

    let body: Record<string, unknown>;
    try {
        body = await parseJsonBody(req);
    } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid JSON request body.';
        sendJson(res, 400, { error: msg });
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
        const message =
            err instanceof Error ? err.message : 'Could not read details from that link.';
        sendJson(res, 400, { error: message });
    }
}
