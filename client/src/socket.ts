import { io, type Socket } from 'socket.io-client';

const USER_ID_STORAGE_KEY = 'synctube_user_id';
const SESSION_TOKEN_STORAGE_KEY = 'synctube_session_token';
const USERNAME_STORAGE_KEY = 'synctube_username';

const serverUrl = import.meta.env.VITE_SERVER_URL || '';

export function getStableUserId(): string {
  return sessionStorage.getItem(USER_ID_STORAGE_KEY) || '';
}

export function getSavedUsername(): string {
  return sessionStorage.getItem(USERNAME_STORAGE_KEY) || '';
}

export function saveUsername(name: string): void {
  sessionStorage.setItem(USERNAME_STORAGE_KEY, name);
}

export function clearSessionAuth(): void {
  sessionStorage.removeItem(USER_ID_STORAGE_KEY);
  sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
}

/**
 * Ensures this browser tab has a server-signed session token before connecting via WebSocket.
 * Using sessionStorage isolates each tab while preserving identity across page refreshes.
 */
export async function ensureSessionAuth(
  forceRefresh = false
): Promise<{ userId: string; token: string }> {
  if (!forceRefresh) {
    const existingId = sessionStorage.getItem(USER_ID_STORAGE_KEY);
    const existingToken = sessionStorage.getItem(SESSION_TOKEN_STORAGE_KEY);
    if (existingId && existingToken) {
      socket.auth = { token: existingToken };
      return { userId: existingId, token: existingToken };
    }
  }

  const response = await fetch(`${serverUrl}/api/session`, {
    method: 'POST',
  });

  if (!response.ok) {
    throw new Error('Could not initialize session with server.');
  }

  const data = (await response.json()) as { userId: string; token: string };
  sessionStorage.setItem(USER_ID_STORAGE_KEY, data.userId);
  sessionStorage.setItem(SESSION_TOKEN_STORAGE_KEY, data.token);

  socket.auth = { token: data.token };
  return data;
}

export const socket: Socket = io(serverUrl || undefined, {
  autoConnect: false,
});
