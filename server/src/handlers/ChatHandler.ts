import type { Server, Socket } from 'socket.io';
import { PermissionService } from '../PermissionService';
import { RoomManager } from '../RoomManager';
import type { AckResponse, SocketUserData } from '../types';
import { sanitizeChatText } from '../validators';

/**
 * Handles room text chat messages (trimmed, max 500 characters, last 100 stored).
 */
export class ChatHandler {
  private io: Server;
  private roomManager: RoomManager;

  constructor(io: Server, roomManager: RoomManager) {
    this.io = io;
    this.roomManager = roomManager;
  }

  public register(socket: Socket): void {
    socket.on(
      'chat_message',
      (payload: { text?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleChatMessage(socket, payload, ack);
      }
    );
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

  private handleChatMessage(
    socket: Socket,
    payload: { text?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const data = socket.data as SocketUserData;
    if (!data.roomId || !data.userId) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return;
    }

    const room = this.roomManager.get(data.roomId);
    const participant = room?.getParticipant(data.userId);
    if (!room || !participant) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return;
    }

    if (!PermissionService.can(participant.role, 'chat')) {
      this.sendError(socket, 'FORBIDDEN', 'You are not allowed to send chat messages.', ack);
      return;
    }

    const cleanText = sanitizeChatText(payload?.text);
    if (!cleanText) {
      this.sendError(socket, 'INVALID_INPUT', 'Message cannot be empty.', ack);
      return;
    }

    const message = room.addChatMessage(participant.userId, cleanText);
    if (!message) {
      this.sendError(socket, 'CHAT_ERROR', 'Could not save message.', ack);
      return;
    }

    this.io.to(room.id).emit('chat_message', message);

    if (ack) {
      ack({ ok: true });
    }
  }
}
