import { randomUUID } from 'crypto';
import type { Server, Socket } from 'socket.io';
import { PermissionService } from '../PermissionService';
import { RoomManager } from '../RoomManager';
import type { AckResponse, EmojiReaction, SocketUserData } from '../types';
import { sanitizeChatText } from '../validators';

const ALLOWED_EMOJIS = new Set(['❤️', '🔥', '😂', '👏', '😮', '👍']);

/**
 * Handles room text chat messages and live emoji reactions.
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

    socket.on(
      'send_reaction',
      (payload: { emoji?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleSendReaction(socket, payload, ack);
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

  private getRoomContext(socket: Socket, ack?: (res: AckResponse) => void) {
    const data = socket.data as SocketUserData;
    if (!data.roomId || !data.userId) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return null;
    }

    const room = this.roomManager.get(data.roomId);
    const participant = room?.getParticipant(data.userId);
    if (!room || !participant) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return null;
    }

    return { room, participant };
  }

  private handleChatMessage(
    socket: Socket,
    payload: { text?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomContext(socket, ack);
    if (!context) {
      return;
    }

    if (!PermissionService.can(context.participant.role, 'chat')) {
      this.sendError(socket, 'FORBIDDEN', 'You are not allowed to send chat messages.', ack);
      return;
    }

    const cleanText = sanitizeChatText(payload?.text);
    if (!cleanText) {
      this.sendError(socket, 'INVALID_INPUT', 'Message cannot be empty.', ack);
      return;
    }

    const message = context.room.addChatMessage(context.participant.userId, cleanText);
    if (!message) {
      this.sendError(socket, 'CHAT_ERROR', 'Could not save message.', ack);
      return;
    }

    this.io.to(context.room.id).emit('chat_message', message);

    if (ack) {
      ack({ ok: true });
    }
  }

  private handleSendReaction(
    socket: Socket,
    payload: { emoji?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomContext(socket, ack);
    if (!context) {
      return;
    }

    if (!PermissionService.can(context.participant.role, 'send_reaction')) {
      this.sendError(socket, 'FORBIDDEN', 'You are not allowed to send reactions.', ack);
      return;
    }

    const emoji = typeof payload?.emoji === 'string' ? payload.emoji.trim() : '';
    if (!ALLOWED_EMOJIS.has(emoji)) {
      this.sendError(socket, 'INVALID_INPUT', 'Unsupported reaction emoji.', ack);
      return;
    }

    const reaction: EmojiReaction = {
      id: randomUUID(),
      userId: context.participant.userId,
      username: context.participant.username,
      emoji,
      ts: Date.now(),
    };

    this.io.to(context.room.id).emit('emoji_reaction', reaction);

    if (ack) {
      ack({ ok: true });
    }
  }
}
