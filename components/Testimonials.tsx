import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { usePortfolioData } from '../hooks/usePortfolioData';
import { ChevronLeft, ChevronRight, X, Maximize2, MessageSquareQuote } from 'lucide-react';
import { CLIENT_LOVE_PLACEHOLDERS as PLACEHOLDER_SCREENSHOTS } from './clientLovePlaceholders';

interface WallScreenshot {
    id: string;
    src: string;
    author: string;
    role: string;
    quote: string;
}

const ScreenshotTile: React.FC<{
    item: WallScreenshot;
    onOpen: () => void;
}> = ({ item, onOpen }) => {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFailed(false);
    }, [item.src]);

    return (
        <figure className="break-inside-avoid mb-4">
            <button
                type="button"
                onClick={onOpen}
                aria-label={`View client feedback from ${item.author || 'client'}`}
                className="group relative block w-full text-left rounded-2xl bg-[#0D0D10] p-2.5 border border-white/[0.08] hover:border-[#fcb632]/40 shadow-[0_12px_36px_rgba(0,0,0,0.65)] transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
            >
                <div className="relative rounded-xl overflow-hidden bg-[#141418]">
                    {!failed ? (
                        <img
                            src={item.src}
                            alt={
                                item.author
                                    ? `Client feedback from ${item.author}`
                                    : 'Client feedback screenshot'
                            }
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() => setFailed(true)}
                            className="w-full h-auto block object-cover transition-transform duration-300 group-hover:scale-[1.015]"
                        />
                    ) : (
                        <div className="p-6 flex flex-col gap-3 bg-[#141418] text-left">
                            <MessageSquareQuote className="w-5 h-5 text-[#fcb632]" />
                            {item.quote && (
                                <p className="text-sm text-zinc-200 leading-relaxed">
                                    &ldquo;{item.quote}&rdquo;
                                </p>
                            )}
                            {item.author && (
                                <div className="text-xs text-zinc-400">
                                    <span className="text-white font-medium">{item.author}</span>
                                    {item.role && (
                                        <>
                                            <span aria-hidden="true" className="mx-1.5 text-zinc-600">
                                                ·
                                            </span>
                                            <span>{item.role}</span>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Subtle hover expand affordance */}
                    <div className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-black/75 border border-white/[0.14] text-white backdrop-blur-sm">
                            <Maximize2 className="w-3.5 h-3.5" />
                        </span>
                    </div>
                </div>
            </button>
        </figure>
    );
};

const Testimonials: React.FC = () => {
    const { data } = usePortfolioData();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [modalImgFailed, setModalImgFailed] = useState(false);

    const wallItems: WallScreenshot[] = useMemo(() => {
        const list = data.testimonials || [];
        if (list.length === 0) {
            return PLACEHOLDER_SCREENSHOTS.map((src, idx) => ({
                id: `placeholder-${idx}`,
                src,
                author: '',
                role: '',
                quote: '',
            }));
        }

        return list.map((item, idx) => ({
            id: `client-${idx}`,
            src:
                item.proofImage && item.proofImage.trim().length > 0
                    ? item.proofImage.trim()
                    : PLACEHOLDER_SCREENSHOTS[idx % PLACEHOLDER_SCREENSHOTS.length],
            author: item.author || '',
            role: item.role || '',
            quote: item.quote || '',
        }));
    }, [data.testimonials]);

    const activeItem = activeIndex !== null ? wallItems[activeIndex] : null;

    useEffect(() => {
        setModalImgFailed(false);
    }, [activeItem?.src, activeIndex]);

    // Keyboard navigation and scroll lock inside lightbox modal
    useEffect(() => {
        if (activeIndex === null) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setActiveIndex(null);
            } else if (e.key === 'ArrowRight') {
                setActiveIndex((prev) =>
                    prev === null ? null : (prev + 1) % wallItems.length
                );
            } else if (e.key === 'ArrowLeft') {
                setActiveIndex((prev) =>
                    prev === null
                        ? null
                        : (prev - 1 + wallItems.length) % wallItems.length
                );
            }
        };

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [activeIndex, wallItems.length]);

    const modal =
        activeItem && activeIndex !== null ? (
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Client feedback preview"
                className="fixed inset-0 z-[999] h-[100dvh] w-screen overflow-hidden flex flex-col items-center justify-between bg-black/92 backdrop-blur-md p-4 sm:p-6 md:p-8 gap-3 sm:gap-5"
                onClick={() => setActiveIndex(null)}
            >
                {/* Top Bar inside Modal */}
                <div
                    className="shrink-0 w-full max-w-5xl flex items-center justify-between gap-4 text-xs text-zinc-400"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono tabular-nums text-[#fcb632]">
                            {String(activeIndex + 1).padStart(2, '0')} /{' '}
                            {String(wallItems.length).padStart(2, '0')}
                        </span>
                        {activeItem.author && (
                            <>
                                <span aria-hidden="true" className="text-zinc-600">
                                    ·
                                </span>
                                <span className="text-white font-medium truncate">
                                    {activeItem.author}
                                </span>
                            </>
                        )}
                        {activeItem.role && (
                            <>
                                <span aria-hidden="true" className="text-zinc-600 hidden sm:inline">
                                    ·
                                </span>
                                <span className="text-zinc-400 truncate hidden sm:inline">
                                    {activeItem.role}
                                </span>
                            </>
                        )}
                    </div>

                    <button
                        type="button"
                        aria-label="Close preview"
                        className="shrink-0 p-2 rounded-lg text-zinc-300 hover:text-white bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.1] transition-colors cursor-pointer"
                        onClick={() => setActiveIndex(null)}
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Image Stage + Prev/Next */}
                <div
                    className="relative flex-1 min-h-0 w-full max-w-5xl flex items-center justify-center sm:px-14"
                    onClick={(e) => e.stopPropagation()}
                >
                    {wallItems.length > 1 && (
                        <button
                            type="button"
                            aria-label="Previous screenshot"
                            onClick={() =>
                                setActiveIndex(
                                    (activeIndex - 1 + wallItems.length) %
                                        wallItems.length
                                )
                            }
                            className="absolute left-1 sm:left-0 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-[#121216]/90 hover:bg-[#1b1b22] border border-white/[0.14] flex items-center justify-center text-white shadow-lg transition-colors cursor-pointer"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                    )}

                    <div className="max-h-full max-w-full rounded-2xl bg-[#0D0D10] p-2 sm:p-2.5 border border-white/[0.1] shadow-2xl flex items-center justify-center overflow-hidden">
                        {!modalImgFailed ? (
                            <img
                                src={activeItem.src}
                                alt={
                                    activeItem.author
                                        ? `Client feedback from ${activeItem.author}`
                                        : 'Client feedback screenshot'
                                }
                                referrerPolicy="no-referrer"
                                onError={() => setModalImgFailed(true)}
                                className="block max-w-full max-h-[calc(100dvh-9rem)] w-auto h-auto object-contain rounded-xl select-none"
                            />
                        ) : (
                            <div className="p-8 sm:p-10 max-w-md flex flex-col gap-3 bg-[#141418] rounded-xl text-left">
                                <MessageSquareQuote className="w-6 h-6 text-[#fcb632]" />
                                <p className="text-sm text-zinc-200 leading-relaxed">
                                    {activeItem.quote
                                        ? `“${activeItem.quote}”`
                                        : 'Client feedback screenshot could not be loaded.'}
                                </p>
                                {activeItem.author && (
                                    <div className="text-xs text-zinc-400">
                                        <span className="text-white font-medium">
                                            {activeItem.author}
                                        </span>
                                        {activeItem.role && (
                                            <>
                                                <span aria-hidden="true" className="mx-1.5 text-zinc-600">
                                                    ·
                                                </span>
                                                <span>{activeItem.role}</span>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {wallItems.length > 1 && (
                        <button
                            type="button"
                            aria-label="Next screenshot"
                            onClick={() =>
                                setActiveIndex((activeIndex + 1) % wallItems.length)
                            }
                            className="absolute right-1 sm:right-0 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-[#121216]/90 hover:bg-[#1b1b22] border border-white/[0.14] flex items-center justify-center text-white shadow-lg transition-colors cursor-pointer"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    )}
                </div>

                {/* Bottom Spacer for Visual Balance */}
                <div className="shrink-0 h-1 sm:h-3" aria-hidden="true" />
            </div>
        ) : null;

    return (
        <section id="testimonials" className="py-20 px-4 relative overflow-hidden">
            <div className="max-w-5xl mx-auto">
                {/* Section Header */}
                <div className="text-center mb-12 space-y-2">
                    <span className="w-1 h-1 rounded-full bg-primary inline-block mb-1" />
                    <h2 className="text-2xl md:text-3xl font-bold font-['Bricolage_Grotesque'] text-white">
                        Client Love
                    </h2>
                    <p className="text-xs sm:text-sm text-zinc-400">
                        Unfiltered reactions from creators, agencies, and founders
                    </p>
                </div>

                {/* 3-Column Masonry Screenshot Wall */}
                <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
                    {wallItems.map((item, idx) => (
                        <ScreenshotTile
                            key={item.id}
                            item={item}
                            onOpen={() => setActiveIndex(idx)}
                        />
                    ))}
                </div>
            </div>

            {modal && typeof document !== 'undefined' ? createPortal(modal, document.body) : null}
        </section>
    );
};

export default Testimonials;