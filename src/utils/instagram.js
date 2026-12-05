export const INSTAGRAM_PROFILE_URL = 'https://www.instagram.com/kasim_arts/';

/**
 * Parses any public Instagram Reel or Post URL and returns normalized metadata
 * for official Instagram iframe embedding.
 */
export function parseInstagramUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;

    const cleaned = rawUrl.trim();
    const match = cleaned.match(
        /(?:https?:\/\/)?(?:www\.)?(?:instagram\.com|instagr\.am)\/(?:[^/?#]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i
    );

    if (!match) return null;

    const rawType = match[1].toLowerCase();
    const shortcode = match[2];
    const mediaType = rawType === 'p' ? 'post' : 'reel';
    const pathSegment = mediaType === 'post' ? 'p' : 'reel';

    return {
        shortcode,
        media_type: mediaType,
        instagram_url: `https://www.instagram.com/${pathSegment}/${shortcode}/`,
        embed_url: `https://www.instagram.com/${pathSegment}/${shortcode}/embed/`
    };
}
