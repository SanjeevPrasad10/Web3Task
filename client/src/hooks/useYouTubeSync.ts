import { useEffect, useRef, useState } from 'react';
import { socket } from '../socket';
import type { AckResponse, Role, VideoState } from '../types';
import type { YouTubePlayerInstance } from './useYouTubePlayer';

// YouTube IFrame API numeric state codes
const YT_UNSTARTED = -1;
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_BUFFERING = 3;
const YT_CUED = 5;

// Timing settings for sync
const SEEK_POLL_MS = 500;
const SEEK_JUMP_THRESHOLD_SEC = 1.5;
const DRIFT_THRESHOLD_SEC = 1.2;
const HEARTBEAT_MS = 5000;
const SEEK_BUFFER_LEAD_SEC = 0.15;
const PAUSE_DEBOUNCE_MS = 350;

/**
 * Calculates the video timestamp right now using the time elapsed since the
 * browser received sync_state (plus optional seek-buffer lead when starting/seeking).
 */
function getTargetTime(
  state: VideoState,
  receivedAt: number | null,
  bufferLeadSec = 0
): number {
  if (state.playState !== 'playing') {
    return state.currentTime;
  }

  let extraSeconds = 0;
  if (receivedAt !== null) {
    extraSeconds = Math.max(0, (Date.now() - receivedAt) / 1000);
  }

  return state.currentTime + extraSeconds + bufferLeadSec;
}

/**
 * Syncs the local YouTube player with the server's VideoState:
 * - Play / Pause / Load video
 * - Seek detection (handles both dragging the scrubber bar and -10s/+10s buttons)
 * - Drift correction (1s threshold) & 5s Host heartbeat
 */
