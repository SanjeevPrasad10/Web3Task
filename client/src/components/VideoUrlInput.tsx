import { useState } from 'react';
import { Link2 } from 'lucide-react';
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
      className="rounded-2xl border border-[#352A27] bg-[#211A18] p-4 shadow-md shadow-black/25"
    >
      <label htmlFor="youtube-url-input" className="block text-sm font-medium text-[#FBF4EF] mb-2">
        {canControl ? 'Load a YouTube Video' : 'Suggest a YouTube Video (Requires Approval)'}
      </label>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A89690]" />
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
            placeholder={
              canControl
                ? 'Paste YouTube URL or 11-char ID (e.g. https://youtu.be/dQw4w9WgXcQ)'
                : 'Paste a YouTube link to suggest it to Host / Moderators'
            }
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-12 w-full rounded-xl border border-[#352A27] bg-[#14100F] pl-10 pr-4 text-base text-[#FBF4EF] placeholder:text-[#786862] focus:border-[#FF7A45] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="min-h-12 rounded-xl bg-[#FF7A45] hover:bg-[#FF8C5E] px-5 text-base font-semibold text-[#14100F] transition-colors cursor-pointer shrink-0"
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
