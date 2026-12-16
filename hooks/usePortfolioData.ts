import { useState, useEffect } from 'react';
import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db, OperationType, handleFirestoreError } from '../firebase';

export interface VideoItem {
    videoId: string;
    title: string;
    description: string;
    projectUrl: string;
    channelName?: string;
    channelUrl?: string;
    channelAvatar?: string;
    viewsFormatted?: string;
}

export interface TestimonialItem {
    quote: string;
    author: string;
    role: string;
    image?: string;
    proofImage?: string;
}

export interface ClientItem {
    name: string;
    stat: string;
    img: string;
    profileUrl?: string;
    platform?: string;
}

export interface PortfolioData {
    saas: VideoItem[];
    longform: VideoItem[];
    podcast: VideoItem[];
    shortform: string[];
    testimonials: TestimonialItem[];
    clients: ClientItem[];
}

const DEFAULT_DATA: PortfolioData = {
    saas: [
        {
            videoId: "XfL5m4GHs3Y",
            title: "Cooveb Launch Video",
            description: "AI-powered hotel discovery platform",
            projectUrl: "https://www.behance.net/gallery/254802257/Cooveb-AI-Powered-Hotel-Discovery-SaaS-Launch-Video"
        },
        {
            videoId: "nZ_tsvCeFfI",
            title: "Saas recreation video",
            description: "practice project",
            projectUrl: "#"
        },
        {
            videoId: "K6rswtPW66c",
            title: "OmniTool launch video",
            description: "After effects all in one tool",
            projectUrl: "#"
        },
        {
            videoId: "6AeKDHvQLrM",
            title: "Google flow",
            description: "practice project",
            projectUrl: "#"
        }
    ],
    longform: [
        {
            videoId: "VhxSYVyopy8",
            title: "Business Style Content",
            description: "Deep dive into tech history",
            projectUrl: "#",
            channelName: "Virlo",
            channelUrl: "https://www.youtube.com/channel/UCHsDiW3P_nRqB2zqCzhhPNw",
            channelAvatar: "https://yt3.ggpht.com/_46gU26DZK4GTI2vYPMbpMSqVD8RhcCTjcjCjlVBKzpfksAIFyszWQOfB4UI3bGAS7yfm5o9_A=s176-c-k-c0x00ffffff-no-rj",
            viewsFormatted: "1.6K views"
        },
        {
            videoId: "BsHi-N_Gamw",
            title: "Business Style Content",
            description: "High retention storytelling",
            projectUrl: "#",
            channelName: "exceed",
            channelUrl: "https://www.youtube.com/channel/UCAM5oKJbvLD91fZAP5N68MQ",
            channelAvatar: "https://yt3.ggpht.com/f4tSjFzzgNssGNH7yAxDtb6E6WTasbs4flav-TpZMGWOh9ElDOMSlElTJo4BSnb7SHRGKQrEBw=s176-c-k-c0x00ffffff-no-rj",
            viewsFormatted: "426 views"
        },
        {
            videoId: "tZSaGhFoEXc",
            title: "Business Style Content",
            description: "Engaging and fast-paced editing",
            projectUrl: "#",
            channelName: "Mohammed Adris",
            channelUrl: "https://www.youtube.com/channel/UCpyn3cl5xNspAAPySvsjU1A",
            channelAvatar: "https://yt3.ggpht.com/3KsHfQHq4eSMa3jQf01GfkYiysi1q7aWAQ6AsacI4hMRhg2ytGifoN0WyaekUWHf81QYE8l0d8A=s176-c-k-c0x00ffffff-no-rj",
            viewsFormatted: "1.1K views"
        },
        {
            videoId: "We9n4yZDdKA",
            title: "Podcast Intro Edit",
            description: "Clear and concise visual learning",
            projectUrl: "#",
            channelName: "Editorsraj",
            channelUrl: "https://www.youtube.com/channel/UCGova-XEwIypiyUHRKBZJwA",
            channelAvatar: "https://yt3.ggpht.com/Z6Sk4QLhC0dWoLjJ9w2gb4M_TC8L3P4-5kHhqDKNz0MGhmdjRXvIgAtLa9LxhwbyXwE4G_58=s176-c-k-c0x00ffffff-no-rj",
            viewsFormatted: "6 views"
        }
    ],
    podcast: [
        {
            videoId: "DbiVatmJg6g",
            title: "Podcast Edit",
            description: "High-retention podcast storytelling",
            projectUrl: "#",
            channelName: "ATTENTN",
            channelUrl: "https://www.youtube.com/channel/UCk4qpzJOvduogn0BEgnwiLQ",
            channelAvatar: "https://yt3.ggpht.com/6hAXml3pTqDJlhuex3BztrH7IgpxTR9_FOD_CGJs2FeDCSP-pY-8n4eGlL6cpvhC4VfX7AEbCg=s88-c-k-c0x00ffffff-no-rj",
            viewsFormatted: "368K views"
        },
        {
            videoId: "ItIw3BdKTT8",
            title: "Podcast Edit",
            description: "Engaging multi-cam podcast production",
            projectUrl: "#",
            channelName: "ATTENTN",
            channelUrl: "https://www.youtube.com/channel/UCk4qpzJOvduogn0BEgnwiLQ",
            channelAvatar: "https://yt3.ggpht.com/6hAXml3pTqDJlhuex3BztrH7IgpxTR9_FOD_CGJs2FeDCSP-pY-8n4eGlL6cpvhC4VfX7AEbCg=s88-c-k-c0x00ffffff-no-rj",
            viewsFormatted: "198K views"
        },
        {
            videoId: "_2QLT30h9LM",
            title: "Podcast Edit",
            description: "Dynamic visual pacing and motion graphics",
            projectUrl: "#",
            channelName: "ATTENTN",
            channelUrl: "https://www.youtube.com/channel/UCk4qpzJOvduogn0BEgnwiLQ",
            channelAvatar: "https://yt3.ggpht.com/6hAXml3pTqDJlhuex3BztrH7IgpxTR9_FOD_CGJs2FeDCSP-pY-8n4eGlL6cpvhC4VfX7AEbCg=s176-c-k-c0x00ffffff-no-rj",
            viewsFormatted: "24.2K views"
        },
        {
            videoId: "d9JyL3jzNww",
            title: "Podcast Edit",
            description: "Clean narrative podcast episode edit",
            projectUrl: "#",
            channelName: "ATTENTN",
            channelUrl: "https://www.youtube.com/channel/UCk4qpzJOvduogn0BEgnwiLQ",
            channelAvatar: "https://yt3.ggpht.com/6hAXml3pTqDJlhuex3BztrH7IgpxTR9_FOD_CGJs2FeDCSP-pY-8n4eGlL6cpvhC4VfX7AEbCg=s88-c-k-c0x00ffffff-no-rj",
            viewsFormatted: "5.5K views"
        }
    ],
    shortform: [
        "https://res.cloudinary.com/df5rgwdng/video/upload/v1777380889/Day_10_v3_mzaoyp.mp4",
        "https://res.cloudinary.com/df5rgwdng/video/upload/v1776639696/nov_1st_kdsol2.mov",
        "https://res.cloudinary.com/df5rgwdng/video/upload/v1777373390/new_reel_complete_nndljp.mp4",
        "https://res.cloudinary.com/df5rgwdng/video/upload/v1777372859/4k30fpsdd_z9kuho.mp4"
    ],
    testimonials: [
        { quote: "Honestly, it was a really great experience. I received every edit on time, and the editing skills he possesses are excellent.", author: "Smith Roy", role: "Agency Owner", image: "https://res.cloudinary.com/df5rgwdng/image/upload/v1774390466/cropped_circle_image_ef9hgz.png" },
        { quote: "Loved the edit—so smooth and well-crafted! The attention to detail was amazing, and the quick turnaround made it even better. Great job!.", author: "Lars", role: "Youtube Entrepreneur", image: "https://res.cloudinary.com/df5rgwdng/image/upload/v1774393227/Ot4ZqEfYu9Zq4jV4JtSjGVRMtlQ_rc35l3.avif" },
        { quote: "Incredible work! This is exactly what I was looking for. The quality is insane, and the fast delivery makes it even more impressive. Amazing job, mate!", author: "Carlo Smolders", role: "Youtuber & Creator", image: "https://res.cloudinary.com/df5rgwdng/image/upload/v1774393227/BzK24ZikXCqyabOzlDt8R9Q5rDA_rohyw4.webp" },
        { quote: "The video was edited exceptionally well, with great attention to detail. I’m also impressed by the fast turnaround—fantastic work!", author: "Rayan", role: "Channel Manager", image: "https://res.cloudinary.com/df5rgwdng/image/upload/v1774393227/faggCnasOmNAlEJrLlZ3YysFNU_vfosyt.webp" },
        { quote: "You really delivered on this one—super impressive work! The smooth animations and well-timed keyframes look fantastic.", author: "Yash", role: "Youtuber & Channel owner", image: "https://res.cloudinary.com/df5rgwdng/image/upload/v1774393227/EEtfmg54ZFMMO7x2dNCrqf88_psm2mi.webp" },
        { quote: "Excellent work. He made the edits exactly as I expected and delivered everything on time. Really happy with the final result.", author: "Jordan Lee", role: "Content Creator", image: "" }
    ],
    clients: [
        {
            name: 'Moe Hayek',
            stat: '22.8K Followers',
            img: 'https://res.cloudinary.com/df5rgwdng/image/upload/v1774390101/high-1774389960_ehpvh9.jpg',
            profileUrl: '',
            platform: 'Instagram',
        },
        {
            name: 'Jack Roberts',
            stat: '170k Subscribers',
            img: 'https://res.cloudinary.com/df5rgwdng/image/upload/v1774390325/479499375_622414950386874_6207510539453852578_n_ru9tnj.jpg',
            profileUrl: '',
            platform: 'YouTube',
        },
        {
            name: 'Max Sturtevant',
            stat: '30k Subscribers',
            img: 'https://res.cloudinary.com/df5rgwdng/image/upload/v1774393227/BzK24ZikXCqyabOzlDt8R9Q5rDA_rohyw4.webp',
            profileUrl: '',
            platform: 'YouTube',
        },
        {
            name: 'Brandon Bryant',
            stat: '30k Subscribers',
            img: 'https://res.cloudinary.com/df5rgwdng/image/upload/v1774390101/high-1774389960_ehpvh9.jpg',
            profileUrl: '',
            platform: 'YouTube',
        },
    ]
};

