import { useEffect, useRef, useState } from 'react';

// Minimal TypeScript types for the global YouTube IFrame API
export interface YouTubePlayerInstance {
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement,
    options: {
      width?: string;
      height?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: { data: number }) => void;
      };
    }
  ) => YouTubePlayerInstance;
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiLoadPromise: Promise<void> | null = null;

/**
 * Loads https://www.youtube.com/iframe_api only once across the whole app.
 */
function loadYouTubeIframeApi(): Promise<void> {
  if (window.YT && window.YT.Player) {
    return Promise.resolve();
  }

  if (apiLoadPromise) {
    return apiLoadPromise;
  }

  apiLoadPromise = new Promise<void>((resolve) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (previousCallback) {
        previousCallback();
      }
      resolve();
    };

    const existingScript = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return apiLoadPromise;
}

/**
 * Creates and manages one YouTube IFrame player inside containerRef.
 */
export function useYouTubePlayer(
  containerRef: React.RefObject<HTMLDivElement | null>,
  onStateChange: (stateCode: number) => void
) {
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const [isReady, setIsReady] = useState(false);

  // Keep latest callback in a ref so we don't recreate the player when callbacks update
  const onStateChangeRef = useRef(onStateChange);
  onStateChangeRef.current = onStateChange;

  useEffect(() => {
    let isCancelled = false;

    async function setupPlayer() {
      await loadYouTubeIframeApi();

      if (isCancelled || !containerRef.current || !window.YT) {
        return;
      }

      // YouTube replaces the target element with an <iframe>, so create a fresh inner div
      const mountDiv = document.createElement('div');
      containerRef.current.innerHTML = '';
      containerRef.current.appendChild(mountDiv);

      const player = new window.YT.Player(mountDiv, {
        width: '100%',
        height: '100%',
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
        },
        events: {
          onReady: () => {
            if (!isCancelled) {
              setIsReady(true);
            }
          },
          onStateChange: (event) => {
            onStateChangeRef.current(event.data);
          },
        },
      });

      playerRef.current = player;
    }

    setupPlayer();

    return () => {
      isCancelled = true;
      setIsReady(false);
      if (playerRef.current) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [containerRef]);

  return { playerRef, isReady };
}
