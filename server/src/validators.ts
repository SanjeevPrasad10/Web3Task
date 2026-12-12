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
