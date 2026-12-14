import { useState } from 'react';
import { parseYouTubeId } from '../utils/youtube';

interface VideoUrlInputProps {
  canControl: boolean;
  onChangeVideo: (videoId: string) => void;
  onSuggestVideo: (videoId: string) => void;
}

export function VideoUrlInput({
  canControl,
  onChangeVideo,
  onSuggestVideo,
}: VideoUrlInputProps) {
  const [urlInput, setUrlInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const parsedId = parseYouTubeId(urlInput);
    if (!parsedId) {
      setErrorMessage(
        'Please paste a valid YouTube link (watch, youtu.be, shorts) or 11-character video ID.'
      );
      return;
    }

    setErrorMessage(null);
    if (canControl) {
      onChangeVideo(parsedId);
    } else {
      onSuggestVideo(parsedId);
    }
    setUrlInput('');
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#2B2320] bg-[#1A1514] p-4 shadow-md shadow-black/25"
    >
      <label htmlFor="youtube-url-input" className="block text-sm font-medium text-[#E5DCD5] mb-2">
        {canControl ? 'Load YouTube Video' : 'Suggest YouTube Video'}
      </label>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <input
            id="youtube-url-input"
            type="text"
            value={urlInput}
            onChange={(event) => {
              setUrlInput(event.target.value);
              if (errorMessage) {
                setErrorMessage(null);
              }
            }}
            placeholder="Paste YouTube URL or video ID"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-12 w-full rounded-xl border border-[#2B2320] bg-[#120F0E] px-4 text-base text-[#E5DCD5] placeholder:text-[#665954] focus:border-[#C96A44] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="min-h-12 rounded-xl bg-[#C96A44] hover:bg-[#D67B56] px-5 text-base font-semibold text-[#120F0E] transition-colors cursor-pointer shrink-0"
        >
          {canControl ? 'Load Video' : 'Suggest Video'}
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
