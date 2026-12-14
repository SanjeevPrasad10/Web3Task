import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ensureSessionAuth, getStableUserId, saveUsername, socket } from '../socket';
import type {
  AckResponse,
  ActionRequest,
  ChatMessage,
  EmojiReaction,
  Participant,
  Role,
  RoomSnapshot,
  ToastItem,
  VideoState,
} from '../types';

interface RoomState {
  connected: boolean;
  joining: boolean;
  roomId: string | null;
  hostId: string | null;
  participants: Participant[];
  videoState: VideoState | null;
  videoReceivedAt: number | null;
  requests: ActionRequest[];
  chatMessages: ChatMessage[];
  reactions: EmojiReaction[];
  error: string | null;
  toasts: ToastItem[];
}

type Action =
  | { type: 'SET_CONNECTED'; connected: boolean }
  | { type: 'SET_JOINING'; joining: boolean }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'ENTERED_ROOM'; snapshot: RoomSnapshot; receivedAt: number }
  | { type: 'PARTICIPANTS_UPDATED'; participants: Participant[] }
  | { type: 'HOST_CHANGED'; newHostId: string; participants: Participant[] }
  | { type: 'SYNC_STATE'; videoState: VideoState; receivedAt: number }
  | { type: 'ADD_REQUEST'; request: ActionRequest }
  | { type: 'REMOVE_REQUEST'; requestId: string }
  | { type: 'CLEAR_USER_REQUESTS'; userId: string }
  | { type: 'KEEP_OWN_REQUESTS'; userId: string }
  | { type: 'ADD_CHAT_MESSAGE'; message: ChatMessage }
  | { type: 'ADD_REACTION'; reaction: EmojiReaction }
  | { type: 'REMOVE_REACTION'; id: string }
  | { type: 'LEFT_ROOM' }
  | { type: 'ADD_TOAST'; toast: ToastItem }
  | { type: 'DISMISS_TOAST'; id: string };

const initialState: RoomState = {
  connected: socket.connected,
  joining: false,
  roomId: null,
  hostId: null,
  participants: [],
  videoState: null,
  videoReceivedAt: null,
  requests: [],
  chatMessages: [],
  reactions: [],
  error: null,
  toasts: [],
};

function reducer(state: RoomState, action: Action): RoomState {
  switch (action.type) {
    case 'SET_CONNECTED':
      return { ...state, connected: action.connected };
    case 'SET_JOINING':
      return { ...state, joining: action.joining, error: null };
    case 'SET_ERROR':
      return { ...state, joining: false, error: action.error };
    case 'ENTERED_ROOM':
      return {
        ...state,
        joining: false,
        error: null,
        roomId: action.snapshot.roomId,
        hostId: action.snapshot.hostId,
        participants: action.snapshot.participants,
        videoState: action.snapshot.state,
        videoReceivedAt: action.receivedAt,
        requests: action.snapshot.requests || [],
        chatMessages: action.snapshot.chat || [],
        reactions: [],
      };
    case 'PARTICIPANTS_UPDATED':
      return { ...state, participants: action.participants };
    case 'HOST_CHANGED':
      return {
        ...state,
        hostId: action.newHostId,
        participants: action.participants,
      };
    case 'SYNC_STATE':
      return {
        ...state,
        videoState: action.videoState,
        videoReceivedAt: action.receivedAt,
      };
    case 'ADD_REQUEST': {
      const alreadyExists = state.requests.some(
        (r) => r.requestId === action.request.requestId
      );
      if (alreadyExists) {
        return state;
      }
      return {
        ...state,
        requests: [...state.requests, action.request],
      };
    }
    case 'REMOVE_REQUEST':
      return {
        ...state,
        requests: state.requests.filter((r) => r.requestId !== action.requestId),
      };
    case 'CLEAR_USER_REQUESTS':
      return {
        ...state,
        requests: state.requests.filter((r) => r.fromUserId !== action.userId),
      };
    case 'KEEP_OWN_REQUESTS':
      return {
        ...state,
        requests: state.requests.filter((r) => r.fromUserId === action.userId),
      };
    case 'ADD_CHAT_MESSAGE': {
      const exists = state.chatMessages.some((m) => m.id === action.message.id);
      if (exists) {
        return state;
      }
      return {
        ...state,
        chatMessages: [...state.chatMessages.slice(-99), action.message],
      };
    }
    case 'ADD_REACTION':
      return {
        ...state,
        reactions: [...state.reactions.slice(-14), action.reaction],
      };
    case 'REMOVE_REACTION':
      return {
        ...state,
        reactions: state.reactions.filter((r) => r.id !== action.id),
      };
    case 'LEFT_ROOM':
      return {
        ...state,
        joining: false,
        roomId: null,
        hostId: null,
        participants: [],
        videoState: null,
        videoReceivedAt: null,
        requests: [],
        chatMessages: [],
        reactions: [],
      };
    case 'ADD_TOAST':
      return {
        ...state,
        toasts: [...state.toasts.slice(-3), action.toast],
      };
    case 'DISMISS_TOAST':
      return {
        ...state,
        toasts: state.toasts.filter((t) => t.id !== action.id),
      };
    default:
      return state;
  }
}

