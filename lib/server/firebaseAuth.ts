import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ADMIN_EMAIL = 'aniketrajcargal123@gmail.com';
const GOOGLE_CERTS_URL =
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

function resolveFirebaseProjectId(): string {
    const envId = (process.env.FIREBASE_PROJECT_ID || '').trim();
    if (envId) return envId;

    const candidatePaths = [
        path.resolve(process.cwd(), 'firebase-applet-config.json'),
        path.resolve(__dirname, '../../firebase-applet-config.json'),
        path.resolve(__dirname, 'firebase-applet-config.json'),
    ];

    for (const filePath of candidatePaths) {
        try {
            if (!fs.existsSync(filePath)) continue;
            const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            if (typeof raw.projectId === 'string' && raw.projectId.trim()) {
                return raw.projectId.trim();
            }
        } catch {
            // Try next path
        }
    }
    return '';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();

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

export interface VerifiedFirebaseToken {
    aud: string;
    iss: string;
    sub: string;
    exp: number;
    iat: number;
    email?: string;
    email_verified?: boolean;
}

export class AuthVerificationError extends Error {
    status: number;
    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

export async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseToken> {
    if (!FIREBASE_PROJECT_ID) {
        throw new AuthVerificationError(500, 'Firebase project ID is not configured.');
    }
    const parts = token.split('.');
    if (parts.length !== 3) {
        throw new AuthVerificationError(401, 'Malformed token.');
    }
    const [headerB64, payloadB64, signatureB64] = parts;
    const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
    if (header.alg !== 'RS256' || !header.kid) {
        throw new AuthVerificationError(401, 'Unsupported token algorithm.');
    }

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) {
        throw new AuthVerificationError(401, 'Unknown token signing key.');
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
        throw new AuthVerificationError(401, 'Invalid token signature.');
    }

    const payload = decodeBase64UrlJson<VerifiedFirebaseToken>(payloadB64);
    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;

    if (payload.aud !== FIREBASE_PROJECT_ID) {
        throw new AuthVerificationError(401, 'Invalid token audience.');
    }
    if (payload.iss !== expectedIssuer) {
        throw new AuthVerificationError(401, 'Invalid token issuer.');
    }
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
        throw new AuthVerificationError(401, 'Invalid token subject.');
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
        throw new AuthVerificationError(401, 'Token expired.');
    }
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
        throw new AuthVerificationError(401, 'Token issued in the future.');
    }
    return payload;
}

export async function verifyAdminBearerHeader(
    authHeaderInput: string | string[] | undefined
): Promise<VerifiedFirebaseToken> {
    const authHeader = Array.isArray(authHeaderInput)
        ? authHeaderInput[0] || ''
        : authHeaderInput || '';
    if (!authHeader.startsWith('Bearer ')) {
        throw new AuthVerificationError(401, 'Authentication required.');
    }
    const token = authHeader.slice(7).trim();
    if (!token || token.length > 8192) {
        throw new AuthVerificationError(401, 'Invalid authorization token.');
    }
    let claims: VerifiedFirebaseToken;
    try {
        claims = await verifyFirebaseIdToken(token);
    } catch (err) {
        if (err instanceof AuthVerificationError) throw err;
        throw new AuthVerificationError(401, 'Invalid or expired session. Please sign in again.');
    }
    if (claims.email !== ADMIN_EMAIL || claims.email_verified !== true) {
        throw new AuthVerificationError(403, 'Admin access required.');
    }
    return claims;
}
