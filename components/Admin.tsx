import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { auth } from '../firebase';
import {
    signInWithPopup,
    GoogleAuthProvider,
    signOut,
    onAuthStateChanged,
    User,
} from 'firebase/auth';
import {
    Menu,
    Save,
    RotateCcw,
    CheckCircle2,
    AlertCircle,
    Loader2,
    ArrowLeft,
    ShieldAlert,
    Lock,
    X,
} from 'lucide-react';
import {
    usePortfolioData,
    PortfolioData,
    VideoItem,
    TestimonialItem,
    ClientItem,
} from '../hooks/usePortfolioData';
import { useAnalyticsData } from '../hooks/useAnalyticsData';
import AdminSidebar, {
    AdminCategory,
    ContentCategory,
    CATEGORY_META,
} from './admin/AdminSidebar';
import ClientsEditor from './admin/ClientsEditor';
import VideoCategoryEditor from './admin/VideoCategoryEditor';
import ShortFormEditor from './admin/ShortFormEditor';
import TestimonialsEditor from './admin/TestimonialsEditor';
import OverviewPanel from './admin/OverviewPanel';
import AnalyticsPanel from './admin/AnalyticsPanel';

const ADMIN_EMAIL = 'aniketrajcargal123@gmail.com';
const LOGO_URL =
    'https://res.cloudinary.com/df5rgwdng/image/upload/v1787059763/Logo_Dark_sfcl1j.png';

interface ToastMessage {
    type: 'success' | 'error' | 'info';
    text: string;
}

