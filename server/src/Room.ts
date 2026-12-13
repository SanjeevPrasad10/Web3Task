import { config } from './config';
import type {
  ActionRequest,
  ChatMessage,
  Participant,
  Role,
  SyncStatePayload,
  VideoState,
} from './types';

/**
 * Pure domain entity encapsulating a Watch Party room's state and rules.
 * Contains zero Socket.IO / transport code so all rules can be unit tested cleanly.
 */
export class Room {
  public readonly id: string;
  public hostId: string;
  public readonly participants: Map<string, Participant> = new Map();
  public readonly bannedUserIds: Set<string> = new Set();
  public videoState: VideoState;
  public readonly pendingRequests: Map<string, ActionRequest> = new Map();
  public readonly chat: ChatMessage[] = [];

  constructor(id: string, hostUserId: string, hostSocketId: string, hostUsername: string) {
    this.id = id;
    this.hostId = hostUserId;
    this.videoState = {
      videoId: null,
      playState: 'paused',
      currentTime: 0,
      updatedAt: Date.now(),
    };

    this.participants.set(hostUserId, {
      userId: hostUserId,
      socketId: hostSocketId,
      username: hostUsername,
      role: 'host',
      joinedAt: Date.now(),
      connected: true,
    });
  }

  /**
   * Add a new participant or restore an existing participant on reconnect.
   */
  public addOrReconnect(
    userId: string,
    socketId: string,
    username: string
  ): { ok: true; participant: Participant; isReconnect: boolean } | { ok: false; error: string } {
    if (this.bannedUserIds.has(userId)) {
      return { ok: false, error: 'You have been removed from this room.' };
    }

    const existing = this.participants.get(userId);
    if (existing) {
      existing.socketId = socketId;
      existing.username = username;
      existing.connected = true;
      return { ok: true, participant: { ...existing }, isReconnect: true };
    }

    if (this.participants.size >= config.maxParticipantsPerRoom) {
      return { ok: false, error: 'Room is full.' };
    }

    const role: Role = userId === this.hostId ? 'host' : 'participant';
    const participant: Participant = {
      userId,
      socketId,
      username,
      role,
      joinedAt: Date.now(),
      connected: true,
    };
    this.participants.set(userId, participant);
    return { ok: true, participant: { ...participant }, isReconnect: false };
  }

  public markDisconnected(userId: string): Participant | null {
    const participant = this.participants.get(userId);
    if (!participant) return null;
    participant.connected = false;
    return { ...participant };
  }

  public remove(userId: string): Participant | null {
    const existing = this.participants.get(userId);
    if (!existing) return null;
    this.participants.delete(userId);
    return { ...existing };
  }

  /**
   * Assigns 'moderator' or 'participant' to a non-host user in this room.
   */
  public setRole(
    targetUserId: string,
    newRole: 'moderator' | 'participant'
  ): { ok: true; participant: Participant } | { ok: false; error: string } {
    if (targetUserId === this.hostId) {
      return { ok: false, error: 'Cannot change the Host role.' };
    }

    const target = this.participants.get(targetUserId);
    if (!target) {
      return { ok: false, error: 'Participant not found in this room.' };
    }

    target.role = newRole;
    return { ok: true, participant: { ...target } };
  }

  /**
   * Removes a participant from the room and blocks them from rejoining.
   */
  public banAndRemove(
    targetUserId: string
  ): { ok: true; participant: Participant } | { ok: false; error: string } {
    if (targetUserId === this.hostId) {
      return { ok: false, error: 'Cannot remove the Host.' };
    }

    const target = this.participants.get(targetUserId);
    if (!target) {
      return { ok: false, error: 'Participant not found in this room.' };
    }

    this.participants.delete(targetUserId);
    this.bannedUserIds.add(targetUserId);
    return { ok: true, participant: { ...target } };
  }

  /**
   * Promote the oldest connected (or remaining) Moderator, else oldest Participant, to Host.
   */
  public promoteNextHost(): { oldHostId: string; newHost: Participant } | null {
    const oldHostId = this.hostId;
    const candidates = Array.from(this.participants.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    );
    if (candidates.length === 0) return null;

    const connectedMods = candidates.filter((p) => p.connected && p.role === 'moderator');
    const connectedOthers = candidates.filter((p) => p.connected);
    const anyMods = candidates.filter((p) => p.role === 'moderator');

    const nextHost
     = connectedMods[0] || connectedOthers[0] || anyMods[0] || candidates[0];
    nextHost.role = 'host';
    this.hostId = nextHost.userId;
 
    return { oldHostId, newHost: { ...nextHost } };
  }

  public getParticipant(userId: string): Participant | undefined {
    return this.participants.get(userId);
  }

  public list(): Participant[] {
    return Array.from(this.participants.values())
      .map((p) => ({ ...p }))
      .sort((a, b) => {
        if (a.role === 'host') return -1;
        if (b.role === 'host') return 1;
        return a.joinedAt - b.joinedAt;
      });
  }

  public isEmpty(): boolean {
    return this.participants.size === 0;
  }

  public getSyncState(): SyncStatePayload {
    const now = Date.now();
    const liveTime =
      this.videoState.playState === 'playing'
        ? this.videoState.currentTime + (now - this.videoState.updatedAt) / 1000
        : this.videoState.currentTime;

    return {
      videoId: this.videoState.videoId,
      playState: this.videoState.playState,
      currentTime: liveTime,
      serverTime: now,
    };
  }

  /**
   * Loads a new YouTube video and resets playback to paused at 0 seconds.
   */
  public changeVideo(videoId: string): SyncStatePayload {
    const now = Date.now();
    this.videoState = {
      videoId,
      playState: 'paused',
      currentTime: 0,
      updatedAt: now,
    };
    return this.getSyncState();
  }

  /**
   * Marks the room video as playing from its current position.
   */
  public play(): SyncStatePayload {
    if (this.videoState.playState === 'playing') {
      return this.getSyncState();
    }
    const now = Date.now();
    this.videoState = {
      videoId: this.videoState.videoId,
      playState: 'playing',
      currentTime: this.videoState.currentTime,
      updatedAt: now,
    };
    return this.getSyncState();
  }

  /**
   * Marks the room video as paused and saves the live timestamp.
   */
  public pause(): SyncStatePayload {
    const currentLiveTime = this.getSyncState().currentTime;
    const now = Date.now();
    this.videoState = {
      videoId: this.videoState.videoId,
      playState: 'paused',
      currentTime: currentLiveTime,
      updatedAt: now,
    };
    return this.getSyncState();
  }

  /**
   * Jumps playback to a specific timestamp in seconds.
   * Keeps the current playState ('playing' or 'paused').
   */
  public seek(time: number): SyncStatePayload {
    const safeTime = Math.max(0, time);
    const now = Date.now();
    this.videoState = {
      videoId: this.videoState.videoId,
      playState: this.videoState.playState,
      currentTime: safeTime,
      updatedAt: now,
    };
    return this.getSyncState();
  }
}
