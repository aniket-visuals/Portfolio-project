import { useState, useEffect, useCallback } from 'react';
import {
    collection,
    query,
    orderBy,
    limit,
    onSnapshot,
    writeBatch,
    doc,
    Timestamp,
} from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../firebase';
import {
    AnalyticsEventPayload,
    sendAnalyticsEvent,
} from './useAnalyticsTracker';

export interface StoredAnalyticsEvent extends AnalyticsEventPayload {
    id: string;
    createdAtMs: number;
}

export const useAnalyticsData = (enabled: boolean) => {
    const [events, setEvents] = useState<StoredAnalyticsEvent[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [clearing, setClearing] = useState<boolean>(false);

    useEffect(() => {
        if (!enabled) {
            setLoading(false);
            return;
        }

        setLoading(true);
        setError(null);

        const q = query(
            collection(db, 'analytics_events'),
            orderBy('createdAt', 'desc'),
            limit(1000)
        );

        const unsubscribe = onSnapshot(
            q,
            (snapshot) => {
                const parsed: StoredAnalyticsEvent[] = snapshot.docs.map((snap) => {
                    const raw = snap.data();
                    let createdAtMs = Date.now();
                    if (raw.createdAt instanceof Timestamp) {
                        createdAtMs = raw.createdAt.toMillis();
                    } else if (typeof raw.createdAt?.seconds === 'number') {
                        createdAtMs = raw.createdAt.seconds * 1000;
                    }

                    return {
                        id: snap.id,
                        type: raw.type || 'pageview',
                        visitorId: raw.visitorId || 'unknown',
                        sessionId: raw.sessionId || 'unknown',
                        isReturning: Boolean(raw.isReturning),
                        path: raw.path || '/',
                        referrer: raw.referrer || 'Direct',
                        device: raw.device || 'Desktop',
                        os: raw.os || 'Other',
                        browser: raw.browser || 'Other',
                        timezone: raw.timezone || 'UTC',
                        language: raw.language || 'en',
                        screenWidth: Number(raw.screenWidth) || 0,
                        screenHeight: Number(raw.screenHeight) || 0,
                        label: raw.label || '',
                        targetUrl: raw.targetUrl || '',
                        durationSec: Number(raw.durationSec) || 0,
                        createdAtMs,
                    };
                });
                setEvents(parsed);
                setLoading(false);
            },
            (err) => {
                setLoading(false);
                setError(err.message || 'Failed to load analytics data.');
                try {
                    handleFirestoreError(err, OperationType.LIST, 'analytics_events');
                } catch {
                    // Logged via structured FirestoreErrorInfo
                }
            }
        );

        return () => unsubscribe();
    }, [enabled]);

    const clearAllEvents = useCallback(async () => {
        if (events.length === 0) return;
        setClearing(true);
        try {
            // Firestore writeBatch supports up to 500 ops per batch
            const chunkSize = 400;
            for (let i = 0; i < events.length; i += chunkSize) {
                const batch = writeBatch(db);
                const slice = events.slice(i, i + chunkSize);
                slice.forEach((ev) => {
                    batch.delete(doc(db, 'analytics_events', ev.id));
                });
                await batch.commit();
            }
        } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, 'analytics_events');
        } finally {
            setClearing(false);
        }
    }, [events]);

    const recordTestVisit = useCallback(async () => {
        await sendAnalyticsEvent('pageview', {
            label: 'Portfolio Home',
            pathOverride: '/',
        });
    }, []);

    return {
        events,
        loading,
        error,
        clearing,
        clearAllEvents,
        recordTestVisit,
    };
};
