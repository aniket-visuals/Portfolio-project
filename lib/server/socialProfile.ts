import {
    formatCompactCount,
    getMetaContent,
    getPageTitle,
    normalizeAndValidateSocialUrl,
    safeFetchSocial,
    sanitizeHttpsImageUrl,
} from './network';

export interface ExtractedProfile {
    name: string;
    stat: string;
    img: string;
    profileUrl: string;
    platform: string;
    partial: boolean;
    note: string;
}

function normalizeStatText(raw: string): string {
    const cleaned = raw.replace(/\s+/g, ' ').trim();
    if (!cleaned) return '';
    const match = cleaned.match(
        /^([\d,.]+)\s*([KMBkmb])?\s*(subscribers?|followers?|connections?|fans?)$/i
    );
    if (!match) return cleaned.slice(0, 60);
    const num = match[1];
    const suffix = match[2] ? match[2].toUpperCase() : '';
    const unitRaw = match[3].toLowerCase();
    let unit = 'Followers';
    if (unitRaw.startsWith('subscriber')) unit = 'Subscribers';
    else if (unitRaw.startsWith('connection')) unit = 'Connections';
    else if (unitRaw.startsWith('fan')) unit = 'Fans';
    return `${num}${suffix} ${unit}`;
}

function extractStatFromText(text: string): string {
    if (!text) return '';
    const match = text.match(
        /([\d,.]+\s*[KMBkmb]?)\s+(subscribers?|followers?|connections?)/i
    );
    if (!match) return '';
    return normalizeStatText(`${match[1]} ${match[2]}`);
}

function detectPlatform(hostname: string): string {
    const h = hostname.toLowerCase();
    if (h.includes('youtube.com') || h === 'youtu.be') return 'YouTube';
    if (h.includes('instagram.com')) return 'Instagram';
    if (h.includes('x.com') || h.includes('twitter.com')) return 'X';
    if (h.includes('tiktok.com')) return 'TikTok';
    if (h.includes('linkedin.com')) return 'LinkedIn';
    if (h.includes('twitch.tv')) return 'Twitch';
    if (h.includes('threads.net') || h.includes('threads.com')) return 'Threads';
    if (h.includes('kick.com')) return 'Kick';
    if (h.includes('github.com')) return 'GitHub';
    if (h.includes('behance.net')) return 'Behance';
    if (h.includes('facebook.com')) return 'Facebook';
    return 'Social';
}

function extractHandleFromUrl(url: URL, platform: string): string {
    const segments = url.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);
    if (segments.length === 0) return '';
    if (platform === 'YouTube') {
        if (segments[0].startsWith('@')) return segments[0].slice(1);
        if (['c', 'user', 'channel'].includes(segments[0].toLowerCase()) && segments[1]) {
            return segments[1];
        }
        return segments[0];
    }
    if (platform === 'LinkedIn') {
        if (['in', 'company'].includes(segments[0].toLowerCase()) && segments[1]) {
            return segments[1];
        }
    }
    return segments[0].replace(/^@/, '');
}

