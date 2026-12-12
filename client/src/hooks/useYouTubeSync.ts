import { useEffect, useRef } from 'react';
import { socket } from '../socket';
import type { AckResponse, VideoState } from '../types';
import type { YouTubePlayerInstance } from './useYouTubePlayer';

// YouTube IFrame API numeric state codes
const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_CUED = 5;

/**
 * Syncs the local YouTube player with the server's VideoState
 * and emits local play/pause actions back to the server.
 */
export function useYouTubeSync(
  playerRef: React.RefObject<YouTubePlayerInstance | null>,
  isReady: boolean,
  videoState: VideoState | null,
  onSyncError?: (message: string) => void
) {
  // Flag used to ignore player events triggered by incoming server sync_state updates
  const isRemoteUpdate = useRef(false);
  const remoteTimerRef = useRef<number | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);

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

  // Apply server VideoState changes onto the YouTube player
  useEffect(() => {
    const player = playerRef.current;
    if (!isReady || !player || !videoState || !videoState.videoId) {
      loadedVideoIdRef.current = null;
      return;
    }

    markAsRemoteUpdate();

    const isDifferentVideo = videoState.videoId !== loadedVideoIdRef.current;

    if (isDifferentVideo) {
      loadedVideoIdRef.current = videoState.videoId;
      if (videoState.playState === 'playing') {
        player.loadVideoById(videoState.videoId, videoState.currentTime);
      } else {
        player.cueVideoById(videoState.videoId, videoState.currentTime);
      }
      return;
    }

    const currentPlayerState = player.getPlayerState();

    if (videoState.playState === 'playing' && currentPlayerState !== YT_PLAYING) {
      player.playVideo();
    } else if (
      videoState.playState === 'paused' &&
      currentPlayerState !== YT_PAUSED &&
      currentPlayerState !== YT_CUED
    ) {
      player.pauseVideo();
    }
  }, [isReady, playerRef, videoState]);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (remoteTimerRef.current !== null) {
        window.clearTimeout(remoteTimerRef.current);
      }
    };
  }, []);

  /**
   * Called whenever the YouTube iframe fires onStateChange.
   */
  function handlePlayerStateChange(stateCode: number) {
    // Ignore events caused by our own sync_state update to prevent infinite loops
    if (isRemoteUpdate.current) {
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

  function sendChangeVideo(videoId: string) {
    socket.emit('change_video', { videoId }, (res: AckResponse) => {
      if (!res.ok && onSyncError) {
        onSyncError(res.error);
      }
    });
  }

  return {
    handlePlayerStateChange,
    sendPlay,
    sendPause,
    sendChangeVideo,
  };
}
