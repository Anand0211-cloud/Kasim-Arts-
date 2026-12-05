import React, { useEffect, useRef, useState } from 'react';
import { FiInstagram, FiExternalLink, FiVolume2, FiVolumeX } from 'react-icons/fi';
import { supabase } from '../../lib/supabaseClient';
import { INSTAGRAM_PROFILE_URL } from '../../utils/instagram';
import reelRhythmVideo from '../../assets/reel-rhythm-of-heritage.mp4';
import reelLegacyVideo from '../../assets/reel-since-1885.mp4';
import reelWeaverVideo from '../../assets/reel-weavers-story.mp4';
import './InstagramSection.css';

const LOCAL_REELS = [
    {
        id: 'reel-1',
        title: 'Rhythm of Heritage',
        caption: 'Woven in the rhythm of heritage, where every thread carries a story of tradition.',
        video: reelRhythmVideo,
        defaultInstagramUrl: 'https://www.instagram.com/reel/Dd81Yo9JDpw/'
    },
    {
        id: 'reel-2',
        title: 'A Legacy Since 1885',
        caption: 'Since 1885, a legacy was born — of passion, dedication, and timeless craftsmanship.',
        video: reelLegacyVideo,
        defaultInstagramUrl: 'https://www.instagram.com/reel/DXyhXpzSJMI/'
    },
    {
        id: 'reel-3',
        title: "The Weaver's Story",
        caption: "Behind every saree is a weaver's story, dedication, and emotions woven into every thread.",
        video: reelWeaverVideo,
        defaultInstagramUrl: 'https://www.instagram.com/reel/Dfj5pQdplBB/'
    }
];

const ReelCard = ({ reel, isUnmuted, onToggleMute }) => {
    const videoRef = useRef(null);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        video.defaultMuted = true;
        video.muted = !isUnmuted;

        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch(() => {
                // Retry muted if browser blocked unmuted playback
                video.muted = true;
                video.play().catch(() => {});
            });
        }
    }, [isUnmuted]);

    const handleCanPlay = () => {
        const video = videoRef.current;
        if (video && video.paused) {
            video.play().catch(() => {});
        }
    };

    return (
        <article className="insta-card insta-reel-card">
            <div className="insta-video-stage">
                <video
                    ref={videoRef}
                    className="insta-video"
                    src={reel.video}
                    autoPlay
                    loop
                    muted={!isUnmuted}
                    playsInline
                    preload="auto"
                    onCanPlay={handleCanPlay}
                />

                <a
                    href={reel.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="insta-stage-link"
                    aria-label={`Watch ${reel.title} on Instagram`}
                >
                    <div className="insta-top-bar">
                        <span className="insta-handle-pill">
                            <FiInstagram />
                            <span>@kasim_arts</span>
                        </span>
                    </div>

                    <div className="insta-bottom-scrim">
                        <span className="insta-reel-pill">REEL</span>
                        <p className="insta-video-caption">{reel.caption}</p>
                    </div>
                </a>

                <button
                    type="button"
                    className={`insta-mute-btn ${isUnmuted ? 'is-unmuted' : ''}`}
                    onClick={() => onToggleMute(reel.id)}
                    aria-label={isUnmuted ? `Mute ${reel.title}` : `Unmute ${reel.title}`}
                    title={isUnmuted ? 'Mute audio' : 'Unmute audio'}
                >
                    {isUnmuted ? <FiVolume2 /> : <FiVolumeX />}
                </button>
            </div>

            <div className="insta-card-footer">
                <h3 className="insta-card-title">{reel.title}</h3>
                <a
                    href={reel.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="insta-open-link"
                >
                    <FiInstagram />
                    <span>Instagram</span>
                    <FiExternalLink className="insta-link-arrow" />
                </a>
            </div>
        </article>
    );
};

const InstagramSection = () => {
    const [dbItems, setDbItems] = useState([]);
    const [unmutedId, setUnmutedId] = useState(null);

    useEffect(() => {
        let mounted = true;

        const loadInstagramLinks = async () => {
            try {
                const { data, error } = await supabase
                    .from('instagram_posts')
                    .select('id, title, instagram_url, display_order')
                    .eq('is_active', true)
                    .order('display_order', { ascending: true })
                    .order('id', { ascending: false })
                    .limit(3);

                if (!error && mounted && Array.isArray(data)) {
                    setDbItems(data);
                }
            } catch (err) {
                console.error('Failed to load Instagram links:', err);
            }
        };

        loadInstagramLinks();
        return () => {
            mounted = false;
        };
    }, []);

    const reels = LOCAL_REELS.map((reel, idx) => {
        const dbMatch = dbItems[idx];
        const customTitle =
            dbMatch?.title && !/^Kasim Arts Reel #\d+$/i.test(dbMatch.title.trim())
                ? dbMatch.title.trim()
                : reel.title;

        return {
            ...reel,
            title: customTitle,
            instagramUrl: dbMatch?.instagram_url || reel.defaultInstagramUrl || INSTAGRAM_PROFILE_URL
        };
    });

    const handleToggleMute = (id) => {
        setUnmutedId((prev) => (prev === id ? null : id));
    };

    return (
        <section className="instagram-section">
            <div className="container">
                <div className="insta-header">
                    <div className="insta-header-text">
                        <span className="insta-eyebrow">
                            <FiInstagram /> @kasim_arts
                        </span>
                        <h2 className="section-title">From Our Looms to Instagram</h2>
                        <p className="insta-subtitle">
                            Watch our latest handloom weaving reels, pure Banarasi drapes, and heritage stories straight from Varanasi.
                        </p>
                    </div>

                    <a
                        href={INSTAGRAM_PROFILE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-primary insta-follow-btn"
                    >
                        <FiInstagram />
                        <span>Follow @kasim_arts</span>
                        <FiExternalLink className="insta-ext-icon" />
                    </a>
                </div>

                <div className="insta-grid">
                    {reels.map((reel) => (
                        <ReelCard
                            key={reel.id}
                            reel={reel}
                            isUnmuted={unmutedId === reel.id}
                            onToggleMute={handleToggleMute}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
};

export default InstagramSection;