export const usePortfolioData = () => {
    const [data, setData] = useState<PortfolioData>(DEFAULT_DATA);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const docRef = doc(db, 'portfolio', 'data');
        
        const unsubscribe = onSnapshot(docRef, (docSnap) => {
            if (docSnap.exists()) {
                const raw = docSnap.data();
                setData({
                    ...DEFAULT_DATA,
                    ...raw,
                    podcast: Array.isArray(raw.podcast) ? raw.podcast : DEFAULT_DATA.podcast,
                    clients: Array.isArray(raw.clients) ? raw.clients : DEFAULT_DATA.clients,
                } as PortfolioData);
            }
            setLoading(false);
        }, (error) => {
            console.error("Error fetching portfolio data:", error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const updateData = async (newData: PortfolioData) => {
        const docRef = doc(db, 'portfolio', 'data');
        const sanitizeVideoList = (list: VideoItem[] = []) =>
            list.slice(0, 100).map((item) => {
                const cleaned: VideoItem = {
                    videoId: String(item.videoId || '').trim().slice(0, 40),
                    title: String(item.title || '').trim().slice(0, 140),
                    description: String(item.description || '').trim().slice(0, 400),
                    projectUrl: String(item.projectUrl || '#').trim().slice(0, 500),
                };
                if (item.channelName?.trim()) {
                    cleaned.channelName = item.channelName.trim().slice(0, 100);
                }
                if (item.channelUrl?.trim().startsWith('https://')) {
                    cleaned.channelUrl = item.channelUrl.trim().slice(0, 500);
                }
                if (item.channelAvatar?.trim().startsWith('https://')) {
                    cleaned.channelAvatar = item.channelAvatar.trim().slice(0, 1000);
                }
                if (item.viewsFormatted?.trim()) {
                    cleaned.viewsFormatted = item.viewsFormatted.trim().slice(0, 40);
                }
                return cleaned;
            });

        try {
            await setDoc(docRef, {
                saas: sanitizeVideoList(newData.saas),
                longform: sanitizeVideoList(newData.longform),
                podcast: sanitizeVideoList(newData.podcast),
                shortform: (newData.shortform || []).slice(0, 100),
                testimonials: (newData.testimonials || []).slice(0, 100),
                clients: (newData.clients || []).slice(0, 100).map((client) => ({
                    name: String(client.name || '').trim().slice(0, 80),
                    stat: String(client.stat || '').trim().slice(0, 60),
                    img: String(client.img || '').trim().slice(0, 1000),
                    profileUrl: String(client.profileUrl || '').trim().slice(0, 500),
                    platform: String(client.platform || '').trim().slice(0, 40),
                })),
            });
        } catch (error) {
            handleFirestoreError(error, OperationType.WRITE, 'portfolio/data');
        }
    };

    return { data, loading, updateData };
};