function humanizeHandle(handle: string): string {
    if (!handle) return '';
    return handle
        .replace(/^@/, '')
        .replace(/[._-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
        .slice(0, 80);
}

async function extractYouTubeProfile(url: URL): Promise<ExtractedProfile> {
    let channelUrl = url;
    let fallbackName = '';

    const isVideoLink =
        url.hostname === 'youtu.be' ||
        url.pathname.startsWith('/watch') ||
        url.pathname.startsWith('/shorts/');
    if (isVideoLink) {
        try {
            const oembedUrl = new URL(
                `https://www.youtube.com/oembed?url=${encodeURIComponent(url.toString())}&format=json`
            );
            const oembedResp = await safeFetchSocial(oembedUrl);
            if (oembedResp.status === 200) {
                const json = JSON.parse(oembedResp.body) as {
                    author_name?: string;
                    author_url?: string;
                };
                if (json.author_name) fallbackName = json.author_name.trim();
                if (json.author_url) {
                    channelUrl = normalizeAndValidateSocialUrl(json.author_url);
                }
            }
        } catch {
            // Continue with original URL
        }
    }

    const res = await safeFetchSocial(channelUrl, {
        Cookie: 'SOCS=CAI; CONSENT=YES+cb',
    });
    const html = res.body;

    let name =
        getMetaContent(html, 'og:title') ||
        getMetaContent(html, 'name') ||
        getPageTitle(html) ||
        fallbackName;
    name = name.replace(/\s*-\s*YouTube$/i, '').trim();

    let img = getMetaContent(html, 'og:image');
    let stat = '';

    const initialDataMatch = html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
    const jsonBlob = initialDataMatch ? initialDataMatch[1] : html;

    const classicSubMatch = jsonBlob.match(
        /"subscriberCountText"\s*:\s*\{[^}]*?"simpleText"\s*:\s*"([^"]+)"/
    );
    if (classicSubMatch?.[1]) {
        stat = normalizeStatText(classicSubMatch[1]);
    }

    if (!stat) {
        const modernSubMatch = jsonBlob.match(
            /"content"\s*:\s*"([\d.,]+\s*[KMBkmb]?\s+subscribers?)"/i
        );
        if (modernSubMatch?.[1]) {
            stat = normalizeStatText(modernSubMatch[1]);
        }
    }

    if (!stat) {
        const ariaSubMatch = jsonBlob.match(
            /"label"\s*:\s*"([\d.,]+\s*[KMBkmb]?\s+subscribers?)"/i
        );
        if (ariaSubMatch?.[1]) {
            stat = normalizeStatText(ariaSubMatch[1]);
        }
    }

    const channelTitleMatch = jsonBlob.match(
        /"channelMetadataRenderer"\s*:\s*\{\s*"title"\s*:\s*"([^"]+)"/
    );
    if (channelTitleMatch?.[1]) {
        try {
            name = JSON.parse(`"${channelTitleMatch[1]}"`).trim();
        } catch {
            name = channelTitleMatch[1].trim();
        }
    }

    if (!img) {
        const avatarMatch = jsonBlob.match(
            /"avatar"\s*:\s*\{\s*"thumbnails"\s*:\s*\[\s*\{\s*"url"\s*:\s*"(https:\/\/yt3\.[^"]+)"/
        );
        if (avatarMatch?.[1]) {
            img = avatarMatch[1];
        }
    }

    if (!name) {
        name = humanizeHandle(extractHandleFromUrl(channelUrl, 'YouTube'));
    }

    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('subscriber count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: channelUrl.toString(),
        platform: 'YouTube',
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? 'Fetched channel name, avatar, and subscriber count from YouTube.'
                : `Fetched from YouTube. You can fill in the ${missing.join(' and ')} manually.`,
    };
}

async function extractInstagramProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'Instagram');
    const canonicalUrl = handle
        ? normalizeAndValidateSocialUrl(`https://www.instagram.com/${handle}/`)
        : url;

    let name = '';
    let stat = '';
    let img = '';

    const strategies: Record<string, string>[] = [
        {
            'User-Agent':
                'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
        },
        {
            'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
    ];

    for (const headers of strategies) {
        try {
            const res = await safeFetchSocial(canonicalUrl, headers);
            const html = res.body;
            const ogTitle = getMetaContent(html, 'og:title') || getPageTitle(html);
            const ogDesc =
                getMetaContent(html, 'og:description') || getMetaContent(html, 'description');
            const ogImage = getMetaContent(html, 'og:image');

            if (!name && ogTitle && !/^instagram$/i.test(ogTitle)) {
                const cleaned = ogTitle
                    .replace(/\(@[^)]+\).*$/i, '')
                    .replace(/[•|·-]\s*Instagram.*$/i, '')
                    .trim();
                if (cleaned && !/^login/i.test(cleaned)) {
                    name = cleaned;
                }
            }
            if (!stat && ogDesc) {
                stat = extractStatFromText(ogDesc);
            }
            if (!img && ogImage) {
                img = ogImage;
            }
            if (name && stat && img) break;
        } catch {
            // Try next strategy
        }
    }

    if (!name) {
        name = humanizeHandle(handle);
    }
    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('follower count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: canonicalUrl.toString(),
        platform: 'Instagram',
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? 'Fetched profile name, avatar, and followers from Instagram.'
                : `Instagram limited public access for ${missing.join(' and ')} — you can edit those fields right below.`,
    };
}

