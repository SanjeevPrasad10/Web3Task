import { io, type Socket } from 'socket.io-client';

const USER_ID_STORAGE_KEY = 'synctube_user_id';
const USERNAME_STORAGE_KEY = 'synctube_username';

// Use sessionStorage so each browser tab has its own userId while still surviving F5 page refresh
export function getStableUserId(): string {
  const existing = sessionStorage.getItem(USER_ID_STORAGE_KEY);
  if (existing && existing.trim().length >= 6) {
    return existing;
  }

  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `user_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  sessionStorage.setItem(USER_ID_STORAGE_KEY, generated);
  return generated;
}

export function getSavedUsername(): string {
  return sessionStorage.getItem(USERNAME_STORAGE_KEY) || '';
}

export function saveUsername(name: string): void {
  sessionStorage.setItem(USERNAME_STORAGE_KEY, name);
}

const serverUrl = import.meta.env.VITE_SERVER_URL || undefined;

export const socket: Socket = io(serverUrl, {
  autoConnect: false,
  auth: {
    userId: getStableUserId(),
  },
});
