import type { Server, Socket } from 'socket.io';
import { PermissionService } from '../PermissionService';
import { Room } from '../Room';
import { RoomManager } from '../RoomManager';
import type { AckResponse, ActionRequest, SocketUserData, SyncStatePayload } from '../types';
import { isValidYouTubeId, parseYouTubeId } from '../validators';

const ALLOWED_REQUEST_TYPES = ['play', 'pause', 'seek', 'change_video'];

/**
 * Handles Participant action requests and Host/Moderator approvals/rejections:
 * - request_action
 * - approve_request
 * - reject_request
 */
export class RequestHandler {
  private io: Server;
  private roomManager: RoomManager;

  constructor(io: Server, roomManager: RoomManager) {
    this.io = io;
    this.roomManager = roomManager;
  }

  public register(socket: Socket): void {
    socket.on(
      'request_action',
      (
        payload: { type?: unknown; payload?: { time?: unknown; videoId?: unknown; url?: unknown } },
        ack?: (res: AckResponse<{ request: ActionRequest }>) => void
      ) => {
        this.handleRequestAction(socket, payload, ack);
      }
    );

    socket.on(
      'approve_request',
      (payload: { requestId?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleApproveRequest(socket, payload, ack);
      }
    );

    socket.on(
      'reject_request',
      (payload: { requestId?: unknown }, ack?: (res: AckResponse) => void) => {
        this.handleRejectRequest(socket, payload, ack);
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
    ack?: (res: AckResponse<any>) => void
  ): void {
    socket.emit('error', { code, message });
    if (ack) {
      ack({ ok: false, error: message });
    }
  }

  private handleRequestAction(
    socket: Socket,
    body: { type?: unknown; payload?: { time?: unknown; videoId?: unknown; url?: unknown } },
    ack?: (res: AckResponse<{ request: ActionRequest }>) => void
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return;
    }

    if (!PermissionService.can(context.participant.role, 'request_action')) {
      this.sendError(socket, 'FORBIDDEN', 'You are not allowed to request actions.', ack);
      return;
    }

    // Only Participants go through the approval queue; Host/Mods control directly
    if (context.participant.role !== 'participant') {
      this.sendError(
        socket,
        'INVALID_ROLE',
        'Host and Moderators can control playback directly without requesting.',
        ack
      );
      return;
    }

    const rawType = typeof body?.type === 'string' ? body.type : '';
    if (!ALLOWED_REQUEST_TYPES.includes(rawType)) {
      this.sendError(socket, 'INVALID_INPUT', 'Invalid request action type.', ack);
      return;
    }

    const actionType = rawType as ActionRequest['type'];
    const cleanPayload: { time?: number; videoId?: string } = {};

    if (actionType === 'play' || actionType === 'pause') {
      if (!context.room.videoState.videoId) {
        this.sendError(socket, 'NO_VIDEO', 'Wait for a video to be loaded first.', ack);
        return;
      }
    } else if (actionType === 'seek') {
      if (!context.room.videoState.videoId) {
        this.sendError(socket, 'NO_VIDEO', 'Wait for a video to be loaded first.', ack);
        return;
      }
      const time = body?.payload?.time;
      if (typeof time !== 'number' || !Number.isFinite(time) || time < 0) {
        this.sendError(socket, 'INVALID_INPUT', 'Seek time must be a valid non-negative number.', ack);
        return;
      }
      cleanPayload.time = time;
    } else if (actionType === 'change_video') {
      const rawVideo = body?.payload?.videoId ?? body?.payload?.url;
      const parsedId = parseYouTubeId(rawVideo);
      if (!parsedId) {
        this.sendError(socket, 'INVALID_INPUT', 'Please enter a valid YouTube link or video ID.', ack);
        return;
      }
      cleanPayload.videoId = parsedId;
    }

    const added = context.room.addRequest(context.participant.userId, actionType, cleanPayload);
    if (!added.ok) {
      this.sendError(socket, 'REQUEST_ERROR', added.error, ack);
      return;
    }

    // Send action_requested ONLY to Host and Moderators in the room
    const participants = context.room.list();
    for (const member of participants) {
      if ((member.role === 'host' || member.role === 'moderator') && member.connected) {
        this.io.to(member.socketId).emit('action_requested', added.request);
      }
    }

    if (ack) {
      ack({ ok: true, request: added.request });
    }
  }

  private handleApproveRequest(
    socket: Socket,
    payload: { requestId?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return;
    }

    if (!PermissionService.can(context.participant.role, 'approve_request')) {
      this.sendError(socket, 'FORBIDDEN', 'Only Host or Moderators can approve requests.', ack);
      return;
    }

    const requestId = typeof payload?.requestId === 'string' ? payload.requestId.trim() : '';
    if (!requestId) {
      this.sendError(socket, 'INVALID_INPUT', 'Request ID is required.', ack);
      return;
    }

    const req = context.room.resolveRequest(requestId);
    if (!req) {
      this.sendError(socket, 'NOT_FOUND', 'Request not found or already expired.', ack);
      return;
    }

    // Re-validate and execute using the exact same Room playback methods
    const newState = this.executeApprovedAction(context.room, req);
    if (!newState) {
      this.sendError(socket, 'INVALID_REQUEST', 'Request could not be applied.', ack);
      return;
    }

    this.io.to(context.room.id).emit('sync_state', newState);
    this.io.to(context.room.id).emit('request_resolved', {
      requestId: req.requestId,
      status: 'approved',
      type: req.type,
      fromUserId: req.fromUserId,
      fromUsername: req.fromUsername,
      resolvedByUsername: context.participant.username,
    });

    if (ack) {
      ack({ ok: true });
    }
  }

  private handleRejectRequest(
    socket: Socket,
    payload: { requestId?: unknown },
    ack?: (res: AckResponse) => void
  ): void {
    const context = this.getRoomForSocket(socket);
    if (!context) {
      this.sendError(socket, 'NOT_IN_ROOM', 'You must join a room first.', ack);
      return;
    }

    if (!PermissionService.can(context.participant.role, 'reject_request')) {
      this.sendError(socket, 'FORBIDDEN', 'Only Host or Moderators can reject requests.', ack);
      return;
    }

    const requestId = typeof payload?.requestId === 'string' ? payload.requestId.trim() : '';
    if (!requestId) {
      this.sendError(socket, 'INVALID_INPUT', 'Request ID is required.', ack);
      return;
    }

    const req = context.room.resolveRequest(requestId);
    if (!req) {
      this.sendError(socket, 'NOT_FOUND', 'Request not found or already expired.', ack);
      return;
    }

    this.io.to(context.room.id).emit('request_resolved', {
      requestId: req.requestId,
      status: 'rejected',
      type: req.type,
      fromUserId: req.fromUserId,
      fromUsername: req.fromUsername,
      resolvedByUsername: context.participant.username,
    });

    if (ack) {
      ack({ ok: true });
    }
  }

  private executeApprovedAction(room: Room, req: ActionRequest): SyncStatePayload | null {
    if (req.type === 'play') {
      if (!room.videoState.videoId) return null;
      return room.play();
    }
    if (req.type === 'pause') {
      if (!room.videoState.videoId) return null;
      return room.pause();
    }
    if (req.type === 'seek') {
      if (!room.videoState.videoId) return null;
      const time = req.payload.time;
      if (typeof time !== 'number' || !Number.isFinite(time) || time < 0) return null;
      return room.seek(time);
    }
    if (req.type === 'change_video') {
      const videoId = req.payload.videoId;
      if (!isValidYouTubeId(videoId)) return null;
      return room.changeVideo(videoId);
    }
    return null;
  }
}
