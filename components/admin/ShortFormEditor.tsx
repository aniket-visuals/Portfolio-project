import React, { useState, useRef } from 'react';
import {
    Plus,
    Trash2,
    ArrowLeft,
    ArrowRight,
    Smartphone,
    Play,
    Pause,
    ExternalLink,
} from 'lucide-react';
import {
    extractYouTubeShortId,
    extractGoogleDriveFileId,
    getYouTubeShortEmbedUrl,
    getYouTubeShortWatchUrl,
    getYouTubeShortThumbnailUrl,
    getYouTubeShortFallbackThumbnailUrl,
    getGoogleDriveEmbedUrl,
    getGoogleDriveViewUrl,
    getGoogleDriveThumbnailUrl,
    isSafeExternalUrl,
} from '../../lib/shortFormVideo';

interface ShortFormEditorProps {
    items: string[];
    onUpdate: (index: number, value: string) => void;
    onAdd: () => void;
    onRemove: (index: number) => void;
    onMove: (fromIndex: number, toIndex: number) => void;
}

const ShortVideoCard: React.FC<{
    url: string;
    index: number;
    total: number;
    onUpdate: (value: string) => void;
    onRemove: () => void;
    onMove: (toIndex: number) => void;
}> = ({ url, index, total, onUpdate, onRemove, onMove }) => {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const [playing, setPlaying] = useState(false);
    const [videoError, setVideoError] = useState(false);
    const [thumbUrl, setThumbUrl] = useState('');
    const [thumbError, setThumbError] = useState(false);
    const [confirming, setConfirming] = useState(false);

    const trimmedUrl = url.trim();
    const youtubeId = extractYouTubeShortId(trimmedUrl);
    const driveId = !youtubeId ? extractGoogleDriveFileId(trimmedUrl) : null;
    const isEmbed = Boolean(youtubeId || driveId);
    const sourceLabel = youtubeId ? 'YouTube Short' : driveId ? 'Google Drive' : 'Direct Video';
    const safeLinkHref = youtubeId
        ? getYouTubeShortWatchUrl(youtubeId)
        : driveId
        ? getGoogleDriveViewUrl(driveId)
        : isSafeExternalUrl(trimmedUrl)
        ? trimmedUrl
        : '';

    React.useEffect(() => {
        setVideoError(false);
        setThumbError(false);
        setPlaying(false);
        if (youtubeId) {
            setThumbUrl(getYouTubeShortThumbnailUrl(youtubeId));
        } else if (driveId) {
            setThumbUrl(getGoogleDriveThumbnailUrl(driveId));
        } else {
            setThumbUrl('');
        }
    }, [trimmedUrl, youtubeId, driveId]);

    const togglePlay = () => {
        if (isEmbed) {
            setPlaying((prev) => !prev);
            return;
        }
        const video = videoRef.current;
        if (!video) return;
        if (video.paused) {
            video.play().then(() => setPlaying(true)).catch(() => {});
        } else {
            video.pause();
            setPlaying(false);
        }
    };

    return (
        <article className="bg-[#0B0B0D] border border-white/[0.08] hover:border-white/[0.14] rounded-xl p-4 flex flex-col gap-4 transition-colors">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs min-w-0">
                    <span className="font-mono tabular-nums text-[#fcb632]">
                        {String(index + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true" className="text-zinc-700">
                        ·
                    </span>
                    <span className={index < 4 ? 'text-zinc-400' : 'text-[#fcb632]/90'}>
                        {index < 4 ? 'Homepage' : 'Explore More'}
                    </span>
                    {trimmedUrl && (
                        <>
                            <span aria-hidden="true" className="text-zinc-700">
                                ·
                            </span>
                            <span className="text-zinc-500 truncate">{sourceLabel}</span>
                        </>
                    )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onClick={() => onMove(index - 1)}
                        disabled={index === 0}
                        title="Move left"
                        aria-label="Move reel earlier"
                        className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                        type="button"
                        onClick={() => onMove(index + 1)}
                        disabled={index === total - 1}
                        title="Move right"
                        aria-label="Move reel later"
                        className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                        <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {confirming ? (
                        <div className="flex items-center gap-1 pl-1">
                            <button
                                type="button"
                                onClick={() => {
                                    onRemove();
                                    setConfirming(false);
                                }}
                                className="px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-medium whitespace-nowrap"
                            >
                                Delete
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirming(false)}
                                className="px-2 py-1 rounded bg-white/[0.05] text-zinc-300 text-xs font-medium whitespace-nowrap"
                            >
                                Cancel
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setConfirming(true)}
                            title="Remove short"
                            aria-label="Remove short"
                            className="p-1.5 rounded-md text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Video Preview Frame */}
            <div className="relative h-60 w-full rounded-lg overflow-hidden bg-[#111114] border border-white/[0.06] flex items-center justify-center">
                {youtubeId || driveId ? (
                    playing ? (
                        <>
                            <iframe
                                src={
                                    youtubeId
                                        ? getYouTubeShortEmbedUrl(youtubeId, true)
                                        : getGoogleDriveEmbedUrl(driveId!)
                                }
                                title={`${sourceLabel} ${index + 1}`}
                                className="w-full h-full border-0"
                                allow={
                                    youtubeId
                                        ? 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
                                        : 'autoplay; fullscreen'
                                }
                                allowFullScreen
                            />
                            <button
                                type="button"
                                onClick={togglePlay}
                                className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/75 hover:bg-black/95 border border-white/[0.15] text-xs font-medium text-white transition-colors"
                            >
                                <Pause className="w-3 h-3 text-[#fcb632]" />
                                <span>Close</span>
                            </button>
                        </>
                    ) : (
                        <>
                            {youtubeId ? (
                                <img
                                    src={thumbUrl || getYouTubeShortFallbackThumbnailUrl(youtubeId)}
                                    alt={`YouTube Short ${index + 1}`}
                                    referrerPolicy="no-referrer"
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
                                    className="w-full h-full object-cover"
                                />
                            ) : !thumbError && thumbUrl ? (
                                <img
                                    src={thumbUrl}
                                    alt={`Google Drive video ${index + 1}`}
                                    referrerPolicy="no-referrer"
                                    onError={() => setThumbError(true)}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="flex flex-col items-center justify-center gap-2 text-zinc-500 p-4 text-center">
                                    <Smartphone className="w-6 h-6 text-zinc-600" />
                                    <span className="text-xs text-zinc-500">
                                        Google Drive video ready to preview
                                    </span>
                                </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
                            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={togglePlay}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/70 hover:bg-black/90 border border-white/[0.12] text-xs font-medium text-white transition-colors"
                                >
                                    <Play className="w-3 h-3 text-[#fcb632] fill-current" />
                                    <span>Preview</span>
                                </button>
                                {safeLinkHref && (
                                    <a
                                        href={safeLinkHref}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={`Open ${sourceLabel} in new tab`}
                                        className="p-1.5 rounded-md bg-black/70 hover:bg-black/90 border border-white/[0.12] text-zinc-300 hover:text-white transition-colors"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                )}
                            </div>
                        </>
                    )
                ) : trimmedUrl && !videoError ? (
                    <>
                        <video
                            ref={videoRef}
                            src={trimmedUrl}
                            muted
                            loop
                            playsInline
                            preload="metadata"
                            onError={() => setVideoError(true)}
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none" />
                        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                            <button
                                type="button"
                                onClick={togglePlay}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/70 hover:bg-black/90 border border-white/[0.12] text-xs font-medium text-white transition-colors"
                            >
                                {playing ? (
                                    <>
                                        <Pause className="w-3 h-3 text-[#fcb632]" />
                                        <span>Pause</span>
                                    </>
                                ) : (
                                    <>
                                        <Play className="w-3 h-3 text-[#fcb632] fill-current" />
                                        <span>Preview</span>
                                    </>
                                )}
                            </button>
                            {safeLinkHref && (
                                <a
                                    href={safeLinkHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Open video URL in new tab"
                                    className="p-1.5 rounded-md bg-black/70 hover:bg-black/90 border border-white/[0.12] text-zinc-300 hover:text-white transition-colors"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center gap-2 text-zinc-500 p-4 text-center">
                        <Smartphone className="w-6 h-6 text-zinc-600" />
                        <span className="text-xs text-zinc-500">
                            {trimmedUrl
                                ? 'Unable to preview video URL'
                                : 'Paste a YouTube Shorts, Google Drive, or video URL below'}
                        </span>
                    </div>
                )}
            </div>

            {/* URL Field */}
            <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    YouTube Shorts, Google Drive, or Direct Video URL
                </label>
                <input
                    type="text"
                    value={url}
                    onChange={(e) => onUpdate(e.target.value)}
                    placeholder="https://youtube.com/shorts/... or https://drive.google.com/file/d/..."
                    className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3 py-2 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                />
                {driveId && (
                    <p className="mt-1.5 text-[11px] text-zinc-500">
                        Set sharing on Drive to &ldquo;Anyone with the link&rdquo; so visitors can play it.
                    </p>
                )}
            </div>
        </article>
    );
};

const ShortFormEditor: React.FC<ShortFormEditorProps> = ({
    items,
    onUpdate,
    onAdd,
    onRemove,
    onMove,
}) => {
    return (
        <section className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
                <div className="space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                        Short Form Content
                    </h2>
                    <p className="text-sm text-zinc-400">
                        YouTube Shorts, Google Drive videos, or vertical MP4/MOV/Cloudinary links. First 4 appear on the homepage; 5+ appear on Explore More.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onAdd}
                    className="inline-flex items-center gap-2 bg-white/[0.08] hover:bg-white/[0.13] border border-white/[0.1] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                >
                    <Plus className="w-4 h-4 text-[#fcb632]" />
                    <span>Add Short</span>
                </button>
            </div>

            {items.length === 0 ? (
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-12 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto">
                        <Smartphone className="w-5 h-5 text-[#fcb632]" />
                    </div>
                    <div className="space-y-1 max-w-sm mx-auto">
                        <h3 className="text-base font-semibold text-white">No short-form reels yet</h3>
                        <p className="text-sm text-zinc-400">
                            Add a YouTube Shorts link, Google Drive video link, or a direct MP4/MOV URL to populate your vertical showcase.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onAdd}
                        className="inline-flex items-center gap-2 bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505] px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add First Short</span>
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {items.map((url, index) => (
                        <ShortVideoCard
                            key={index}
                            url={url}
                            index={index}
                            total={items.length}
                            onUpdate={(value) => onUpdate(index, value)}
                            onRemove={() => onRemove(index)}
                            onMove={(toIndex) => onMove(index, toIndex)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};

export default ShortFormEditor;
