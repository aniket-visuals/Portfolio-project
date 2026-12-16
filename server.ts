import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response, NextFunction } from 'express';
import {
    AuthVerificationError,
    verifyAdminBearerHeader,
} from './lib/server/firebaseAuth';
import { fetchSocialProfile } from './lib/server/socialProfile';
import {
    YOUTUBE_VIDEO_ID_RE,
    fetchYouTubeVideoMetaBatch,
} from './lib/server/youtubeMeta';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function requireVerifiedAdmin(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        await verifyAdminBearerHeader(req.headers.authorization);
        next();
    } catch (err) {
        if (err instanceof AuthVerificationError) {
            res.status(err.status).json({ error: err.message });
            return;
        }
        res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
    }
}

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

        const { items, allComplete } = await fetchYouTubeVideoMetaBatch(uniqueIds);
        res.setHeader(
            'Cache-Control',
            allComplete ? 'public, max-age=300' : 'no-store'
        );
        res.json({ items });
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
