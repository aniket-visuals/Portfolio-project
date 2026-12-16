import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePortfolioData, VideoItem } from '../hooks/usePortfolioData';
import { useYouTubeVideoMeta, YouTubeVideoMeta } from '../hooks/useYouTubeVideoMeta';
import { ArrowRight } from 'lucide-react';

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

const VideoCard: React.FC<{
    item: VideoItem;
    meta?: YouTubeVideoMeta;
    metaLoading: boolean;
}> = ({ item, meta, metaLoading }) => {
    const [isPlaying, setIsPlaying] = useState(false);
    const [avatarFailed, setAvatarFailed] = useState(false);
    const channelName = meta?.channelName || '';
    const viewsText = meta?.viewsFormatted || '';
    const hasChannelUrl = isSafeYouTubeUrl(meta?.channelUrl);
    const showAvatarImg = isSafeAvatarUrl(meta?.channelAvatar) && !avatarFailed;

    const channelIdentity = (
        <span className="inline-flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-full overflow-hidden bg-[#141418] border border-white/[0.12] flex items-center justify-center shrink-0">
                {showAvatarImg && meta?.channelAvatar ? (
                    <img
                        src={meta.channelAvatar}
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
            <span className="text-white group-hover/channel:text-[#fcb632] transition-colors font-semibold text-sm md:text-[15px] truncate">
                {channelName}
            </span>
        </span>
    );

    return (
        <article className="group hover-trigger flex flex-col bg-[#0B0B0D] border border-white/[0.08] hover:border-primary/40 rounded-2xl p-2.5 sm:p-3 transition-colors duration-300 shadow-[0_10px_30px_rgba(0,0,0,0.35)]">
            <div className="relative aspect-video rounded-xl overflow-hidden border border-white/[0.06] bg-black">
                {!isPlaying ? (
                    <div
                        className="absolute inset-0 cursor-pointer group/play"
                        onClick={() => setIsPlaying(true)}
                    >
                        <img
                            src={`https://i.ytimg.com/vi/${item.videoId}/maxresdefault.jpg`}
                            alt={channelName || 'Podcast video edit'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-700 group-hover/play:scale-105"
                            onError={(e) => {
                                (e.target as HTMLImageElement).src = `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`;
                            }}
                        />
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center transition-colors group-hover/play:bg-black/20">
                            <div className="w-16 h-12 bg-black/80 rounded-xl flex items-center justify-center backdrop-blur-sm transition-all duration-300 group-hover/play:bg-red-600 group-hover/play:scale-110">
                                <svg className="w-6 h-6 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M8 5v14l11-7z" />
                                </svg>
                            </div>
                        </div>
                    </div>
                ) : (
                    <iframe
                        className="w-full h-full absolute inset-0"
                        src={`https://www.youtube.com/embed/${item.videoId}?autoplay=1&rel=0&modestbranding=1&controls=0`}
                        title={channelName || 'Podcast video'}
                        frameBorder="0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                    ></iframe>
                )}
            </div>

            {metaLoading && !channelName && !viewsText ? (
                <div className="flex items-center justify-between gap-3 pt-3 pb-0.5 px-1">
                    <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-white/[0.06] animate-pulse shrink-0" />
                        <span className="h-3.5 w-28 rounded bg-white/[0.06] animate-pulse" />
                    </div>
                    <span className="h-3.5 w-20 rounded bg-white/[0.05] animate-pulse" />
                </div>
            ) : (channelName || viewsText) ? (
                <div className="flex items-center justify-between gap-4 pt-3 pb-0.5 px-1 text-left">
                    {channelName ? (
                        hasChannelUrl && meta?.channelUrl ? (
                            <a
                                href={meta.channelUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group/channel min-w-0 inline-flex items-center"
                            >
                                {channelIdentity}
                            </a>
                        ) : (
                            <div className="min-w-0 inline-flex items-center">
                                {channelIdentity}
                            </div>
                        )
                    ) : (
                        <span />
                    )}
                    {viewsText && (
                        <span className="text-zinc-400 text-xs md:text-sm font-mono tabular-nums whitespace-nowrap shrink-0">
                            {viewsText}
                        </span>
                    )}
                </div>
            ) : null}
        </article>
    );
};

const Podcast: React.FC = () => {
    const { data } = usePortfolioData();
    const ITEMS = useMemo(() => (data.podcast || []).slice(0, 4), [data.podcast]);
    const videoIds = useMemo(() => ITEMS.map((item) => item.videoId), [ITEMS]);
    const { metaMap, loading: metaLoading } = useYouTubeVideoMeta(videoIds, ITEMS);

    return (
        <section id="podcast" className="py-10 px-4">
            <div className="max-w-4xl mx-auto">
                <div className="text-center mb-5">
                    <span className="w-1 h-1 rounded-full bg-primary inline-block mb-2"></span>
                    <h3 className="text-2xl md:text-3xl font-bold font-['Bricolage_Grotesque']">Podcast Edits</h3>
                </div>
                <div className="grid md:grid-cols-2 gap-x-5 gap-y-8">
                    {ITEMS.map((item, index) => (
                        <VideoCard
                            key={`${item.videoId}-${index}`}
                            item={item}
                            meta={metaMap[item.videoId]}
                            metaLoading={metaLoading}
                        />
                    ))}
                </div>
                <div className="text-center mt-12">
                    <Link to="/edits/podcast" className="px-6 py-3 rounded-full text-[10px] font-bold inline-flex items-center gap-2 hover-trigger btn-liquid-secondary">
                        Explore More Edits <ArrowRight className="w-3 h-3" />
                    </Link>
                </div>
            </div>
        </section>
    );
};

export default Podcast;
