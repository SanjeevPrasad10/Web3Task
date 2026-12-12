import type { Server, Socket } from 'socket.io';
import { RoomManager } from '../RoomManager';
import type { AckResponse, SocketUserData } from '../types';
import { parseYouTubeId } from '../validators';

/**
 * Handles Phase 2 video playback Socket.IO events: change_video, play, and pause.
 * In Phase 2, anyone in the room can control playback (roles are added in Phase 4).
 */
export class PlaybackHandler {
  private io: Server;
  private roomManager: RoomManager;

  constructor(io: Server, roomManager: RoomManager) {
    this.io = io;
    this.roomManager = roomManager;
  }

  public register(socket: Socket): void {
    socket.on(
      'change_video',
      (payload: { videoId?: unknown; url?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleChangeVideo(socket, payload, ack);
      }
    );

    socket.on('play', (_payload: unknown, ack?: (res: AckResponse) => void) => {
      this.handlePlay(socket, ack);
    });

    socket.on('pause', (_payload: unknown, ack?: (res: AckResponse) => void) => {
      this.handlePause(socket, ack);
    });
  }

  /**
   * Finds the room and participant for this socket using server-side socket.data.
   */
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

  private sendError(socket: Socket, message: string, ack?: (res: AckResponse) => void): void {
    socket.emit('error', { code: 'PLAYBACK_ERROR', message });
    if (ack) {
      ack({ ok: false, error: message });
    }
  }

  private handleChangeVideo(
    socket: Socket,
    payload: { videoId?: unknown; url?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'You must join a room before changing the video.', ack);
      return;
    }

    // Accept either a raw 11-character videoId or a full YouTube URL
    const rawInput = payload?.videoId ?? payload?.url;
    const videoId = parseYouTubeId(rawInput);
    if (!videoId) {
      this.sendError(socket, 'Please enter a valid YouTube link or 11-character video ID.', ack);
      return;
    }

    const newState = context.room.changeVideo(videoId);
    this.io.to(context.room.id).emit('sync_state', newState);

    if (ack) {
      ack({ ok: true });
    }
  }

  private handlePlay(socket: Socket, ack?: (res: AckResponse) => void): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'You must join a room first.', ack);
      return;
    }

    if (!context.room.videoState.videoId) {
      this.sendError(socket, 'Load a YouTube video first.', ack);
      return;
    }

    const newState = context.room.play();
    this.io.to(context.room.id).emit('sync_state', newState);

    if (ack) {
      ack({ ok: true });
    }
  }

  private handlePause(socket: Socket, ack?: (res: AckResponse) => void): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'You must join a room first.', ack);
      return;
    }

    if (!context.room.videoState.videoId) {
      this.sendError(socket, 'Load a YouTube video first.', ack);
      return;
    }

    const newState = context.room.pause();
    this.io.to(context.room.id).emit('sync_state', newState);

    if (ack) {
      ack({ ok: true });
    }
  }
}
