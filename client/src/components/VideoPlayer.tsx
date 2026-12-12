import { useRef } from 'react';
import { Pause, Play, Tv } from 'lucide-react';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer';
import { useYouTubeSync } from '../hooks/useYouTubeSync';
import type { VideoState } from '../types';
import { VideoUrlInput } from './VideoUrlInput';

interface VideoPlayerProps {
  videoState: VideoState | null;
  onError?: (message: string) => void;
}

export function VideoPlayer({ videoState, onError }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateHandlerRef = useRef<(code: number) => void>(() => {});

  const { playerRef, isReady } = useYouTubePlayer(containerRef, (code) => {
    stateHandlerRef.current(code);
  });

  const { handlePlayerStateChange, sendPlay, sendPause, sendChangeVideo } = useYouTubeSync(
    playerRef,
    isReady,
    videoState,
    onError
  );

  stateHandlerRef.current = handlePlayerStateChange;

  const hasVideo = Boolean(videoState?.videoId);
  const isPlaying = videoState?.playState === 'playing';

  return (
    <div className="flex flex-col gap-4">
      <VideoUrlInput onChangeVideo={sendChangeVideo} />

      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-black">
        {/* Always keep this mount container sized in the DOM so YT.Player loads cleanly */}
        <div ref={containerRef} className="absolute inset-0 h-full w-full" />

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
      </div>

      {/* Simple Play/Pause sync bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="text-sm text-slate-300">
          {hasVideo ? (
            <span>
              Status:{' '}
              <strong className={isPlaying ? 'text-emerald-400' : 'text-amber-300'}>
                {isPlaying ? 'Playing' : 'Paused'}
              </strong>{' '}
              <span className="text-xs text-slate-500 font-mono">({videoState?.videoId})</span>
            </span>
          ) : (
            <span className="text-slate-400">Waiting for someone to load a video</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!hasVideo}
            onClick={sendPlay}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            disabled={!hasVideo}
            onClick={sendPause}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed px-4 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            <Pause className="h-4 w-4" />
            <span>Pause</span>
          </button>
        </div>
      </div>
    </div>
  );
}
