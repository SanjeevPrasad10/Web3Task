import type { Server, Socket } from 'socket.io';
import { config } from '../config';
import { Room } from '../Room';
import { RoomManager } from '../RoomManager';
import type { AckResponse, RoomSnapshot, SocketUserData } from '../types';
import { normalizeRoomId, sanitizeUsername } from '../validators';

/**
 * Handles Socket.IO room lifecycle events (create, join, leave, disconnect).
 * Keeps transport/socket I/O separate from pure Room domain rules.
 */
export class RoomHandler {
  private static readonly disconnectTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(
    private readonly io: Server,
    private readonly roomManager: RoomManager
  ) {}

  private static timerKey(roomId: string, userId: string): string {
    return `${roomId}:${userId}`;
  }

  private clearGraceTimer(roomId: string, userId: string): void {
    RoomHandler.clearTimerForUser(roomId, userId);
  }

  public static clearTimerForUser(roomId: string, userId: string): void {
    const key = RoomHandler.timerKey(roomId, userId);
    const existing = RoomHandler.disconnectTimers.get(key);
    if (existing) {
      clearTimeout(existing);
      RoomHandler.disconnectTimers.delete(key);
    }
  }

  public register(socket: Socket): void {
    socket.on(
      'create_room',
      (payload: { username?: unknown }, ack?: (res: AckResponse<RoomSnapshot>) => void) => {
        this.handleCreateRoom(socket, payload, ack);
      }
    );

    socket.on(
      'join_room',
      (
        payload: { roomId?: unknown; username?: unknown },
        ack?: (res: AckResponse<RoomSnapshot>) => void
      ) => {
        this.handleJoinRoom(socket, payload, ack);
      }
    );

    socket.on(
      'leave_room',
      (payload: { roomId?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleLeaveRoom(socket, payload, ack);
      }
    );

    socket.on('disconnect', () => {
      this.handleDisconnect(socket);
    });
  }

  private getUserId(socket: Socket): string {
    const data = socket.data as SocketUserData;
    return data.userId;
  }

  private detachFromPreviousRoom(socket: Socket): void {
    const data = socket.data as SocketUserData;
    if (!data.roomId) return;
    const prevRoom = this.roomManager.get(data.roomId);
    if (prevRoom) {
      this.finalizeRemoval(prevRoom, data.userId);
    }
    socket.leave(data.roomId);
    data.roomId = undefined;
  }

  private handleCreateRoom(
    socket: Socket,
    payload: { username?: unknown },
    ack?: (res: AckResponse<RoomSnapshot>) => void
  ): void {
    const username = sanitizeUsername(payload?.username);
    if (!username) {
      ack?.({ ok: false, error: 'Please enter a valid display name (1-30 characters).' });
      return;
    }

    const userId = this.getUserId(socket);
    this.detachFromPreviousRoom(socket);

    const created = this.roomManager.create(userId, socket.id, username);
    if (!created.ok) {
      ack?.({ ok: false, error: created.error });
      return;
    }

    const { room } = created;
    (socket.data as SocketUserData).roomId = room.id;
    socket.join(room.id);

    ack?.({
      ok: true,
      roomId: room.id,
      hostId: room.hostId,
      role: 'host',
      participants: room.list(),
      state: room.getSyncState(),
      requests: room.listPendingRequestsFor(userId, 'host'),
      chat: room.listChat(),
    });
  }

  private handleJoinRoom(
    socket: Socket,
    payload: { roomId?: unknown; username?: unknown },
    ack?: (res: AckResponse<RoomSnapshot>) => void
  ): void {
    const roomId = normalizeRoomId(payload?.roomId);
    if (!roomId) {
      ack?.({ ok: false, error: 'Invalid room code format.' });
      return;
    }

    const username = sanitizeUsername(payload?.username);
    if (!username) {
      ack?.({ ok: false, error: 'Please enter a valid display name (1-30 characters).' });
      return;
    }

    const room = this.roomManager.get(roomId);
    if (!room) {
      ack?.({ ok: false, error: `Room "${roomId}" was not found.` });
      return;
    }

    const userId = this.getUserId(socket);
    const data = socket.data as SocketUserData;
    if (data.roomId && data.roomId !== roomId) {
      this.detachFromPreviousRoom(socket);
    }

    this.clearGraceTimer(roomId, userId);

    const joined = room.addOrReconnect(userId, socket.id, username);
    if (!joined.ok) {
      ack?.({ ok: false, error: joined.error });
      return;
    }

    data.roomId = room.id;
    socket.join(room.id);

    const participants = room.list();
    ack?.({
      ok: true,
      roomId: room.id,
      hostId: room.hostId,
      role: joined.participant.role,
      participants,
      state: room.getSyncState(),
      requests: room.listPendingRequestsFor(userId, joined.participant.role),
      chat: room.listChat(),
    });

    // Notify everyone else (or whole room so status updates on reconnect)
    socket.to(room.id).emit('user_joined', {
      userId: joined.participant.userId,
      username: joined.participant.username,
      role: joined.participant.role,
      participants,
    });
  }

  private handleLeaveRoom(
    socket: Socket,
    payload: { roomId?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const data = socket.data as SocketUserData;
    const requestedId = normalizeRoomId(payload?.roomId);
    const roomId = requestedId || data.roomId;

    if (!roomId || data.roomId !== roomId) {
      ack?.({ ok: false, error: 'You are not in that room.' });
      return;
    }

    const room = this.roomManager.get(roomId);
    socket.leave(roomId);
    data.roomId = undefined;

    if (room) {
      this.clearGraceTimer(roomId, data.userId);
      this.finalizeRemoval(room, data.userId);
    }

    ack?.({ ok: true });
  }

  private handleDisconnect(socket: Socket): void {
    const data = socket.data as SocketUserData;
    const { roomId, userId } = data;
    if (!roomId) return;

    const room = this.roomManager.get(roomId);
    if (!room) return;

    const disconnected = room.markDisconnected(userId);
    if (!disconnected) return;

    // Broadcast offline indicator right away while keeping slot during grace period
    this.io.to(roomId).emit('participants_updated', {
      participants: room.list(),
    });

    const key = RoomHandler.timerKey(roomId, userId);
    this.clearGraceTimer(roomId, userId);
    const timer = setTimeout(() => {
      RoomHandler.disconnectTimers.delete(key);
      const currentRoom = this.roomManager.get(roomId);
      if (!currentRoom) return;
      const currentParticipant =
       currentRoom.getParticipant(userId);
      if (currentParticipant && !currentParticipant.connected) {
        this.finalizeRemoval(currentRoom, userId);
      }
    }, config.disconnectGraceMs);

    RoomHandler.disconnectTimers.set(key, timer);
  }

  private finalizeRemoval(room: Room, userId: string): void {
    const removed = room.remove(userId);
    if (!removed) return;

    const wasHost = room.hostId === userId;
    if (room.isEmpty()) {
      this.roomManager.delete(room.id);
      return;
    }

    if (wasHost) {
      const promoted = room.promoteNextHost();
      if (promoted) {
        this.io.to(room.id).emit('host_changed', {
          oldHostId: promoted.oldHostId,
          newHostId: promoted.newHost.userId,
          participants: room.list(),
        });
      }
    }

    this.io.to(room.id).emit('user_left', {
      userId: removed.userId,
      username: removed.username,
      participants: room.list(),
    });
  }
}
