import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
    LayoutGrid,
    BarChart3,
    Users,
    Sparkles,
    Film,
    Mic,
    Smartphone,
    MessageSquareQuote,
    ExternalLink,
    LogOut,
    X,
} from 'lucide-react';
import { PortfolioData } from '../../hooks/usePortfolioData';

export type AdminCategory =
    | 'overview'
    | 'analytics'
    | 'clients'
    | 'saas'
    | 'longform'
    | 'podcast'
    | 'shortform'
    | 'testimonials';

interface AdminSidebarProps {
    activeCategory: AdminCategory;
    onSelectCategory: (category: AdminCategory) => void;
    data: PortfolioData;
    analyticsViewsCount: number;
    user: User;
    onLogout: () => void;
    mobileOpen: boolean;
    onCloseMobile: () => void;
}

export type ContentCategory = Exclude<AdminCategory, 'overview' | 'analytics'>;

export const CATEGORY_META: Record<
    ContentCategory,
    {
        label: string;
        shortLabel: string;
        description: string;
        itemSingular: string;
        icon: React.ComponentType<{ className?: string }>;
    }
> = {
    clients: {
        label: 'My Clients',
        shortLabel: 'My Clients',
        description: 'Scrolling marquee of featured clients auto-imported from social profile links.',
        itemSingular: 'Client',
        icon: Users,
    },
    saas: {
        label: 'SaaS Explainer',
        shortLabel: 'SaaS Explainer',
        description: 'Product launch videos, motion explainers, and Behance case links.',
        itemSingular: 'Video',
        icon: Sparkles,
    },
    longform: {
        label: 'Long Form',
        shortLabel: 'Long Form',
        description: 'High-retention YouTube storytelling, documentaries, and deep dives.',
        itemSingular: 'Video',
        icon: Film,
    },
    podcast: {
        label: 'Podcast',
        shortLabel: 'Podcast',
        description: 'Multi-cam podcast episodes, dynamic intros, and visual podcast edits.',
        itemSingular: 'Video',
        icon: Mic,
    },
    shortform: {
        label: 'Short Form',
        shortLabel: 'Short Form',
        description: 'YouTube Shorts, Google Drive videos, and vertical reels showcased in the short-form section.',
        itemSingular: 'Short',
        icon: Smartphone,
    },
    testimonials: {
        label: 'Client Love',
        shortLabel: 'Client Love',
        description: 'Masonry wall of client feedback screenshots from Discord, Slack, and DMs.',
        itemSingular: 'Screenshot',
        icon: MessageSquareQuote,
    },
};

const CATEGORY_ORDER: ContentCategory[] = [
    'clients',
    'saas',
    'longform',
    'podcast',
    'shortform',
    'testimonials',
];

const LOGO_URL = 'https://ik.imagekit.io/nxo4uhz3l/Portfolio/Logo%20Dark.png';

