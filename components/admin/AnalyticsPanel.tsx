import React, { useMemo, useState } from 'react';
import {
    Eye,
    Users,
    Clock,
    MousePointerClick,
    Download,
    Trash2,
    Search,
    X,
    ExternalLink,
    BarChart3,
    AlertCircle,
    Loader2,
    Activity,
} from 'lucide-react';
import { StoredAnalyticsEvent } from '../../hooks/useAnalyticsData';

type TimeRange = '7d' | '14d' | '30d' | 'all';
type BreakdownTab = 'devices' | 'browsers' | 'os' | 'regions';

interface AnalyticsPanelProps {
    events: StoredAnalyticsEvent[];
    loading: boolean;
    error: string | null;
    clearing: boolean;
    onClearAll: () => Promise<void>;
    onRecordTestVisit: () => Promise<void>;
    onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const SECTION_ORDER = [
    'Hero',
    'Clients',
    'Showreel',
    'SaaS Explainer',
    'Long Form',
    'Podcast',
    'Short Form',
    'Process',
    'Client Love',
    'FAQ',
    'Contact',
];

const formatDuration = (seconds: number): string => {
    if (!seconds || seconds <= 0) return '—';
    const mins = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
};

const formatDateKey = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const formatShortDay = (dateKey: string): string => {
    const [y, m, d] = dateKey.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

const formatTimestamp = (ms: number): string => {
    const date = new Date(ms);
    const diffSec = Math.floor((Date.now() - ms) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

const formatRegion = (tz: string): string => {
    if (!tz) return 'Unknown';
    return tz.replace(/_/g, ' ');
};

const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
    events,
    loading,
    error,
    clearing,
    onClearAll,
    onRecordTestVisit,
    onNotify,
}) => {
    const [range, setRange] = useState<TimeRange>('14d');
    const [breakdownTab, setBreakdownTab] = useState<BreakdownTab>('devices');
    const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [confirmClear, setConfirmClear] = useState(false);
    const [testingVisit, setTestingVisit] = useState(false);

    const rangeDays = range === '7d' ? 7 : range === '14d' ? 14 : range === '30d' ? 30 : null;

    // Filter events by selected time window
    const filteredEvents = useMemo(() => {
        if (!rangeDays) return events;
        const cutoff = Date.now() - rangeDays * 24 * 60 * 60 * 1000;
        return events.filter((ev) => ev.createdAtMs >= cutoff);
    }, [events, rangeDays]);

    const pageviews = useMemo(
        () => filteredEvents.filter((ev) => ev.type === 'pageview'),
        [filteredEvents]
    );

    const clicks = useMemo(
        () => filteredEvents.filter((ev) => ev.type === 'click'),
        [filteredEvents]
    );

    const sectionViews = useMemo(
        () => filteredEvents.filter((ev) => ev.type === 'section_view'),
        [filteredEvents]
    );

    const engagements = useMemo(
        () =>
            filteredEvents.filter(
                (ev) => ev.type === 'engagement' && ev.durationSec > 0
            ),
        [filteredEvents]
    );

    // Core KPI calculations
    const kpis = useMemo(() => {
        const totalViews = pageviews.length;
        const uniqueVisitorIds = new Set(pageviews.map((ev) => ev.visitorId));
        const uniqueVisitors = uniqueVisitorIds.size;

        const returningCount = pageviews.filter((ev) => ev.isReturning).length;
        const returningPct =
            totalViews > 0 ? Math.round((returningCount / totalViews) * 100) : 0;

        const todayKey = formatDateKey(new Date());
        const todayViews = pageviews.filter(
            (ev) => formatDateKey(new Date(ev.createdAtMs)) === todayKey
        ).length;

        const avgDurationSec =
            engagements.length > 0
                ? Math.round(
                      engagements.reduce((sum, ev) => sum + ev.durationSec, 0) /
                          engagements.length
                  )
                : 0;

        return {
            totalViews,
            todayViews,
            uniqueVisitors,
            returningPct,
            avgDurationSec,
            totalClicks: clicks.length,
            totalSectionViews: sectionViews.length,
        };
    }, [pageviews, clicks, sectionViews, engagements]);

    // Build daily series for chart
    const dailySeries = useMemo(() => {
        const daysCount = rangeDays || 14;
        const buckets: {
            key: string;
            label: string;
            views: number;
            visitors: Set<string>;
            clicks: number;
        }[] = [];

        const map = new Map<string, (typeof buckets)[0]>();
        const now = new Date();
        for (let i = daysCount - 1; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            const key = formatDateKey(d);
            const bucket = {
                key,
                label: formatShortDay(key),
                views: 0,
                visitors: new Set<string>(),
                clicks: 0,
            };
            buckets.push(bucket);
            map.set(key, bucket);
        }

        pageviews.forEach((ev) => {
            const key = formatDateKey(new Date(ev.createdAtMs));
            const bucket = map.get(key);
            if (bucket) {
                bucket.views += 1;
                bucket.visitors.add(ev.visitorId);
            }
        });

        clicks.forEach((ev) => {
            const key = formatDateKey(new Date(ev.createdAtMs));
            const bucket = map.get(key);
            if (bucket) {
                bucket.clicks += 1;
            }
        });

        return buckets.map((b) => ({
            key: b.key,
            label: b.label,
            views: b.views,
            uniqueVisitors: b.visitors.size,
            clicks: b.clicks,
        }));
    }, [pageviews, clicks, rangeDays]);

    const maxChartVal = useMemo(() => {
        const peak = Math.max(...dailySeries.map((d) => d.views), 0);
        if (peak <= 4) return 4;
        return Math.ceil(peak / 4) * 4;
    }, [dailySeries]);

    // Traffic Sources breakdown
    const referrerStats = useMemo(() => {
        const counts = new Map<string, number>();
        pageviews.forEach((ev) => {
            const key = ev.referrer || 'Direct';
            counts.set(key, (counts.get(key) || 0) + 1);
        });
        const total = pageviews.length || 1;
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 7)
            .map(([name, count]) => ({
                name,
                count,
                pct: Math.round((count / total) * 100),
            }));
    }, [pageviews]);

    // Audience Technical Breakdown (Devices / Browsers / OS / Regions)
    const techStats = useMemo(() => {
        const counts = new Map<string, number>();
        pageviews.forEach((ev) => {
            let key = '';
            if (breakdownTab === 'devices') key = ev.device || 'Desktop';
            else if (breakdownTab === 'browsers') key = ev.browser || 'Other';
            else if (breakdownTab === 'os') key = ev.os || 'Other';
            else key = formatRegion(ev.timezone);
            counts.set(key, (counts.get(key) || 0) + 1);
        });
        const total = pageviews.length || 1;
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([name, count]) => ({
                name,
                count,
                pct: Math.round((count / total) * 100),
            }));
    }, [pageviews, breakdownTab]);