const Admin: React.FC = () => {
    const [user, setUser] = useState<User | null>(null);
    const [authReady, setAuthReady] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);
    const [signingIn, setSigningIn] = useState(false);

    const { data, loading, updateData } = usePortfolioData();
    const isAuthorizedAdmin = Boolean(user && user.email === ADMIN_EMAIL);
    const {
        events: analyticsEvents,
        loading: analyticsLoading,
        error: analyticsError,
        clearing: analyticsClearing,
        clearAllEvents,
        recordTestVisit,
    } = useAnalyticsData(isAuthorizedAdmin);

    const analyticsSummary = useMemo(() => {
        const pvs = analyticsEvents.filter((ev) => ev.type === 'pageview');
        const unique = new Set(pvs.map((ev) => ev.visitorId)).size;
        return { totalViews: pvs.length, uniqueVisitors: unique };
    }, [analyticsEvents]);

    const [editData, setEditData] = useState<PortfolioData | null>(null);
    const [saving, setSaving] = useState(false);
    const [activeCategory, setActiveCategory] = useState<AdminCategory>('saas');
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const [toast, setToast] = useState<ToastMessage | null>(null);
    const [logoError, setLogoError] = useState(false);

    const showToast = useCallback((type: ToastMessage['type'], text: string) => {
        setToast({ type, text });
    }, []);

    useEffect(() => {
        if (!toast) return;
        const timer = setTimeout(() => setToast(null), 4000);
        return () => clearTimeout(timer);
    }, [toast]);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
            setAuthReady(true);
        });
        return () => unsubscribe();
    }, []);

    useEffect(() => {
        if (data && !editData && !loading) {
            setEditData(JSON.parse(JSON.stringify(data)));
        }
    }, [data, editData, loading]);

    const hasUnsavedChanges = useMemo(() => {
        if (!editData || !data) return false;
        return JSON.stringify(editData) !== JSON.stringify(data);
    }, [editData, data]);

    const handleSave = useCallback(async () => {
        if (!editData || saving) return;
        setSaving(true);
        try {
            await updateData(editData);
            showToast('success', 'Changes saved to Firestore.');
        } catch (error) {
            console.error('Error saving data', error);
            showToast('error', 'Failed to save changes. Check your permissions.');
        } finally {
            setSaving(false);
        }
    }, [editData, saving, updateData, showToast]);

    // Support Cmd/Ctrl + S shortcut when editing
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                if (hasUnsavedChanges && !saving) {
                    handleSave();
                }
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [hasUnsavedChanges, saving, handleSave]);

    const handleDiscard = () => {
        if (!data) return;
        setEditData(JSON.parse(JSON.stringify(data)));
        showToast('info', 'Unsaved changes discarded.');
    };

    const handleLogin = async () => {
        setAuthError(null);
        setSigningIn(true);
        const provider = new GoogleAuthProvider();
        try {
            await signInWithPopup(auth, provider);
        } catch (error) {
            console.error('Error signing in', error);
            setAuthError('Sign-in was cancelled or failed. Please try again.');
        } finally {
            setSigningIn(false);
        }
    };

    const handleLogout = async () => {
        await signOut(auth);
        setEditData(null);
    };

    // Loading Workspace Skeleton
    if (loading || !authReady) {
        return (
            <div className="h-screen bg-[#050505] text-white flex font-['Plus_Jakarta_Sans']">
                <div className="hidden lg:flex w-[268px] bg-[#09090B] border-r border-white/[0.08] flex-col p-5 space-y-6">
                    <div className="h-8 w-36 bg-white/[0.06] rounded-lg" />
                    <div className="space-y-2.5 pt-2">
                        <div className="h-9 bg-white/[0.05] rounded-lg" />
                        <div className="h-9 bg-white/[0.04] rounded-lg" />
                        <div className="h-9 bg-white/[0.04] rounded-lg" />
                        <div className="h-9 bg-white/[0.04] rounded-lg" />
                    </div>
                </div>
                <div className="flex-1 flex flex-col">
                    <div className="h-16 border-b border-white/[0.08] px-8 flex items-center justify-between">
                        <div className="h-5 w-44 bg-white/[0.06] rounded" />
                        <div className="h-9 w-28 bg-white/[0.06] rounded-lg" />
                    </div>
                    <div className="flex-1 p-8 max-w-5xl w-full mx-auto space-y-5">
                        <div className="h-8 w-56 bg-white/[0.06] rounded" />
                        <div className="h-44 bg-[#0B0B0D] border border-white/[0.06] rounded-xl" />
                        <div className="h-44 bg-[#0B0B0D] border border-white/[0.06] rounded-xl" />
                    </div>
                </div>
            </div>
        );
    }

    // Sign-In Screen
    if (!user) {
        return (
            <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center p-6 font-['Plus_Jakarta_Sans']">
                <div className="w-full max-w-md bg-[#0B0B0D] border border-white/[0.08] rounded-2xl p-8 space-y-7">
                    <div className="space-y-4">
                        <div className="w-12 h-12 rounded-full bg-[#121215] border border-white/[0.12] flex items-center justify-center overflow-hidden">
                            {!logoError ? (
                                <img
                                    src={LOGO_URL}
                                    alt="Editors Hub"
                                    referrerPolicy="no-referrer"
                                    onError={() => setLogoError(true)}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <Lock className="w-5 h-5 text-[#fcb632]" />
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <h1 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                                Portfolio Admin
                            </h1>
                            <p className="text-sm text-zinc-400">
                                Sign in with your authorized Google account to manage portfolio videos and client testimonials.
                            </p>
                        </div>
                    </div>

                    {authError && (
                        <div
                            role="alert"
                            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300"
                        >
                            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                            <span>{authError}</span>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={handleLogin}
                        disabled={signingIn}
                        className="w-full inline-flex items-center justify-center gap-2.5 bg-[#fcb632] hover:bg-[#f5aa1e] disabled:opacity-60 text-[#050505] px-5 py-3 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                    >
                        {signingIn ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>Signing in...</span>
                            </>
                        ) : (
                            <span>Continue with Google</span>
                        )}
                    </button>

                    <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-500">
                        <a
                            href="/"
                            className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white transition-colors"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Back to Portfolio</span>
                        </a>
                        <span>Editors Hub CMS</span>
                    </div>
                </div>
            </div>
        );
    }

    // Access Denied Screen
    if (user.email !== ADMIN_EMAIL) {
        return (
            <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center p-6 font-['Plus_Jakarta_Sans']">
                <div className="w-full max-w-md bg-[#0B0B0D] border border-white/[0.08] rounded-2xl p-8 space-y-6 text-center">
                    <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center mx-auto">
                        <ShieldAlert className="w-5 h-5 text-red-400" />
                    </div>
                    <div className="space-y-2">
                        <h1 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                            Access Denied
                        </h1>
                        <p className="text-sm text-zinc-400 leading-relaxed">
                            Your account{' '}
                            <span className="text-zinc-200 font-medium">{user.email}</span>{' '}
                            does not have permission to edit this portfolio.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 pt-2">
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="flex-1 bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
                        >
                            Sign Out
                        </button>
                        <a
                            href="/"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505] px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap"
                        >
                            Back to Portfolio
                        </a>
                    </div>
                </div>
            </div>
        );
    }

    if (!editData) return null;

    // Immutable Array Helpers
    const moveItem = <T,>(list: T[], from: number, to: number): T[] => {
        if (to < 0 || to >= list.length) return list;
        const copy = [...list];
        const [moved] = copy.splice(from, 1);
        copy.splice(to, 0, moved);
        return copy;
    };

    // SaaS, Long Form & Podcast handlers
    const updateVideoItem = (
        section: 'saas' | 'longform' | 'podcast',
        index: number,
        field: keyof VideoItem,
        value: string
    ) => {
        setEditData((prev) => {
            if (!prev) return prev;
            const nextList = [...(prev[section] || [])];
            nextList[index] = { ...nextList[index], [field]: value };
            return { ...prev, [section]: nextList };
        });
    };

    const addVideoItem = (section: 'saas' | 'longform' | 'podcast') => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                [section]: [
                    ...(prev[section] || []),
                    { videoId: '', title: '', description: '', projectUrl: '#' },
                ],
            };
        });
    };

    const removeVideoItem = (section: 'saas' | 'longform' | 'podcast', index: number) => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                [section]: (prev[section] || []).filter((_, i) => i !== index),
            };
        });
    };

    const moveVideoItem = (
        section: 'saas' | 'longform' | 'podcast',
        fromIndex: number,
        toIndex: number
    ) => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                [section]: moveItem(prev[section] || [], fromIndex, toIndex),
            };
        });
    };

    const syncVideoChannelMeta = async (
        section: 'longform' | 'podcast',
        index: number,
        videoId: string
    ) => {
        try {
            const resp = await fetch(
                `/api/youtube-video-meta?v=2&ids=${encodeURIComponent(videoId)}`
            );
            const ct = resp.headers.get('content-type') || '';
            if (!resp.ok || !ct.includes('application/json')) {
                showToast('error', 'Could not fetch video stats right now.');
                return;
            }
            const payload = (await resp.json()) as {
                items?: Record<
                    string,
                    {
                        channelName?: string;
                        channelUrl?: string;
                        channelAvatar?: string;
                        viewsFormatted?: string;
                    }
                >;
            };
            const meta = payload?.items?.[videoId];
            if (!meta || (!meta.channelName && !meta.viewsFormatted && !meta.channelAvatar)) {
                showToast('info', 'Channel stats unavailable for this video ID — you can enter them manually.');
                return;
            }
            setEditData((prev) => {
                if (!prev) return prev;
                const nextList = [...(prev[section] || [])];
                if (!nextList[index]) return prev;
                nextList[index] = {
                    ...nextList[index],
                    channelName: meta.channelName || nextList[index].channelName || '',
                    channelUrl: meta.channelUrl || nextList[index].channelUrl || '',
                    channelAvatar: meta.channelAvatar || nextList[index].channelAvatar || '',
                    viewsFormatted: meta.viewsFormatted || nextList[index].viewsFormatted || '',
                };
                return { ...prev, [section]: nextList };
            });
            showToast(
                'success',
                `Synced ${meta.channelName || 'channel'}${meta.viewsFormatted ? ` · ${meta.viewsFormatted}` : ''}.`
            );
        } catch {
            showToast('error', 'Could not fetch video stats right now.');
        }
    };

    // Short Form handlers
    const updateShortForm = (index: number, value: string) => {
        setEditData((prev) => {
            if (!prev) return prev;
            const nextList = [...prev.shortform];
            nextList[index] = value;
            return { ...prev, shortform: nextList };
        });
    };

    const addShortForm = () => {
        setEditData((prev) => {
            if (!prev) return prev;
            return { ...prev, shortform: [...prev.shortform, ''] };
        });
    };

    const removeShortForm = (index: number) => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                shortform: prev.shortform.filter((_, i) => i !== index),
            };
        });
    };

    const moveShortForm = (fromIndex: number, toIndex: number) => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                shortform: moveItem(prev.shortform, fromIndex, toIndex),
            };
        });
    };

    // Testimonials handlers
    const updateTestimonial = (
        index: number,
        field: keyof TestimonialItem,
        value: string
    ) => {
        setEditData((prev) => {
            if (!prev) return prev;
            const nextList = [...(prev.testimonials || [])];
            nextList[index] = { ...nextList[index], [field]: value };
            return { ...prev, testimonials: nextList };
        });
    };

    const addTestimonial = (proofImage = '', author = '') => {
        setEditData((prev) => {
            if (!prev) return prev;
            const current = prev.testimonials || [];
            return {
                ...prev,
                testimonials: [
                    {
                        quote: '',
                        author,
                        role: '',
                        image: '',
                        proofImage,
                    },
                    ...current,
                ],
            };
        });
    };

    const removeTestimonial = (index: number) => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                testimonials: (prev.testimonials || []).filter((_, i) => i !== index),
            };
        });
    };

    const moveTestimonial = (fromIndex: number, toIndex: number) => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                testimonials: moveItem(prev.testimonials || [], fromIndex, toIndex),
            };
        });
    };

    // Clients handlers
    const updateClient = (
        index: number,
        field: keyof ClientItem,
        value: string
    ) => {
        setEditData((prev) => {
            if (!prev) return prev;
            const nextList = [...(prev.clients || [])];
            nextList[index] = { ...nextList[index], [field]: value };
            return { ...prev, clients: nextList };
        });
    };

    const replaceClient = (index: number, nextItem: ClientItem) => {
        setEditData((prev) => {
            if (!prev) return prev;
            const nextList = [...(prev.clients || [])];
            nextList[index] = nextItem;
            return { ...prev, clients: nextList };
        });
    };

    const addClient = (item?: ClientItem) => {
        setEditData((prev) => {
            if (!prev) return prev;
            const nextEntry: ClientItem = item || {
                name: '',
                stat: '',
                img: '',
                profileUrl: '',
                platform: 'Client',
            };
            return {
                ...prev,
                clients: [nextEntry, ...(prev.clients || [])],
            };
        });
    };

    const removeClient = (index: number) => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                clients: (prev.clients || []).filter((_, i) => i !== index),
            };
        });
    };

    const moveClient = (fromIndex: number, toIndex: number) => {
        setEditData((prev) => {
            if (!prev) return prev;
            return {
                ...prev,
                clients: moveItem(prev.clients || [], fromIndex, toIndex),
            };
        });
    };

    const handleQuickAdd = (category: ContentCategory) => {
        setActiveCategory(category);
        if (category === 'clients') {
            return;
        }
        if (category === 'saas' || category === 'longform' || category === 'podcast') {
            addVideoItem(category);
        } else if (category === 'shortform') {
            addShortForm();
        } else {
            addTestimonial();
        }
    };

    const activeBreadcrumb =
        activeCategory === 'overview'
            ? 'Overview'
            : activeCategory === 'analytics'
            ? 'Analytics'
            : CATEGORY_META[activeCategory].label;

    const activeMetaCount =
        activeCategory === 'overview'
            ? `${
                  (editData.clients?.length || 0) +
                  (editData.saas?.length || 0) +
                  (editData.longform?.length || 0) +
                  (editData.podcast?.length || 0) +
                  (editData.shortform?.length || 0) +
                  (editData.testimonials?.length || 0)
              } items`
            : activeCategory === 'analytics'
            ? `${analyticsSummary.totalViews.toLocaleString()} ${
                  analyticsSummary.totalViews === 1 ? 'view' : 'views'
              }`
            : (() => {
                  const n =
                      activeCategory === 'testimonials'
                          ? editData.testimonials?.length || 0
                          : activeCategory === 'clients'
                          ? editData.clients?.length || 0
                          : editData[activeCategory]?.length || 0;
                  return `${n} ${n === 1 ? 'item' : 'items'}`;
              })();

    return (
        <div className="h-screen w-full bg-[#050505] text-white flex overflow-hidden font-['Plus_Jakarta_Sans']">
            {/* Left Categories Sidebar */}
            <AdminSidebar
                activeCategory={activeCategory}
                onSelectCategory={setActiveCategory}
                data={editData}
                analyticsViewsCount={analyticsSummary.totalViews}
                user={user}
                onLogout={handleLogout}
                mobileOpen={mobileNavOpen}
                onCloseMobile={() => setMobileNavOpen(false)}
            />

            {/* Right Main Workspace */}
            <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
                {/* Top Header Bar (Breadcrumb + Primary Save Action) */}
                <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-white/[0.08] bg-[#08080A]/95 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <button
                            type="button"
                            onClick={() => setMobileNavOpen(true)}
                            aria-label="Open categories menu"
                            className="lg:hidden p-2 -ml-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70"
                        >
                            <Menu className="w-5 h-5" />
                        </button>

                        <nav
                            aria-label="Breadcrumb"
                            className="flex items-center gap-2 text-sm min-w-0"
                        >
                            <span className="text-zinc-500 hidden sm:inline whitespace-nowrap">
                                Admin
                            </span>
                            <span
                                aria-hidden="true"
                                className="text-zinc-700 hidden sm:inline"
                            >
                                /
                            </span>
                            <span className="font-medium text-white truncate">
                                {activeBreadcrumb}
                            </span>
                            <span
                                aria-hidden="true"
                                className="text-zinc-700 hidden md:inline"
                            >
                                ·
                            </span>
                            <span className="text-xs font-mono tabular-nums text-zinc-500 hidden md:inline whitespace-nowrap">
                                {activeMetaCount}
                            </span>
                        </nav>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        {hasUnsavedChanges && (
                            <>
                                <span className="hidden sm:inline text-xs font-medium text-[#fcb632] whitespace-nowrap">
                                    Unsaved changes
                                </span>
                                <button
                                    type="button"
                                    onClick={handleDiscard}
                                    disabled={saving}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span className="hidden sm:inline">Discard</span>
                                </button>
                            </>
                        )}

                        {(activeCategory !== 'analytics' || hasUnsavedChanges) && (
                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={saving || !hasUnsavedChanges}
                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70 ${
                                    hasUnsavedChanges
                                        ? 'bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505]'
                                        : 'bg-white/[0.06] text-zinc-500 cursor-not-allowed'
                                }`}
                            >
                                {saving ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-4 h-4" />
                                        <span>{hasUnsavedChanges ? 'Save Changes' : 'Saved'}</span>
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </header>

                {/* Scrollable Content Canvas */}
                <main className="flex-1 overflow-y-auto bg-[#050505]">
                    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-8 pb-16">
                        {activeCategory === 'overview' && (
                            <OverviewPanel
                                data={editData}
                                totalViews={analyticsSummary.totalViews}
                                uniqueVisitors={analyticsSummary.uniqueVisitors}
                                onSelectCategory={(cat) => setActiveCategory(cat)}
                                onQuickAdd={handleQuickAdd}
                                onOpenAnalytics={() => setActiveCategory('analytics')}
                            />
                        )}

                        {activeCategory === 'analytics' && (
                            <AnalyticsPanel
                                events={analyticsEvents}
                                loading={analyticsLoading}
                                error={analyticsError}
                                clearing={analyticsClearing}
                                onClearAll={clearAllEvents}
                                onRecordTestVisit={recordTestVisit}
                                onNotify={showToast}
                            />
                        )}

                        {activeCategory === 'clients' && (
                            <ClientsEditor
                                items={editData.clients || []}
                                getAuthToken={() => user.getIdToken()}
                                onUpdate={updateClient}
                                onReplaceItem={replaceClient}
                                onAdd={addClient}
                                onRemove={removeClient}
                                onMove={moveClient}
                                onNotify={showToast}
                            />
                        )}

                        {activeCategory === 'saas' && (
                            <VideoCategoryEditor
                                title="SaaS Explainer Videos"
                                description={CATEGORY_META.saas.description}
                                items={editData.saas}
                                onUpdate={(idx, field, val) =>
                                    updateVideoItem('saas', idx, field, val)
                                }
                                onAdd={() => addVideoItem('saas')}
                                onRemove={(idx) => removeVideoItem('saas', idx)}
                                onMove={(from, to) => moveVideoItem('saas', from, to)}
                            />
                        )}

                        {activeCategory === 'longform' && (
                            <VideoCategoryEditor
                                title="Long Form Content"
                                description={CATEGORY_META.longform.description}
                                items={editData.longform}
                                showChannelMeta
                                onUpdate={(idx, field, val) =>
                                    updateVideoItem('longform', idx, field, val)
                                }
                                onSyncChannelMeta={(idx, vid) =>
                                    syncVideoChannelMeta('longform', idx, vid)
                                }
                                onAdd={() => addVideoItem('longform')}
                                onRemove={(idx) => removeVideoItem('longform', idx)}
                                onMove={(from, to) => moveVideoItem('longform', from, to)}
                            />
                        )}

                        {activeCategory === 'podcast' && (
                            <VideoCategoryEditor
                                title="Podcast Edits"
                                description={CATEGORY_META.podcast.description}
                                items={editData.podcast || []}
                                showChannelMeta
                                onUpdate={(idx, field, val) =>
                                    updateVideoItem('podcast', idx, field, val)
                                }
                                onSyncChannelMeta={(idx, vid) =>
                                    syncVideoChannelMeta('podcast', idx, vid)
                                }
                                onAdd={() => addVideoItem('podcast')}
                                onRemove={(idx) => removeVideoItem('podcast', idx)}
                                onMove={(from, to) => moveVideoItem('podcast', from, to)}
                            />
                        )}

                        {activeCategory === 'shortform' && (
                            <ShortFormEditor
                                items={editData.shortform}
                                onUpdate={updateShortForm}
                                onAdd={addShortForm}
                                onRemove={removeShortForm}
                                onMove={moveShortForm}
                            />
                        )}

                        {activeCategory === 'testimonials' && (
                            <TestimonialsEditor
                                items={editData.testimonials || []}
                                onUpdate={updateTestimonial}
                                onAdd={addTestimonial}
                                onRemove={removeTestimonial}
                                onMove={moveTestimonial}
                            />
                        )}
                    </div>
                </main>
            </div>

            {/* Toast Notification */}
            {toast && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-[#111114] border border-white/[0.12] shadow-2xl text-sm text-zinc-100 max-w-sm"
                >
                    {toast.type === 'success' && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    {toast.type === 'error' && (
                        <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    )}
                    {toast.type === 'info' && (
                        <RotateCcw className="w-4 h-4 text-[#fcb632] shrink-0" />
                    )}
                    <span className="flex-1">{toast.text}</span>
                    <button
                        type="button"
                        onClick={() => setToast(null)}
                        aria-label="Dismiss notification"
                        className="text-zinc-500 hover:text-zinc-200 transition-colors"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}
        </div>
    );
};

export default Admin;
