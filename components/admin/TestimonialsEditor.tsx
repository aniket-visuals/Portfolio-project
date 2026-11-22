import React, { useState } from 'react';
import {
    Plus,
    Search,
    ArrowUp,
    ArrowDown,
    Trash2,
    MessageSquareQuote,
    Image as ImageIcon,
    X,
} from 'lucide-react';
import { TestimonialItem } from '../../hooks/usePortfolioData';

interface TestimonialsEditorProps {
    items: TestimonialItem[];
    onUpdate: (index: number, field: keyof TestimonialItem, value: string) => void;
    onAdd: () => void;
    onRemove: (index: number) => void;
    onMove: (fromIndex: number, toIndex: number) => void;
}

const AvatarPreview: React.FC<{ image?: string; author: string }> = ({
    image,
    author,
}) => {
    const [failed, setFailed] = useState(false);

    React.useEffect(() => {
        setFailed(false);
    }, [image]);

    const initials = (author || 'C')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('');

    return (
        <div className="w-11 h-11 rounded-full bg-[#151519] border border-white/[0.1] flex items-center justify-center overflow-hidden shrink-0">
            {image && !failed ? (
                <img
                    src={image}
                    alt={author || 'Client avatar'}
                    referrerPolicy="no-referrer"
                    onError={() => setFailed(true)}
                    className="w-full h-full object-cover"
                />
            ) : (
                <span className="text-xs font-semibold text-[#fcb632]">
                    {initials || 'CL'}
                </span>
            )}
        </div>
    );
};

