import { useRef } from 'react';
import { Lock, Pause, Play, RotateCcw, RotateCw, Tv, Volume2 } from 'lucide-react';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer';
import { useYouTubeSync } from '../hooks/useYouTubeSync';
import type { ActionRequest, Role, VideoState } from '../types';
import { VideoUrlInput } from './VideoUrlInput';

interface VideoPlayerProps {
  videoState: VideoState | null;
  videoReceivedAt: number | null;
  myRole: Role;
  onRequestAction: (
    type: ActionRequest['type'],
    payload: { time?: number; videoId?: string }
  ) => void;
  onError?: (message: string) => void;
}

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function VideoPlayer({
  videoState,
  videoReceivedAt,
  myRole,
  onRequestAction,
  onError,
}: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateHandlerRef = useRef<(code: number) => void>(() => {});

  const { playerRef, isReady } = useYouTubePlayer(containerRef, (code) => {
    stateHandlerRef.current(code);
  });

  const {
    displayTime,
    autoplayBlocked,
    handlePlayerStateChange,
    sendPlay,
    sendPause,
    sendSeek,
    sendChangeVideo,
    joinLivePlayback,
  } = useYouTubeSync(playerRef, isReady, videoState, videoReceivedAt, myRole, onError);

  stateHandlerRef.current = handlePlayerStateChange;

  const hasVideo = Boolean(videoState?.videoId);
  const isPlaying = videoState?.playState === 'playing';
  const canControl = myRole === 'host' || myRole === 'moderator';
  const controlsDisabled = !hasVideo || !canControl;
  const disabledTitle = !canControl
    ? 'Only Host or Moderators can control playback'
    : undefined;

  return (
    <div className="flex flex-col gap-4">
      <VideoUrlInput
        canControl={canControl}
        onChangeVideo={sendChangeVideo}
        onSuggestVideo={(videoId) => onRequestAction('change_video', { videoId })}
      />

      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#E5DDD0] bg-[#161311] shadow-sm">
        {/* Always keep this mount container sized in the DOM so YT.Player loads cleanly */}
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />

        {/* Transparent overlay blocks direct player clicks for view-only Participants */}
        {hasVideo && !canControl && !autoplayBlocked && (
          <div
            title="View-only mode: Host and Moderators control playback"
            className="absolute inset-0 z-10 cursor-not-allowed"
          >
            <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-[#E5DDD0] bg-[#FBF8F3]/95 px-3 py-1 text-xs font-medium text-[#1E1B18] shadow-xs">
              <Lock className="h-3 w-3 text-[#C84B31]" />
              View Only
            </span>
          </div>
        )}

        {!hasVideo && (
          <div className="absolute inset-0 z-10 flex h-full w-full flex-col items-center justify-center p-6 text-center bg-[#F2ECE1]">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5DDD0] text-[#C84B31]">
              <Tv className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold text-[#1E1B18]">No Video Loaded Yet</h2>
            <p className="mt-1 max-w-md text-sm text-[#6B6257]">
              {canControl
                ? 'Paste any YouTube URL above to load it for everyone in this room.'
                : 'Wait for the Host or Moderator to load a video, or suggest one above.'}
            </p>
          </div>
        )}

        {hasVideo && autoplayBlocked && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#FBF8F3]/90 p-6 text-center backdrop-blur-xs">
            <p className="mb-3 text-sm font-medium text-[#1E1B18]">
              Your browser paused autoplay until you interact with the player.
            </p>
            <button
              type="button"
              onClick={joinLivePlayback}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] px-5 text-base font-semibold text-white transition-colors cursor-pointer"
            >
              <Volume2 className="h-5 w-5" />
              <span>Join Playback in Sync</span>
            </button>
          </div>
        )}
      </div>

      {/* Play/Pause/Seek sync bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5DDD0] bg-[#F2ECE1] px-4 py-3">
        <div className="flex items-center gap-3 text-sm text-[#1E1B18]">
          {hasVideo ? (
            <>
              <span>
                Status:{' '}
                <strong className={isPlaying ? 'text-[#2A6F68]' : 'text-[#C84B31]'}>
                  {isPlaying ? 'Playing' : 'Paused'}
                </strong>
              </span>
              <span className="rounded-md bg-[#FBF8F3] border border-[#E5DDD0] px-2 py-0.5 font-mono text-xs font-semibold text-[#1E1B18]">
                {formatTime(displayTime)}
              </span>
              <span className="text-xs text-[#6B6257] font-mono hidden sm:inline">
                ({videoState?.videoId})
              </span>
            </>
          ) : (
            <span className="text-[#6B6257]">Waiting for someone to load a video</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={() => sendSeek(displayTime - 10)}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-[#E5DDD0] bg-[#FBF8F3] hover:bg-[#EAE1D3] disabled:opacity-45 disabled:cursor-not-allowed px-3 text-xs sm:text-sm font-medium text-[#1E1B18] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>-10s</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={() => sendSeek(displayTime + 10)}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-[#E5DDD0] bg-[#FBF8F3] hover:bg-[#EAE1D3] disabled:opacity-45 disabled:cursor-not-allowed px-3 text-xs sm:text-sm font-medium text-[#1E1B18] transition-colors cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>+10s</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={sendPlay}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#2A6F68] hover:bg-[#225A54] disabled:opacity-45 disabled:cursor-not-allowed px-4 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={sendPause}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#E5DDD0] bg-[#FBF8F3] hover:bg-[#EAE1D3] disabled:opacity-45 disabled:cursor-not-allowed px-4 text-sm font-medium text-[#1E1B18] transition-colors cursor-pointer"
          >
            <Pause className="h-4 w-4" />
            <span>Pause</span>
          </button>
        </div>
      </div>

      {!canControl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2A6F68]/25 bg-[#2A6F68]/10 px-4 py-3">
          <p className="text-xs font-medium text-[#1E1B18]">
            View-only mode: request playback changes for Host or Moderator approval.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasVideo}
              onClick={() => onRequestAction(isPlaying ? 'pause' : 'play', {})}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#2A6F68] hover:bg-[#225A54] disabled:opacity-45 disabled:cursor-not-allowed px-3 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <span>{isPlaying ? 'Request Pause' : 'Request Play'}</span>
            </button>

            <button
              type="button"
              disabled={!hasVideo}
              onClick={() =>
                onRequestAction('seek', { time: Math.max(0, Math.round(displayTime - 10)) })
              }
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#2A6F68]/30 bg-[#FBF8F3] hover:bg-[#EAE1D3] disabled:opacity-45 disabled:cursor-not-allowed px-3 text-xs font-medium text-[#1E1B18] transition-colors cursor-pointer"
            >
              <span>Request -10s</span>
            </button>

            <button
              type="button"
              disabled={!hasVideo}
              onClick={() => onRequestAction('seek', { time: Math.round(displayTime + 10) })}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#2A6F68]/30 bg-[#FBF8F3] hover:bg-[#EAE1D3] disabled:opacity-45 disabled:cursor-not-allowed px-3 text-xs font-medium text-[#1E1B18] transition-colors cursor-pointer"
            >
              <span>Request +10s</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
