import React, { useState, useEffect } from 'react';
import {
    Plus,
    Link2,
    ArrowLeft,
    ArrowRight,
    Trash2,
    RefreshCw,
    ExternalLink,
    Loader2,
    Users,
    AlertCircle,
    CheckCircle2,
} from 'lucide-react';
import { ClientItem } from '../../hooks/usePortfolioData';

interface FetchedSocialProfile {
    name: string;
    stat: string;
    img: string;
    profileUrl: string;
    platform: string;
    partial: boolean;
    note: string;
}

interface ClientsEditorProps {
    items: ClientItem[];
    getAuthToken: () => Promise<string>;
    onUpdate: (index: number, field: keyof ClientItem, value: string) => void;
    onReplaceItem: (index: number, item: ClientItem) => void;
    onAdd: (item?: ClientItem) => void;
    onRemove: (index: number) => void;
    onMove: (fromIndex: number, toIndex: number) => void;
    onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const isSafeUrl = (raw?: string): boolean => {
    if (!raw) return false;
    try {
        const parsed = new URL(raw.trim());
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
};

const getInitials = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'CL';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const ClientAvatar: React.FC<{ src?: string; name: string; size?: 'sm' | 'md' }> = ({
    src,
    name,
    size = 'md',
}) => {
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFailed(false);
    }, [src]);

    const dims = size === 'sm' ? 'w-10 h-10 text-xs' : 'w-12 h-12 text-xs';
    const canShow = isSafeUrl(src) && !failed;

    return (
        <div
            className={`${dims} rounded-full overflow-hidden bg-[#141418] border border-white/[0.12] flex items-center justify-center shrink-0`}
        >
            {canShow && src ? (
                <img
                    src={src.trim()}
                    alt={name || 'Client avatar'}
                    referrerPolicy="no-referrer"
                    onError={() => setFailed(true)}
                    className="w-full h-full object-cover"
                />
            ) : (
                <span className="font-semibold text-[#fcb632]">{getInitials(name)}</span>
            )}
        </div>
    );
};

