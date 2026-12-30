import React from 'react';

const MUX_PLAYBACK_ID = '8Qir9jcO8G02X7yw59thB3IwQqdPME00TEtvNheqHcUNg';
const SHOWREEL_EMBED_URL = `https://player.mux.com/${MUX_PLAYBACK_ID}?autoplay=true&muted=true&loop=true&accent-color=%23fcb632&metadata-video-title=Showreel`;

const Showreel: React.FC = () => {
    return (
        <section id="showreel" className="py-10 px-4 relative mt-16 md:mt-24">
            <div className="max-w-4xl mx-auto">
                <div className="text-center mb-6">
                    <span className="w-1 h-1 rounded-full bg-primary inline-block mb-2"></span>
                    <h2 className="text-2xl md:text-3xl font-bold mb-0 font-['Bricolage_Grotesque']">Showreel</h2>
                    <p className="text-xs md:text-sm text-gray-400">A glimpse of my creative journey in motion.</p>
                </div>

                <div className="relative aspect-video glass-panel rounded-lg overflow-hidden mb-4 border border-white/10 bg-black">
                    <iframe
                        src={SHOWREEL_EMBED_URL}
                        title="Showreel"
                        className="w-full h-full border-0"
                        allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;"
                        allowFullScreen
                    />
                </div>

                <div className="flex justify-center mt-2">
                    <div className="flex flex-wrap justify-center gap-2 text-[8px] font-bold tracking-widest text-primary uppercase">
                        <span>Video Editing</span>
                        <span className="text-gray-600">|</span>
                        <span>Motion Graphics</span>
                        <span className="text-gray-600">|</span>
                        <span>Saas Video</span>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Showreel;