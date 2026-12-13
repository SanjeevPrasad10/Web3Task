import { customAlphabet } from 'nanoid';

// Unambiguous uppercase alphanumeric alphabet (excludes 0/O, 1/I/L)
const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const generateId = customAlphabet(ROOM_CODE_ALPHABET, 6);

export function generateRoomCode(): string {
  return generateId();
}

export function sanitizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 30);
  return cleaned.length > 0 ? cleaned : null;
}

export function normalizeRoomId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(cleaned)) return null;
  return cleaned;
}

/**
 * Checks if a role value is an assignable role ('moderator' or 'participant').
 * 'host' cannot be assigned via assign_role.
 */
export function isValidAssignableRole(raw: unknown): raw is 'moderator' | 'participant' {
  return raw === 'moderator' || raw === 'participant';
}

/**
 * Cleans a chat message (trimmed, max 500 characters). Returns null if empty.
 */
export function sanitizeChatText(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().slice(0, 500);
  return cleaned.length > 0 ? cleaned : null;
}

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

/**
 * Checks if a string is a valid 11-character YouTube video ID.
 */
export function isValidYouTubeId(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  return YOUTUBE_ID_REGEX.test(id.trim());
}

/**
 * Extracts an 11-character YouTube video ID from:
 * - bare ID (e.g. "dQw4w9WgXcQ")
 * - youtu.be/ID
 * - youtube.com/watch?v=ID
 * - youtube.com/embed/ID
 * - youtube.com/shorts/ID
 */
export function parseYouTubeId(input: unknown): string | null {
  if (typeof input !== 'string') return null;

  const trimmed = input.trim();
  if (!trimmed) return null;

  // Case 1: User already pasted an 11-character ID
  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  // Add https:// if user pasted "youtube.com/..." without protocol
  const urlWithProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(urlWithProtocol);
    const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');

    let candidateId: string | null = null;

    if (host === 'youtu.be') {
      // First path segment is the video ID: youtu.be/VIDEO_ID
      const parts = url.pathname.split('/').filter(Boolean);
      candidateId = parts[0] || null;
    } else if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') {
        candidateId = url.searchParams.get('v');
      } else {
        const parts = url.pathname.split('/').filter(Boolean);
        // Handles /embed/VIDEO_ID, /shorts/VIDEO_ID, or /live/VIDEO_ID
        if (parts.length >= 2 && (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live')) {
          candidateId = parts[1];
        }
      }
    }

    if (candidateId && YOUTUBE_ID_REGEX.test(candidateId)) {
      return candidateId;
    }
    return null;
  } catch {
    return null;
  }
}
