import React from 'react';
import { ArrowRight, Plus, BarChart3 } from 'lucide-react';
import { PortfolioData } from '../../hooks/usePortfolioData';
import { getShortFormPreviewLabel } from '../../lib/shortFormVideo';
import { ContentCategory, CATEGORY_META } from './AdminSidebar';

interface OverviewPanelProps {
    data: PortfolioData;
    totalViews: number;
    uniqueVisitors: number;
    onSelectCategory: (category: ContentCategory) => void;
    onQuickAdd: (category: ContentCategory) => void;
    onOpenAnalytics: () => void;
}

const CATEGORIES: ContentCategory[] = [
    'clients',
    'saas',
    'longform',
    'podcast',
    'shortform',
    'testimonials',
];

const OverviewPanel: React.FC<OverviewPanelProps> = ({
    data,
    totalViews,
    uniqueVisitors,
    onSelectCategory,
    onQuickAdd,
    onOpenAnalytics,
}) => {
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

    return (
        <section className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
                <div className="space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                        Portfolio Overview
                    </h2>
                    <p className="text-sm text-zinc-400">
                        {totalItems} published entries across 6 categories. Select any category on the left to manage its items.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onOpenAnalytics}
                    className="inline-flex items-center gap-3 px-4 py-2.5 rounded-lg bg-[#0B0B0D] hover:bg-white/[0.05] border border-white/[0.1] transition-colors text-left shrink-0 self-start sm:self-auto"
                >
                    <BarChart3 className="w-4 h-4 text-[#fcb632] shrink-0" />
                    <div className="text-xs">
                        <span className="font-mono tabular-nums font-semibold text-white">
                            {totalViews.toLocaleString()} views
                        </span>
                        <span aria-hidden="true" className="text-zinc-600 mx-1.5">
                            ·
                        </span>
                        <span className="font-mono tabular-nums text-zinc-400">
                            {uniqueVisitors.toLocaleString()} unique
                        </span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </button>
            </div>

            {/* Flat 3x2 summary grid with hairline borders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 border border-white/[0.08] rounded-xl overflow-hidden gap-px bg-white/[0.08]">
                {CATEGORIES.map((key) => {
                    const meta = CATEGORY_META[key];
                    const Icon = meta.icon;
                    const count = counts[key];

                    return (
                        <div
                            key={key}
                            className="p-5 flex flex-col justify-between gap-5 bg-[#0B0B0D] hover:bg-[#101014] transition-colors"
                        >
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <Icon className="w-4 h-4 text-[#fcb632]" />
                                    <span className="text-xs text-zinc-500">
                                        {count === 1 ? meta.itemSingular : `${meta.itemSingular}s`}
                                    </span>
                                </div>
                                <div>
                                    <p className="text-3xl font-semibold font-mono tabular-nums text-white">
                                        {count}
                                    </p>
                                    <h3 className="text-sm font-medium text-zinc-200 mt-1">
                                        {meta.label}
                                    </h3>
                                </div>
                                <p className="text-xs text-zinc-500 leading-relaxed">
                                    {meta.description}
                                </p>
                            </div>

                            <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
                                <button
                                    type="button"
                                    onClick={() => onSelectCategory(key)}
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200 hover:text-[#fcb632] transition-colors whitespace-nowrap"
                                >
                                    <span>Manage</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onQuickAdd(key)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap"
                                >
                                    <Plus className="w-3.5 h-3.5 text-[#fcb632]" />
                                    <span>Add</span>
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Category Directory Table */}
            <div className="space-y-3">
                <h3 className="text-sm font-medium text-zinc-300">Category Directory</h3>
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-white/[0.08] text-xs text-zinc-500">
                                <th className="py-3 px-4 font-medium">Category</th>
                                <th className="py-3 px-4 font-medium hidden md:table-cell">
                                    Latest Entry
                                </th>
                                <th className="py-3 px-4 font-medium text-right">Items</th>
                                <th className="py-3 px-4 font-medium text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06] text-sm">
                            {CATEGORIES.map((key) => {
                                const meta = CATEGORY_META[key];
                                const count = counts[key];
                                let previewTitle = 'No entries yet';
                                if (key === 'clients' && data.clients?.length > 0) {
                                    previewTitle = `${data.clients[0].name} · ${data.clients[0].stat}`;
                                } else if (key === 'saas' && data.saas.length > 0) {
                                    previewTitle = data.saas[0].title || data.saas[0].videoId;
                                } else if (key === 'longform' && data.longform.length > 0) {
                                    previewTitle =
                                        data.longform[0].title || data.longform[0].videoId;
                                } else if (key === 'podcast' && data.podcast?.length > 0) {
                                    previewTitle =
                                        data.podcast[0].title || data.podcast[0].videoId;
                                } else if (key === 'shortform' && data.shortform.length > 0) {
                                    previewTitle = getShortFormPreviewLabel(data.shortform[0]);
                                } else if (
                                    key === 'testimonials' &&
                                    data.testimonials?.length > 0
                                ) {
                                    previewTitle = `${data.testimonials[0].author} · ${data.testimonials[0].role}`;
                                }

                                return (
                                    <tr
                                        key={key}
                                        className="hover:bg-white/[0.02] transition-colors"
                                    >
                                        <td className="py-3.5 px-4 font-medium text-zinc-100 whitespace-nowrap">
                                            {meta.label}
                                        </td>
                                        <td className="py-3.5 px-4 text-zinc-400 truncate max-w-xs hidden md:table-cell">
                                            {previewTitle}
                                        </td>
                                        <td className="py-3.5 px-4 text-right font-mono tabular-nums text-zinc-300">
                                            {count}
                                        </td>
                                        <td className="py-3.5 px-4 text-right">
                                            <button
                                                type="button"
                                                onClick={() => onSelectCategory(key)}
                                                className="text-xs font-medium text-[#fcb632] hover:text-[#ffd070] transition-colors whitespace-nowrap"
                                            >
                                                Open Editor
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
};

export default OverviewPanel;