    // Section scroll funnel
    const sectionFunnel = useMemo(() => {
        const sessionSets = new Map<string, Set<string>>();
        sectionViews.forEach((ev) => {
            if (!ev.label) return;
            if (!sessionSets.has(ev.label)) sessionSets.set(ev.label, new Set());
            sessionSets.get(ev.label)!.add(ev.sessionId);
        });

        const totalSessions = Math.max(
            new Set(pageviews.map((p) => p.sessionId)).size,
            1
        );

        return SECTION_ORDER.map((section) => {
            const count = sessionSets.get(section)?.size || 0;
            return {
                name: section,
                count,
                pct: Math.min(Math.round((count / totalSessions) * 100), 100),
            };
        });
    }, [sectionViews, pageviews]);

    // Top clicked CTAs & links
    const topClicks = useMemo(() => {
        const map = new Map<string, { label: string; url: string; count: number }>();
        clicks.forEach((ev) => {
            const label = ev.label || ev.targetUrl || 'Unnamed Action';
            const key = `${label}::${ev.targetUrl}`;
            const existing = map.get(key);
            if (existing) {
                existing.count += 1;
            } else {
                map.set(key, { label, url: ev.targetUrl, count: 1 });
            }
        });
        return Array.from(map.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 8);
    }, [clicks]);

