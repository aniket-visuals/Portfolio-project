import { useEffect } from 'react';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

export type AnalyticsEventType = 'pageview' | 'section_view' | 'click' | 'engagement';
export type DeviceType = 'Desktop' | 'Mobile' | 'Tablet';
export type OsType = 'macOS' | 'Windows' | 'iOS' | 'Android' | 'Linux' | 'Other';
export type BrowserType = 'Chrome' | 'Safari' | 'Firefox' | 'Edge' | 'Other';

export interface AnalyticsEventPayload {
    type: AnalyticsEventType;
    visitorId: string;
    sessionId: string;
    isReturning: boolean;
    path: string;
    referrer: string;
    device: DeviceType;
    os: OsType;
    browser: BrowserType;
    timezone: string;
    language: string;
    screenWidth: number;
    screenHeight: number;
    label: string;
    targetUrl: string;
    durationSec: number;
}

const VISITOR_KEY = 'eh_visitor_id_v1';
const VISITED_KEY = 'eh_visited_before_v1';
const SESSION_KEY = 'eh_session_id_v1';
const PAGEVIEW_LOGGED_KEY = 'eh_pv_logged_v1';

const randomToken = (prefix: string): string => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let out = `${prefix}_`;
    const bytes = new Uint8Array(12);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        crypto.getRandomValues(bytes);
    } else {
        for (let i = 0; i < bytes.length; i++) {
            bytes[i] = Math.floor(Math.random() * 256);
        }
    }
    for (let i = 0; i < bytes.length; i++) {
        out += chars[bytes[i] % chars.length];
    }
    return out;
};

export const getClientEnvironment = (): Omit<
    AnalyticsEventPayload,
    'type' | 'label' | 'targetUrl' | 'durationSec'
