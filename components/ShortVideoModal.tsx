import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import {
    extractYouTubeShortId,
    extractGoogleDriveFileId,
    getYouTubeShortEmbedUrl,
    getYouTubeShortWatchUrl,
    getGoogleDriveEmbedUrl,
    getGoogleDriveViewUrl,
    isSafeExternalUrl,
} from '../lib/shortFormVideo';

interface ShortVideoModalProps {
    videoUrl: string;
    title: string;
    onClose: () => void;
    onPrev?: () => void;
    onNext?: () => void;
}

const ShortVideoModal: React.FC<ShortVideoModalProps> = ({
    videoUrl,
    title,
    onClose,
    onPrev,
    onNext,
}) => {
    const trimmedUrl = (videoUrl || '').trim();
    const youtubeId = extractYouTubeShortId(trimmedUrl);
    const driveId = !youtubeId ? extractGoogleDriveFileId(trimmedUrl) : null;

    const externalHref = youtubeId
        ? getYouTubeShortWatchUrl(youtubeId)
        : driveId
        ? getGoogleDriveViewUrl(driveId)
        : isSafeExternalUrl(trimmedUrl)
        ? trimmedUrl
        : '';

    const externalLabel = youtubeId
        ? 'Open on YouTube'
        : driveId
        ? 'Open in Drive'
        : 'Open Video';

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            } else if (e.key === 'ArrowLeft' && onPrev) {
                onPrev();
            } else if (e.key === 'ArrowRight' && onNext) {
                onNext();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [onClose, onPrev, onNext]);

    const modalContent = (
        <div
            className="fixed inset-0 z-[999] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
            onClick={onClose}
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            {onPrev && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onPrev();
                    }}
                    aria-label="Previous short"
                    className="hidden sm:flex absolute left-4 md:left-8 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] items-center justify-center text-white transition-colors z-10 cursor-pointer"
                >
                    <ChevronLeft className="w-5 h-5" />
                </button>
            )}

            <div
                className="relative flex flex-col items-center w-full max-w-[460px] gap-3"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="w-full flex items-center justify-between gap-3 px-1">
                    <span className="text-xs font-medium text-zinc-300 truncate">{title}</span>
                    <div className="flex items-center gap-2 shrink-0">
                        {externalHref && (
                            <a
                                href={externalHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-xs font-medium text-zinc-200 transition-colors"
                            >
                                <span>{externalLabel}</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close video"
                            className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.12] flex items-center justify-center text-white transition-colors cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <div className="w-full h-[min(82dvh,780px)] rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl">
                    {youtubeId ? (
                        <iframe
                            key={youtubeId}
                            src={getYouTubeShortEmbedUrl(youtubeId, true)}
                            title={title}
                            className="w-full h-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                        />
                    ) : driveId ? (
                        <iframe
                            key={driveId}
                            src={getGoogleDriveEmbedUrl(driveId)}
                            title={title}
                            className="w-full h-full border-0"
                            allow="autoplay; fullscreen"
                            allowFullScreen
                        />
                    ) : (
                        <video
                            key={trimmedUrl}
                            src={trimmedUrl}
                            title={title}
                            controls
                            autoPlay
                            loop
                            playsInline
                            disablePictureInPicture
                            controlsList="nodownload noplaybackrate"
                            className="w-full h-full object-contain bg-black"
                        />
                    )}
                </div>

                {(onPrev || onNext) && (
                    <div className="flex sm:hidden items-center justify-center gap-4 pt-1">
                        {onPrev && (
                            <button
                                type="button"
                                onClick={onPrev}
                                aria-label="Previous short"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.12] text-xs font-medium text-white"
                            >
                                <ChevronLeft className="w-4 h-4" />
                                <span>Prev</span>
                            </button>
                        )}
                        {onNext && (
                            <button
                                type="button"
                                onClick={onNext}
                                aria-label="Next short"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.12] text-xs font-medium text-white"
                            >
                                <span>Next</span>
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                )}
            </div>

            {onNext && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onNext();
                    }}
                    aria-label="Next short"
                    className="hidden sm:flex absolute right-4 md:right-8 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/[0.14] items-center justify-center text-white transition-colors z-10 cursor-pointer"
                >
                    <ChevronRight className="w-5 h-5" />
                </button>
            )}
        </div>
    );

    if (typeof document === 'undefined') return null;
    return createPortal(modalContent, document.body);
};

export default ShortVideoModal;
