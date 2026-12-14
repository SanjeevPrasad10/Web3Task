export type Role = 'host' | 'moderator' | 'participant';

export interface Participant {
  userId: string;
  socketId: string;
  username: string;
  role: Role;
  joinedAt: number;
  connected: boolean;
}

export interface VideoState {
  videoId: string | null;
  playState: 'playing' | 'paused';
  currentTime: number;
  serverTime: number;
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

export interface RoomSnapshot {
  roomId: string;
  hostId: string;
  role: Role;
  participants: Participant[];
  state: VideoState;
  requests?: ActionRequest[];
  chat?: ChatMessage[];
}

export type AckResponse<T = Record<string, unknown>> =
  | ({ ok: true } & T)
  | { ok: false; error: string };

export interface ToastItem {
  id: string;
  message: string;
  variant: 'info' | 'success' | 'error';
}
