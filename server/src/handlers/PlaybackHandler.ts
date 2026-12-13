import type { Server, Socket } from 'socket.io';
import { PermissionService } from '../PermissionService';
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

    socket.on('seek', (payload: { time?: unknown }, ack?: (res: AckResponse) => void) => {
      this.handleSeek(socket, payload, ack);
    });

    socket.on(
      'host_heartbeat',
      (payload: { currentTime?: unknown; playState?: unknown }) => {
        this.handleHeartbeat(socket, payload);
      }
    );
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

  private sendError(
    socket: Socket,
    message: string,
    ack?: (res: AckResponse) => void,
    code = 'PLAYBACK_ERROR'
  ): void {
    socket.emit('error', { code, message });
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

    if (!PermissionService.can(context.participant.role, 'change_video')) {
      this.sendError(socket, 'Only the Host or a Moderator can change the video.', ack, 'FORBIDDEN');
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

    if (!PermissionService.can(context.participant.role, 'play')) {
      this.sendError(socket, 'Only the Host or a Moderator can play the video.', ack, 'FORBIDDEN');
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

    if (!PermissionService.can(context.participant.role, 'pause')) {
      this.sendError(socket, 'Only the Host or a Moderator can pause the video.', ack, 'FORBIDDEN');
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

  private handleSeek(
    socket: Socket,
    payload: { time?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'You must join a room first.', ack);
      return;
    }

    if (!PermissionService.can(context.participant.role, 'seek')) {
      this.sendError(socket, 'Only the Host or a Moderator can seek the video.', ack, 'FORBIDDEN');
      return;
    }

    if (!context.room.videoState.videoId) {
      this.sendError(socket, 'Load a YouTube video first.', ack);
      return;
    }

    const time = payload?.time;
    if (typeof time !== 'number' || !Number.isFinite(time) || time < 0) {
      this.sendError(socket, 'Seek time must be a valid non-negative number.', ack);
      return;
    }

    const newState = context.room.seek(time);
    this.io.to(context.room.id).emit('sync_state', newState);

    if (ack) {
      ack({ ok: true });
    }
  }

  private handleHeartbeat(
    socket: Socket,
    payload: { currentTime?: unknown; playState?: unknown }
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context || !context.room.videoState.videoId) {
      return;
    }

    // Only relay from the room's Host so multiple tabs don't spam heartbeats
    if (context.participant.role !== 'host') {
      return;
    }

    const hostTime = payload?.currentTime;
    if (typeof hostTime === 'number' && Number.isFinite(hostTime) && hostTime >= 0) {
      context.room.calibrateTime(hostTime);
    }

    // Send live server-computed time to all other viewers for drift correction
    const liveState = context.room.getSyncState();
    socket.to(context.room.id).emit('sync_state', liveState);
  }
}
