import React from 'react';
import { Star } from 'lucide-react';

const Hero: React.FC = () => {
    const handleScroll = (e: React.MouseEvent<HTMLAnchorElement, MouseEvent>, targetId: string) => {
        e.preventDefault();
        const target = document.getElementById(targetId);
        if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
        }
    };

    return (
        <section className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden pt-12 bg-[#030303]">
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none bg-[#030303]">
                {/* 1. WARM ATMOSPHERIC GRADIENT (UPPER-MIDDLE) */}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_30%,rgba(45,30,15,0.4)_0%,transparent_100%)]"></div>
                
                {/* 2. DISTANT PARTICLES / STARS */}
                <div className="absolute inset-0 opacity-40">
                    <div className="absolute w-[2px] h-[2px] bg-white rounded-full top-[20%] left-[15%] blur-[0.5px] animate-pulse"></div>
                    <div className="absolute w-[1.5px] h-[1.5px] bg-white rounded-full top-[35%] left-[80%] opacity-50"></div>
                    <div className="absolute w-[3px] h-[3px] bg-[#F5A900] rounded-full top-[10%] left-[60%] opacity-30 blur-[1px]"></div>
                    <div className="absolute w-[2px] h-[2px] bg-white rounded-full top-[45%] left-[25%] opacity-60"></div>
                    <div className="absolute w-[2px] h-[2px] bg-[#F5A900] rounded-full top-[25%] left-[40%] opacity-40 animate-pulse" style={{ animationDelay: '1s' }}></div>
                    <div className="absolute w-[1px] h-[1px] bg-white rounded-full top-[55%] left-[75%] opacity-70"></div>
                    <div className="absolute w-[2px] h-[2px] bg-white rounded-full top-[15%] left-[90%] opacity-40 blur-[0.5px]"></div>
                    <div className="absolute w-[2px] h-[2px] bg-white rounded-full top-[30%] left-[5%] opacity-30"></div>
                </div>

                {/* 2.5 SHOOTING STARS */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-80 z-0">
                    <div className="absolute top-[0%] left-[10%] h-[2px] bg-gradient-to-r from-transparent via-white to-transparent animate-shooting-star" style={{ animationDelay: '0s', boxShadow: '0 0 20px 2px rgba(255,255,255,0.8)' }}></div>
                    <div className="absolute top-[20%] left-[-10%] h-[2px] bg-gradient-to-r from-transparent via-[#F5A900] to-transparent animate-shooting-star" style={{ animationDelay: '3s', boxShadow: '0 0 20px 2px rgba(245,169,0,0.8)' }}></div>
                    <div className="absolute top-[5%] left-[30%] h-[2px] bg-gradient-to-r from-transparent via-white to-transparent animate-shooting-star" style={{ animationDelay: '6s', boxShadow: '0 0 20px 2px rgba(255,255,255,0.8)' }}></div>
                </div>

                {/* 3. DIMENSIONAL HORIZON ARC (LOWER-MIDDLE) */}
                <div className="absolute left-1/2 top-[80%] md:top-[85%] w-[200vw] h-[200vw] md:w-[150vw] md:h-[150vw] -translate-x-1/2 rounded-[50%] border-t border-[#F5A900]/50 shadow-[0_-20px_80px_rgba(245,169,0,0.4)] bg-[#030303] overflow-hidden">
                    {/* Intense glow at the peak of the arc */}
                    <div className="absolute top-[-3px] left-1/2 -translate-x-1/2 w-[50%] md:w-[40%] h-[6px] bg-[#F5A900]/80 blur-[15px]"></div>
                    <div className="absolute top-[-1px] left-1/2 -translate-x-1/2 w-[30%] md:w-[20%] h-[3px] bg-[#FFC555] blur-[5px]"></div>
                </div>

                {/* 4. FILM GRAIN / NOISE */}
                <div className="absolute inset-0 opacity-[0.04] pointer-events-none mix-blend-screen" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.65%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }}></div>

                {/* 5. VIGNETTE & PROTECTOR */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(3,3,3,0.5)_100%)] pointer-events-none"></div>

                {/* 6. BOTTOM ATMOSPHERIC FADE TO SHOWREEL */}
                <div className="absolute bottom-0 left-0 right-0 h-[10vh] bg-gradient-to-b from-transparent to-[#030303] z-[60] pointer-events-none"></div>
            </div>

            <div className="relative z-10 text-center px-4 w-full max-w-4xl mx-auto pb-16 -mt-8 md:-mt-16">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 mb-10 backdrop-blur-sm opacity-0 animate-slide-up-elastic">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-blink shadow-[0_0_8px_2px_rgba(34,197,94,0.6)]"></span>
                    <span className="text-[11px] font-bold tracking-widest text-gray-300 uppercase">Open to work</span>
                </div>

                <h1 className="text-[26px] md:text-[46px] lg:text-[66px] font-bold tracking-[1px] mb-4 leading-tight opacity-0 animate-slide-up-elastic font-['Bricolage_Grotesque']" style={{ animationDelay: '0.1s' }}>
                    <span className="relative inline-block -mt-[7px] -mb-[8px]">
                        Your Next Partner
                        <span className="absolute -right-[1.1em] top-0 text-primary animate-float">✦</span>
                    </span>
                    <br />
                    <a href="#showreel" className="text-gradient hover-trigger cursor-pointer transition-opacity hover:opacity-80 font-['Bricolage_Grotesque']">
                        In Content Creation
                    </a>
                </h1>

                <p className="text-gray-400 text-sm mb-8 max-w-xl mx-auto leading-relaxed opacity-0 animate-slide-up-elastic" style={{ animationDelay: '0.2s' }}>
                    Handling everything your brand needs to grow online.
                </p>

                <div className="flex flex-row items-center justify-center gap-4 mb-12 opacity-0 animate-slide-up-elastic" style={{ animationDelay: '0.3s' }}>
                    <a 
                        href="#contact" 
                        onClick={(e) => handleScroll(e, 'contact')}
                        className="px-6 py-3 rounded-full text-sm font-bold w-auto hover-trigger btn-liquid-primary"
                    >
                        Book a Call
                    </a>
                    <a 
                        href="#showreel" 
                        onClick={(e) => handleScroll(e, 'showreel')}
                        className="px-6 py-3 rounded-full text-sm font-bold w-auto hover-trigger btn-liquid-secondary"
                    >
                        See Portfolio
                    </a>
                </div>
            </div>
            
        </section>
    );
};

export default Hero;