const ClientCard: React.FC<{
    item: ClientItem;
    index: number;
    total: number;
    refreshing: boolean;
    onUpdate: (field: keyof ClientItem, value: string) => void;
    onRefresh: () => void;
    onRemove: () => void;
    onMove: (toIndex: number) => void;
}> = ({ item, index, total, refreshing, onUpdate, onRefresh, onRemove, onMove }) => {
    const [confirming, setConfirming] = useState(false);
    const hasLink = isSafeUrl(item.profileUrl);

    return (
        <article className="bg-[#0B0B0D] border border-white/[0.08] hover:border-white/[0.14] rounded-xl p-5 flex flex-col gap-4 transition-colors">
            {/* Card Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-2 text-xs min-w-0">
                    <span className="font-mono tabular-nums text-[#fcb632]">
                        {String(index + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true" className="text-zinc-700">
                        ·
                    </span>
                    <span className="text-zinc-400 truncate">
                        {item.platform || 'Client'}
                    </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    {hasLink && (
                        <button
                            type="button"
                            onClick={onRefresh}
                            disabled={refreshing}
                            title="Re-fetch details from social link"
                            aria-label="Re-fetch details from social link"
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-zinc-300 hover:text-[#fcb632] hover:bg-white/[0.06] disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                            <RefreshCw
                                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#fcb632]' : ''}`}
                            />
                            <span className="hidden sm:inline">Sync</span>
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => onMove(index - 1)}
                        disabled={index === 0}
                        title="Move earlier"
                        aria-label="Move client earlier"
                        className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                        type="button"
                        onClick={() => onMove(index + 1)}
                        disabled={index === total - 1}
                        title="Move later"
                        aria-label="Move client later"
                        className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                        <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    {confirming ? (
                        <div className="flex items-center gap-1 pl-1">
                            <button
                                type="button"
                                onClick={() => {
                                    onRemove();
                                    setConfirming(false);
                                }}
                                className="px-2 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-medium whitespace-nowrap"
                            >
                                Remove
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirming(false)}
                                className="px-2 py-1 rounded bg-white/[0.05] text-zinc-300 text-xs font-medium whitespace-nowrap"
                            >
                                Cancel
                            </button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setConfirming(true)}
                            title="Remove client"
                            aria-label="Remove client"
                            className="p-1.5 rounded-md text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* Live Client Badge Preview */}
            <div className="flex items-center justify-between gap-3 px-3.5 py-3 rounded-lg bg-[#050505] border border-white/[0.06]">
                <div className="flex items-center gap-3.5 min-w-0">
                    <ClientAvatar src={item.img} name={item.name} />
                    <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-[#F5A900] truncate">
                            {item.name || 'Client Name'}
                        </p>
                        <p className="text-[13px] font-medium text-white truncate">
                            {item.stat || 'Followers / Subscribers'}
                        </p>
                    </div>
                </div>
                {hasLink && item.profileUrl && (
                    <a
                        href={item.profileUrl.trim()}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open social profile"
                        aria-label={`Open ${item.name || 'client'} social profile`}
                        className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
                    >
                        <ExternalLink className="w-4 h-4" />
                    </a>
                )}
            </div>

            {/* Editable Fields */}
            <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                            Client Name
                        </label>
                        <input
                            type="text"
                            value={item.name}
                            onChange={(e) => onUpdate('name', e.target.value)}
                            placeholder="e.g. Jack Roberts"
                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-zinc-400 mb-1">
                            Subscribers / Followers
                        </label>
                        <input
                            type="text"
                            value={item.stat}
                            onChange={(e) => onUpdate('stat', e.target.value)}
                            placeholder="e.g. 170K Subscribers"
                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Social Profile Link
                    </label>
                    <input
                        type="text"
                        value={item.profileUrl || ''}
                        onChange={(e) => onUpdate('profileUrl', e.target.value)}
                        placeholder="https://youtube.com/@handle"
                        className="w-full bg-[#121215] border border-white/[0.1] rounded-lg px-3 py-2 text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                    />
                </div>

                <div>
                    <label className="block text-xs font-medium text-zinc-400 mb-1">
                        Avatar Image URL
                    </label>
                    <input
                        type="text"
                        value={item.img}
                        onChange={(e) => onUpdate('img', e.target.value)}
                        placeholder="https://..."
                        className="w-full bg-[#121215] border border-white/[0.08] rounded-lg px-3 py-2 text-xs font-mono text-zinc-300 placeholder:text-zinc-600 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                    />
                </div>
            </div>
        </article>
    );
};

const ClientsEditor: React.FC<ClientsEditorProps> = ({
    items,
    getAuthToken,
    onUpdate,
    onReplaceItem,
    onAdd,
    onRemove,
    onMove,
    onNotify,
}) => {
    const [profileUrlInput, setProfileUrlInput] = useState('');
    const [fetching, setFetching] = useState(false);
    const [refreshingIdx, setRefreshingIdx] = useState<number | null>(null);
    const [fetchStatus, setFetchStatus] = useState<{
        type: 'success' | 'warning' | 'error';
        message: string;
    } | null>(null);

    const requestSocialProfile = async (url: string): Promise<FetchedSocialProfile> => {
        const token = await getAuthToken();
        const resp = await fetch('/api/social-profile', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ url }),
        });
        const payload = await resp.json().catch(() => ({}));
        if (!resp.ok) {
            throw new Error(
                typeof payload?.error === 'string'
                    ? payload.error
                    : 'Could not fetch profile details from that link.'
            );
        }
        return payload as FetchedSocialProfile;
    };

    const handleFetchAndAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = profileUrlInput.trim();
        if (!trimmed || fetching) return;

        setFetching(true);
        setFetchStatus(null);
        try {
            const fetched = await requestSocialProfile(trimmed);
            onAdd({
                name: fetched.name,
                stat: fetched.stat,
                img: fetched.img,
                profileUrl: fetched.profileUrl,
                platform: fetched.platform,
            });
            setProfileUrlInput('');
            setFetchStatus({
                type: fetched.partial ? 'warning' : 'success',
                message: fetched.note,
            });
            onNotify(
                fetched.partial ? 'info' : 'success',
                fetched.partial
                    ? `Added ${fetched.name || 'client'} — review missing fields below and click Save Changes.`
                    : `Added ${fetched.name} (${fetched.stat}). Remember to click Save Changes.`
            );
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Failed to fetch social profile.';
            setFetchStatus({ type: 'error', message });
            onNotify('error', message);
        } finally {
            setFetching(false);
        }
    };

    const handleRefreshClient = async (index: number) => {
        const target = items[index];
        const link = target?.profileUrl?.trim();
        if (!link || refreshingIdx !== null) return;

        setRefreshingIdx(index);
        try {
            const fetched = await requestSocialProfile(link);
            onReplaceItem(index, {
                name: fetched.name || target.name,
                stat: fetched.stat || target.stat,
                img: fetched.img || target.img,
                profileUrl: fetched.profileUrl || target.profileUrl,
                platform: fetched.platform || target.platform,
            });
            onNotify(
                fetched.partial ? 'info' : 'success',
                fetched.partial
                    ? fetched.note
                    : `Synced ${fetched.name || target.name} from ${fetched.platform}.`
            );
        } catch (err) {
            const message =
                err instanceof Error ? err.message : 'Could not sync from social link.';
            onNotify('error', message);
        } finally {
            setRefreshingIdx(null);
        }
    };

    return (
        <section className="space-y-6">
            {/* Section Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
                <div className="space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                        My Clients
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span>Scrolling client marquee shown below the Hero section</span>
                        <span aria-hidden="true" className="text-zinc-600">
                            ·
                        </span>
                        <span className="font-mono tabular-nums text-zinc-300">
                            {items.length} {items.length === 1 ? 'client' : 'clients'}
                        </span>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() =>
                        onAdd({
                            name: '',
                            stat: '',
                            img: '',
                            profileUrl: '',
                            platform: 'Client',
                        })
                    }
                    className="inline-flex items-center gap-2 bg-white/[0.08] hover:bg-white/[0.13] border border-white/[0.1] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                >
                    <Plus className="w-4 h-4 text-[#fcb632]" />
                    <span>Add Manually</span>
                </button>
            </div>

            {/* Auto-Fetch from Social Profile Link */}
            <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-5 space-y-3.5">
                <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-white">
                        Add Client by Social Profile Link
                    </h3>
                    <p className="text-xs text-zinc-400">
                        Paste a creator or brand profile URL to automatically pull their display name, avatar, and subscriber or follower count.
                    </p>
                </div>

                <form
                    onSubmit={handleFetchAndAdd}
                    className="flex flex-col md:flex-row items-stretch md:items-center gap-3"
                >
                    <div className="relative flex-1">
                        <Link2 className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={profileUrlInput}
                            onChange={(e) => {
                                setProfileUrlInput(e.target.value);
                                if (fetchStatus) setFetchStatus(null);
                            }}
                            placeholder="https://www.youtube.com/@handle or https://instagram.com/username"
                            aria-label="Client social profile URL"
                            disabled={fetching}
                            className="w-full bg-[#121215] border border-white/[0.1] rounded-lg pl-10 pr-3.5 py-2.5 text-sm font-mono text-zinc-100 placeholder:text-zinc-500 focus:border-[#fcb632]/70 focus:outline-none transition-colors disabled:opacity-60"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={fetching || !profileUrlInput.trim()}
                        className="inline-flex items-center justify-center gap-2 bg-[#fcb632] hover:bg-[#f5aa1e] disabled:opacity-50 disabled:cursor-not-allowed text-[#050505] px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                    >
                        {fetching ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Fetching Details...</span>
                            </>
                        ) : (
                            <>
                                <Plus className="w-4 h-4" />
                                <span>Fetch &amp; Add Client</span>
                            </>
                        )}
                    </button>
                </form>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-zinc-500">
                    <span>Supports</span>
                    <span className="text-zinc-400">YouTube</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">Instagram</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">TikTok</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">X</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">LinkedIn</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">Twitch</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">Kick</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-zinc-400">GitHub</span>
                </div>

                {fetchStatus && (
                    <div
                        role="status"
                        className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border text-xs ${
                            fetchStatus.type === 'error'
                                ? 'bg-red-500/10 border-red-500/20 text-red-300'
                                : fetchStatus.type === 'warning'
                                ? 'bg-[#fcb632]/10 border-[#fcb632]/25 text-[#ffd580]'
                                : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                        }`}
                    >
                        {fetchStatus.type === 'error' ? (
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
                        ) : (
                            <CheckCircle2
                                className={`w-4 h-4 shrink-0 mt-0.5 ${
                                    fetchStatus.type === 'warning'
                                        ? 'text-[#fcb632]'
                                        : 'text-emerald-400'
                                }`}
                            />
                        )}
                        <span>{fetchStatus.message}</span>
                    </div>
                )}
            </div>

            {/* Live Homepage Strip Preview */}
            {items.length > 0 && (
                <div className="bg-[#030303] border border-white/[0.08] rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Live Homepage Preview</span>
                        <span className="font-mono tabular-nums text-zinc-500">
                            {items.length} in marquee
                        </span>
                    </div>
                    <div className="flex items-center gap-8 overflow-x-auto pb-1">
                        {items.map((client, idx) => (
                            <div key={idx} className="flex items-center gap-3.5 shrink-0">
                                <ClientAvatar src={client.img} name={client.name} size="sm" />
                                <div className="flex flex-col">
                                    <span className="text-sm font-semibold text-[#F5A900] whitespace-nowrap">
                                        {client.name || 'Featured Client'}
                                    </span>
                                    <span className="text-xs font-medium text-white whitespace-nowrap">
                                        {client.stat || '—'}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Empty State or Editable Cards Grid */}
            {items.length === 0 ? (
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-12 text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto">
                        <Users className="w-5 h-5 text-[#fcb632]" />
                    </div>
                    <div className="space-y-1 max-w-sm mx-auto">
                        <h3 className="text-base font-semibold text-white">No clients added yet</h3>
                        <p className="text-sm text-zinc-400">
                            Paste a YouTube, Instagram, or social link above to automatically import your first client.
                        </p>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {items.map((item, index) => (
                        <ClientCard
                            key={index}
                            item={item}
                            index={index}
                            total={items.length}
                            refreshing={refreshingIdx === index}
                            onUpdate={(field, value) => onUpdate(index, field, value)}
                            onRefresh={() => handleRefreshClient(index)}
                            onRemove={() => onRemove(index)}
                            onMove={(toIndex) => onMove(index, toIndex)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
};

export default ClientsEditor;
