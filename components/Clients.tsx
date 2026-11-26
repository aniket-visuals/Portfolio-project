import React, { useState } from 'react';
import { usePortfolioData, ClientItem } from '../hooks/usePortfolioData';

const isSafeExternalUrl = (raw?: string): boolean => {
    if (!raw) return false;
    try {
        const parsed = new URL(raw.trim());
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
};

const isSafeImageSrc = (raw?: string): boolean => {
    if (!raw) return false;
    const trimmed = raw.trim();
    if (trimmed.startsWith('/')) return true;
    return isSafeExternalUrl(trimmed);
};

const getInitials = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CL';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const ClientMarqueeItem: React.FC<{ client: ClientItem }> = ({ client }) => {
    const [imgFailed, setImgFailed] = useState(false);
    const validImg = isSafeImageSrc(client.img) && !imgFailed;
    const validProfile = isSafeExternalUrl(client.profileUrl);

    const content = (
        <div className="flex items-center gap-4 shrink-0">
            <div className="w-12 h-12 rounded-full overflow-hidden bg-[#141417] border border-white/[0.1] flex items-center justify-center shrink-0">
                {validImg ? (
                    <img
                        src={client.img}
                        alt={client.name || 'Client'}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <span className="text-xs font-semibold text-[#F5A900] tracking-wide">
                        {getInitials(client.name || 'Client')}
                    </span>
                )}
            </div>
            <div className="flex flex-col items-start justify-center">
                <span className="text-[15px] font-semibold text-[#F5A900] whitespace-nowrap">
                    {client.name || 'Featured Client'}
                </span>
                {client.stat && (
                    <span className="text-[13.5px] font-medium text-white whitespace-nowrap">
                        {client.stat}
                    </span>
                )}
            </div>
        </div>
    );

    if (validProfile && client.profileUrl) {
        return (
            <a
                href={client.profileUrl.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="group transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A900]/70 rounded-full"
            >
                {content}
            </a>
        );
    }

    return content;
};

const Clients: React.FC = () => {
    const { data } = usePortfolioData();
    const clients = (data.clients || []).filter(
        (c) => Boolean(c.name?.trim() || c.stat?.trim() || c.img?.trim())
    );

    if (clients.length === 0) return null;

    // Ensure enough items in each track half for a seamless marquee loop
    const repeatCount = clients.length < 4 ? Math.ceil(4 / clients.length) : 1;
    const trackItems: ClientItem[] = [];
    for (let r = 0; r < repeatCount; r++) {
        trackItems.push(...clients);
    }

    return (
        <section className="w-full flex flex-col items-center gap-12 bg-[#030303] py-16 z-20 relative">
            {/* Header Line & Pill */}
            <div className="relative w-full max-w-lg mx-auto flex items-center justify-center">
                <div className="absolute left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#F5A900]/60 to-transparent"></div>
                <div className="relative px-8 py-2 rounded-full bg-[#050505] border border-[#F5A900]/40 shadow-[0_0_15px_rgba(245,169,0,0.15)] text-[#eaeaea] text-sm font-medium tracking-wide">
                    My Clients
                </div>
            </div>

            {/* Scrolling Marquee */}
            <div
                className="w-full max-w-4xl mx-auto overflow-hidden relative"
                style={{
                    maskImage:
                        'linear-gradient(to right, transparent 0%, black 20%, black 80%, transparent 100%)',
                    WebkitMaskImage:
                        'linear-gradient(to right, transparent 0%, black 20%, black 80%, transparent 100%)',
                }}
            >
                <div className="flex w-max animate-[marquee_20s_linear_infinite]">
                    {[0, 1].map((set) => (
                        <div key={set} className="flex gap-16 items-center px-8">
                            {trackItems.map((client, idx) => (
                                <ClientMarqueeItem
                                    key={`${set}-${idx}-${client.name}`}
                                    client={client}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default Clients;