> => {
    let visitorId = '';
    let isReturning = false;
    let sessionId = '';

    try {
        const storedVisitor = localStorage.getItem(VISITOR_KEY);
        if (storedVisitor && /^[a-zA-Z0-9_-]{4,64}$/.test(storedVisitor)) {
            visitorId = storedVisitor;
            isReturning = localStorage.getItem(VISITED_KEY) === '1';
        } else {
            visitorId = randomToken('v');
            localStorage.setItem(VISITOR_KEY, visitorId);
        }

        const storedSession = sessionStorage.getItem(SESSION_KEY);
        if (storedSession && /^[a-zA-Z0-9_-]{4,64}$/.test(storedSession)) {
            sessionId = storedSession;
        } else {
            sessionId = randomToken('s');
            sessionStorage.setItem(SESSION_KEY, sessionId);
        }
    } catch {
        visitorId = randomToken('v');
        sessionId = randomToken('s');
    }

    const ua = navigator.userAgent || '';

    let device: DeviceType = 'Desktop';
    if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) {
        device = 'Tablet';
    } else if (/Mobile|iPhone|iPod|Android|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
        device = 'Mobile';
    }

    let os: OsType = 'Other';
    if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Linux/i.test(ua)) os = 'Linux';

    let browser: BrowserType = 'Other';
    if (/Edg\//i.test(ua)) browser = 'Edge';
    else if (/Firefox\//i.test(ua)) browser = 'Firefox';
    else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = 'Chrome';
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';

    let referrer = 'Direct';
    try {
        const params = new URLSearchParams(window.location.search);
        const utm = params.get('utm_source')?.trim();
        if (utm) {
            referrer = utm.slice(0, 80);
        } else if (document.referrer) {
            const refUrl = new URL(document.referrer);
            const host = refUrl.hostname.replace(/^www\./, '').toLowerCase();
            if (host && host !== window.location.hostname.replace(/^www\./, '').toLowerCase()) {
                if (host.includes('instagram.com') || host === 'l.instagram.com') referrer = 'Instagram';
                else if (host.includes('youtube.com') || host === 'youtu.be') referrer = 'YouTube';
                else if (host.includes('twitter.com') || host === 'x.com' || host === 't.co') referrer = 'X / Twitter';
                else if (host.includes('linkedin.com') || host === 'lnkd.in') referrer = 'LinkedIn';
                else if (host.includes('behance.net')) referrer = 'Behance';
                else if (host.includes('google.')) referrer = 'Google';
                else if (host.includes('reddit.com')) referrer = 'Reddit';
                else if (host.includes('github.com')) referrer = 'GitHub';
                else referrer = host.slice(0, 80);
            }
        }
    } catch {
        referrer = 'Direct';
    }

    let timezone = 'UTC';
    try {
        timezone = (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC').slice(0, 64);
    } catch {
        timezone = 'UTC';
    }

    const language = (navigator.language || 'en').slice(0, 24);
    const path = (window.location.pathname || '/').slice(0, 120);
    const screenWidth = Math.min(Math.max(Math.round(window.innerWidth || 0), 0), 10000);
    const screenHeight = Math.min(Math.max(Math.round(window.innerHeight || 0), 0), 10000);

    return {
        visitorId,
        sessionId,
        isReturning,
        path,
        referrer,
        device,
        os,
        browser,
        timezone,
        language,
        screenWidth,
        screenHeight,
    };
};

export const sendAnalyticsEvent = async (
    type: AnalyticsEventType,
    extras: { label?: string; targetUrl?: string; durationSec?: number; pathOverride?: string } = {}
): Promise<void> => {
    const env = getClientEnvironment();
    const eventId = `ev_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    const payload = {
        ...env,
        path: (extras.pathOverride || env.path).slice(0, 120),
        type,
        label: (extras.label || '').slice(0, 120),
        targetUrl: (extras.targetUrl || '').slice(0, 240),
        durationSec: Math.min(Math.max(Math.round(extras.durationSec || 0), 0), 14400),
        createdAt: serverTimestamp(),
    };

    try {
        await setDoc(doc(db, 'analytics_events', eventId), payload);
    } catch (error) {
        // Never disrupt the visitor experience if analytics fails (e.g. offline/adblocker)
        console.debug('Analytics event skipped:', error);
    }
};

export const useAnalyticsTracker = () => {
    const currentPath =
        typeof window !== 'undefined' ? window.location.pathname : '/';

    useEffect(() => {
        if (typeof window === 'undefined') return;
        // Skip tracking when visiting /admin
        if (currentPath.startsWith('/admin')) return;

        // 1. Record one pageview per pathname per browser session
        const pathStorageKey = `${PAGEVIEW_LOGGED_KEY}_${currentPath}`;
        let alreadyLogged = false;
        try {
            alreadyLogged = sessionStorage.getItem(pathStorageKey) === '1';
            if (!alreadyLogged) {
                sessionStorage.setItem(pathStorageKey, '1');
            }
        } catch {
            alreadyLogged = false;
        }

        if (!alreadyLogged) {
            const pageLabel =
                currentPath === '/'
                    ? 'Portfolio Home'
                    : currentPath.replace(/^\/+/, '');
            sendAnalyticsEvent('pageview', { label: pageLabel }).then(() => {
                try {
                    localStorage.setItem(VISITED_KEY, '1');
                } catch {
                    // ignore storage quota errors
                }
            });
        }

        // 2. Track section scroll visibility once per section per page mount
        const seenSections = new Set<string>();
        let observer: IntersectionObserver | null = null;

        if ('IntersectionObserver' in window) {
            observer = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        if (entry.isIntersecting) {
                            const sectionName = entry.target.getAttribute('data-track-section');
                            if (sectionName && !seenSections.has(sectionName)) {
                                seenSections.add(sectionName);
                                sendAnalyticsEvent('section_view', { label: sectionName });
                            }
                        }
                    });
                },
                { threshold: 0.25 }
            );

            const sectionNodes = document.querySelectorAll('[data-track-section]');
            sectionNodes.forEach((node) => observer?.observe(node));
        }

        // 3. Track CTA & external link clicks (capped to 15 per session to prevent spam)
        let clickCount = 0;
        const handleDocumentClick = (event: MouseEvent) => {
            if (clickCount >= 15) return;
            const target = event.target as HTMLElement | null;
            if (!target) return;
            const interactive = target.closest('a, button') as HTMLElement | null;
            if (!interactive) return;

            const explicitLabel = interactive.getAttribute('data-track-click');
            const href =
                interactive.tagName === 'A'
                    ? (interactive as HTMLAnchorElement).getAttribute('href') || ''
                    : '';
            const rawText = (explicitLabel || interactive.textContent || interactive.getAttribute('aria-label') || '')
                .replace(/\s+/g, ' ')
                .trim();

            if (!rawText && !href) return;

            // Prioritize meaningful actions (external links, anchor CTAs, labeled buttons)
            const isExternal = href.startsWith('http');
            const isCtaKeyword = /book|call|contact|project|watch|behance|work|reel|start|hire|mail|instagram|twitter|youtube|linkedin/i.test(
                `${rawText} ${href}`
            );

            if (!explicitLabel && !isExternal && !isCtaKeyword) return;

            clickCount += 1;
            const label = (rawText || href).slice(0, 80);
            sendAnalyticsEvent('click', {
                label,
                targetUrl: href.slice(0, 240),
            });
        };

        document.addEventListener('click', handleDocumentClick, { passive: true });

        // 4. Track real dwell time when the visitor leaves or switches tabs
        const startedAt = Date.now();
        let engagementSent = false;

        const flushEngagement = () => {
            if (engagementSent) return;
            const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
            if (elapsedSec >= 3) {
                engagementSent = true;
                sendAnalyticsEvent('engagement', {
                    label: 'Session Duration',
                    durationSec: elapsedSec,
                });
            }
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === 'hidden') {
                flushEngagement();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('pagehide', flushEngagement);

        return () => {
            observer?.disconnect();
            document.removeEventListener('click', handleDocumentClick);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('pagehide', flushEngagement);
        };
    }, [currentPath]);
};