const AdminSidebar: React.FC<AdminSidebarProps> = ({
    activeCategory,
    onSelectCategory,
    data,
    analyticsViewsCount,
    user,
    onLogout,
    mobileOpen,
    onCloseMobile,
}) => {
    const [logoError, setLogoError] = useState(false);
    const [avatarError, setAvatarError] = useState(false);

    const counts: Record<ContentCategory, number> = {
        clients: data.clients?.length || 0,
        saas: data.saas?.length || 0,
        longform: data.longform?.length || 0,
        podcast: data.podcast?.length || 0,
        shortform: data.shortform?.length || 0,
        testimonials: data.testimonials?.length || 0,
    };

    const totalItems =
        counts.clients +
        counts.saas +
        counts.longform +
        counts.podcast +
        counts.shortform +
        counts.testimonials;

    const handleSelect = (category: AdminCategory) => {
        onSelectCategory(category);
        onCloseMobile();
    };

    const userInitial = (user.displayName || user.email || 'A').charAt(0).toUpperCase();

    const sidebarContent = (
        <aside className="flex h-full w-[268px] flex-col bg-[#09090B] border-r border-white/[0.08] select-none">
            {/* Brand Header */}
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.08] shrink-0">
                <a
                    href="/"
                    className="flex items-center gap-3 min-w-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70 rounded-lg"
                >
                    <div className="w-8 h-8 rounded-full bg-[#121215] border border-white/[0.12] flex items-center justify-center overflow-hidden shrink-0">
                        {!logoError ? (
                            <img
                                src={LOGO_URL}
                                alt="Editors Hub"
                                referrerPolicy="no-referrer"
                                onError={() => setLogoError(true)}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <span className="text-xs font-semibold text-[#fcb632] font-['Bricolage_Grotesque']">
                                EH
                            </span>
                        )}
                    </div>
                    <span className="text-[15px] font-semibold tracking-tight text-white font-['Bricolage_Grotesque'] whitespace-nowrap truncate">
                        Editors Hub
                    </span>
                </a>
                <button
                    type="button"
                    onClick={onCloseMobile}
                    aria-label="Close navigation menu"
                    className="lg:hidden p-2 -mr-2 text-zinc-400 hover:text-white rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            {/* Navigation List */}
            <nav
                aria-label="Admin categories"
                className="flex-1 overflow-y-auto px-3 py-5 space-y-6"
            >
                {/* Workspace Overview & Analytics */}
                <div className="space-y-1">
                    <button
                        type="button"
                        onClick={() => handleSelect('overview')}
                        aria-current={activeCategory === 'overview' ? 'page' : undefined}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70 ${
                            activeCategory === 'overview'
                                ? 'bg-white/[0.08] text-white ring-1 ring-white/[0.08]'
                                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                        }`}
                    >
                        <span className="flex items-center gap-3 min-w-0">
                            <LayoutGrid
                                className={`w-4 h-4 shrink-0 transition-colors ${
                                    activeCategory === 'overview'
                                        ? 'text-[#fcb632]'
                                        : 'text-zinc-500'
                                }`}
                            />
                            <span className="whitespace-nowrap truncate">Overview</span>
                        </span>
                        <span
                            className={`text-xs font-mono tabular-nums shrink-0 ${
                                activeCategory === 'overview'
                                    ? 'text-[#fcb632]'
                                    : 'text-zinc-500'
                            }`}
                        >
                            {totalItems}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleSelect('analytics')}
                        aria-current={activeCategory === 'analytics' ? 'page' : undefined}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70 ${
                            activeCategory === 'analytics'
                                ? 'bg-white/[0.08] text-white ring-1 ring-white/[0.08]'
                                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                        }`}
                    >
                        <span className="flex items-center gap-3 min-w-0">
                            <BarChart3
                                className={`w-4 h-4 shrink-0 transition-colors ${
                                    activeCategory === 'analytics'
                                        ? 'text-[#fcb632]'
                                        : 'text-zinc-500'
                                }`}
                            />
                            <span className="whitespace-nowrap truncate">Analytics</span>
                        </span>
                        <span
                            className={`text-xs font-mono tabular-nums shrink-0 ${
                                activeCategory === 'analytics'
                                    ? 'text-[#fcb632]'
                                    : 'text-zinc-500'
                            }`}
                        >
                            {analyticsViewsCount}
                        </span>
                    </button>
                </div>

                {/* Categories Group */}
                <div>
                    <div className="px-3 mb-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-zinc-500">
                            Categories
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-600">
                            6 sections
                        </span>
                    </div>
                    <ul className="space-y-1">
                        {CATEGORY_ORDER.map((key) => {
                            const meta = CATEGORY_META[key];
                            const Icon = meta.icon;
                            const isActive = activeCategory === key;
                            const count = counts[key];

                            return (
                                <li key={key}>
                                    <button
                                        type="button"
                                        onClick={() => handleSelect(key)}
                                        aria-current={isActive ? 'page' : undefined}
                                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70 ${
                                            isActive
                                                ? 'bg-white/[0.08] text-white ring-1 ring-white/[0.08]'
                                                : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                                        }`}
                                    >
                                        <span className="flex items-center gap-3 min-w-0">
                                            <Icon
                                                className={`w-4 h-4 shrink-0 transition-colors ${
                                                    isActive
                                                        ? 'text-[#fcb632]'
                                                        : 'text-zinc-500'
                                                }`}
                                            />
                                            <span className="whitespace-nowrap truncate">
                                                {meta.label}
                                            </span>
                                        </span>
                                        <span
                                            className={`text-xs font-mono tabular-nums shrink-0 ${
                                                isActive
                                                    ? 'text-[#fcb632]'
                                                    : 'text-zinc-500'
                                            }`}
                                        >
                                            {count}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                {/* External Site Link */}
                <div className="pt-4 border-t border-white/[0.06]">
                    <a
                        href="/"
                        className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                    >
                        <span className="flex items-center gap-3 min-w-0">
                            <ExternalLink className="w-4 h-4 text-zinc-500 shrink-0" />
                            <span className="whitespace-nowrap truncate">View Live Site</span>
                        </span>
                    </a>
                </div>
            </nav>

            {/* Account Footer */}
            <div className="p-3 border-t border-white/[0.08] shrink-0">
                <div className="flex items-center gap-3 px-2 py-2 rounded-lg">
                    <div className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/[0.1] flex items-center justify-center overflow-hidden shrink-0">
                        {user.photoURL && !avatarError ? (
                            <img
                                src={user.photoURL}
                                alt={user.displayName || 'Admin'}
                                referrerPolicy="no-referrer"
                                onError={() => setAvatarError(true)}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <span className="text-xs font-semibold text-[#fcb632]">
                                {userInitial}
                            </span>
                        )}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-zinc-100 truncate">
                            {user.displayName || 'Portfolio Admin'}
                        </p>
                        <p className="text-xs text-zinc-500 truncate">{user.email}</p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onLogout}
                    className="mt-1 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                >
                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                    <span>Sign Out</span>
                </button>
            </div>
        </aside>
    );

    return (
        <>
            {/* Desktop fixed left sidebar */}
            <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

            {/* Mobile / Tablet drawer */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div
                        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
                        onClick={onCloseMobile}
                        aria-hidden="true"
                    />
                    <div className="relative z-10 h-full">{sidebarContent}</div>
                </div>
            )}
        </>
    );
};

export default AdminSidebar;