export function extractRoomCodeFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/room\/([A-Za-z0-9]{4,12})\/?$/);
  return match ? match[1].toUpperCase() : null;
}

export function useRoom() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [myUserId, setMyUserId] = useState<string>(() => getStableUserId());
  const activeSessionRef = useRef<{ roomId: string; username: string } | null>(null);

  const pushToast = useCallback((message: string, variant: ToastItem['variant'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    dispatch({ type: 'ADD_TOAST', toast: { id, message, variant } });
    setTimeout(() => {
      dispatch({ type: 'DISMISS_TOAST', id });
    }, 4000);
  }, []);

  const connectWithToken = useCallback((): Promise<void> => {
    return new Promise((resolve, reject) => {
      const onConnect = () => {
        cleanup();
        resolve();
      };
      const onError = (err: Error) => {
        cleanup();
        reject(err);
      };
      const cleanup = () => {
        socket.off('connect', onConnect);
        socket.off('connect_error', onError);
      };
      socket.once('connect', onConnect);
      socket.once('connect_error', onError);
      socket.connect();
    });
  }, []);

  const ensureSocketConnected = useCallback(async (): Promise<void> => {
    if (socket.connected) return;

    const session = await ensureSessionAuth();
    setMyUserId(session.userId);

    try {
      await connectWithToken();
    } catch (err) {
      // If server restarted with a new runtime secret, request one fresh session token and retry
      const message = err instanceof Error ? err.message : '';
      if (message.toLowerCase().includes('session token')) {
        const fresh = await ensureSessionAuth(true);
        setMyUserId(fresh.userId);
        await connectWithToken();
        return;
      }
      throw err;
    }
  }, [connectWithToken]);

  useEffect(() => {
    const handleConnect = () => {
      dispatch({ type: 'SET_CONNECTED', connected: true });
      // Auto-rejoin active room after a transient socket reconnect
      if (activeSessionRef.current) {
        const { roomId, username } = activeSessionRef.current;
        socket.emit('join_room', { roomId, username }, (res: AckResponse<RoomSnapshot>) => {
          if (res.ok) {
            dispatch({ type: 'ENTERED_ROOM', snapshot: res, receivedAt: Date.now() });
          } else {
            activeSessionRef.current = null;
            dispatch({ type: 'LEFT_ROOM' });
            dispatch({ type: 'SET_ERROR', error: res.error });
            window.history.replaceState(null, '', '/');
          }
        });
      }
    };

    const handleDisconnect = () => {
      dispatch({ type: 'SET_CONNECTED', connected: false });
      if (activeSessionRef.current) {
        pushToast('Connection lost. Reconnecting...', 'info');
      }
    };

    const handleUserJoined = (payload: {
      userId: string;
      username: string;
      participants: Participant[];
    }) => {
      dispatch({ type: 'PARTICIPANTS_UPDATED', participants: payload.participants });
      if (payload.userId !== myUserId) {
        pushToast(`${payload.username} joined the room`, 'info');
      }
    };

    const handleUserLeft = (payload: {
      userId: string;
      username: string;
      participants: Participant[];
    }) => {
      dispatch({ type: 'PARTICIPANTS_UPDATED', participants: payload.participants });
      dispatch({ type: 'CLEAR_USER_REQUESTS', userId: payload.userId });
      if (payload.userId !== myUserId) {
        pushToast(`${payload.username} left the room`, 'info');
      }
    };

    const handleParticipantsUpdated = (payload: { participants: Participant[] }) => {
      dispatch({ type: 'PARTICIPANTS_UPDATED', participants: payload.participants });
    };

    const handleHostChanged = (payload: {
      newHostId: string;
      participants: Participant[];
    }) => {
      dispatch({
        type: 'HOST_CHANGED',
        newHostId: payload.newHostId,
        participants: payload.participants,
      });
      const newHost = payload.participants.find((p) => p.userId === payload.newHostId);
      if (newHost) {
        pushToast(
          newHost.userId === myUserId
            ? 'You are now the Host'
            : `${newHost.username} is now the Host`,
          'info'
        );
      }
    };

    const handleRoleAssigned = (payload: {
      userId: string;
      username: string;
      role: Role;
      participants: Participant[];
    }) => {
      dispatch({ type: 'PARTICIPANTS_UPDATED', participants: payload.participants });
      if (payload.userId === myUserId && payload.role === 'participant') {
        dispatch({ type: 'KEEP_OWN_REQUESTS', userId: myUserId });
      }
      const roleLabel = payload.role === 'moderator' ? 'Moderator' : 'Participant';
      if (payload.userId === myUserId) {
        pushToast(`You are now a ${roleLabel}`, 'info');
      } else {
        pushToast(`${payload.username} is now a ${roleLabel}`, 'info');
      }
    };

    const handleParticipantRemoved = (payload: {
      userId: string;
      username?: string;
      participants: Participant[];
    }) => {
      dispatch({ type: 'PARTICIPANTS_UPDATED', participants: payload.participants });
      dispatch({ type: 'CLEAR_USER_REQUESTS', userId: payload.userId });
      if (payload.userId !== myUserId) {
        pushToast(`${payload.username || 'A user'} was removed by the Host`, 'info');
      }
    };

    const handleYouWereRemoved = (payload: { message?: string }) => {
      activeSessionRef.current = null;
      window.history.pushState(null, '', '/');
      dispatch({ type: 'LEFT_ROOM' });
      pushToast(payload?.message || 'You were removed from the room.', 'error');
    };

    const handleSyncState = (payload: VideoState) => {
      dispatch({ type: 'SYNC_STATE', videoState: payload, receivedAt: Date.now() });
    };

    const handleActionRequested = (request: ActionRequest) => {
      dispatch({ type: 'ADD_REQUEST', request });
      pushToast(`${request.fromUsername} requested: ${request.type.replace('_', ' ')}`, 'info');
    };

    const handleRequestResolved = (payload: {
      requestId: string;
      status: 'approved' | 'rejected';
      type: string;
      fromUserId: string;
      resolvedByUsername?: string;
    }) => {
      dispatch({ type: 'REMOVE_REQUEST', requestId: payload.requestId });
      if (payload.fromUserId === myUserId) {
        const actionName = payload.type.replace('_', ' ');
        const actor = payload.resolvedByUsername || 'Moderator';
        if (payload.status === 'approved') {
          pushToast(`${actor} approved your ${actionName} request`, 'success');
        } else {
          pushToast(`${actor} rejected your ${actionName} request`, 'error');
        }
      }
    };

    const handleChatMessage = (message: ChatMessage) => {
      dispatch({ type: 'ADD_CHAT_MESSAGE', message });
    };

    const handleEmojiReaction = (reaction: EmojiReaction) => {
      dispatch({ type: 'ADD_REACTION', reaction });
      window.setTimeout(() => {
        dispatch({ type: 'REMOVE_REACTION', id: reaction.id });
      }, 2300);
    };

    const handleSocketError = (payload: { code?: string; message: string }) => {
      pushToast(payload.message || 'Something went wrong', 'error');
    };

    // If the server restarted (e.g. Render redeploy), the old HMAC token becomes invalid.
    // Fetch a fresh token once and reconnect instead of failing silently in the background.
    let isRefreshingToken = false;
    const handleConnectError = async (error: Error) => {
      const msg = error?.message ? error.message.toLowerCase() : '';
      if (msg.includes('session token') && !isRefreshingToken) {
        isRefreshingToken = true;
        try {
          const session = await ensureSessionAuth(true);
          setMyUserId(session.userId);
          socket.connect();
        } catch {
          // Let Socket.IO's normal retry handle transient network failures
        } finally {
          isRefreshingToken = false;
        }
      }
    };

    socket.on('connect', handleConnect);
    socket.on('connect_error', handleConnectError);
    socket.on('disconnect', handleDisconnect);
    socket.on('user_joined', handleUserJoined);
    socket.on('user_left', handleUserLeft);
    socket.on('participants_updated', handleParticipantsUpdated);
    socket.on('host_changed', handleHostChanged);
    socket.on('role_assigned', handleRoleAssigned);
    socket.on('participant_removed', handleParticipantRemoved);
    socket.on('you_were_removed', handleYouWereRemoved);
    socket.on('sync_state', handleSyncState);
    socket.on('action_requested', handleActionRequested);
    socket.on('request_resolved', handleRequestResolved);
    socket.on('chat_message', handleChatMessage);
    socket.on('emoji_reaction', handleEmojiReaction);
    socket.on('error', handleSocketError);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('connect_error', handleConnectError);
      socket.off('disconnect', handleDisconnect);
      socket.off('user_joined', handleUserJoined);
      socket.off('user_left', handleUserLeft);
      socket.off('participants_updated', handleParticipantsUpdated);
      socket.off('host_changed', handleHostChanged);
      socket.off('role_assigned', handleRoleAssigned);
      socket.off('participant_removed', handleParticipantRemoved);
      socket.off('you_were_removed', handleYouWereRemoved);
      socket.off('sync_state', handleSyncState);
      socket.off('action_requested', handleActionRequested);
      socket.off('request_resolved', handleRequestResolved);
      socket.off('chat_message', handleChatMessage);
      socket.off('emoji_reaction', handleEmojiReaction);
      socket.off('error', handleSocketError);
    };
  }, [myUserId, pushToast]);

  const createRoom = useCallback(
    async (username: string) => {
      dispatch({ type: 'SET_JOINING', joining: true });
      try {
        await ensureSocketConnected();
        socket.emit('create_room', { username }, (res: AckResponse<RoomSnapshot>) => {
          if (!res.ok) {
            dispatch({ type: 'SET_ERROR', error: res.error });
            return;
          }
          saveUsername(username.trim());
          activeSessionRef.current = { roomId: res.roomId, username: username.trim() };
          window.history.pushState(null, '', `/room/${res.roomId}`);
          dispatch({ type: 'ENTERED_ROOM', snapshot: res, receivedAt: Date.now() });
          pushToast(`Room ${res.roomId} created`, 'success');
        });
      } catch {
        dispatch({ type: 'SET_ERROR', error: 'Could not connect to WebSocket server.' });
      }
    },
    [ensureSocketConnected, pushToast]
  );

  const joinRoom = useCallback(
    async (roomId: string, username: string) => {
      dispatch({ type: 'SET_JOINING', joining: true });
      try {
        await ensureSocketConnected();
        socket.emit('join_room', { roomId, username }, (res: AckResponse<RoomSnapshot>) => {
          if (!res.ok) {
            dispatch({ type: 'SET_ERROR', error: res.error });
            return;
          }
          saveUsername(username.trim());
          activeSessionRef.current = { roomId: res.roomId, username: username.trim() };
          window.history.pushState(null, '', `/room/${res.roomId}`);
          dispatch({ type: 'ENTERED_ROOM', snapshot: res, receivedAt: Date.now() });
        });
      } catch {
        dispatch({ type: 'SET_ERROR', error: 'Could not connect to WebSocket server.' });
      }
    },
    [ensureSocketConnected]
  );

  const leaveRoom = useCallback(() => {
    const roomId = state.roomId;
    activeSessionRef.current = null;
    if (roomId && socket.connected) {
      socket.emit('leave_room', { roomId }, () => {
        // Server acknowledged leave
      });
    }
    window.history.pushState(null, '', '/');
    dispatch({ type: 'LEFT_ROOM' });
  }, [state.roomId]);

  const assignRole = useCallback(
    (userId: string, role: 'moderator' | 'participant') => {
      if (!socket.connected) return;
      socket.emit('assign_role', { userId, role }, (res: AckResponse) => {
        if (!res.ok) {
          pushToast(res.error, 'error');
        }
      });
    },
    [pushToast]
  );

  const removeParticipant = useCallback(
    (userId: string) => {
      if (!socket.connected) return;
      socket.emit('remove_participant', { userId }, (res: AckResponse) => {
        if (!res.ok) {
          pushToast(res.error, 'error');
        }
      });
    },
    [pushToast]
  );

  const requestAction = useCallback(
    (type: ActionRequest['type'], payload: { time?: number; videoId?: string }) => {
      if (!socket.connected) return;
      socket.emit(
        'request_action',
        { type, payload },
        (res: AckResponse<{ request: ActionRequest }>) => {
          if (!res.ok) {
            pushToast(res.error, 'error');
            return;
          }
          dispatch({ type: 'ADD_REQUEST', request: res.request });
          pushToast('Request sent to Host and Moderators', 'info');
        }
      );
    },
    [pushToast]
  );

  const approveRequest = useCallback(
    (requestId: string) => {
      if (!socket.connected) return;
      socket.emit('approve_request', { requestId }, (res: AckResponse) => {
        if (!res.ok) {
          pushToast(res.error, 'error');
        }
      });
    },
    [pushToast]
  );

  const rejectRequest = useCallback(
    (requestId: string) => {
      if (!socket.connected) return;
      socket.emit('reject_request', { requestId }, (res: AckResponse) => {
        if (!res.ok) {
          pushToast(res.error, 'error');
        }
      });
    },
    [pushToast]
  );

  const transferHost = useCallback(
    (userId: string) => {
      if (!socket.connected) return;
      socket.emit('transfer_host', { userId }, (res: AckResponse) => {
        if (!res.ok) {
          pushToast(res.error, 'error');
        }
      });
    },
    [pushToast]
  );

  const sendChatMessage = useCallback(
    (text: string) => {
      if (!socket.connected) return;
      socket.emit('chat_message', { text }, (res: AckResponse) => {
        if (!res.ok) {
          pushToast(res.error, 'error');
        }
      });
    },
    [pushToast]
  );

  const sendReaction = useCallback(
    (emoji: string) => {
      if (!socket.connected) return;
      socket.emit('send_reaction', { emoji }, (res: AckResponse) => {
        if (!res.ok) {
          pushToast(res.error, 'error');
        }
      });
    },
    [pushToast]
  );

  const dismissToast = useCallback((id: string) => {
    dispatch({ type: 'DISMISS_TOAST', id });
  }, []);

  const clearError = useCallback(() => {
    dispatch({ type: 'SET_ERROR', error: null });
  }, []);

  const currentParticipant = state.participants.find((p) => p.userId === myUserId);
  const myRole: Role = currentParticipant?.role || 'participant';

  return {
    ...state,
    myUserId,
    myRole,
    createRoom,
    joinRoom,
    leaveRoom,
    assignRole,
    removeParticipant,
    transferHost,
    requestAction,
    approveRequest,
    rejectRequest,
    sendChatMessage,
    sendReaction,
    pushToast,
    dismissToast,
    clearError,
  };
}
