import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
    Plus,
    ArrowLeft,
    ArrowRight,
    Trash2,
    Image as ImageIcon,
    ExternalLink,
    Maximize2,
    X,
    LayoutGrid,
    Columns3,
    Link2,
} from 'lucide-react';
import { TestimonialItem } from '../../hooks/usePortfolioData';
import { CLIENT_LOVE_PLACEHOLDERS } from '../clientLovePlaceholders';

interface TestimonialsEditorProps {
    items: TestimonialItem[];
    onUpdate: (index: number, field: keyof TestimonialItem, value: string) => void;
    onAdd: (proofImage?: string, author?: string) => void;
    onRemove: (index: number) => void;
    onMove: (fromIndex: number, toIndex: number) => void;
}

const ScreenshotEditorCard: React.FC<{
    item: TestimonialItem;
    index: number;
    total: number;
    onUpdate: (field: keyof TestimonialItem, value: string) => void;
    onRemove: () => void;
    onMove: (toIndex: number) => void;
    onPreview: (src: string, label: string) => void;
}> = ({ item, index, total, onUpdate, onRemove, onMove, onPreview }) => {
    const [imgError, setImgError] = useState(false);
    const [confirming, setConfirming] = useState(false);

    const customUrl = item.proofImage?.trim() || '';
    const hasCustom = customUrl.length > 0;
    const displaySrc = hasCustom
        ? customUrl
        : CLIENT_LOVE_PLACEHOLDERS[index % CLIENT_LOVE_PLACEHOLDERS.length];

    React.useEffect(() => {
        setImgError(false);
    }, [customUrl]);

    return (
        <article className="bg-[#0B0B0D] border border-white/[0.08] hover:border-white/[0.14] rounded-xl p-4 flex flex-col gap-3.5 transition-colors">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs min-w-0">
                    <span className="font-mono tabular-nums text-[#fcb632]">
                        {String(index + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true" className="text-zinc-700">
                        ·
                    </span>
                    <span
                        className={`whitespace-nowrap ${
                            hasCustom ? 'text-emerald-400' : 'text-zinc-500'
                        }`}
                    >
                        {hasCustom ? 'Custom' : 'Default'}
                    </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onClick={() => onMove(index - 1)}
                        disabled={index === 0}
                        title="Move earlier"
                        aria-label="Move screenshot earlier"
                        className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                        type="button"
                        onClick={() => onMove(index + 1)}
                        disabled={index === total - 1}
                        title="Move later"
                        aria-label="Move screenshot later"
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
                            title="Remove screenshot"
                            aria-label="Remove screenshot"
                            className="p-1.5 rounded-md text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Live Screenshot Preview Frame */}
            <div className="group relative h-48 w-full rounded-xl overflow-hidden bg-[#111114] border border-white/[0.06] flex items-center justify-center p-1.5">
                {!imgError ? (
                    <>
                        <img
                            src={displaySrc}
                            alt={
                                item.author
                                    ? `Client feedback from ${item.author}`
                                    : `Client feedback screenshot ${index + 1}`
                            }
                            referrerPolicy="no-referrer"
                            onError={() => setImgError(true)}
                            className="w-full h-full object-contain rounded-lg bg-black/50"
                        />
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                                type="button"
                                onClick={() =>
                                    onPreview(
                                        displaySrc,
                                        item.author || `Screenshot ${index + 1}`
                                    )
                                }
                                title="Expand preview"
                                aria-label="Expand preview"
                                className="p-1.5 rounded-md bg-black/80 hover:bg-black border border-white/[0.14] text-zinc-200 hover:text-white transition-colors"
                            >
                                <Maximize2 className="w-3.5 h-3.5" />
                            </button>
                            {hasCustom && (
                                <a
                                    href={customUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open original image URL"
                                    aria-label="Open original image URL"
                                    className="p-1.5 rounded-md bg-black/80 hover:bg-black border border-white/[0.14] text-zinc-200 hover:text-white transition-colors"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center gap-2 text-zinc-500 p-4 text-center">
                        <ImageIcon className="w-5 h-5 text-red-400/80" />
                        <span className="text-xs text-zinc-400">
                            Could not load image URL
                        </span>
                    </div>
                )}
            </div>

            {/* Primary Field: Screenshot Image URL */}
            <div className="space-y-3">
                <div>
                    <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-zinc-400">
                            Screenshot URL
                        </label>
                        {hasCustom && (
                            <button
                                type="button"
                                onClick={() => onUpdate('proofImage', '')}
                                className="text-[11px] text-zinc-500 hover:text-zinc-200 transition-colors"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                    <input
                        type="text"
                        value={item.proofImage || ''}
                        onChange={(e) => onUpdate('proofImage', e.target.value)}
                        placeholder="https://res.cloudinary.com/..."
                        className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3 py-2 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                    />
                </div>

                {/* Compact Optional Label */}
                <div>
                    <label className="block text-xs font-medium text-zinc-500 mb-1">
                        Label / Client Name (Optional)
                    </label>
                    <input
                        type="text"
                        value={item.author}
                        onChange={(e) => onUpdate('author', e.target.value)}
                        placeholder="e.g. Alex · Discord DM"
                        className="w-full bg-[#121215] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                    />
                </div>
            </div>
        </article>
    );
};

const TestimonialsEditor: React.FC<TestimonialsEditorProps> = ({
    items,
    onUpdate,
    onAdd,
    onRemove,
    onMove,
}) => {
    const [viewMode, setViewMode] = useState<'grid' | 'preview'>('grid');
    const [quickUrl, setQuickUrl] = useState('');
    const [quickAuthor, setQuickAuthor] = useState('');
    const [lightbox, setLightbox] = useState<{ src: string; label: string } | null>(
        null
    );

    useEffect(() => {
        if (!lightbox) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setLightbox(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [lightbox]);

    const customCount = items.filter((i) => Boolean(i.proofImage?.trim())).length;
    const defaultCount = items.length - customCount;

    const handleQuickAdd = (e: React.FormEvent) => {
        e.preventDefault();
        onAdd(quickUrl.trim(), quickAuthor.trim());
        setQuickUrl('');
        setQuickAuthor('');
    };

    return (
        <section className="space-y-6">
            {/* Section Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
                <div className="space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                        Client Love Wall
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span>Masonry wall of client feedback screenshots</span>
                        <span aria-hidden="true" className="text-zinc-600">
                            ·
                        </span>
                        <span className="font-mono tabular-nums text-zinc-300">
                            {customCount} custom
                        </span>
                        <span aria-hidden="true" className="text-zinc-600">
                            ·
                        </span>
                        <span className="font-mono tabular-nums text-zinc-500">
                            {defaultCount} default
                        </span>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                    {/* Functional Segmented View Switcher */}
                    <div
                        role="group"
                        aria-label="Client Love editor view"
                        className="inline-flex items-center p-1 rounded-lg bg-[#0B0B0D] border border-white/[0.08]"
                    >
                        <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                viewMode === 'grid'
                                    ? 'bg-white/[0.1] text-white'
                                    : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                        >
                            <LayoutGrid className="w-3.5 h-3.5" />
                            <span>Edit Cards</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('preview')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                                viewMode === 'preview'
                                    ? 'bg-white/[0.1] text-white'
                                    : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                        >
                            <Columns3 className="w-3.5 h-3.5" />
                            <span>Wall Preview</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Quick-Add Screenshot Bar */}
            {viewMode === 'grid' && (
                <form
                    onSubmit={handleQuickAdd}
                    className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3"
                >
                    <div className="relative flex-1">
                        <Link2 className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={quickUrl}
                            onChange={(e) => setQuickUrl(e.target.value)}
                            placeholder="Paste Cloudinary or image URL for a new screenshot..."
                            aria-label="New screenshot image URL"
                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg pl-9 pr-3 py-2.5 text-xs font-mono text-zinc-100 placeholder:text-zinc-500 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                        />
                    </div>
                    <input
                        type="text"
                        value={quickAuthor}
                        onChange={(e) => setQuickAuthor(e.target.value)}
                        placeholder="Label (optional)"
                        aria-label="Optional client label"
                        className="w-full md:w-44 bg-[#121215] border border-white/[0.1] rounded-lg px-3 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                    />
                    <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-white px-4 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                    >
                        <Plus className="w-4 h-4 text-[#fcb632]" />
                        <span>Add Screenshot</span>
                    </button>
                </form>
            )}

            {/* Empty State */}
            {items.length === 0 ? (
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-12 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto">
                        <ImageIcon className="w-5 h-5 text-[#fcb632]" />
                    </div>
                    <div className="space-y-1 max-w-sm mx-auto">
                        <h3 className="text-base font-semibold text-white">
                            No screenshot slots configured
                        </h3>
                        <p className="text-sm text-zinc-400">
                            Add screenshot URLs above to customize the Client Love masonry wall.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => onAdd()}
                        className="inline-flex items-center gap-2 bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505] px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add First Screenshot</span>
                    </button>
                </div>
            ) : viewMode === 'preview' ? (
                /* Live 3-Column Masonry Preview matching public site */
                <div className="bg-[#050505] border border-white/[0.08] rounded-2xl p-6 space-y-5">
                    <div className="flex items-center justify-between text-xs text-zinc-400 pb-3 border-b border-white/[0.06]">
                        <span>Live Homepage Preview</span>
                        <span className="font-mono tabular-nums text-zinc-500">
                            {items.length} tiles · 3-column masonry
                        </span>
                    </div>
                    <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
                        {items.map((item, idx) => {
                            const src = item.proofImage?.trim()
                                ? item.proofImage.trim()
                                : CLIENT_LOVE_PLACEHOLDERS[
                                      idx % CLIENT_LOVE_PLACEHOLDERS.length
                                  ];
                            return (
                                <div
                                    key={idx}
                                    className="break-inside-avoid mb-4 rounded-2xl bg-[#0D0D10] p-2.5 border border-white/[0.08] shadow-lg"
                                >
                                    <div className="rounded-xl overflow-hidden bg-[#141418]">
                                        <img
                                            src={src}
                                            alt={item.author || `Screenshot ${idx + 1}`}
                                            referrerPolicy="no-referrer"
                                            className="w-full h-auto block object-cover"
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ) : (
                /* Screenshot Cards Grid */
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {items.map((item, index) => (
                        <ScreenshotEditorCard
                            key={index}
                            item={item}
                            index={index}
                            total={items.length}
                            onUpdate={(field, value) => onUpdate(index, field, value)}
                            onRemove={() => onRemove(index)}
                            onMove={(toIndex) => onMove(index, toIndex)}
                            onPreview={(src, label) => setLightbox({ src, label })}
                        />
                    ))}
                </div>
            )}

            {/* Admin Lightbox Modal */}
            {lightbox && typeof document !== 'undefined'
                ? createPortal(
                      <div
                          role="dialog"
                          aria-modal="true"
                          className="fixed inset-0 z-[999] h-[100dvh] w-screen overflow-hidden bg-black/90 backdrop-blur-sm flex flex-col items-center justify-between p-4 sm:p-6 gap-4"
                          onClick={() => setLightbox(null)}
                      >
                          <div
                              className="shrink-0 w-full max-w-4xl flex items-center justify-between gap-4 text-xs text-zinc-300"
                              onClick={(e) => e.stopPropagation()}
                          >
                              <span className="font-medium truncate">{lightbox.label}</span>
                              <button
                                  type="button"
                                  onClick={() => setLightbox(null)}
                                  aria-label="Close preview"
                                  className="shrink-0 p-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-white transition-colors cursor-pointer"
                              >
                                  <X className="w-4 h-4" />
                              </button>
                          </div>
                          <div className="flex-1 min-h-0 w-full max-w-4xl flex items-center justify-center">
                              <div
                                  className="max-h-full max-w-full rounded-2xl bg-[#0D0D10] p-2.5 border border-white/[0.1] overflow-hidden flex items-center justify-center"
                                  onClick={(e) => e.stopPropagation()}
                              >
                                  <img
                                      src={lightbox.src}
                                      alt={lightbox.label}
                                      referrerPolicy="no-referrer"
                                      className="block max-w-full max-h-[calc(100dvh-8rem)] w-auto h-auto object-contain rounded-xl"
                                  />
                              </div>
                          </div>
                          <div className="shrink-0 h-1" aria-hidden="true" />
                      </div>,
                      document.body
                  )
                : null}
        </section>
    );
};

export default TestimonialsEditor;
