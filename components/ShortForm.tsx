import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePortfolioData } from '../hooks/usePortfolioData';
import { ArrowRight, Play } from 'lucide-react';
import {
    extractYouTubeShortId,
    extractGoogleDriveFileId,
    getYouTubeShortThumbnailUrl,
    getYouTubeShortFallbackThumbnailUrl,
    getGoogleDriveThumbnailUrl,
} from '../lib/shortFormVideo';
import ShortVideoModal from './ShortVideoModal';

const ShortVideoCard: React.FC<{
    videoUrl: string;
    index: number;
    onOpen: () => void;
}> = ({ videoUrl, index, onOpen }) => {
    const [thumbUrl, setThumbUrl] = useState<string>('');
    const [thumbError, setThumbError] = useState(false);
    const youtubeId = extractYouTubeShortId(videoUrl);
    const driveId = !youtubeId ? extractGoogleDriveFileId(videoUrl) : null;

    React.useEffect(() => {
        setThumbError(false);
        if (youtubeId) {
            setThumbUrl(getYouTubeShortThumbnailUrl(youtubeId));
        } else if (driveId) {
            setThumbUrl(getGoogleDriveThumbnailUrl(driveId));
        } else {
            setThumbUrl('');
        }
    }, [youtubeId, driveId, videoUrl]);

    return (
        <div className="group hover-trigger relative aspect-[9/16] glass-panel rounded-lg overflow-hidden border border-white/5 bg-black transition-colors duration-300 hover:border-primary/40">
            <button
                type="button"
                onClick={onOpen}
                aria-label={`Play Short ${index + 1}`}
                className="absolute inset-0 w-full h-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
            >
                {youtubeId ? (
                    <img
                        src={thumbUrl || getYouTubeShortFallbackThumbnailUrl(youtubeId)}
                        alt={`Short ${index + 1}`}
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
                ) : driveId ? (
                    !thumbError && thumbUrl ? (
                        <img
                            src={thumbUrl}
                            alt={`Short ${index + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            onError={() => setThumbError(true)}
                        />
                    ) : (
                        <div className="w-full h-full bg-[#111114]" />
                    )
                ) : (
                    <video
                        className="w-full h-full object-cover pointer-events-none transition-transform duration-500 group-hover:scale-[1.03]"
                        src={videoUrl}
                        poster={videoUrl.replace(/\.[^.]+$/, '.jpg')}
                        muted
                        playsInline
                        preload="metadata"
                    />
                )}

                <div className="absolute inset-0 flex items-center justify-center bg-black/35 transition-colors duration-300 group-hover:bg-black/20">
                    <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center pl-1 shadow-[0_0_30px_rgba(252,182,50,0.5)] transform group-hover:scale-110 transition-transform duration-300">
                        <Play className="w-6 h-6 text-black fill-current" />
                    </div>
                </div>
            </button>
        </div>
    );
};

const ShortForm: React.FC = () => {
    const { data } = usePortfolioData();
    const VIDEOS = (data.shortform || []).slice(0, 4);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    return (
        <section id="short-form" className="py-10 px-4">
            <div className="max-w-4xl mx-auto">
                <div className="text-center mb-5">
                    <span className="w-1 h-1 rounded-full bg-primary inline-block mb-2"></span>
                    <h3 className="text-2xl md:text-3xl font-bold font-['Bricolage_Grotesque']">Short Form Content</h3>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {VIDEOS.map((videoUrl, index) => (
                        <ShortVideoCard
                            key={index}
                            videoUrl={videoUrl}
                            index={index}
                            onOpen={() => setActiveIndex(index)}
                        />
                    ))}
                </div>
                <div className="text-center mt-12">
                    <Link
                        to="/edits/short-form"
                        className="px-6 py-3 rounded-full text-[10px] font-bold inline-flex items-center gap-2 hover-trigger btn-liquid-secondary"
                    >
                        Explore More Edits <ArrowRight className="w-3 h-3" />
                    </Link>
                </div>
            </div>

            {activeIndex !== null && VIDEOS[activeIndex] && (
                <ShortVideoModal
                    videoUrl={VIDEOS[activeIndex]}
                    title={`Short ${activeIndex + 1} of ${VIDEOS.length}`}
                    onClose={() => setActiveIndex(null)}
                    onPrev={
                        VIDEOS.length > 1
                            ? () => setActiveIndex((prev) => (prev === null ? null : (prev - 1 + VIDEOS.length) % VIDEOS.length))
                            : undefined
                    }
                    onNext={
                        VIDEOS.length > 1
                            ? () => setActiveIndex((prev) => (prev === null ? null : (prev + 1) % VIDEOS.length))
                            : undefined
                    }
                />
            )}
        </section>
    );
};

export default ShortForm;
