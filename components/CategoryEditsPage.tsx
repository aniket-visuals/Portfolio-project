import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Play, Search, X, Film } from 'lucide-react';
import { usePortfolioData, VideoItem } from '../hooks/usePortfolioData';
import { useAnalyticsTracker } from '../hooks/useAnalyticsTracker';
import { useYouTubeVideoMeta, YouTubeVideoMeta } from '../hooks/useYouTubeVideoMeta';
import {
    extractYouTubeShortId,
    extractGoogleDriveFileId,
    getYouTubeShortEmbedUrl,
    getYouTubeShortThumbnailUrl,
    getYouTubeShortFallbackThumbnailUrl,
    getGoogleDriveEmbedUrl,
    getGoogleDriveThumbnailUrl,
} from '../lib/shortFormVideo';
import Footer from './Footer';

export type EditGalleryCategory = 'saas' | 'longform' | 'podcast' | 'shortform';

interface CategoryEditsPageProps {
    category: EditGalleryCategory;
}

const CATEGORY_CONFIG: Record<
    EditGalleryCategory,
    {
        title: string;
        kicker: string;
        description: string;
        route: string;
        showDetailsLink: boolean;
    }
> = {
    saas: {
        title: 'SaaS Explainer Videos',
        kicker: 'Product Launch & Motion',
        description:
            'High-converting product launches, UI motion explainers, and software storytelling crafted for modern SaaS teams.',
        route: '/edits/saas-explainer',
        showDetailsLink: true,
    },
    longform: {
        title: 'Long Form Content',
        kicker: 'YouTube & Documentary',
        description:
            'Retention-engineered YouTube essays, business breakdowns, and narrative podcast edits built to keep viewers watching.',
        route: '/edits/long-form',
        showDetailsLink: true,
    },
    podcast: {
        title: 'Podcast Edits',
        kicker: 'Multi-Cam & Visual Podcasts',
        description:
            'Polished video podcast episodes, dynamic intros, and engaging visual storytelling built for audience retention.',
        route: '/edits/podcast',
        showDetailsLink: true,
    },
    shortform: {
        title: 'Short Form Content',
        kicker: 'Reels, Shorts & Vertical',
        description:
            'Fast-paced vertical edits engineered for instant hook retention across Instagram Reels, YouTube Shorts, and TikTok.',
        route: '/edits/short-form',
        showDetailsLink: false,
    },
};

const isSafeYouTubeUrl = (raw?: string): boolean => {
    if (!raw) return false;
    try {
        const parsed = new URL(raw);
        return (
            parsed.protocol === 'https:' &&
            (parsed.hostname === 'www.youtube.com' || parsed.hostname === 'youtube.com')
        );
    } catch {
        return false;
    }
};

const isSafeAvatarUrl = (raw?: string): boolean => {
    if (!raw) return false;
    try {
        const parsed = new URL(raw);
        return parsed.protocol === 'https:';
    } catch {
        return false;
    }
};

