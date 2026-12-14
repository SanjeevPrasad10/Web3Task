export type Role = 'host' | 'moderator' | 'participant';

export interface Participant {
  userId: string;     // This is the Stable ID from client localStorage(**It's important because refreshing the socke.Id changes the ID everytime)
  socketId: string;   // Changes on every reconnect/refresh
  username: string;
  role: Role;
  joinedAt: number;
  connected: boolean; // false during disconnect grace period
}

export interface VideoState {
  videoId: string | null;
  playState: 'playing' | 'paused';
  currentTime: number; // Seconds, valid at moment updatedAt
  updatedAt: number;   // Server Date.now()
}

export interface ActionRequest {
  requestId: string;
  fromUserId: string;
  fromUsername: string;
  type: 'play' | 'pause' | 'seek' | 'change_video';
  payload: { time?: number; videoId?: string };
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  text: string;
  ts: number;
}

export interface EmojiReaction {
  id: string;
  userId: string;
  username: string;
  emoji: string;
  ts: number;
}

export interface SyncStatePayload {
  videoId: string | null;
  playState: 'playing' | 'paused';
  currentTime: number;
  serverTime: number;
}

export interface RoomSnapshot {
  roomId: string;
  hostId: string;
  role: Role;
  participants: Participant[];
  state: SyncStatePayload;
  requests?: ActionRequest[];
  chat?: ChatMessage[];
}

export type AckResponse<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

export interface SocketUserData {
  userId: string;
  roomId?: string;
}