async function extractTikTokProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'TikTok');
    const canonicalUrl = handle
        ? normalizeAndValidateSocialUrl(`https://www.tiktok.com/@${handle}`)
        : url;

    const res = await safeFetchSocial(canonicalUrl);
    const html = res.body;

    let name = '';
    let stat = '';
    let img = '';

    const universalMatch = html.match(
        /<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/i
    );
    if (universalMatch?.[1]) {
        try {
            const parsed = JSON.parse(universalMatch[1]);
            const userInfo = parsed?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo;
            if (userInfo?.user?.nickname) {
                name = String(userInfo.user.nickname).trim();
            }
            const avatar =
                userInfo?.user?.avatarMedium ||
                userInfo?.user?.avatarLarger ||
                userInfo?.user?.avatarThumb;
            if (avatar) {
                img = String(avatar);
            }
            const followerCount = Number(userInfo?.stats?.followerCount);
            if (Number.isFinite(followerCount) && followerCount > 0) {
                stat = `${formatCompactCount(followerCount)} Followers`;
            }
        } catch {
            // Fall through to OG tags
        }
    }

    if (!name) {
        const ogTitle = getMetaContent(html, 'og:title') || getPageTitle(html);
        name = ogTitle
            .replace(/\(@[^)]+\).*$/i, '')
            .replace(/\|\s*TikTok$/i, '')
            .trim();
    }
    if (!stat) {
        const desc =
            getMetaContent(html, 'og:description') || getMetaContent(html, 'description');
        stat = extractStatFromText(desc);
    }
    if (!img) {
        img = getMetaContent(html, 'og:image');
    }
    if (!name) {
        name = humanizeHandle(handle);
    }

    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('follower count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: canonicalUrl.toString(),
        platform: 'TikTok',
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? 'Fetched profile name, avatar, and followers from TikTok.'
                : `Fetched from TikTok. Fill in the ${missing.join(' and ')} manually if needed.`,
    };
}

async function extractGitHubProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'GitHub');
    let name = '';
    let stat = '';
    let img = '';

    if (handle && /^[a-zA-Z0-9-]+$/.test(handle)) {
        const apiUrl = normalizeAndValidateSocialUrl(
            `https://api.github.com/users/${handle}`
        );
        const res = await safeFetchSocial(apiUrl, {
            Accept: 'application/vnd.github+json',
        });
        if (res.status === 200) {
            const json = JSON.parse(res.body) as {
                name?: string;
                login?: string;
                avatar_url?: string;
                followers?: number;
            };
            name = (json.name || json.login || '').trim();
            img = json.avatar_url || '';
            if (typeof json.followers === 'number') {
                stat = `${formatCompactCount(json.followers)} Followers`;
            }
        }
    }

    if (!name) name = humanizeHandle(handle);
    const cleanImg = sanitizeHttpsImageUrl(img);

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: url.toString(),
        platform: 'GitHub',
        partial: !stat || !cleanImg,
        note:
            stat && cleanImg
                ? 'Fetched profile name, avatar, and followers from GitHub.'
                : 'Fetched partial GitHub profile details — edit any missing fields below.',
    };
}

async function extractKickProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'Kick');
    let name = '';
    let stat = '';
    let img = '';

    if (handle && /^[a-zA-Z0-9_-]+$/.test(handle)) {
        try {
            const apiUrl = normalizeAndValidateSocialUrl(
                `https://kick.com/api/v2/channels/${handle}`
            );
            const res = await safeFetchSocial(apiUrl, { Accept: 'application/json' });
            if (res.status === 200) {
                const json = JSON.parse(res.body) as {
                    user?: { username?: string; profile_pic?: string };
                    followers_count?: number;
                };
                name = json.user?.username || '';
                img = json.user?.profile_pic || '';
                if (typeof json.followers_count === 'number') {
                    stat = `${formatCompactCount(json.followers_count)} Followers`;
                }
            }
        } catch {
            // Fall back to handle
        }
    }

    if (!name) name = humanizeHandle(handle);
    const cleanImg = sanitizeHttpsImageUrl(img);

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: url.toString(),
        platform: 'Kick',
        partial: !stat || !cleanImg,
        note:
            stat && cleanImg
                ? 'Fetched channel name, avatar, and followers from Kick.'
                : 'Kick limited public metadata — edit any missing fields below.',
    };
}