const ProofThumbnail: React.FC<{ proofImage?: string }> = ({ proofImage }) => {
    const [failed, setFailed] = useState(false);

    React.useEffect(() => {
        setFailed(false);
    }, [proofImage]);

    if (!proofImage?.trim() || failed) return null;

    return (
        <a
            href={proofImage}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex items-center gap-3 p-2 rounded-lg bg-[#121215] border border-white/[0.08] hover:border-white/[0.18] transition-colors max-w-full"
        >
            <img
                src={proofImage}
                alt="Screenshot proof preview"
                referrerPolicy="no-referrer"
                onError={() => setFailed(true)}
                className="w-16 h-10 object-cover rounded shrink-0"
            />
            <span className="text-xs text-zinc-400 truncate pr-2">
                Screenshot proof attached
            </span>
        </a>
    );
};

const TestimonialsEditor: React.FC<TestimonialsEditorProps> = ({
    items,
    onUpdate,
    onAdd,
    onRemove,
    onMove,
}) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);

    const normalizedQuery = searchQuery.trim().toLowerCase();
    const visibleItems = items
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => {
            if (!normalizedQuery) return true;
            return (
                item.author.toLowerCase().includes(normalizedQuery) ||
                item.role.toLowerCase().includes(normalizedQuery) ||
                item.quote.toLowerCase().includes(normalizedQuery)
            );
        });

    return (
        <section className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
                <div className="space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                        Client Love
                    </h2>
                    <p className="text-sm text-zinc-400">
                        Manage client testimonials, portraits, and optional screenshot proof.
                    </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                    <div className="relative flex-1 sm:w-56">
                        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter clients..."
                            aria-label="Filter testimonials"
                            className="w-full bg-[#0C0C0E] border border-white/[0.1] rounded-lg pl-9 pr-8 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label="Clear filter"
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onAdd}
                        className="inline-flex items-center gap-2 bg-white/[0.08] hover:bg-white/[0.13] border border-white/[0.1] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                    >
                        <Plus className="w-4 h-4 text-[#fcb632]" />
                        <span>Add Testimonial</span>
                    </button>
                </div>
            </div>

            {items.length === 0 ? (
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-12 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto">
                        <MessageSquareQuote className="w-5 h-5 text-[#fcb632]" />
                    </div>
                    <div className="space-y-1 max-w-sm mx-auto">
                        <h3 className="text-base font-semibold text-white">No testimonials yet</h3>
                        <p className="text-sm text-zinc-400">
                            Add client feedback to display social proof on your portfolio.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onAdd}
                        className="inline-flex items-center gap-2 bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505] px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Add First Testimonial</span>
                    </button>
                </div>
            ) : visibleItems.length === 0 ? (
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-10 text-center space-y-3">
                    <p className="text-sm text-zinc-400">
                        No testimonials match{' '}
                        <span className="text-white font-medium">"{searchQuery}"</span>.
                    </p>
                    <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-xs font-medium text-[#fcb632] hover:underline"
                    >
                        Clear search filter
                    </button>
                </div>
            ) : (
                <div className="space-y-4">
                    {visibleItems.map(({ item, index }) => {
                        const isConfirming = confirmDeleteIdx === index;

                        return (
                            <article
                                key={index}
                                className="bg-[#0B0B0D] border border-white/[0.08] hover:border-white/[0.14] rounded-xl p-5 transition-colors"
                            >
                                {/* Card Header with Live Avatar */}
                                <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-white/[0.06]">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <AvatarPreview image={item.image} author={item.author} />
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs font-mono tabular-nums text-[#fcb632]">
                                                    {String(index + 1).padStart(2, '0')}
                                                </span>
                                                <h3 className="text-sm font-medium text-white truncate">
                                                    {item.author || 'Unnamed Client'}
                                                </h3>
                                            </div>
                                            <p className="text-xs text-zinc-500 truncate">
                                                {item.role || 'Role not specified'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                        {!normalizedQuery && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => onMove(index, index - 1)}
                                                    disabled={index === 0}
                                                    title="Move up"
                                                    aria-label="Move testimonial up"
                                                    className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                                >
                                                    <ArrowUp className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onMove(index, index + 1)}
                                                    disabled={index === items.length - 1}
                                                    title="Move down"
                                                    aria-label="Move testimonial down"
                                                    className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                                >
                                                    <ArrowDown className="w-3.5 h-3.5" />
                                                </button>
                                            </>
                                        )}

                                        {isConfirming ? (
                                            <div className="flex items-center gap-1.5 pl-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onRemove(index);
                                                        setConfirmDeleteIdx(null);
                                                    }}
                                                    className="px-2.5 py-1.5 rounded-md bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-medium transition-colors whitespace-nowrap"
                                                >
                                                    Confirm Remove
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmDeleteIdx(null)}
                                                    className="px-2.5 py-1.5 rounded-md bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 text-xs font-medium transition-colors whitespace-nowrap"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDeleteIdx(index)}
                                                title="Remove testimonial"
                                                aria-label="Remove testimonial"
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors whitespace-nowrap"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                <span className="hidden sm:inline">Remove</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Fields */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                            Client Name
                                        </label>
                                        <input
                                            type="text"
                                            value={item.author}
                                            onChange={(e) =>
                                                onUpdate(index, 'author', e.target.value)
                                            }
                                            placeholder="e.g. Smith Roy"
                                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                            Role / Title
                                        </label>
                                        <input
                                            type="text"
                                            value={item.role}
                                            onChange={(e) =>
                                                onUpdate(index, 'role', e.target.value)
                                            }
                                            placeholder="e.g. Agency Owner"
                                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                        />
                                    </div>

                                    <div className="md:col-span-2">
                                        <div className="flex items-center justify-between mb-1.5">
                                            <label className="text-xs font-medium text-zinc-400">
                                                Testimonial Quote
                                            </label>
                                            <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                                                {item.quote.length} chars
                                            </span>
                                        </div>
                                        <textarea
                                            value={item.quote}
                                            onChange={(e) =>
                                                onUpdate(index, 'quote', e.target.value)
                                            }
                                            rows={3}
                                            placeholder="What did the client say about your work?"
                                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors resize-y"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                                            Avatar Image URL (Optional)
                                        </label>
                                        <input
                                            type="text"
                                            value={item.image || ''}
                                            onChange={(e) =>
                                                onUpdate(index, 'image', e.target.value)
                                            }
                                            placeholder="https://res.cloudinary.com/..."
                                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                        />
                                    </div>

                                    <div>
                                        <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 mb-1.5">
                                            <ImageIcon className="w-3.5 h-3.5 text-zinc-500" />
                                            <span>Screenshot Proof URL (Optional)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={item.proofImage || ''}
                                            onChange={(e) =>
                                                onUpdate(index, 'proofImage', e.target.value)
                                            }
                                            placeholder="https://res.cloudinary.com/..."
                                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3.5 py-2.5 text-sm font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                        />
                                        <ProofThumbnail proofImage={item.proofImage} />
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default TestimonialsEditor;
