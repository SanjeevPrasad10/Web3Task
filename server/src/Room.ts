import { randomUUID } from 'crypto';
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
    this.removeRequestsByUser(userId);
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
   * Atomically passes Host role to targetUserId and makes the old Host a Moderator.
   */
  public transferHost(targetUserId: string):
    | {
        ok: true;
        oldHostId: string;
        newHostId: string;
        participants: Participant[];
      }
    | { ok: false; error: string } {
    if (targetUserId === this.hostId) {
      return { ok: false, error: 'You are already the Host.' };
    }

    const target = this.participants.get(targetUserId);
    if (!target) {
      return { ok: false, error: 'Participant not found in this room.' };
    }

    const oldHostId = this.hostId;
    const oldHost = this.participants.get(oldHostId);
    if (oldHost) {
      oldHost.role = 'moderator';
    }

    target.role = 'host';
    this.hostId = target.userId;

    return {
      ok: true,
      oldHostId,
      newHostId: target.userId,
      participants: this.list(),
    };
  }

  /**
   * Appends a chat message and keeps at most config.maxChatMessages (100) entries.
   */
  public addChatMessage(userId: string, text: string): ChatMessage | null {
    const sender = this.participants.get(userId);
    if (!sender) {
      return null;
    }

    const message: ChatMessage = {
      id: randomUUID(),
      userId: sender.userId,
      username: sender.username,
      text,
      ts: Date.now(),
    };

    this.chat.push(message);
    if (this.chat.length > config.maxChatMessages) {
      this.chat.shift();
    }

    return { ...message };
  }

  public listChat(): ChatMessage[] {
    return this.chat.map((msg) => ({ ...msg }));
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
    this.removeRequestsByUser(targetUserId);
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

  /**
   * Gently aligns server reference time to Host's real player time during playback
   * (fixes ~0.5-1s buffering lag between Host and viewers without replacing seek).
   */
  public calibrateTime(hostCurrentTime: number): void {
    if (this.videoState.playState !== 'playing' || !this.videoState.videoId) {
      return;
    }
    const safeHostTime = Math.max(0, hostCurrentTime);
    const serverLiveTime = this.getSyncState().currentTime;
    if (Math.abs(safeHostTime - serverLiveTime) <= 3.0) {
      this.videoState.currentTime = safeHostTime;
      this.videoState.updatedAt = Date.now();
    }
  }

  /**
   * Removes any pending requests older than config.requestExpiryMs.
   */
  public cleanupExpiredRequests(now = Date.now()): void {
    for (const [requestId, req] of this.pendingRequests.entries()) {
      if (now - req.createdAt > config.requestExpiryMs) {
        this.pendingRequests.delete(requestId);
      }
    }
  }

  /**
   * Deletes all pending requests created by a user (e.g. when they leave).
   */
  public removeRequestsByUser(userId: string): void {
    for (const [requestId, req] of this.pendingRequests.entries()) {
      if (req.fromUserId === userId) {
        this.pendingRequests.delete(requestId);
      }
    }
  }

  /**
   * Adds a new pending action request from a Participant.
   * Limits to 1 pending request per user per action type to prevent spam.
   */
  public addRequest(
    userId: string,
    type: ActionRequest['type'],
    payload: { time?: number; videoId?: string }
  ): { ok: true; request: ActionRequest } | { ok: false; error: string } {
    this.cleanupExpiredRequests();

    const sender = this.participants.get(userId);
    if (!sender) {
      return { ok: false, error: 'Participant not found in room.' };
    }

    // Check 1 pending request per user per type
    for (const existing of this.pendingRequests.values()) {
      if (existing.fromUserId === userId && existing.type === type) {
        return {
          ok: false,
          error: `You already have a pending "${type}" request. Please wait for Host/Moderator response.`,
        };
      }
    }

    const request: ActionRequest = {
      requestId: randomUUID(),
      fromUserId: sender.userId,
      fromUsername: sender.username,
      type,
      payload,
      createdAt: Date.now(),
    };

    this.pendingRequests.set(request.requestId, request);
    return { ok: true, request: { ...request, payload: { ...request.payload } } };
  }

  /**
   * Finds and removes a pending request so it can be approved or rejected.
   */
  public resolveRequest(requestId: string): ActionRequest | null {
    this.cleanupExpiredRequests();

    const req = this.pendingRequests.get(requestId);
    if (!req) {
      return null;
    }

    this.pendingRequests.delete(requestId);
    return { ...req, payload: { ...req.payload } };
  }

  /**
   * Lists active pending requests visible to the given user & role.
   */
  public listPendingRequestsFor(userId: string, role: Role): ActionRequest[] {
    this.cleanupExpiredRequests();

    const allRequests = Array.from(this.pendingRequests.values()).sort(
      (a, b) => a.createdAt - b.createdAt
    );

    if (role === 'host' || role === 'moderator') {
      return allRequests.map((r) => ({ ...r, payload: { ...r.payload } }));
    }

    return allRequests
      .filter((r) => r.fromUserId === userId)
      .map((r) => ({ ...r, payload: { ...r.payload } }));
  }
}