async function extractXProfile(url: URL): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, 'X');
    const canonicalUrl = handle
        ? normalizeAndValidateSocialUrl(`https://x.com/${handle}`)
        : url;

    let name = '';
    let stat = '';
    let img = '';

    if (handle && /^[a-zA-Z0-9_]+$/.test(handle)) {
        try {
            const oembedUrl = normalizeAndValidateSocialUrl(
                `https://publish.twitter.com/oembed?url=${encodeURIComponent(
                    `https://twitter.com/${handle}`
                )}`
            );
            const oembedRes = await safeFetchSocial(oembedUrl, { Accept: 'application/json' });
            if (oembedRes.status === 200) {
                const json = JSON.parse(oembedRes.body) as { author_name?: string };
                if (json.author_name) {
                    name = json.author_name.trim();
                }
            }
        } catch {
            // Continue
        }
    }

    try {
        const res = await safeFetchSocial(canonicalUrl);
        const html = res.body;
        const ogTitle = getMetaContent(html, 'og:title');
        const ogDesc =
            getMetaContent(html, 'og:description') || getMetaContent(html, 'description');
        const ogImg = getMetaContent(html, 'og:image');

        if (!name && ogTitle && !/^x$/i.test(ogTitle)) {
            const cleaned = ogTitle
                .replace(/\(@[^)]+\).*$/i, '')
                .replace(/\s*\/\s*X$/i, '')
                .trim();
            if (cleaned) name = cleaned;
        }
        if (!stat && ogDesc) {
            stat = extractStatFromText(ogDesc);
        }
        if (!img && ogImg && !ogImg.includes('twitter_logo')) {
            img = ogImg;
        }
    } catch {
        // Ignore
    }

    if (!name) name = humanizeHandle(handle);
    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('follower count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: canonicalUrl.toString(),
        platform: 'X',
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? 'Fetched profile details from X.'
                : `X restricts public scraping for ${missing.join(' and ')} — client added with profile link so you can quickly fill them in.`,
    };
}

async function extractGenericSocialProfile(
    url: URL,
    platform: string
): Promise<ExtractedProfile> {
    const handle = extractHandleFromUrl(url, platform);
    let name = '';
    let stat = '';
    let img = '';

    try {
        const res = await safeFetchSocial(url);
        const html = res.body;
        const ogTitle = getMetaContent(html, 'og:title') || getPageTitle(html);
        const ogDesc =
            getMetaContent(html, 'og:description') || getMetaContent(html, 'description');
        const ogImage = getMetaContent(html, 'og:image');

        if (ogTitle) {
            name = ogTitle
                .replace(/\s*[|•·-]\s*(LinkedIn|Twitch|Threads|Facebook|Behance).*$/i, '')
                .replace(/\(@[^)]+\).*$/i, '')
                .replace(/\s+on\s+(Threads|Behance|Instagram|Twitch).*$/i, '')
                .trim();
        }
        if (ogDesc) {
            stat = extractStatFromText(ogDesc);
        }
        if (ogImage) {
            img = ogImage;
        }
    } catch {
        // Gracefully fall back to handle
    }

    if (!name || /^(sign in|log in|join)/i.test(name)) {
        name = humanizeHandle(handle);
    }

    const cleanImg = sanitizeHttpsImageUrl(img);
    const missing: string[] = [];
    if (!stat) missing.push('follower count');
    if (!cleanImg) missing.push('avatar');

    return {
        name: name.slice(0, 80),
        stat: stat.slice(0, 60),
        img: cleanImg,
        profileUrl: url.toString(),
        platform,
        partial: missing.length > 0,
        note:
            missing.length === 0
                ? `Fetched profile details from ${platform}.`
                : `${platform} limited public access for ${missing.join(' and ')} — you can edit those fields right below.`,
    };
}

export async function fetchSocialProfile(rawUrl: string): Promise<ExtractedProfile> {
    const url = normalizeAndValidateSocialUrl(rawUrl);
    const platform = detectPlatform(url.hostname);

    switch (platform) {
        case 'YouTube':
            return extractYouTubeProfile(url);
        case 'Instagram':
            return extractInstagramProfile(url);
        case 'TikTok':
            return extractTikTokProfile(url);
        case 'GitHub':
            return extractGitHubProfile(url);
        case 'Kick':
            return extractKickProfile(url);
        case 'X':
            return extractXProfile(url);
        default:
            return extractGenericSocialProfile(url, platform);
    }
}