    // Search-filtered recent visits
    const recentVisits = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = !q
            ? pageviews
            : pageviews.filter(
                  (ev) =>
                      ev.referrer.toLowerCase().includes(q) ||
                      ev.device.toLowerCase().includes(q) ||
                      ev.browser.toLowerCase().includes(q) ||
                      ev.os.toLowerCase().includes(q) ||
                      ev.timezone.toLowerCase().includes(q) ||
                      ev.visitorId.toLowerCase().includes(q)
              );
        return filtered.slice(0, 50);
    }, [pageviews, searchQuery]);

    const handleExportCsv = () => {
        if (pageviews.length === 0) {
            onNotify('info', 'No visit records available to export.');
            return;
        }
        const headers = [
            'Timestamp',
            'Visitor ID',
            'Visitor Type',
            'Path',
            'Source',
            'Device',
            'OS',
            'Browser',
            'Timezone',
            'Screen',
        ];
        const rows = pageviews.map((ev) => [
            new Date(ev.createdAtMs).toISOString(),
            ev.visitorId,
            ev.isReturning ? 'Returning' : 'New',
            ev.path,
            ev.referrer,
            ev.device,
            ev.os,
            ev.browser,
            ev.timezone,
            `${ev.screenWidth}x${ev.screenHeight}`,
        ]);
        const escapeCell = (val: string) =>
            `"${String(val).replace(/"/g, '""')}"`;
        const csv = [
            headers.map(escapeCell).join(','),
            ...rows.map((r) => r.map(escapeCell).join(',')),
        ].join('\n');

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `portfolio-analytics-${range}-${formatDateKey(new Date())}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        onNotify('success', `Exported ${pageviews.length} visits to CSV.`);
    };

    const handleConfirmClear = async () => {
        try {
            await onClearAll();
            setConfirmClear(false);
            onNotify('success', 'Analytics history cleared.');
        } catch {
            onNotify('error', 'Failed to clear analytics history.');
        }
    };

    const handleTestVisit = async () => {
        setTestingVisit(true);
        try {
            await onRecordTestVisit();
            onNotify('success', 'Recorded a live test visit to Firestore.');
        } catch {
            onNotify('error', 'Could not record test visit.');
        } finally {
            setTestingVisit(false);
        }
    };

    // Loading Skeleton
    if (loading) {
        return (
            <section className="space-y-6">
                <div className="h-14 pb-6 border-b border-white/[0.08] flex items-center justify-between">
                    <div className="h-7 w-44 bg-white/[0.06] rounded" />
                    <div className="h-9 w-48 bg-white/[0.06] rounded-lg" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-white/[0.08] rounded-xl overflow-hidden bg-[#0B0B0D] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
                    {[0, 1, 2, 3].map((idx) => (
                        <div key={idx} className="p-5 space-y-3">
                            <div className="h-3.5 w-24 bg-white/[0.06] rounded" />
                            <div className="h-8 w-20 bg-white/[0.08] rounded" />
                            <div className="h-3 w-32 bg-white/[0.04] rounded" />
                        </div>
                    ))}
                </div>
                <div className="h-64 bg-[#0B0B0D] border border-white/[0.08] rounded-xl" />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="h-56 bg-[#0B0B0D] border border-white/[0.08] rounded-xl" />
                    <div className="h-56 bg-[#0B0B0D] border border-white/[0.08] rounded-xl" />
                </div>
            </section>
        );
    }

    // Error State
    if (error) {
        return (
            <section className="bg-[#0B0B0D] border border-red-500/20 rounded-xl p-8 space-y-3">
                <div className="flex items-center gap-2.5 text-red-400">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <h2 className="text-base font-semibold">Unable to load analytics</h2>
                </div>
                <p className="text-sm text-zinc-400">{error}</p>
            </section>
        );
    }

    return (
        <section className="space-y-8">
            {/* Section Header & Filter Controls */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
                <div className="space-y-1">
                    <h2 className="text-2xl font-semibold tracking-tight text-white font-['Bricolage_Grotesque']">
                        Site Analytics
                    </h2>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                        <span>Real-time visitor tracking on your portfolio</span>
                        <span aria-hidden="true" className="text-zinc-600">
                            ·
                        </span>
                        <span className="font-mono tabular-nums text-zinc-300">
                            {events.length} total events stored
                        </span>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {/* Functional Segmented Time Range Filter */}
                    <div
                        role="group"
                        aria-label="Analytics time range"
                        className="inline-flex items-center p-1 rounded-lg bg-[#0B0B0D] border border-white/[0.08]"
                    >
                        {(
                            [
                                ['7d', '7D'],
                                ['14d', '14D'],
                                ['30d', '30D'],
                                ['all', 'All'],
                            ] as [TimeRange, string][]
                        ).map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                onClick={() => setRange(value)}
                                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fcb632]/70 ${
                                    range === value
                                        ? 'bg-white/[0.1] text-white'
                                        : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={pageviews.length === 0}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.08] text-xs font-medium text-zinc-200 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
                    >
                        <Download className="w-3.5 h-3.5 text-[#fcb632]" />
                        <span>Export CSV</span>
                    </button>

                    {events.length > 0 &&
                        (confirmClear ? (
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={handleConfirmClear}
                                    disabled={clearing}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                                >
                                    {clearing && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    <span>Confirm Clear</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setConfirmClear(false)}
                                    disabled={clearing}
                                    className="px-2.5 py-2 rounded-lg bg-white/[0.05] text-zinc-300 text-xs font-medium whitespace-nowrap shrink-0"
                                >
                                    Cancel
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setConfirmClear(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors whitespace-nowrap shrink-0"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Reset</span>
                            </button>
                        ))}
                </div>
            </div>

            {/* Empty State when zero visits recorded */}
            {events.length === 0 ? (
                <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-12 text-center space-y-5">
                    <div className="w-12 h-12 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto">
                        <BarChart3 className="w-5 h-5 text-[#fcb632]" />
                    </div>
                    <div className="space-y-1.5 max-w-md mx-auto">
                        <h3 className="text-base font-semibold text-white">
                            Waiting for your first tracked visit
                        </h3>
                        <p className="text-sm text-zinc-400 leading-relaxed">
                            Page views, unique visitors, scroll depth, devices, traffic sources, and button clicks are automatically recorded whenever someone opens your portfolio homepage.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                        <button
                            type="button"
                            onClick={handleTestVisit}
                            disabled={testingVisit}
                            className="inline-flex items-center gap-2 bg-[#fcb632] hover:bg-[#f5aa1e] text-[#050505] px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap"
                        >
                            {testingVisit ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <Activity className="w-4 h-4" />
                            )}
                            <span>Record Test Visit</span>
                        </button>
                        <a
                            href="/"
                            className="inline-flex items-center gap-2 bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap"
                        >
                            <ExternalLink className="w-4 h-4 text-zinc-400" />
                            <span>Open Live Site</span>
                        </a>
                    </div>
                </div>
            ) : (
                <>
                    {/* 4-Column Flat KPI Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 border border-white/[0.08] rounded-xl overflow-hidden bg-[#0B0B0D] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
                        <div className="p-5 space-y-2">
                            <div className="flex items-center justify-between text-xs text-zinc-400">
                                <span>Page Views</span>
                                <Eye className="w-4 h-4 text-[#fcb632]" />
                            </div>
                            <p className="text-3xl font-semibold font-mono tabular-nums text-white">
                                {kpis.totalViews.toLocaleString()}
                            </p>
                            <p className="text-xs text-zinc-500 font-mono tabular-nums">
                                {kpis.todayViews} views today
                            </p>
                        </div>

                        <div className="p-5 space-y-2">
                            <div className="flex items-center justify-between text-xs text-zinc-400">
                                <span>Unique Visitors</span>
                                <Users className="w-4 h-4 text-[#fcb632]" />
                            </div>
                            <p className="text-3xl font-semibold font-mono tabular-nums text-white">
                                {kpis.uniqueVisitors.toLocaleString()}
                            </p>
                            <p className="text-xs text-zinc-500 font-mono tabular-nums">
                                {kpis.returningPct}% returning visits
                            </p>
                        </div>

                        <div className="p-5 space-y-2">
                            <div className="flex items-center justify-between text-xs text-zinc-400">
                                <span>Avg. Time on Page</span>
                                <Clock className="w-4 h-4 text-[#fcb632]" />
                            </div>
                            <p className="text-3xl font-semibold font-mono tabular-nums text-white">
                                {formatDuration(kpis.avgDurationSec)}
                            </p>
                            <p className="text-xs text-zinc-500 font-mono tabular-nums">
                                {engagements.length} timed sessions
                            </p>
                        </div>

                        <div className="p-5 space-y-2">
                            <div className="flex items-center justify-between text-xs text-zinc-400">
                                <span>CTA & Link Clicks</span>
                                <MousePointerClick className="w-4 h-4 text-[#fcb632]" />
                            </div>
                            <p className="text-3xl font-semibold font-mono tabular-nums text-white">
                                {kpis.totalClicks.toLocaleString()}
                            </p>
                            <p className="text-xs text-zinc-500 font-mono tabular-nums">
                                {kpis.totalSectionViews} section impressions
                            </p>
                        </div>
                    </div>

                    {/* Traffic Over Time Chart */}
                    <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-semibold text-white">
                                    Traffic Over Time
                                </h3>
                                <p className="text-xs text-zinc-500 mt-0.5">
                                    Daily page views and unique visitors over the last{' '}
                                    {rangeDays || 14} days
                                </p>
                            </div>
                            <div className="flex items-center gap-4 text-xs text-zinc-400">
                                <span className="inline-flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-xs bg-[#fcb632]" />
                                    Page Views
                                </span>
                                <span className="inline-flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-xs bg-zinc-500" />
                                    Unique Visitors
                                </span>
                            </div>
                        </div>

                        {/* Hover summary bar (zero layout shift) */}
                        <div className="h-5 flex items-center gap-3 text-xs font-mono tabular-nums text-zinc-400">
                            {hoveredDayIdx !== null && dailySeries[hoveredDayIdx] ? (
                                <>
                                    <span className="text-white font-medium">
                                        {dailySeries[hoveredDayIdx].label}
                                    </span>
                                    <span aria-hidden="true" className="text-zinc-700">
                                        ·
                                    </span>
                                    <span className="text-[#fcb632]">
                                        {dailySeries[hoveredDayIdx].views} views
                                    </span>
                                    <span aria-hidden="true" className="text-zinc-700">
                                        ·
                                    </span>
                                    <span>
                                        {dailySeries[hoveredDayIdx].uniqueVisitors} unique
                                    </span>
                                    <span aria-hidden="true" className="text-zinc-700">
                                        ·
                                    </span>
                                    <span>
                                        {dailySeries[hoveredDayIdx].clicks} clicks
                                    </span>
                                </>
                            ) : (
                                <span className="text-zinc-500 font-sans">
                                    Hover any day column to inspect detailed counts
                                </span>
                            )}
                        </div>

                        {/* Responsive SVG Bar Chart */}
                        <div className="w-full overflow-x-auto">
                            <div className="min-w-[460px]">
                                <svg
                                    viewBox="0 0 760 210"
                                    className="w-full h-52 select-none"
                                    role="img"
                                    aria-label="Daily page views and unique visitors chart"
                                    onMouseLeave={() => setHoveredDayIdx(null)}
                                >
                                    {/* Horizontal Gridlines & Y-Axis Labels */}
                                    {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                                        const y = 175 - ratio * 155;
                                        const val = Math.round(maxChartVal * ratio);
                                        return (
                                            <g key={ratio}>
                                                <line
                                                    x1="36"
                                                    x2="750"
                                                    y1={y}
                                                    y2={y}
                                                    stroke="rgba(255,255,255,0.06)"
                                                    strokeWidth="1"
                                                />
                                                <text
                                                    x="28"
                                                    y={y + 3.5}
                                                    textAnchor="end"
                                                    fill="#71717a"
                                                    fontSize="10"
                                                    fontFamily="JetBrains Mono, monospace"
                                                >
                                                    {val}
                                                </text>
                                            </g>
                                        );
                                    })}

                                    {/* Bars per day */}
                                    {dailySeries.map((day, idx) => {
                                        const chartWidth = 710;
                                        const slotWidth = chartWidth / dailySeries.length;
                                        const xCenter = 40 + idx * slotWidth + slotWidth / 2;
                                        const barWidth = Math.min(
                                            Math.max(slotWidth * 0.34, 6),
                                            18
                                        );
                                        const viewHeight =
                                            (day.views / maxChartVal) * 155;
                                        const uniqueHeight =
                                            (day.uniqueVisitors / maxChartVal) * 155;
                                        const isHovered = hoveredDayIdx === idx;
                                        const showLabel =
                                            dailySeries.length <= 14 ||
                                            idx % 3 === 0 ||
                                            idx === dailySeries.length - 1;

                                        return (
                                            <g
                                                key={day.key}
                                                onMouseEnter={() => setHoveredDayIdx(idx)}
                                                className="cursor-pointer"
                                            >
                                                {/* Hover highlight backdrop */}
                                                <rect
                                                    x={40 + idx * slotWidth}
                                                    y="16"
                                                    width={slotWidth}
                                                    height="160"
                                                    fill={
                                                        isHovered
                                                            ? 'rgba(255,255,255,0.035)'
                                                            : 'transparent'
                                                    }
                                                    rx="4"
                                                />

                                                {/* Views Bar */}
                                                <rect
                                                    x={xCenter - barWidth - 1}
                                                    y={175 - Math.max(viewHeight, day.views > 0 ? 3 : 0)}
                                                    width={barWidth}
                                                    height={Math.max(viewHeight, day.views > 0 ? 3 : 0)}
                                                    fill={isHovered ? '#ffd06b' : '#fcb632'}
                                                    rx="2"
                                                />

                                                {/* Unique Visitors Bar */}
                                                <rect
                                                    x={xCenter + 1}
                                                    y={
                                                        175 -
                                                        Math.max(
                                                            uniqueHeight,
                                                            day.uniqueVisitors > 0 ? 3 : 0
                                                        )
                                                    }
                                                    width={barWidth}
                                                    height={Math.max(
                                                        uniqueHeight,
                                                        day.uniqueVisitors > 0 ? 3 : 0
                                                    )}
                                                    fill={isHovered ? '#a1a1aa' : '#52525b'}
                                                    rx="2"
                                                />

                                                {/* X-axis tick label */}
                                                {showLabel && (
                                                    <text
                                                        x={xCenter}
                                                        y="196"
                                                        textAnchor="middle"
                                                        fill={isHovered ? '#ffffff' : '#71717a'}
                                                        fontSize="10"
                                                        fontFamily="JetBrains Mono, monospace"
                                                    >
                                                        {day.label}
                                                    </text>
                                                )}
                                            </g>
                                        );
                                    })}
                                </svg>
                            </div>
                        </div>
                    </div>

                    {/* 2-Column Traffic Sources + Technical Breakdown */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Traffic Sources */}
                        <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-5">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-white">
                                    Traffic Sources
                                </h3>
                                <span className="text-xs font-mono tabular-nums text-zinc-500">
                                    {referrerStats.length} sources
                                </span>
                            </div>

                            {referrerStats.length === 0 ? (
                                <p className="text-sm text-zinc-500 py-8 text-center">
                                    No traffic source data in this time window.
                                </p>
                            ) : (
                                <div className="space-y-3.5">
                                    {referrerStats.map((item) => (
                                        <div key={item.name} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-zinc-200 font-medium truncate pr-3">
                                                    {item.name}
                                                </span>
                                                <span className="font-mono tabular-nums text-zinc-400 shrink-0">
                                                    {item.count}{' '}
                                                    <span className="text-zinc-600">
                                                        ({item.pct}%)
                                                    </span>
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-white/[0.05] overflow-hidden">
                                                <div
                                                    className="h-full rounded-full bg-[#fcb632]"
                                                    style={{
                                                        width: `${Math.max(item.pct, 2)}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Audience Breakdown (Devices / Browsers / OS / Regions) */}
                        <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-sm font-semibold text-white">
                                    Audience Tech
                                </h3>
                                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#121215] border border-white/[0.08]">
                                    {(
                                        [
                                            ['devices', 'Devices'],
                                            ['browsers', 'Browsers'],
                                            ['os', 'OS'],
                                            ['regions', 'Regions'],
                                        ] as [BreakdownTab, string][]
                                    ).map(([key, label]) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => setBreakdownTab(key)}
                                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                                                breakdownTab === key
                                                    ? 'bg-white/[0.1] text-white'
                                                    : 'text-zinc-400 hover:text-zinc-200'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {techStats.length === 0 ? (
                                <p className="text-sm text-zinc-500 py-8 text-center">
                                    No audience data in this time window.
                                </p>
                            ) : (
                                <div className="space-y-3.5">
                                    {techStats.map((item) => (
                                        <div key={item.name} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-zinc-200 font-medium truncate pr-3">
                                                    {item.name}
                                                </span>
                                                <span className="font-mono tabular-nums text-zinc-400 shrink-0">
                                                    {item.count}{' '}
                                                    <span className="text-zinc-600">
                                                        ({item.pct}%)
                                                    </span>
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full rounded-full bg-white/[0.05] overflow-hidden">
                                                <div
                                                    className="h-full rounded-full bg-zinc-300"
                                                    style={{
                                                        width: `${Math.max(item.pct, 2)}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* 2-Column Section Scroll Depth + Top Clicked Elements */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Section Scroll Funnel */}
                        <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4">
                            <div>
                                <h3 className="text-sm font-semibold text-white">
                                    Section Scroll Depth
                                </h3>
                                <p className="text-xs text-zinc-500 mt-0.5">
                                    Share of visitor sessions that scrolled into each portfolio section
                                </p>
                            </div>

                            <div className="space-y-3">
                                {sectionFunnel.map((sec) => (
                                    <div
                                        key={sec.name}
                                        className="grid grid-cols-[120px_1fr_56px] items-center gap-3 text-xs"
                                    >
                                        <span className="text-zinc-300 truncate">
                                            {sec.name}
                                        </span>
                                        <div className="h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-[#fcb632]/85"
                                                style={{
                                                    width: `${sec.pct}%`,
                                                }}
                                            />
                                        </div>
                                        <span className="text-right font-mono tabular-nums text-zinc-400">
                                            {sec.pct}%
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Top Clicked Actions & Links */}
                        <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl p-5 sm:p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-semibold text-white">
                                        Top Clicked Actions
                                    </h3>
                                    <p className="text-xs text-zinc-500 mt-0.5">
                                        Most clicked CTAs, Behance case studies, and links
                                    </p>
                                </div>
                                <span className="text-xs font-mono tabular-nums text-zinc-500">
                                    {clicks.length} total
                                </span>
                            </div>

                            {topClicks.length === 0 ? (
                                <p className="text-sm text-zinc-500 py-10 text-center">
                                    No link or CTA clicks recorded in this period yet.
                                </p>
                            ) : (
                                <div className="divide-y divide-white/[0.06]">
                                    {topClicks.map((item, idx) => (
                                        <div
                                            key={`${item.label}-${idx}`}
                                            className="py-2.5 flex items-center justify-between gap-3 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <p className="text-zinc-200 font-medium truncate">
                                                    {item.label}
                                                </p>
                                                {item.url && (
                                                    <p className="text-zinc-500 font-mono truncate mt-0.5">
                                                        {item.url}
                                                    </p>
                                                )}
                                            </div>
                                            <span className="font-mono tabular-nums text-[#fcb632] shrink-0">
                                                {item.count}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Visits Log Table */}
                    <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-semibold text-white">
                                    Recent Visits
                                </h3>
                                <p className="text-xs text-zinc-500">
                                    Showing latest {recentVisits.length} of {pageviews.length} visits
                                </p>
                            </div>
                            <div className="relative sm:w-64">
                                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Filter source, device, region..."
                                    aria-label="Filter recent visits"
                                    className="w-full bg-[#0B0B0D] border border-white/[0.1] rounded-lg pl-9 pr-8 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-[#fcb632]/70 focus:outline-none transition-colors"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="Clear search"
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-xl overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-white/[0.08] text-xs text-zinc-500">
                                            <th className="py-3 px-4 font-medium whitespace-nowrap">
                                                Time
                                            </th>
                                            <th className="py-3 px-4 font-medium whitespace-nowrap">
                                                Visitor
                                            </th>
                                            <th className="py-3 px-4 font-medium whitespace-nowrap">
                                                Source
                                            </th>
                                            <th className="py-3 px-4 font-medium whitespace-nowrap">
                                                Device & Browser
                                            </th>
                                            <th className="py-3 px-4 font-medium whitespace-nowrap hidden md:table-cell">
                                                Region
                                            </th>
                                            <th className="py-3 px-4 font-medium text-right whitespace-nowrap hidden sm:table-cell">
                                                Viewport
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/[0.06] text-xs">
                                        {recentVisits.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={6}
                                                    className="py-8 px-4 text-center text-zinc-500"
                                                >
                                                    No visits match your current filter.
                                                </td>
                                            </tr>
                                        ) : (
                                            recentVisits.map((visit) => (
                                                <tr
                                                    key={visit.id}
                                                    className="hover:bg-white/[0.025] transition-colors"
                                                >
                                                    <td className="py-3 px-4 font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                                                        {formatTimestamp(visit.createdAtMs)}
                                                    </td>
                                                    <td className="py-3 px-4 whitespace-nowrap">
                                                        <span
                                                            className={
                                                                visit.isReturning
                                                                    ? 'text-[#fcb632]'
                                                                    : 'text-zinc-200'
                                                            }
                                                        >
                                                            {visit.isReturning
                                                                ? 'Returning'
                                                                : 'New'}
                                                        </span>
                                                        <span
                                                            aria-hidden="true"
                                                            className="text-zinc-700 mx-1.5"
                                                        >
                                                            ·
                                                        </span>
                                                        <span className="font-mono text-zinc-500">
                                                            {visit.visitorId.slice(-5)}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 px-4 text-zinc-200 max-w-[160px] truncate">
                                                        {visit.referrer}
                                                    </td>
                                                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                                                        <span>{visit.device}</span>
                                                        <span
                                                            aria-hidden="true"
                                                            className="text-zinc-700 mx-1.5"
                                                        >
                                                            ·
                                                        </span>
                                                        <span>{visit.browser}</span>
                                                        <span
                                                            aria-hidden="true"
                                                            className="text-zinc-700 mx-1.5"
                                                        >
                                                            ·
                                                        </span>
                                                        <span>{visit.os}</span>
                                                    </td>
                                                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap hidden md:table-cell">
                                                        {formatRegion(visit.timezone)}
                                                    </td>
                                                    <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-500 whitespace-nowrap hidden sm:table-cell">
                                                        {visit.screenWidth > 0
                                                            ? `${visit.screenWidth}×${visit.screenHeight}`
                                                            : '—'}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </>
            )}
        </section>
    );
};

export default AnalyticsPanel;
