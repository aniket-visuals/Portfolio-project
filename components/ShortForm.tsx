import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePortfolioData } from '../hooks/usePortfolioData';
import { ArrowRight, Play } from 'lucide-react';
import {
    extractYouTubeShortId,
    extractGoogleDriveFileId,
    getYouTubeShortEmbedUrl,
    getYouTubeShortThumbnailUrl,
    getYouTubeShortFallbackThumbnailUrl,
    getGoogleDriveEmbedUrl,
    getGoogleDriveThumbnailUrl,
} from '../lib/shortFormVideo';

const ShortVideoItem: React.FC<{ videoUrl: string; index: number }> = ({ videoUrl, index }) => {
    const [isPlaying, setIsPlaying] = useState(false);
    const [thumbUrl, setThumbUrl] = useState<string>('');
    const [thumbError, setThumbError] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);
    const youtubeId = extractYouTubeShortId(videoUrl);
    const driveId = !youtubeId ? extractGoogleDriveFileId(videoUrl) : null;

    React.useEffect(() => {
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
        if (videoRef.current) {
            if (videoRef.current.paused) {
                videoRef.current.play().catch(() => {});
            } else {
                videoRef.current.pause();
            }
        }
    };

    if (youtubeId) {
        return (
            <div className="group hover-trigger relative aspect-[9/16] glass-panel rounded-lg overflow-hidden border border-white/5 bg-black transition-colors duration-300 hover:border-primary/40">
                {!isPlaying ? (
                    <button
                        type="button"
                        onClick={() => setIsPlaying(true)}
                        aria-label={`Play YouTube Short ${index + 1}`}
                        className="absolute inset-0 w-full h-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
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
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 transition-colors duration-300 group-hover:bg-black/25">
                            <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center pl-1 shadow-[0_0_30px_rgba(252,182,50,0.5)] transform group-hover:scale-110 transition-transform duration-300">
                                <Play className="w-6 h-6 text-black fill-current" />
                            </div>
                        </div>
                    </button>
                ) : (
                    <iframe
                        src={getYouTubeShortEmbedUrl(youtubeId, true)}
                        title={`Short ${index + 1}`}
                        className="w-full h-full absolute inset-0 border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                    />
                )}
            </div>
        );
    }

    if (driveId) {
        return (
            <div className="group hover-trigger relative aspect-[9/16] glass-panel rounded-lg overflow-hidden border border-white/5 bg-black transition-colors duration-300 hover:border-primary/40">
                {!isPlaying ? (
                    <button
                        type="button"
                        onClick={() => setIsPlaying(true)}
                        aria-label={`Play Google Drive Short ${index + 1}`}
                        className="absolute inset-0 w-full h-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70"
                    >
                        {!thumbError && thumbUrl ? (
                            <img
                                src={thumbUrl}
                                alt={`Short ${index + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                onError={() => setThumbError(true)}
                            />
                        ) : (
                            <div className="w-full h-full bg-[#111114]" />
                        )}
                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 transition-colors duration-300 group-hover:bg-black/25">
                            <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center pl-1 shadow-[0_0_30px_rgba(252,182,50,0.5)] transform group-hover:scale-110 transition-transform duration-300">
                                <Play className="w-6 h-6 text-black fill-current" />
                            </div>
                        </div>
                    </button>
                ) : (
                    <iframe
                        src={getGoogleDriveEmbedUrl(driveId)}
                        title={`Short ${index + 1}`}
                        className="w-full h-full absolute inset-0 border-0"
                        allow="autoplay; fullscreen"
                        allowFullScreen
                    />
                )}
            </div>
        );
    }

    return (
        <div className="group hover-trigger relative aspect-[9/16] glass-panel rounded-lg overflow-hidden border border-white/5 transition-colors duration-300 group-hover:border-primary/40">
            <video 
                ref={videoRef}
                className="w-full h-full object-cover" 
                src={videoUrl} 
                title={`Short ${index}`} 
                controls
                playsInline
                loop
                poster={videoUrl.replace(/\.[^.]+$/, '.jpg')}
                disablePictureInPicture
                controlsList="nodownload noplaybackrate"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
            ></video>
            
            {/* Overlay over the top 75% to allow click-to-pause without interfering with native controls at the bottom */}
            <div 
                className="absolute inset-x-0 top-0 h-[75%] cursor-pointer z-10"
                onClick={togglePlay}
            />

            {!isPlaying && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 pointer-events-none transition-opacity duration-300 z-20">
                    <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center pl-1 shadow-[0_0_30px_rgba(252,182,50,0.5)] transform group-hover:scale-110 transition-transform duration-300">
                        <Play className="w-6 h-6 text-black fill-current" />
                    </div>
                </div>
            )}
        </div>
    );
};

const ShortForm: React.FC = () => {
    const { data } = usePortfolioData();
    const VIDEOS = (data.shortform || []).slice(0, 4);

    return (
        <section id="short-form" className="py-10 px-4">
            <div className="max-w-4xl mx-auto">
                <div className="text-center mb-5">
                    <span className="w-1 h-1 rounded-full bg-primary inline-block mb-2"></span>
                    <h3 className="text-2xl md:text-3xl font-bold font-['Bricolage_Grotesque']">Short Form Content</h3>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {VIDEOS.map((videoUrl, index) => (
                        <ShortVideoItem key={index} videoUrl={videoUrl} index={index} />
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
        </section>
    );
};

export default ShortForm;
