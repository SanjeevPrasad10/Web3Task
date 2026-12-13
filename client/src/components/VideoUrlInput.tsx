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
      className="rounded-2xl border border-[#232942] bg-[#141829] p-4"
    >
      <label htmlFor="youtube-url-input" className="block text-sm font-medium text-[#F3F4F8] mb-2">
        {canControl ? 'Load a YouTube Video' : 'Suggest a YouTube Video (Requires Approval)'}
      </label>

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8D95B2]" />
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
            className="min-h-12 w-full rounded-xl border border-[#232942] bg-[#0B0D17] pl-10 pr-4 text-base text-[#F3F4F8] placeholder:text-[#6E7694] focus:border-[#7C5CFF] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          className="min-h-12 rounded-xl bg-[#7C5CFF] hover:bg-[#6A48EE] px-5 text-base font-semibold text-white transition-colors cursor-pointer shrink-0"
        >
          {canControl ? 'Load Video' : 'Suggest Video'}
        </button>
      </div>

      {errorMessage && (
        <p role="alert" className="mt-2 text-sm text-[#FF9494]">
          {errorMessage}
        </p>
      )}
    </form>
  );
}
