import { useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer';
import { useYouTubeSync } from '../hooks/useYouTubeSync';
import type { ActionRequest, EmojiReaction, Role, VideoState } from '../types';
import { VideoUrlInput } from './VideoUrlInput';

const REACTION_EMOJIS = ['❤️', '🔥', '😂', '👏', '😮', '👍'];

interface VideoPlayerProps {
  videoState: VideoState | null;
  videoReceivedAt: number | null;
  myRole: Role;
  reactions: EmojiReaction[];
  onRequestAction: (
    type: ActionRequest['type'],
    payload: { time?: number; videoId?: string }
  ) => void;
  onSendReaction: (emoji: string) => void;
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
  reactions,
  onRequestAction,
  onSendReaction,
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
    seekByDelta,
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

      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-[#2B2320] bg-[#0B0908] shadow-xl shadow-black/35">
        {/* Always keep this mount container sized in the DOM so YT.Player loads cleanly */}
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />

        {/* Transparent overlay blocks direct player clicks for view-only Participants */}
        {hasVideo && !canControl && !autoplayBlocked && (
          <div
            title="View-only mode"
            className="absolute inset-0 z-10 cursor-not-allowed"
          >
            <span className="absolute right-3 top-3 rounded-full border border-[#2B2320] bg-[#120F0E]/90 px-3 py-1 text-xs font-medium text-[#E5DCD5]">
              View Only
            </span>
          </div>
        )}

        {!hasVideo && (
          <div className="absolute inset-0 z-10 flex h-full w-full flex-col items-center justify-center p-6 text-center bg-[#1A1514]">
            <h2 className="text-base font-semibold text-[#E5DCD5]">No video loaded</h2>
            <p className="mt-1 max-w-sm text-sm text-[#8D7E78]">
              {canControl
                ? 'Paste a YouTube link above to start.'
                : 'Waiting for Host or Moderator to load a video.'}
            </p>
          </div>
        )}

        {hasVideo && autoplayBlocked && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#120F0E]/85 p-6 text-center backdrop-blur-xs">
            <p className="mb-3 text-sm font-medium text-[#E5DCD5]">
              Autoplay paused by browser.
            </p>
            <button
              type="button"
              onClick={joinLivePlayback}
              className="inline-flex min-h-11 items-center rounded-xl bg-gradient-to-r from-[#C96A44] to-[#C89B4B] hover:brightness-110 px-5 text-sm font-semibold text-[#120F0E] transition-all cursor-pointer"
            >
              Join Playback
            </button>
          </div>
        )}

        {/* Floating live emoji reactions */}
        {reactions.length > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-10 z-30 overflow-hidden h-44"
          >
            {reactions.map((item, idx) => {
              const rightOffset = 16 + ((item.ts + idx * 37) % 140);
              return (
                <div
                  key={item.id}
                  style={{ right: `${rightOffset}px` }}
                  className="animate-reaction-float absolute bottom-0 inline-flex items-center gap-1.5 rounded-full border border-[#2B2320] bg-[#120F0E]/85 px-2.5 py-1 text-sm shadow-md"
                >
                  <span className="text-base leading-none">{item.emoji}</span>
                  <span className="text-[11px] font-medium text-[#E5DCD5]">{item.username}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Play/Pause/Seek sync bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2B2320] bg-[#1A1514] px-4 py-3 shadow-md shadow-black/25">
        <div className="flex items-center gap-2.5 text-sm text-[#E5DCD5]">
          {hasVideo ? (
            <>
              <strong className={isPlaying ? 'text-[#C89B4B]' : 'text-[#8D7E78]'}>
                {isPlaying ? 'Playing' : 'Paused'}
              </strong>
              <span className="rounded-lg bg-[#120F0E] border border-[#2B2320] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#E5DCD5]">
                {formatTime(displayTime)}
              </span>
            </>
          ) : (
            <span className="text-[#8D7E78]">No video</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-[#2B2320] bg-[#120F0E] px-1.5 py-1">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onSendReaction(emoji)}
                aria-label={`React with ${emoji}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-base hover:bg-[#241D1B] active:scale-90 transition-transform cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={() => seekByDelta(-10)}
            className="inline-flex min-h-10 items-center rounded-xl border border-[#2B2320] bg-[#120F0E] hover:bg-[#241D1B] disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs sm:text-sm font-medium text-[#E5DCD5] transition-colors cursor-pointer"
          >
            -10s
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={() => seekByDelta(10)}
            className="inline-flex min-h-10 items-center rounded-xl border border-[#2B2320] bg-[#120F0E] hover:bg-[#241D1B] disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs sm:text-sm font-medium text-[#E5DCD5] transition-colors cursor-pointer"
          >
            +10s
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={sendPlay}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#C96A44] hover:bg-[#D67B56] disabled:opacity-40 disabled:cursor-not-allowed px-4 text-sm font-semibold text-[#120F0E] transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            title={disabledTitle}
            onClick={sendPause}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#2B2320] bg-[#241D1B] hover:bg-[#2F2623] disabled:opacity-40 disabled:cursor-not-allowed px-4 text-sm font-medium text-[#E5DCD5] transition-colors cursor-pointer"
          >
            <Pause className="h-4 w-4" />
            <span>Pause</span>
          </button>
        </div>
      </div>

      {!canControl && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C96A44]/30 bg-[#C96A44]/10 px-4 py-3">
          <p className="text-xs font-medium text-[#E5DCD5]">View-only mode</p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hasVideo}
              onClick={() => onRequestAction(isPlaying ? 'pause' : 'play', {})}
              className="inline-flex min-h-9 items-center rounded-xl bg-[#C96A44] hover:bg-[#D67B56] disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs font-semibold text-[#120F0E] transition-colors cursor-pointer"
            >
              {isPlaying ? 'Request Pause' : 'Request Play'}
            </button>

            <button
              type="button"
              disabled={!hasVideo}
              onClick={() =>
                onRequestAction('seek', { time: Math.max(0, Math.round(displayTime - 10)) })
              }
              className="inline-flex min-h-9 items-center rounded-xl border border-[#2B2320] bg-[#1A1514] hover:bg-[#241D1B] disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs font-medium text-[#E5DCD5] transition-colors cursor-pointer"
            >
              Request -10s
            </button>

            <button
              type="button"
              disabled={!hasVideo}
              onClick={() => onRequestAction('seek', { time: Math.round(displayTime + 10) })}
              className="inline-flex min-h-9 items-center rounded-xl border border-[#2B2320] bg-[#1A1514] hover:bg-[#241D1B] disabled:opacity-40 disabled:cursor-not-allowed px-3 text-xs font-medium text-[#E5DCD5] transition-colors cursor-pointer"
            >
              Request +10s
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
