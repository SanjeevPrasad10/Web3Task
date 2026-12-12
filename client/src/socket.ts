import { io, type Socket } from 'socket.io-client';

const USER_ID_STORAGE_KEY = 'synctube_user_id';
const USERNAME_STORAGE_KEY = 'synctube_username';

export function getStableUserId(): string {
  const existing = localStorage.getItem(USER_ID_STORAGE_KEY);
  if (existing && existing.trim().length >= 6) {
    return existing;
  }

  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `user_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  localStorage.setItem(USER_ID_STORAGE_KEY, generated);
  return generated;
}

export function getSavedUsername(): string {
  return localStorage.getItem(USERNAME_STORAGE_KEY) || '';
}

export function saveUsername(name: string): void {
  localStorage.setItem(USERNAME_STORAGE_KEY, name);
}

const serverUrl = import.meta.env.VITE_SERVER_URL || undefined;

// Singleton Socket.IO client; connects on demand when entering/creating a room
export const socket: Socket = io(serverUrl, {
  autoConnect: false,
  auth: {
    userId: getStableUserId(),
  },
});
