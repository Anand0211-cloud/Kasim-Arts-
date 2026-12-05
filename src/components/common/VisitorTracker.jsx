import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';

const SESSION_KEY = 'kasim_arts_session_id';
const GEO_CACHE_KEY = 'kasim_arts_visitor_geo';
const VISITED_PATHS_KEY = 'kasim_arts_visited_paths';

function getOrCreateSessionId() {
    try {
        let id = sessionStorage.getItem(SESSION_KEY);
        if (!id) {
            id = typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
            sessionStorage.setItem(SESSION_KEY, id);
        }
        return id;
    } catch {
        return `sess_${Date.now()}`;
    }
}

function detectDeviceType(ua) {
    if (/tablet|ipad|playbook|silk/i.test(ua)) return 'Tablet';
    if (/mobile|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini/i.test(ua)) return 'Mobile';
    return 'Desktop';
}

function detectBrowser(ua) {
    if (/edg\//i.test(ua)) return 'Edge';
    if (/opr\/|opera/i.test(ua)) return 'Opera';
    if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) return 'Chrome';
    if (/firefox|fxios/i.test(ua)) return 'Firefox';
    if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) return 'Safari';
    return 'Other';
}

async function fetchVisitorGeo() {
    try {
        const cached = sessionStorage.getItem(GEO_CACHE_KEY);
        if (cached) return JSON.parse(cached);
    } catch {
        // ignore storage restrictions
    }

    const fallbackTz = Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    let geo = {
        country: null,
        country_code: null,
        region: null,
        city: null,
        timezone: fallbackTz
    };

    try {
        const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
            signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined
        });
        if (res.ok) {
            const data = await res.json();
            geo = {
                country: data.country || null,
                country_code: data.country_code || null,
                region: data.region || null,
                city: data.city || null,
                timezone: data.timezone || fallbackTz
            };
        }
    } catch {
        try {
            const res2 = await fetch('https://ipwho.is/', {
                signal: AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined
            });
            if (res2.ok) {
                const data2 = await res2.json();
                if (data2.success !== false) {
                    geo = {
                        country: data2.country || null,
                        country_code: data2.country_code || null,
                        region: data2.region || null,
                        city: data2.city || null,
                        timezone: data2.timezone?.id || fallbackTz
                    };
                }
            }
        } catch {
            // Keep graceful browser-timezone fallback
        }
    }

    try {
        sessionStorage.setItem(GEO_CACHE_KEY, JSON.stringify(geo));
    } catch {
        // ignore
    }

    return geo;
}

const VisitorTracker = () => {
    const location = useLocation();

    useEffect(() => {
        const currentPath = location.pathname || '/';

        // Exclude admin and internal QR generator routes from visitor metrics
        if (
            currentPath.startsWith('/admin') ||
            currentPath === '/qr' ||
            currentPath === '/main-qr' ||
            currentPath === '/card-qr'
        ) {
            return;
        }

        let cancelled = false;

        const recordVisit = async () => {
            try {
                // Avoid double-logging the same path during a single session (and React StrictMode double effects)
                let visited = [];
                try {
                    visited = JSON.parse(sessionStorage.getItem(VISITED_PATHS_KEY) || '[]');
                } catch {
                    visited = [];
                }

                if (visited.includes(currentPath)) {
                    return;
                }

                visited.push(currentPath);
                try {
                    sessionStorage.setItem(VISITED_PATHS_KEY, JSON.stringify(visited));
                } catch {
                    // ignore
                }

                const sessionId = getOrCreateSessionId();
                const geo = await fetchVisitorGeo();
                if (cancelled) return;

                const ua = navigator.userAgent || '';
                const referrer = document.referrer && !document.referrer.includes(window.location.host)
                    ? document.referrer
                    : null;

                await supabase.from('visitor_logs').insert([
                    {
                        session_id: sessionId,
                        page_path: currentPath,
                        referrer,
                        country: geo.country,
                        country_code: geo.country_code,
                        region: geo.region,
                        city: geo.city,
                        timezone: geo.timezone,
                        device_type: detectDeviceType(ua),
                        browser: detectBrowser(ua),
                        language: navigator.language || null
                    }
                ]);
            } catch {
                // Never disrupt user browsing if analytics fails or is blocked
            }
        };

        recordVisit();

        return () => {
            cancelled = true;
        };
    }, [location.pathname]);

    return null;
};

export default VisitorTracker;