const getChannelInitials = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'YT';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const YouTubeGalleryCard: React.FC<{
    item: VideoItem;
    index: number;
    showDetailsLink: boolean;
    showChannelStats: boolean;
    ytMeta?: YouTubeVideoMeta;
    ytMetaLoading: boolean;
}> = ({ item, index, showDetailsLink, showChannelStats, ytMeta, ytMetaLoading }) => {
    const [isPlaying, setIsPlaying] = useState(false);
    const [avatarFailed, setAvatarFailed] = useState(false);
    const hasProjectLink =
        showDetailsLink &&
        item.projectUrl &&
        item.projectUrl.trim() !== '' &&
        item.projectUrl.trim() !== '#';
    const channelName = ytMeta?.channelName || '';
    const viewsText = ytMeta?.viewsFormatted || '';
    const hasChannelUrl = isSafeYouTubeUrl(ytMeta?.channelUrl);
    const showAvatarImg = isSafeAvatarUrl(ytMeta?.channelAvatar) && !avatarFailed;

    const channelLogo = (
        <span className="w-7 h-7 rounded-full overflow-hidden bg-[#141418] border border-white/[0.12] flex items-center justify-center shrink-0">
            {showAvatarImg && ytMeta?.channelAvatar ? (
                <img
                    src={ytMeta.channelAvatar}
                    alt={channelName ? `${channelName} logo` : 'Channel logo'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                />
            ) : (
                <span className="text-[10px] font-semibold text-[#fcb632]">
                    {getChannelInitials(channelName)}
                </span>
            )}
        </span>
    );

    return (
        <article className="group flex flex-col bg-[#0B0B0D] border border-white/[0.08] hover:border-[#fcb632]/40 rounded-2xl p-2.5 sm:p-3 transition-colors duration-200 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <div className="relative aspect-video rounded-xl overflow-hidden border border-white/[0.06] bg-black">
                {!isPlaying ? (
                    <button
                        type="button"
                        onClick={() => setIsPlaying(true)}
                        aria-label={`Play ${showChannelStats ? channelName || 'video' : item.title || 'video'}`}
                        className="absolute inset-0 w-full h-full cursor-pointer group/play text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                    >
                        {item.videoId ? (
                            <img
                                src={`https://i.ytimg.com/vi/${item.videoId}/maxresdefault.jpg`}
                                alt={showChannelStats ? channelName || 'Portfolio video' : item.title || 'Portfolio video'}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-500 group-hover/play:scale-[1.03]"
                                onError={(e) => {
                                    (e.target as HTMLImageElement).src = `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
                                }}
                            />
                        ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#111114] text-zinc-500">
                                <Film className="w-6 h-6 text-zinc-600" />
                                <span className="text-xs">Video preview unavailable</span>
                            </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent flex items-center justify-center transition-colors group-hover/play:via-black/15">
                            <div className="w-16 h-12 bg-black/80 rounded-xl flex items-center justify-center backdrop-blur-sm border border-white/10 transition-all duration-200 group-hover/play:bg-[#fcb632] group-hover/play:scale-105">
                                <Play className="w-5 h-5 text-white group-hover/play:text-black fill-current ml-0.5 transition-colors" />
                            </div>
                        </div>
                    </button>
                ) : (
                    <iframe
                        className="w-full h-full absolute inset-0"
                        src={`https://www.youtube.com/embed/${item.videoId}?autoplay=1&rel=0&modestbranding=1`}
                        title={showChannelStats ? channelName || `Video ${index + 1}` : item.title || `Video ${index + 1}`}
                        frameBorder="0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                    />
                )}
            </div>

            {showChannelStats ? (
                ytMetaLoading && !channelName && !viewsText ? (
                    <div className="flex items-center justify-between gap-4 pt-3 pb-0.5 px-1">
                        <div className="flex items-center gap-2.5">
                            <span className="w-7 h-7 rounded-full bg-white/[0.06] animate-pulse shrink-0" />
                            <span className="h-3.5 w-32 rounded bg-white/[0.06] animate-pulse" />
                        </div>
                        <span className="h-3.5 w-20 rounded bg-white/[0.05] animate-pulse" />
                    </div>
                ) : (channelName || viewsText) ? (
                    <div className="flex items-center justify-between gap-4 pt-3 pb-0.5 px-1">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-xs font-mono tabular-nums text-[#fcb632] shrink-0">
                                {String(index + 1).padStart(2, '0')}
                            </span>
                            {channelName && (
                                hasChannelUrl && ytMeta?.channelUrl ? (
                                    <a
                                        href={ytMeta.channelUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="group/channel inline-flex items-center gap-2.5 min-w-0"
                                    >
                                        {channelLogo}
                                        <span className="text-white group-hover/channel:text-[#fcb632] transition-colors font-semibold text-sm md:text-base truncate">
                                            {channelName}
                                        </span>
                                    </a>
                                ) : (
                                    <span className="inline-flex items-center gap-2.5 min-w-0">
                                        {channelLogo}
                                        <span className="text-white font-semibold text-sm md:text-base truncate">
                                            {channelName}
                                        </span>
                                    </span>
                                )
                            )}
                        </div>
                        {viewsText && (
                            <span className="text-zinc-400 text-xs md:text-sm font-mono tabular-nums whitespace-nowrap shrink-0">
                                {viewsText}
                            </span>
                        )}
                    </div>
                ) : null
            ) : (
                <div className="flex items-start justify-between gap-4 pt-3 pb-0.5 px-1">
                    <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-mono tabular-nums text-[#fcb632]">
                                {String(index + 1).padStart(2, '0')}
                            </span>
                            <h3 className="text-white font-semibold text-sm md:text-base truncate">
                                {item.title || 'Untitled Edit'}
                            </h3>
                        </div>
                        {item.description && (
                            <p className="text-zinc-400 text-xs md:text-sm line-clamp-2">
                                {item.description}
                            </p>
                        )}
                    </div>

                    {hasProjectLink && (
                        <a
                            href={item.projectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-[#fcb632] transition-colors text-xs md:text-sm font-medium whitespace-nowrap shrink-0 mt-0.5"
                        >
                            <span>Project Details</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                    )}
                </div>
            )}
        </article>
    );
};

const ShortFormGalleryCard: React.FC<{ videoUrl: string; index: number }> = ({
    videoUrl,
    index,
}) => {
    const [isPlaying, setIsPlaying] = useState(false);
    const [thumbUrl, setThumbUrl] = useState('');
    const [thumbError, setThumbError] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const youtubeId = extractYouTubeShortId(videoUrl);
    const driveId = !youtubeId ? extractGoogleDriveFileId(videoUrl) : null;

    useEffect(() => {
        setIsPlaying(false);
        setThumbError(false);
        if (youtubeId) {
            setThumbUrl(getYouTubeShortThumbnailUrl(youtubeId));
        } else if (driveId) {
            setThumbUrl(getGoogleDriveThumbnailUrl(driveId));
        } else {
            setThumbUrl('');
        }
    }, [youtubeId, driveId, videoUrl]);

    const togglePlay = () => {
        if (!videoRef.current) return;
        if (videoRef.current.paused) {
            videoRef.current.play().catch(() => {});
        } else {
            videoRef.current.pause();
        }
    };

    if (youtubeId) {
        return (
            <article className="flex flex-col bg-[#0B0B0D] border border-white/[0.08] hover:border-[#fcb632]/40 rounded-2xl p-2 transition-colors duration-200 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
                <div className="group relative aspect-[9/16] rounded-xl overflow-hidden border border-white/[0.06] bg-black">
                    {!isPlaying ? (
                        <button
                            type="button"
                            onClick={() => setIsPlaying(true)}
                            aria-label={`Play YouTube Short ${index + 1}`}
                            className="absolute inset-0 w-full h-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                        >
                            <img
                                src={thumbUrl || getYouTubeShortFallbackThumbnailUrl(youtubeId)}
                                alt={`Short Form Edit ${index + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                onError={() => {
                                    const fallback = getYouTubeShortFallbackThumbnailUrl(youtubeId);
                                    if (thumbUrl !== fallback) {
                                        setThumbUrl(fallback);
                                    }
                                }}
                                onLoad={(e) => {
                                    const fallback = getYouTubeShortFallbackThumbnailUrl(youtubeId);
                                    if (e.currentTarget.naturalWidth <= 120 && thumbUrl !== fallback) {
                                        setThumbUrl(fallback);
                                    }
                                }}
                            />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/40 transition-colors duration-200 group-hover:bg-black/25">
                                <div className="w-12 h-12 bg-[#fcb632] rounded-full flex items-center justify-center pl-0.5 shadow-[0_0_28px_rgba(252,182,50,0.4)] transform group-hover:scale-105 transition-transform duration-200">
                                    <Play className="w-5 h-5 text-black fill-current" />
                                </div>
                            </div>
                        </button>
                    ) : (
                        <iframe
                            src={getYouTubeShortEmbedUrl(youtubeId, true)}
                            title={`Short Form Edit ${index + 1}`}
                            className="w-full h-full absolute inset-0 border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                        />
                    )}
                </div>
                <div className="flex items-center justify-between pt-2.5 pb-0.5 px-1 text-xs text-zinc-500">
                    <span className="font-mono tabular-nums text-[#fcb632]">
                        {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>YouTube Short</span>
                </div>
            </article>
        );
    }

    if (driveId) {
        return (
            <article className="flex flex-col bg-[#0B0B0D] border border-white/[0.08] hover:border-[#fcb632]/40 rounded-2xl p-2 transition-colors duration-200 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
                <div className="group relative aspect-[9/16] rounded-xl overflow-hidden border border-white/[0.06] bg-black">
                    {!isPlaying ? (
                        <button
                            type="button"
                            onClick={() => setIsPlaying(true)}
                            aria-label={`Play Google Drive Short ${index + 1}`}
                            className="absolute inset-0 w-full h-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                        >
                            {!thumbError && thumbUrl ? (
                                <img
                                    src={thumbUrl}
                                    alt={`Short Form Edit ${index + 1}`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                    onError={() => setThumbError(true)}
                                />
                            ) : (
                                <div className="w-full h-full bg-[#111114]" />
                            )}
                            <div className="absolute inset-0 flex items-center justify-center bg-black/40 transition-colors duration-200 group-hover:bg-black/25">
                                <div className="w-12 h-12 bg-[#fcb632] rounded-full flex items-center justify-center pl-0.5 shadow-[0_0_28px_rgba(252,182,50,0.4)] transform group-hover:scale-105 transition-transform duration-200">
                                    <Play className="w-5 h-5 text-black fill-current" />
                                </div>
                            </div>
                        </button>
                    ) : (
                        <iframe
                            src={getGoogleDriveEmbedUrl(driveId)}
                            title={`Short Form Edit ${index + 1}`}
                            className="w-full h-full absolute inset-0 border-0"
                            allow="autoplay; fullscreen"
                            allowFullScreen
                        />
                    )}
                </div>
                <div className="flex items-center justify-between pt-2.5 pb-0.5 px-1 text-xs text-zinc-500">
                    <span className="font-mono tabular-nums text-[#fcb632]">
                        {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>Google Drive</span>
                </div>
            </article>
        );
    }

    return (
        <article className="flex flex-col bg-[#0B0B0D] border border-white/[0.08] hover:border-[#fcb632]/40 rounded-2xl p-2 transition-colors duration-200 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <div className="group relative aspect-[9/16] rounded-xl overflow-hidden border border-white/[0.06] bg-black">
                <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    src={videoUrl}
                    title={`Short Form Edit ${index + 1}`}
                    controls
                    playsInline
                    loop
                    poster={videoUrl.replace(/\.[^.]+$/, '.jpg')}
                    disablePictureInPicture
                    controlsList="nodownload noplaybackrate"
                    onPlay={() => setIsPlaying(true)}
                    onPause={() => setIsPlaying(false)}
                />
                <div
                    className="absolute inset-x-0 top-0 h-[75%] cursor-pointer z-10"
                    onClick={togglePlay}
                />
                {!isPlaying && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 pointer-events-none transition-opacity duration-200 z-20">
                        <div className="w-12 h-12 bg-[#fcb632] rounded-full flex items-center justify-center pl-0.5 shadow-[0_0_28px_rgba(252,182,50,0.4)] transform group-hover:scale-105 transition-transform duration-200">
                            <Play className="w-5 h-5 text-black fill-current" />
                        </div>
                    </div>
                )}
            </div>
            <div className="flex items-center justify-between pt-2.5 pb-0.5 px-1 text-xs text-zinc-500">
                <span className="font-mono tabular-nums text-[#fcb632]">
                    {String(index + 1).padStart(2, '0')}
                </span>
                <span>Vertical Reel</span>
            </div>
        </article>
    );
};

const CategoryEditsPage: React.FC<CategoryEditsPageProps> = ({ category }) => {
    useAnalyticsTracker();

    const { data, loading } = usePortfolioData();
    const [searchQuery, setSearchQuery] = useState('');
    const [viewMode, setViewMode] = useState<'more' | 'all'>('more');

    const config = CATEGORY_CONFIG[category];

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        setSearchQuery('');
    }, [category]);

    const videoItems: VideoItem[] = useMemo(() => {
        if (category === 'saas') return data.saas || [];
        if (category === 'longform') return data.longform || [];
        if (category === 'podcast') return data.podcast || [];
        return [];
    }, [category, data]);

    const shortItems: string[] = useMemo(() => {
        if (category === 'shortform') return data.shortform || [];
        return [];
    }, [category, data]);

    const totalCount =
        category === 'shortform' ? shortItems.length : videoItems.length;
    const extraCount = Math.max(totalCount - 4, 0);

    // If there are more than 4 videos, allow toggling between "More Edits (5+)" and "All Edits"
    // If there are <= 4 videos, show all videos cleanly so the gallery is never empty.
    const effectiveMode = extraCount > 0 ? viewMode : 'all';

    const showChannelStats = category === 'longform' || category === 'podcast';
    const ytIdsToFetch = useMemo(
        () => (showChannelStats ? videoItems.map((v) => v.videoId) : []),
        [showChannelStats, videoItems]
    );
    const { metaMap: ytMetaMap, loading: ytMetaLoading } = useYouTubeVideoMeta(
        ytIdsToFetch,
        showChannelStats ? videoItems : undefined
    );

    const filteredYouTube = useMemo(() => {
        if (category === 'shortform') return [];
        const indexed = videoItems.map((item, idx) => ({ item, idx }));
        const scoped =
            effectiveMode === 'more' ? indexed.slice(4) : indexed;
        const q = searchQuery.trim().toLowerCase();
        if (!q) return scoped;
        return scoped.filter(({ item }) => {
            const channel = ytMetaMap[item.videoId]?.channelName?.toLowerCase() || '';
            return (
                channel.includes(q) ||
                item.title.toLowerCase().includes(q) ||
                item.description.toLowerCase().includes(q)
            );
        });
    }, [category, videoItems, effectiveMode, searchQuery, ytMetaMap]);

    const visibleShorts = useMemo(() => {
        if (category !== 'shortform') return [];
        const indexed = shortItems.map((url, idx) => ({ url, idx }));
        return effectiveMode === 'more' ? indexed.slice(4) : indexed;
    }, [category, shortItems, effectiveMode]);

    return (
        <div className="min-h-screen bg-[#050505] text-white font-['Plus_Jakarta_Sans'] flex flex-col">
            {/* Clean 3-Zone Top Bar */}
            <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#050505]/90 backdrop-blur-md">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
                    {/* Zone 1: Brand / Back to Home */}
                    <Link
                        to="/"
                        className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#fcb632] transition-colors whitespace-nowrap shrink-0 font-['Bricolage_Grotesque']"
                    >
                        <ArrowLeft className="w-4 h-4 shrink-0" />
                        <span>Editors Hub</span>
                    </Link>

                    {/* Zone 2: Category Gallery Links */}
                    <nav
                        aria-label="Portfolio categories"
                        className="hidden md:flex items-center gap-7 text-sm font-medium"
                    >
                        <Link
                            to="/edits/saas-explainer"
                            className={`whitespace-nowrap shrink-0 transition-colors ${
                                category === 'saas'
                                    ? 'text-[#fcb632]'
                                    : 'text-zinc-400 hover:text-white'
                            }`}
                        >
                            SaaS Explainer
                        </Link>
                        <Link
                            to="/edits/long-form"
                            className={`whitespace-nowrap shrink-0 transition-colors ${
                                category === 'longform'
                                    ? 'text-[#fcb632]'
                                    : 'text-zinc-400 hover:text-white'
                            }`}
                        >
                            Long Form
                        </Link>
                        <Link
                            to="/edits/podcast"
                            className={`whitespace-nowrap shrink-0 transition-colors ${
                                category === 'podcast'
                                    ? 'text-[#fcb632]'
                                    : 'text-zinc-400 hover:text-white'
                            }`}
                        >
                            Podcast
                        </Link>
                        <Link
                            to="/edits/short-form"
                            className={`whitespace-nowrap shrink-0 transition-colors ${
                                category === 'shortform'
                                    ? 'text-[#fcb632]'
                                    : 'text-zinc-400 hover:text-white'
                            }`}
                        >
                            Short Form
                        </Link>
                    </nav>

                    {/* Zone 3: Single Primary Action */}
                    <div className="shrink-0">
                        <Link
                            to="/#contact"
                            state={{ scrollTo: 'contact', skipLoader: true }}
                            className="inline-flex items-center px-4 py-2 rounded-lg bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                        >
                            Book a Call
                        </Link>
                    </div>
                </div>
            </header>

            {/* Mobile Category Strip */}
            <div className="md:hidden border-b border-white/[0.06] bg-[#08080A] px-4 py-2.5 overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-5 text-xs font-medium">
                    <Link
                        to="/edits/saas-explainer"
                        className={`whitespace-nowrap shrink-0 ${
                            category === 'saas' ? 'text-[#fcb632]' : 'text-zinc-400'
                        }`}
                    >
                        SaaS Explainer
                    </Link>
                    <Link
                        to="/edits/long-form"
                        className={`whitespace-nowrap shrink-0 ${
                            category === 'longform' ? 'text-[#fcb632]' : 'text-zinc-400'
                        }`}
                    >
                        Long Form
                    </Link>
                    <Link
                        to="/edits/podcast"
                        className={`whitespace-nowrap shrink-0 ${
                            category === 'podcast' ? 'text-[#fcb632]' : 'text-zinc-400'
                        }`}
                    >
                        Podcast
                    </Link>
                    <Link
                        to="/edits/short-form"
                        className={`whitespace-nowrap shrink-0 ${
                            category === 'shortform' ? 'text-[#fcb632]' : 'text-zinc-400'
                        }`}
                    >
                        Short Form
                    </Link>
                </div>
            </div>

            {/* Main Content */}
            <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 space-y-10">
                {/* Page Header */}
                <div className="space-y-4 pb-8 border-b border-white/[0.08]">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span className="text-[#fcb632] font-medium">
                            {config.kicker}
                        </span>
                        <span aria-hidden="true" className="text-zinc-700">
                            ·
                        </span>
                        <span className="font-mono tabular-nums">
                            {totalCount} {totalCount === 1 ? 'edit' : 'edits'} total
                        </span>
                        {extraCount > 0 && (
                            <>
                                <span aria-hidden="true" className="text-zinc-700">
                                    ·
                                </span>
                                <span className="font-mono tabular-nums text-zinc-300">
                                    {extraCount} additional beyond homepage
                                </span>
                            </>
                        )}
                    </div>

                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                        <div className="space-y-2.5 max-w-2xl">
                            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-white font-['Bricolage_Grotesque'] [text-wrap:balance]">
                                {config.title}
                            </h1>
                            <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                                {config.description}
                            </p>
                        </div>

                        {/* Interactive Filter Controls */}
                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                            {extraCount > 0 && (
                                <div
                                    role="group"
                                    aria-label="Filter videos"
                                    className="inline-flex items-center p-1 rounded-lg bg-[#0B0B0D] border border-white/[0.08]"
                                >
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('more')}
                                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                            viewMode === 'more'
                                                ? 'bg-white/[0.1] text-white'
                                                : 'text-zinc-400 hover:text-zinc-200'
                                        }`}
                                    >
                                        More Edits ({extraCount})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setViewMode('all')}
                                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                            viewMode === 'all'
                                                ? 'bg-white/[0.1] text-white'
                                                : 'text-zinc-400 hover:text-zinc-200'
                                        }`}
                                    >
                                        All Edits ({totalCount})
                                    </button>
                                </div>
                            )}

                            {category !== 'shortform' && totalCount > 0 && (
                                <div className="relative w-full sm:w-56">
                                    <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search edits..."
                                        aria-label="Search edits"
                                        className="w-full bg-[#0B0B0D] border border-white/[0.1] rounded-lg pl-9 pr-8 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            aria-label="Clear search"
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Loading Skeleton */}
                {loading ? (
                    <div
                        className={
                            category === 'shortform'
                                ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5'
                                : 'grid grid-cols-1 md:grid-cols-2 gap-8'
                        }
                    >
                        {[0, 1, 2, 3].map((idx) => (
                            <div
                                key={idx}
                                className={`rounded-xl bg-[#0B0B0D] border border-white/[0.06] ${
                                    category === 'shortform'
                                        ? 'aspect-[9/16]'
                                        : 'aspect-video'
                                }`}
                            />
                        ))}
                    </div>
                ) : totalCount === 0 ? (
                    <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-12 text-center space-y-3">
                        <p className="text-base font-medium text-white">
                            No edits published in this category yet
                        </p>
                        <p className="text-sm text-zinc-400">
                            Check back soon or explore another category above.
                        </p>
                    </div>
                ) : category === 'shortform' ? (
                    <div className="space-y-10">
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
                            {visibleShorts.map(({ url, idx }) => (
                                <ShortFormGalleryCard
                                    key={idx}
                                    videoUrl={url}
                                    index={idx}
                                />
                            ))}
                        </div>

                        {extraCount > 0 && viewMode === 'more' && (
                            <div className="pt-4 border-t border-white/[0.08] flex justify-center">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('all')}
                                    className="px-5 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors"
                                >
                                    View All {totalCount} Short Form Edits
                                </button>
                            </div>
                        )}
                    </div>
                ) : filteredYouTube.length === 0 ? (
                    <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-10 text-center space-y-3">
                        <p className="text-sm text-zinc-400">
                            No edits match{' '}
                            <span className="text-white font-medium">
                                "{searchQuery}"
                            </span>
                            .
                        </p>
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="text-xs font-medium text-[#fcb632] hover:underline"
                        >
                            Clear search filter
                        </button>
                    </div>
                ) : (
                    <div className="space-y-10">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-7 gap-y-10">
                            {filteredYouTube.map(({ item, idx }) => (
                                <YouTubeGalleryCard
                                    key={`${item.videoId}-${idx}`}
                                    item={item}
                                    index={idx}
                                    showDetailsLink={config.showDetailsLink}
                                    showChannelStats={showChannelStats}
                                    ytMeta={ytMetaMap[item.videoId]}
                                    ytMetaLoading={ytMetaLoading}
                                />
                            ))}
                        </div>

                        {extraCount > 0 && viewMode === 'more' && !searchQuery && (
                            <div className="pt-4 border-t border-white/[0.08] flex justify-center">
                                <button
                                    type="button"
                                    onClick={() => setViewMode('all')}
                                    className="px-5 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors"
                                >
                                    View All {totalCount} {config.title}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Bottom CTA Strip */}
                <div className="pt-10 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <h2 className="text-xl font-semibold text-white font-['Bricolage_Grotesque']">
                            Want an edit like this for your brand?
                        </h2>
                        <p className="text-sm text-zinc-400">
                            Let&apos;s discuss your next launch video or content pipeline.
                        </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                        <Link
                            to="/"
                            className="px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors whitespace-nowrap"
                        >
                            Back to Portfolio
                        </Link>
                        <Link
                            to="/#contact"
                            state={{ scrollTo: 'contact', skipLoader: true }}
                            className="px-5 py-2.5 rounded-lg bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505] text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                            Book a Call
                        </Link>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
};

export default CategoryEditsPage;
