import type { Server, Socket } from 'socket.io';
import { PermissionService } from '../PermissionService';
import { RoomManager } from '../RoomManager';
import type { AckResponse, SocketUserData } from '../types';
import { isValidAssignableRole } from '../validators';
import { RoomHandler } from './RoomHandler';

/**
 * Handles role management events: assign_role and remove_participant.
 * All permission checks use server-side PermissionService and socket.data.
 */
export class RoleHandler {
  private io: Server;
  private roomManager: RoomManager;

  constructor(io: Server, roomManager: RoomManager) {
    this.io = io;
    this.roomManager = roomManager;
  }

  public register(socket: Socket): void {
    socket.on(
      'assign_role',
      (payload: { userId?: unknown; role?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleAssignRole(socket, payload, ack);
      }
    );

    socket.on(
      'remove_participant',
      (payload: { userId?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleRemoveParticipant(socket, payload, ack);
      }
    );

    socket.on(
      'transfer_host',
      (payload: { userId?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleTransferHost(socket, payload, ack);
      }
    );
  }

  private getRoomForSocket(socket: Socket) {
    const data = socket.data as SocketUserData;
    if (!data.roomId || !data.userId) {
      return null;
    }

    const room = this.roomManager.get(data.roomId);
    if (!room) {
      return null;
    }

    const participant = room.getParticipant(data.userId);
    if (!participant) {
      return null;
    }

    return { room, participant };
  }

  private sendError(
    socket: Socket,
    code: string,
    message: string,
    ack?: (res: AckResponse) => void
  ): void {
    socket.emit('error', { code, message });
    if (ack) {
      ack({ ok: false, error: message });
    }
  }

  private handleAssignRole(
    socket: Socket,
    payload: { userId?: unknown; role?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return;
    }

    if (!PermissionService.can(context.participant.role, 'assign_role')) {
      this.sendError(socket, 'FORBIDDEN', 'Only the Host can assign roles.', ack);
      return;
    }

    const targetUserId = typeof payload?.userId === 'string' ? payload.userId.trim() : '';
    if (!targetUserId) {
      this.sendError(socket, 'INVALID_INPUT', 'Target userId is required.', ack);
      return;
    }

    if (targetUserId === context.participant.userId) {
      this.sendError(socket, 'INVALID_INPUT', 'You cannot change your own role.', ack);
      return;
    }

    if (!isValidAssignableRole(payload?.role)) {
      this.sendError(
        socket,
        'INVALID_INPUT',
        'Role must be "moderator" or "participant".',
        ack
      );
      return;
    }

    const result = context.room.setRole(targetUserId, payload.role);
    if (!result.ok) {
      this.sendError(socket, 'ROLE_ERROR', result.error, ack);
      return;
    }

    this.io.to(context.room.id).emit('role_assigned', {
      userId: result.participant.userId,
      username: result.participant.username,
      role: result.participant.role,
      participants: context.room.list(),
    });

    if (ack) {
      ack({ ok: true });
    }
  }

  private handleRemoveParticipant(
    socket: Socket,
    payload: { userId?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return;
    }

    if (!PermissionService.can(context.participant.role, 'remove_participant')) {
      this.sendError(socket, 'FORBIDDEN', 'Only the Host can remove participants.', ack);
      return;
    }

    const targetUserId = typeof payload?.userId === 'string' ? payload.userId.trim() : '';
    if (!targetUserId) {
      this.sendError(socket, 'INVALID_INPUT', 'Target userId is required.', ack);
      return;
    }

    if (targetUserId === context.participant.userId) {
      this.sendError(socket, 'INVALID_INPUT', 'You cannot remove yourself.', ack);
      return;
    }

    RoomHandler.clearTimerForUser(context.room.id, targetUserId);
    const result = context.room.banAndRemove(targetUserId);
    if (!result.ok) {
      this.sendError(socket, 'REMOVE_ERROR', result.error, ack);
      return;
    }

    const removed = result.participant;

    // Notify the removed user directly and kick their socket out of the Socket.IO room
    this.io.to(removed.socketId).emit('you_were_removed', {
      roomId: context.room.id,
      message: 'You were removed from the room by the Host.',
    });

    const targetSocket = this.io.sockets.sockets.get(removed.socketId);
    if (targetSocket) {
      targetSocket.leave(context.room.id);
      (targetSocket.data as SocketUserData).roomId = undefined;
    }

    this.io.to(context.room.id).emit('participant_removed', {
      userId: removed.userId,
      username: removed.username,
      participants: context.room.list(),
    });

    if (ack) {
      ack({ ok: true });
    }
  }

  private handleTransferHost(
    socket: Socket,
    payload: { userId?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return;
    }

    if (!PermissionService.can(context.participant.role, 'transfer_host')) {
      this.sendError(socket, 'FORBIDDEN', 'Only the Host can transfer the Host role.', ack);
      return;
    }

    const targetUserId = typeof payload?.userId === 'string' ? payload.userId.trim() : '';
    if (!targetUserId) {
      this.sendError(socket, 'INVALID_INPUT', 'Target userId is required.', ack);
      return;
    }

    const result = context.room.transferHost(targetUserId);
    if (!result.ok) {
      this.sendError(socket, 'TRANSFER_ERROR', result.error, ack);
      return;
    }

    this.io.to(context.room.id).emit('host_changed', {
      oldHostId: result.oldHostId,
      newHostId: result.newHostId,
      participants: result.participants,
    });

    if (ack) {
      ack({ ok: true });
    }
  }
}
