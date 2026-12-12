const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts an 11-character YouTube video ID from common YouTube link formats
 * or returns the string directly if it is already an 11-character ID.
 */
export function parseYouTubeId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  // Case 1: User pasted a bare 11-character video ID
  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  // Case 2: User pasted a URL (add https:// if missing)
  const urlString = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(urlString);
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');

    let videoId: string | null = null;

    if (host === 'youtu.be') {
      const parts = url.pathname.split('/').filter(Boolean);
      videoId = parts[0] || null;
    } else if (
      host === 'youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      if (url.pathname === '/watch') {
        videoId = url.searchParams.get('v');
      } else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (
          parts.length >= 2 &&
          (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')
        ) {
          videoId = parts[1];
        }
      }
    }

    if (videoId && YOUTUBE_ID_REGEX.test(videoId)) {
      return videoId;
    }

    return null;
  } catch {
    return null;
  }
}
