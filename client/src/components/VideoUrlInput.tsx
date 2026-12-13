import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { parseYouTubeId } from '../utils/youtube';

interface VideoUrlInputProps {
  canControl: boolean;
  onChangeVideo: (videoId: string) => void;
}

export function VideoUrlInput({ canControl, onChangeVideo }: VideoUrlInputProps) {
  const [urlInput, setUrlInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canControl) {
      return;
    }

    const parsedId = parseYouTubeId(urlInput);
    if (!parsedId) {
      setErrorMessage(
        'Please paste a valid YouTube link (watch, youtu.be, shorts) or 11-character video ID.'
      );
      return;
    }

    setErrorMessage(null);
    onChangeVideo(parsedId);
    setUrlInput('');
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
    >
      <label htmlFor="youtube-url-input" className="block text-sm font-medium text-slate-200 mb-2">
        {canControl ? 'Load a YouTube Video' : 'Video Selection (View-Only)'}
      </label>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="youtube-url-input"
            type="text"
            value={urlInput}
            disabled={!canControl}
            onChange={(event) => {
              setUrlInput(event.target.value);
              if (errorMessage) {
                setErrorMessage(null);
              }
            }}
            placeholder={
              canControl
                ? 'Paste YouTube URL or 11-char ID (e.g. https://youtu.be/dQw4w9WgXcQ)'
                : 'Only Host or Moderators can change the video'
            }
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-12 w-full rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-4 text-base text-white placeholder:text-slate-500 focus:border-rose-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
          />
        </div>

        <button
          type="submit"
          disabled={!canControl}
          title={!canControl ? 'Only Host or Moderators can change the video' : undefined}
          className="min-h-12 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed px-5 text-base font-semibold text-white transition-colors cursor-pointer shrink-0"
        >
          Load Video
        </button>
      </div>

      {errorMessage && (
        <p role="alert" className="mt-2 text-sm text-rose-300">
          {errorMessage}
        </p>
      )}
    </form>
  );
}
