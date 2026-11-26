import React, { useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';

import Loader from './components/Loader';
import Navigation from './components/Navigation';
import Hero from './components/Hero';
import Showreel from './components/Showreel';
import SaasExplainer from './components/SaasExplainer';
import ShortForm from './components/ShortForm';
import LongForm from './components/LongForm';
import Podcast from './components/Podcast';
import Process from './components/Process';
import Testimonials from './components/Testimonials';
import FAQ from './components/FAQ';
import Contact from './components/Contact';
import Footer from './components/Footer';
import ScrollReveal from './components/ScrollReveal';

import Admin from "./components/Admin";
import Clients from "./components/Clients";
import CategoryEditsPage from "./components/CategoryEditsPage";
import { useAnalyticsTracker } from "./hooks/useAnalyticsTracker";

const Portfolio = () => {
    useAnalyticsTracker();
    const location = useLocation();
    const navState = (location.state as { scrollTo?: string; skipLoader?: boolean } | null) || null;
    const targetId = navState?.scrollTo || (location.hash ? location.hash.replace(/^#/, '') : '');
    const skipLoader = Boolean(navState?.skipLoader || targetId);

    useEffect(() => {
        if (!targetId) return;

        const scrollToTarget = () => {
            const el = document.getElementById(targetId);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        };

        // Ensure body scrolling is unlocked and DOM sections have mounted
        document.body.style.overflow = 'auto';
        const rafId = requestAnimationFrame(() => {
            scrollToTarget();
        });
        const retryTimer = window.setTimeout(scrollToTarget, 250);

        return () => {
            cancelAnimationFrame(rafId);
            window.clearTimeout(retryTimer);
        };
    }, [targetId, location.key]);

    return (
        <div className="font-sans antialiased relative min-h-screen text-white bg-[#050505]">
            {!skipLoader && <Loader />}
            <Navigation />
            <main>
                <div data-track-section="Hero"><Hero /></div>
                <div data-track-section="Clients"><Clients /></div>
                <div data-track-section="Showreel"><ScrollReveal><Showreel /></ScrollReveal></div>
                <div data-track-section="SaaS Explainer"><ScrollReveal><SaasExplainer /></ScrollReveal></div>
                <div data-track-section="Long Form"><ScrollReveal><LongForm /></ScrollReveal></div>
                <div data-track-section="Podcast"><ScrollReveal><Podcast /></ScrollReveal></div>
                <div data-track-section="Short Form"><ScrollReveal><ShortForm /></ScrollReveal></div>
                <div data-track-section="Process"><ScrollReveal><Process /></ScrollReveal></div>
                <div data-track-section="Client Love"><ScrollReveal><Testimonials /></ScrollReveal></div>
                <div data-track-section="FAQ"><ScrollReveal><FAQ /></ScrollReveal></div>
                <div data-track-section="Contact"><ScrollReveal><Contact /></ScrollReveal></div>
            </main>
            <ScrollReveal><Footer /></ScrollReveal>
            <Analytics />
        </div>
    );
};

const App: React.FC = () => {
    return (
        <Router>
            <Routes>
                <Route path="/" element={<Portfolio />} />
                <Route path="/edits/saas-explainer" element={<CategoryEditsPage category="saas" />} />
                <Route path="/edits/long-form" element={<CategoryEditsPage category="longform" />} />
                <Route path="/edits/podcast" element={<CategoryEditsPage category="podcast" />} />
                <Route path="/edits/short-form" element={<CategoryEditsPage category="shortform" />} />
                <Route path="/admin" element={<Admin />} />
            </Routes>
        </Router>
    );
};

export default App;