export function useYouTubeSync(
  playerRef: React.RefObject<YouTubePlayerInstance | null>,
  isReady: boolean,
  videoState: VideoState | null,
  videoReceivedAt: number | null,
  myRole: Role,
  onSyncError?: (message: string) => void
) {
  const isRemoteUpdate = useRef(false);
  const remoteTimerRef = useRef<number | null>(null);
  const pauseDebounceRef = useRef<number | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastPolledRef = useRef<{ time: number; timestamp: number } | null>(null);
  const displayTimeRef = useRef<number>(0);

  const [displayTime, setDisplayTime] = useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const canControl = myRole === 'host' || myRole === 'moderator';

  function updateDisplayTime(time: number) {
    displayTimeRef.current = time;
    setDisplayTime(time);
  }

  function markAsRemoteUpdate(durationMs = 600) {
    isRemoteUpdate.current = true;
    if (remoteTimerRef.current !== null) {
      window.clearTimeout(remoteTimerRef.current);
    }
    remoteTimerRef.current = window.setTimeout(() => {
      isRemoteUpdate.current = false;
      remoteTimerRef.current = null;
      // Sync poll baseline right when guard ends so YouTube's new time never looks like a jump
      const player = playerRef.current;
      if (player) {
        lastPolledRef.current = { time: player.getCurrentTime(), timestamp: Date.now() };
      }
    }, durationMs);
  }

  function clearPauseDebounce() {
    if (pauseDebounceRef.current !== null) {
      window.clearTimeout(pauseDebounceRef.current);
      pauseDebounceRef.current = null;
    }
  }

  // 1. Apply incoming sync_state updates to the YouTube player
  useEffect(() => {
    const player = playerRef.current;
    if (!isReady || !player || !videoState || !videoState.videoId) {
      loadedVideoIdRef.current = null;
      lastPolledRef.current = null;
      updateDisplayTime(0);
      setAutoplayBlocked(false);
      return;
    }

    const compareTarget = getTargetTime(videoState, videoReceivedAt, 0);
    const seekTarget = getTargetTime(videoState, videoReceivedAt, SEEK_BUFFER_LEAD_SEC);
    const isDifferentVideo = videoState.videoId !== loadedVideoIdRef.current;

    if (isDifferentVideo) {
      markAsRemoteUpdate(1200);
      lastPolledRef.current = { time: seekTarget, timestamp: Date.now() };
      updateDisplayTime(seekTarget);
      loadedVideoIdRef.current = videoState.videoId;

      if (videoState.playState === 'playing') {
        player.loadVideoById(videoState.videoId, seekTarget);
      } else {
        player.cueVideoById(videoState.videoId, compareTarget);
      }
      return;
    }

    const currentPlayerState = player.getPlayerState();
    const currentPlayerTime = player.getCurrentTime();
    const drift = Math.abs(currentPlayerTime - compareTarget);
    const alreadySeekingThere =
      isRemoteUpdate.current && Math.abs(displayTimeRef.current - compareTarget) <= 1.0;

    // When paused, only seek on larger jumps (> 2.5s) so normal Pause clicks don't re-trigger playback.
    // When playing, correct drift > 1.2s once not buffering, and always apply jumps > 2.5s.
    const needsSeek =
      !alreadySeekingThere &&
      (videoState.playState === 'paused'
        ? drift > 2.5
        : drift > 2.5 || (currentPlayerState !== YT_BUFFERING && drift > DRIFT_THRESHOLD_SEC));
    const needsPlay = videoState.playState === 'playing' && currentPlayerState !== YT_PLAYING;
    const needsPause =
      videoState.playState === 'paused' &&
      (needsSeek ||
        (currentPlayerState !== YT_PAUSED && currentPlayerState !== YT_CUED));

    // Give YouTube time to settle without blocking Host clicks for too long
    if (needsSeek) {
      markAsRemoteUpdate(800);
    } else if (needsPlay || needsPause) {
      markAsRemoteUpdate(500);
    }

    if (needsSeek) {
      const target = videoState.playState === 'playing' ? seekTarget : compareTarget;
      lastPolledRef.current = { time: target, timestamp: Date.now() };
      updateDisplayTime(target);
      player.seekTo(target, true);
    }

    if (needsPlay) {
      player.playVideo();
    } else if (needsPause) {
      setAutoplayBlocked(false);
      player.pauseVideo();
    }
  }, [isReady, playerRef, videoState, videoReceivedAt]);

  // 2. Check if browser blocked unmuted autoplay when room is already playing
  useEffect(() => {
    if (!isReady || !videoState?.videoId || videoState.playState !== 'playing') {
      setAutoplayBlocked(false);
      return;
    }

    const checkTimer = window.setTimeout(() => {
      const player = playerRef.current;
      if (!player) return;

      const state = player.getPlayerState();
      if (state === YT_UNSTARTED || state === YT_PAUSED || state === YT_CUED) {
        setAutoplayBlocked(true);
      }
    }, 1500);

    return () => {
      window.clearTimeout(checkTimer);
    };
  }, [isReady, playerRef, videoState]);

  // Helper: checks if the player jumped > 1.5s compared to our last expected position
  function checkAndEmitSeekIfJumped(): boolean {
    const player = playerRef.current;
    if (!player || !canControl || isRemoteUpdate.current) {
      return false;
    }

    const currentTime = player.getCurrentTime();
    const playerState = player.getPlayerState();
    const now = Date.now();

    if (playerState === YT_UNSTARTED) {
      lastPolledRef.current = { time: currentTime, timestamp: now };
      return false;
    }

    if (!lastPolledRef.current) {
      lastPolledRef.current = { time: currentTime, timestamp: now };
      return false;
    }

    const elapsedSec = (now - lastPolledRef.current.timestamp) / 1000;
    const expectedTime =
      playerState === YT_PLAYING
        ? lastPolledRef.current.time + elapsedSec
        : lastPolledRef.current.time;

    const jump = Math.abs(currentTime - expectedTime);
    lastPolledRef.current = { time: currentTime, timestamp: now };

    if (jump > SEEK_JUMP_THRESHOLD_SEC) {
      clearPauseDebounce();
      sendSeek(currentTime);
      return true;
    }

    return false;
  }

  // 3. Poll player.getCurrentTime() every 500ms to detect manual seeking
  useEffect(() => {
    if (!isReady || !videoState?.videoId) {
      return;
    }

    const pollInterval = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;

      const currentTime = player.getCurrentTime();

      if (!canControl || isRemoteUpdate.current) {
        lastPolledRef.current = { time: currentTime, timestamp: Date.now() };
        if (!isRemoteUpdate.current) {
          updateDisplayTime(currentTime);
        }
        return;
      }

      updateDisplayTime(currentTime);
      checkAndEmitSeekIfJumped();
    }, SEEK_POLL_MS);

    return () => {
      window.clearInterval(pollInterval);
    };
  }, [isReady, playerRef, videoState?.videoId, canControl]);

  // 4. Host emits heartbeat every 5 seconds so drifting viewers stay aligned
  useEffect(() => {
    if (!isReady || !videoState?.videoId || myRole !== 'host') {
      return;
    }

    const heartbeatInterval = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;

      socket.emit('host_heartbeat', {
        currentTime: player.getCurrentTime(),
        playState: videoState.playState,
      });
    }, HEARTBEAT_MS);

    return () => {
      window.clearInterval(heartbeatInterval);
    };
  }, [isReady, playerRef, videoState?.videoId, videoState?.playState, myRole]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (remoteTimerRef.current !== null) {
        window.clearTimeout(remoteTimerRef.current);
      }
      clearPauseDebounce();
    };
  }, []);

  function handlePlayerStateChange(stateCode: number) {
    if (stateCode === YT_PLAYING) {
      setAutoplayBlocked(false);
    }

    if (isRemoteUpdate.current || !canControl) {
      return;
    }

    // Dragging the scrubber often fires PAUSED -> BUFFERING -> PLAYING in quick succession.
    // Check if the timestamp jumped first, and debounce PAUSED slightly so dragging doesn't snap back!
    if (stateCode === YT_BUFFERING) {
      checkAndEmitSeekIfJumped();
      return;
    }

    if (stateCode === YT_PLAYING) {
      clearPauseDebounce();
      checkAndEmitSeekIfJumped();
      if (videoState?.playState !== 'playing') {
        sendPlay();
      }
      return;
    }

    if (stateCode === YT_PAUSED) {
      const jumped = checkAndEmitSeekIfJumped();
      if (jumped) {
        return;
      }

      clearPauseDebounce();
      pauseDebounceRef.current = window.setTimeout(() => {
        pauseDebounceRef.current = null;
        const player = playerRef.current;
        if (!player || isRemoteUpdate.current) return;

        // Only emit pause if player is STILL paused (wasn't a drag-scrub release back to PLAYING)
        if (player.getPlayerState() === YT_PAUSED) {
          const didJump = checkAndEmitSeekIfJumped();
          if (!didJump) {
            sendPause();
          }
        }
      }, PAUSE_DEBOUNCE_MS);
    }
  }

  function sendPlay() {
    clearPauseDebounce();
    socket.emit('play', {}, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  function sendPause() {
    clearPauseDebounce();
    socket.emit('pause', {}, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  function sendSeek(time: number, moveLocalPlayer = false) {
    clearPauseDebounce();
    const safeTime = Math.max(0, time);
    // Guard against echo jumps while YouTube buffers the new timestamp
    markAsRemoteUpdate(900);
    if (moveLocalPlayer && playerRef.current) {
      playerRef.current.seekTo(safeTime, true);
    }
    lastPolledRef.current = { time: safeTime, timestamp: Date.now() };
    updateDisplayTime(safeTime);
    socket.emit('seek', { time: safeTime }, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  function seekByDelta(deltaSeconds: number) {
    const player = playerRef.current;
    const baseTime =
      player && !isRemoteUpdate.current ? player.getCurrentTime() : displayTimeRef.current;
    sendSeek(baseTime + deltaSeconds, true);
  }

  function sendChangeVideo(videoId: string) {
    clearPauseDebounce();
    socket.emit('change_video', { videoId }, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  function joinLivePlayback() {
    const player = playerRef.current;
    if (!player || !videoState) return;

    const targetTime = getTargetTime(videoState, videoReceivedAt, SEEK_BUFFER_LEAD_SEC);
    markAsRemoteUpdate(1200);
    lastPolledRef.current = { time: targetTime, timestamp: Date.now() };
    updateDisplayTime(targetTime);
    player.seekTo(targetTime, true);
    player.playVideo();
    setAutoplayBlocked(false);
  }

  return {
    displayTime,
    autoplayBlocked,
    handlePlayerStateChange,
    sendPlay,
    sendPause,
    sendSeek,
    seekByDelta,
    sendChangeVideo,
    joinLivePlayback,
  };
}
