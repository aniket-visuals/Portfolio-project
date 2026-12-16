import React, { useState } from 'react';
import {
    Plus,
    Search,
    ArrowUp,
    ArrowDown,
    Trash2,
    ExternalLink,
    Film,
    Play,
    X,
    RefreshCw,
} from 'lucide-react';
import { VideoItem } from '../../hooks/usePortfolioData';

interface VideoCategoryEditorProps {
    title: string;
    description: string;
    items: VideoItem[];
    showChannelMeta?: boolean;
    onUpdate: (index: number, field: keyof VideoItem, value: string) => void;
    onSyncChannelMeta?: (index: number, videoId: string) => Promise<void>;
    onAdd: () => void;
    onRemove: (index: number) => void;
    onMove: (fromIndex: number, toIndex: number) => void;
}

const extractYouTubeId = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return '';
    // Match full YouTube URLs (watch, youtu.be, shorts, embed)
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    ];
    for (const pattern of patterns) {
        const match = trimmed.match(pattern);
        if (match && match[1]) return match[1];
    }
    return trimmed;
};

const VideoThumbnailPreview: React.FC<{ videoId: string; title: string }> = ({
    videoId,
    title,
}) => {
    const [failed, setFailed] = useState(false);
    const cleanId = videoId.trim();

    // Reset error state whenever videoId changes
    React.useEffect(() => {
        setFailed(false);
    }, [cleanId]);

    if (!cleanId || failed) {
        return (
            <div className="w-full aspect-video rounded-lg bg-[#111114] border border-white/[0.06] flex flex-col items-center justify-center gap-2 text-zinc-500 p-4 text-center">
                <Film className="w-6 h-6 text-zinc-600" />
                <span className="text-xs text-zinc-500">
                    {cleanId ? 'Thumbnail unavailable' : 'Enter a YouTube Video ID'}
                </span>
            </div>
        );
    }

    return (
        <a
            href={`https://www.youtube.com/watch?v=${cleanId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="group relative block w-full aspect-video rounded-lg overflow-hidden bg-[#111114] border border-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
            title={`Open ${title || 'video'} on YouTube`}
        >
            <img
                src={`https://img.youtube.com/vi/${cleanId}/hqdefault.jpg`}
                alt={title || 'YouTube video preview'}
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-zinc-200 truncate">
                    {cleanId}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#fcb632] shrink-0">
                    <Play className="w-3 h-3 fill-current" />
                    Watch
                </span>
            </div>
        </a>
    );
};

const VideoCategoryEditor: React.FC<VideoCategoryEditorProps> = ({
    title,
    description,
    items,
    showChannelMeta = false,
    onUpdate,
    onSyncChannelMeta,
    onAdd,
    onRemove,
    onMove,
}) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);
    const [syncingIdx, setSyncingIdx] = useState<number | null>(null);

    const handleSync = async (idx: number, vid: string) => {
        if (!onSyncChannelMeta || syncingIdx !== null || !/^[a-zA-Z0-9_-]{11}$/.test(vid.trim())) {
            return;
        }
        setSyncingIdx(idx);
        try {
            await onSyncChannelMeta(idx, vid.trim());
        } finally {
            setSyncingIdx(null);
        }
    };

    const normalizedQuery = searchQuery.trim().toLowerCase();
    const visibleItems = items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => {
            if (!normalizedQuery) return true;
            return (
                item.title.toLowerCase().includes(normalizedQuery) ||
                item.description.toLowerCase().includes(normalizedQuery) ||
                item.videoId.toLowerCase().includes(normalizedQuery)
            );
        });

    return (
        <section className="space-y-6">
            {/* Section Header & Controls */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
                <div className="space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                        {title}
                    </h2>
                    <p className="text-sm text-zinc-400">
                        {description} First 4 videos appear on the homepage; videos 5+ appear on the Explore More page.
                    </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                    <div className="relative flex-1 sm:w-56">
                        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter videos..."
                            aria-label={`Filter ${title}`}
                            className="w-full bg-[#0C0C0E] border border-white/[0.1] rounded-lg pl-9 pr-8 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label="Clear filter"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onAdd}
                        className="inline-flex items-center gap-2 bg-white/[0.08] hover:bg-white/[0.13] border border-white/[0.1] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                    >
                        <Plus className="w-4 h-4 text-[#fcb632]" />
                        <span>Add Video</span>
                    </button>
                </div>
            </div>

            {/* Empty State */}
            {items.length === 0 ? (
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-12 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto">
                        <Film className="w-5 h-5 text-[#fcb632]" />
                    </div>
                    <div className="space-y-1 max-w-sm mx-auto">
                        <h3 className="text-base font-semibold text-white">No videos yet</h3>
                        <p className="text-sm text-zinc-400">
                            Add your first YouTube video to showcase it in the {title} section of your portfolio.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onAdd}
                        className="inline-flex items-center gap-2 bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505] px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add First Video</span>
                    </button>
                </div>
            ) : visibleItems.length === 0 ? (
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-10 text-center space-y-3">
                    <p className="text-sm text-zinc-400">
                        No videos match <span className="text-white font-medium">"{searchQuery}"</span>.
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
                <div className="space-y-4">
                    {visibleItems.map(({ item, index }) => {
                        const isConfirming = confirmDeleteIdx === index;
                        const hasExternalLink =
                            item.projectUrl &&
                            item.projectUrl.trim() !== '' &&
                            item.projectUrl.trim() !== '#';

                        return (
                            <article
                                key={index}
                                className="bg-[#0B0B0D] border border-white/[0.08] hover:border-white/[0.14] rounded-xl p-5 transition-colors"
                            >
                                {/* Item Toolbar */}
                                <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-white/[0.06]">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="text-xs font-mono tabular-nums text-[#fcb632]">
                                            {String(index + 1).padStart(2, '0')}
                                        </span>
                                        <span aria-hidden="true" className="text-zinc-700">
                                            ·
                                        </span>
                                        <span
                                            className={`text-xs whitespace-nowrap shrink-0 ${
                                                index < 4
                                                    ? 'text-zinc-500'
                                                    : 'text-[#fcb632]/90 font-medium'
                                            }`}
                                        >
                                            {index < 4 ? 'Homepage' : 'Explore More'}
                                        </span>
                                        <span aria-hidden="true" className="text-zinc-700">
                                            ·
                                        </span>
                                        <h3 className="text-sm font-medium text-zinc-200 truncate">
                                            {item.title || 'Untitled Video'}
                                        </h3>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {showChannelMeta &&
                                            onSyncChannelMeta &&
                                            /^[a-zA-Z0-9_-]{11}$/.test(item.videoId.trim()) && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleSync(index, item.videoId)}
                                                    disabled={syncingIdx === index}
                                                    title="Sync channel name, logo, and views"
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-[#fcb632] hover:bg-white/[0.06] disabled:opacity-50 transition-colors whitespace-nowrap"
                                                >
                                                    <RefreshCw
                                                        className={`w-3.5 h-3.5 ${
                                                            syncingIdx === index
                                                                ? 'animate-spin text-[#fcb632]'
                                                                : ''
                                                        }`}
                                                    />
                                                    <span className="hidden sm:inline">
                                                        {syncingIdx === index ? 'Syncing...' : 'Sync Stats'}
                                                    </span>
                                                </button>
                                            )}

                                        {!normalizedQuery && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => onMove(index, index - 1)}
                                                    disabled={index === 0}
                                                    title="Move up"
                                                    aria-label="Move video up"
                                                    className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                                >
                                                    <ArrowUp className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onMove(index, index + 1)}
                                                    disabled={index === items.length - 1}
                                                    title="Move down"
                                                    aria-label="Move video down"
                                                    className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                                >
                                                    <ArrowDown className="w-3.5 h-3.5" />
                                                </button>
                                            </>
                                        )}

                                        {isConfirming ? (
                                            <div className="flex items-center gap-1.5 pl-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onRemove(index);
                                                        setConfirmDeleteIdx(null);
                                                    }}
                                                    className="px-2.5 py-1.5 rounded-md bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-medium transition-colors whitespace-nowrap"
                                                >
                                                    Confirm Remove
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmDeleteIdx(null)}
                                                    className="px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-xs font-medium transition-colors whitespace-nowrap"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDeleteIdx(index)}
                                                title="Remove video"
                                                aria-label="Remove video"
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors whitespace-nowrap"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                <span className="hidden sm:inline">Remove</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Content Grid: Left Preview + Right Form Fields */}
                                <div className="grid grid-cols-1 lg:grid-cols-[256px_1fr] gap-6 items-start">
                                    <div className="space-y-2.5">
                                        <VideoThumbnailPreview
                                            videoId={item.videoId}
                                            title={item.title}
                                        />
                                        {hasExternalLink && (
                                            <a
                                                href={item.projectUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-[#fcb632] transition-colors truncate max-w-full"
                                            >
                                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                                <span className="truncate">Open Project Link</span>
                                            </a>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                                YouTube Video ID or URL
                                            </label>
                                            <input
                                                type="text"
                                                value={item.videoId}
                                                onChange={(e) => {
                                                    const nextId = extractYouTubeId(e.target.value);
                                                    onUpdate(index, 'videoId', nextId);
                                                    if (
                                                        showChannelMeta &&
                                                        onSyncChannelMeta &&
                                                        /^[a-zA-Z0-9_-]{11}$/.test(nextId) &&
                                                        nextId !== item.videoId
                                                    ) {
                                                        handleSync(index, nextId);
                                                    }
                                                }}
                                                placeholder="e.g. XfL5m4GHs3Y"
                                                className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                                Video Title
                                            </label>
                                            <input
                                                type="text"
                                                value={item.title}
                                                onChange={(e) =>
                                                    onUpdate(index, 'title', e.target.value)
                                                }
                                                placeholder="e.g. Cooveb Launch Video"
                                                className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                            />
                                        </div>

                                        <div className="md:col-span-2">
                                            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                                Short Description
                                            </label>
                                            <input
                                                type="text"
                                                value={item.description}
                                                onChange={(e) =>
                                                    onUpdate(index, 'description', e.target.value)
                                                }
                                                placeholder="Brief summary shown under the video card"
                                                className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                            />
                                        </div>

                                        <div className="md:col-span-2">
                                            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                                Project Link (Behance, Case Study, etc.)
                                            </label>
                                            <input
                                                type="text"
                                                value={item.projectUrl}
                                                onChange={(e) =>
                                                    onUpdate(index, 'projectUrl', e.target.value)
                                                }
                                                placeholder="https://www.behance.net/gallery/..."
                                                className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                            />
                                        </div>

                                        {showChannelMeta && (
                                            <>
                                                <div>
                                                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                                        Channel Name (Auto-cached fallback)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={item.channelName || ''}
                                                        onChange={(e) =>
                                                            onUpdate(index, 'channelName', e.target.value)
                                                        }
                                                        placeholder="e.g. Virlo"
                                                        className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                                        Views (Auto-cached fallback)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={item.viewsFormatted || ''}
                                                        onChange={(e) =>
                                                            onUpdate(index, 'viewsFormatted', e.target.value)
                                                        }
                                                        placeholder="e.g. 1.6K views"
                                                        className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm font-mono text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                                    />
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default VideoCategoryEditor;
