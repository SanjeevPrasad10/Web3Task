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

/**
 * Formats seconds into MM:SS (e.g. 75 -> "01:15").
 */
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

      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-black">
        {/* Always keep this mount container sized in the DOM so YT.Player loads cleanly */}
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />

        {/* Transparent overlay blocks direct player clicks for view-only Participants */}
        {hasVideo && !canControl && !autoplayBlocked && (
          <div
            title="View-only mode: Host and Moderators control playback"
            className="absolute inset-0 z-10 cursor-not-allowed"
          >
            <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-950/85 px-3 py-1 text-xs font-medium text-slate-300 backdrop-blur-xs">
              <Lock className="h-3 w-3 text-slate-400" />
              View Only
            </span>
          </div>
        )}

        {!hasVideo && (
          <div className="absolute inset-0 z-10 flex h-full w-full flex-col items-center justify-center p-6 text-center bg-slate-900">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-rose-400">
              <Tv className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-semibold text-white">No Video Loaded Yet</h2>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              Paste any YouTube URL above to load it for everyone in this room.
            </p>
          </div>
        )}

        {hasVideo && autoplayBlocked && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/80 p-6 text-center backdrop-blur-xs">
            <p className="mb-3 text-sm text-slate-200">
              Your browser paused autoplay until you interact with the player.
            </p>
            <button
              type="button"
              onClick={joinLivePlayback}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 px-5 text-base font-semibold text-white transition-colors cursor-pointer"
            >
              <Volume2 className="h-5 w-5" />
              <span>Join Playback in Sync</span>
            </button>
          </div>
        )}
      </div>

      {/* Simple Play/Pause/Seek sync bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          {hasVideo ? (
            <>
              <span>
                Status:{' '}
                <strong className={isPlaying ? 'text-emerald-400' : 'text-amber-300'}>
                  {isPlaying ? 'Playing' : 'Paused'}
                </strong>
              </span>
              <span className="rounded-md bg-slate-950 border border-slate-800 px-2 py-0.5 font-mono text-xs text-slate-200">
                {formatTime(displayTime)}
              </span>
              <span className="text-xs text-slate-500 font-mono hidden sm:inline">
                ({videoState?.videoId})
              </span>
            </>
          ) : (
            <span className="text-slate-400">Waiting for someone to load a video</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={() => sendSeek(displayTime - 10)}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>-10s</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={() => sendSeek(displayTime + 10)}
            className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs sm:text-sm font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>+10s</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={sendPlay}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={sendPause}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed px-4 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            <Pause className="h-4 w-4" />
            <span>Pause</span>
          </button>
        </div>
      </div>

      {!canControl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/20 bg-sky-500/5 px-4 py-3">
          <p className="text-xs text-slate-300">
            View-only mode: request playback changes for Host or Moderator approval.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasVideo}
              onClick={() => onRequestAction(isPlaying ? 'pause' : 'play', {})}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs font-medium text-sky-200 transition-colors cursor-pointer"
            >
              <span>{isPlaying ? 'Request Pause' : 'Request Play'}</span>
            </button>

            <button
              type="button"
              disabled={!hasVideo}
              onClick={() =>
                onRequestAction('seek', { time: Math.max(0, Math.round(displayTime - 10)) })
              }
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs font-medium text-sky-200 transition-colors cursor-pointer"
            >
              <span>Request -10s</span>
            </button>

            <button
              type="button"
              disabled={!hasVideo}
              onClick={() => onRequestAction('seek', { time: Math.round(displayTime + 10) })}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs font-medium text-sky-200 transition-colors cursor-pointer"
            >
              <span>Request +10s</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
