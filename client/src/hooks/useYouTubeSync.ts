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

// Timing settings for Phase 3 sync
const SEEK_POLL_MS = 500;
const SEEK_JUMP_THRESHOLD_SEC = 1.5;
const DRIFT_THRESHOLD_SEC = 1.0;
const HEARTBEAT_MS = 5000;
const NETWORK_DELAY_ALLOWANCE_SEC = 0.15;

/**
 * Calculates the video timestamp right now using the time elapsed since the
 * browser received sync_state (helps late joiners while YouTube iframe loads).
 */
function getTargetTime(state: VideoState, receivedAt: number | null): number {
  if (state.playState !== 'playing') {
    return state.currentTime;
  }

  let extraSeconds = 0;
  if (receivedAt !== null) {
    extraSeconds = Math.max(0, (Date.now() - receivedAt) / 1000);
  }

  return state.currentTime + extraSeconds + NETWORK_DELAY_ALLOWANCE_SEC;
}

/**
 * Syncs the local YouTube player with the server's VideoState:
 * - Play / Pause / Load video
 * - Seek detection (500ms polling)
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
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastPolledRef = useRef<{ time: number; timestamp: number } | null>(null);

  const [displayTime, setDisplayTime] = useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const canControl = myRole === 'host' || myRole === 'moderator';

  function markAsRemoteUpdate() {
    isRemoteUpdate.current = true;
    if (remoteTimerRef.current !== null) {
      window.clearTimeout(remoteTimerRef.current);
    }
    remoteTimerRef.current = window.setTimeout(() => {
      isRemoteUpdate.current = false;
      remoteTimerRef.current = null;
    }, 600);
  }

  // 1. Apply incoming sync_state updates to the YouTube player
  useEffect(() => {
    const player = playerRef.current;
    if (!isReady || !player || !videoState || !videoState.videoId) {
      loadedVideoIdRef.current = null;
      lastPolledRef.current = null;
      setDisplayTime(0);
      setAutoplayBlocked(false);
      return;
    }

    markAsRemoteUpdate();

    const targetTime = getTargetTime(videoState, videoReceivedAt);
    lastPolledRef.current = { time: targetTime, timestamp: Date.now() };
    setDisplayTime(targetTime);

    const isDifferentVideo = videoState.videoId !== loadedVideoIdRef.current;

    if (isDifferentVideo) {
      loadedVideoIdRef.current = videoState.videoId;
      if (videoState.playState === 'playing') {
        player.loadVideoById(videoState.videoId, targetTime);
      } else {
        player.cueVideoById(videoState.videoId, targetTime);
      }
      return;
    }

    const currentPlayerState = player.getPlayerState();
    const currentPlayerTime = player.getCurrentTime();
    const drift = Math.abs(currentPlayerTime - targetTime);

    // Correct seek or drift if difference is > 1 second (skip while buffering)
    if (currentPlayerState !== YT_BUFFERING && drift > DRIFT_THRESHOLD_SEC) {
      player.seekTo(targetTime, true);
    }

    if (videoState.playState === 'playing' && currentPlayerState !== YT_PLAYING) {
      player.playVideo();
    } else if (
      videoState.playState === 'paused' &&
      currentPlayerState !== YT_PAUSED &&
      currentPlayerState !== YT_CUED
    ) {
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

  // 3. Poll player.getCurrentTime() every 500ms to detect manual seeking
  useEffect(() => {
    if (!isReady || !videoState?.videoId) {
      return;
    }

    const pollInterval = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;

      const currentTime = player.getCurrentTime();
      const playerState = player.getPlayerState();
      const now = Date.now();

      setDisplayTime(currentTime);

      // Only controllers (Host/Moderator) should detect and emit manual seeks
      if (
        !canControl ||
        isRemoteUpdate.current ||
        playerState === YT_BUFFERING ||
        playerState === YT_UNSTARTED
      ) {
        lastPolledRef.current = { time: currentTime, timestamp: now };
        return;
      }

      if (!lastPolledRef.current) {
        lastPolledRef.current = { time: currentTime, timestamp: now };
        return;
      }

      const elapsedSec = (now - lastPolledRef.current.timestamp) / 1000;
      const expectedTime =
        playerState === YT_PLAYING
          ? lastPolledRef.current.time + elapsedSec
          : lastPolledRef.current.time;

      const jump = Math.abs(currentTime - expectedTime);
      lastPolledRef.current = { time: currentTime, timestamp: now };

      if (jump > SEEK_JUMP_THRESHOLD_SEC) {
        sendSeek(currentTime);
      }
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

  // Clean up remote guard timer on unmount
  useEffect(() => {
    return () => {
      if (remoteTimerRef.current !== null) {
        window.clearTimeout(remoteTimerRef.current);
      }
    };
  }, []);

  function handlePlayerStateChange(stateCode: number) {
    if (stateCode === YT_PLAYING) {
      setAutoplayBlocked(false);
    }

    // Ignore events caused by incoming server sync_state updates or non-controllers
    if (isRemoteUpdate.current || !canControl) {
      return;
    }

    // Ignore buffering so slow internet does not pause/play the whole room
    if (stateCode === YT_BUFFERING) {
      return;
    }

    if (stateCode === YT_PLAYING) {
      sendPlay();
    } else if (stateCode === YT_PAUSED) {
      sendPause();
    }
  }

  function sendPlay() {
    socket.emit('play', {}, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  function sendPause() {
    socket.emit('pause', {}, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  function sendSeek(time: number) {
    const safeTime = Math.max(0, time);
    socket.emit('seek', { time: safeTime }, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  function sendChangeVideo(videoId: string) {
    socket.emit('change_video', { videoId }, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  function joinLivePlayback() {
    const player = playerRef.current;
    if (!player || !videoState) return;

    const targetTime = getTargetTime(videoState, videoReceivedAt);
    markAsRemoteUpdate();
    lastPolledRef.current = { time: targetTime, timestamp: Date.now() };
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
    sendChangeVideo,
    joinLivePlayback,
  };
}
