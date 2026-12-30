const YOUTUBE_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;
const DRIVE_ID_PATTERN = /^[a-zA-Z0-9_-]{15,}$/;

const YOUTUBE_URL_PATTERNS = [
    /(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/i,
    /(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/i,
    /(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/live\/([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/i,
    /(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/watch\?(?:[^#\s]*&)?v=([a-zA-Z0-9_-]{11})(?:[&#]|$)/i,
    /(?:https?:\/\/)?youtu\.be\/([a-zA-Z0-9_-]{11})(?:[/?#&]|$)/i,
];

const DRIVE_URL_PATTERNS = [
    /(?:https?:\/\/)?(?:drive\.google\.com)\/file\/d\/([a-zA-Z0-9_-]{15,})(?:[/?#&]|$)/i,
    /(?:https?:\/\/)?(?:drive\.google\.com)\/open\?(?:[^#\s]*&)?id=([a-zA-Z0-9_-]{15,})(?:[&#]|$)/i,
    /(?:https?:\/\/)?(?:drive\.google\.com)\/uc\?(?:[^#\s]*&)?id=([a-zA-Z0-9_-]{15,})(?:[&#]|$)/i,
    /(?:https?:\/\/)?(?:drive\.google\.com)\/thumbnail\?(?:[^#\s]*&)?id=([a-zA-Z0-9_-]{15,})(?:[&#]|$)/i,
];

export const extractYouTubeShortId = (raw?: string): string | null => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;

    for (const pattern of YOUTUBE_URL_PATTERNS) {
        const match = trimmed.match(pattern);
        if (match?.[1] && YOUTUBE_ID_PATTERN.test(match[1])) {
            return match[1];
        }
    }

    return null;
};

export const extractGoogleDriveFileId = (raw?: string): string | null => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return null;

    for (const pattern of DRIVE_URL_PATTERNS) {
        const match = trimmed.match(pattern);
        if (match?.[1] && DRIVE_ID_PATTERN.test(match[1])) {
            return match[1];
        }
    }

    return null;
};

export const isYouTubeShortUrl = (raw?: string): boolean => {
    return extractYouTubeShortId(raw) !== null;
};

export const isGoogleDriveVideoUrl = (raw?: string): boolean => {
    return extractGoogleDriveFileId(raw) !== null;
};

export const getYouTubeShortEmbedUrl = (videoId: string, autoplay = true): string => {
    const params = new URLSearchParams({
        rel: '0',
        modestbranding: '1',
        playsinline: '1',
        loop: '1',
        playlist: videoId,
    });
    if (autoplay) {
        params.set('autoplay', '1');
    }
    return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
};

export const getYouTubeShortWatchUrl = (videoId: string): string => {
    return `https://www.youtube.com/shorts/${videoId}`;
};

export const getYouTubeShortThumbnailUrl = (videoId: string): string => {
    return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
};

export const getYouTubeShortFallbackThumbnailUrl = (videoId: string): string => {
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
};

export const getGoogleDriveEmbedUrl = (fileId: string): string => {
    return `https://drive.google.com/file/d/${fileId}/preview`;
};

export const getGoogleDriveViewUrl = (fileId: string): string => {
    return `https://drive.google.com/file/d/${fileId}/view`;
};

export const getGoogleDriveThumbnailUrl = (fileId: string): string => {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w800`;
};

export const isSafeExternalUrl = (raw?: string): boolean => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return false;
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
};

export const getShortFormPreviewLabel = (raw?: string): string => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return 'Untitled Short';
    const ytId = extractYouTubeShortId(trimmed);
    if (ytId) {
        return `YouTube Short · ${ytId}`;
    }
    const driveId = extractGoogleDriveFileId(trimmed);
    if (driveId) {
        return `Google Drive · ${driveId.slice(0, 8)}...`;
    }
    try {
        const parsed = new URL(trimmed);
        const filename = parsed.pathname.split('/').pop();
        return filename || 'Short Form Reel';
    } catch {
        return trimmed.split('/').pop()?.split('?')[0] || 'Short Form Reel';
    }
};
