import { useEffect, useState, type FormEvent } from 'react';
import { Play } from 'lucide-react';
import { getSavedUsername } from '../socket';

interface LandingProps {
  initialRoomCode: string | null;
  joining: boolean;
  error: string | null;
  onCreateRoom: (username: string) => void;
  onJoinRoom: (roomCode: string, username: string) => void;
  onClearInvite: () => void;
  onClearError: () => void;
}

export function Landing({
  initialRoomCode,
  joining,
  error,
  onCreateRoom,
  onJoinRoom,
  onClearInvite,
  onClearError,
}: LandingProps) {
  const [username, setUsername] = useState(() => getSavedUsername());
  const [roomCode, setRoomCode] = useState(() => initialRoomCode || '');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setRoomCode(initialRoomCode || '');
  }, [initialRoomCode]);

  const displayError = localError || error;

  const validateUsername = (): string | null => {
    const trimmed = username.trim();
    if (!trimmed) {
      setLocalError('Please enter a display name first.');
      return null;
    }
    if (trimmed.length > 30) {
      setLocalError('Display name must be 30 characters or fewer.');
      return null;
    }
    return trimmed;
  };

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const validName = validateUsername();
    if (!validName) return;
    onCreateRoom(validName);
  };

  const handleJoin = (e: FormEvent) => {
    e.preventDefault();
    const validName = validateUsername();
    if (!validName) return;
    const cleanedCode = roomCode.trim().toUpperCase();
    if (!cleanedCode) {
      setLocalError('Please enter a room code to join.');
      return;
    }
    onJoinRoom(cleanedCode, validName);
  };

  const handleNameChange = (value: string) => {
    setUsername(value);
    if (localError) setLocalError(null);
    if (error) onClearError();
  };

  const handleCodeChange = (value: string) => {
    setRoomCode(value.toUpperCase());
    if (localError) setLocalError(null);
    if (error) onClearError();
  };

  return (
    <main className="min-h-dvh flex items-center justify-center p-4 sm:p-6 bg-[#120F0E] text-[#E5DCD5]">
      <div className="w-full max-w-md rounded-2xl border border-[#2B2320] bg-[#1A1514] p-6 sm:p-8 shadow-xl shadow-black/35">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#C96A44] to-[#C89B4B] text-[#120F0E]">
            <Play className="h-5 w-5 fill-current" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#E5DCD5]">
            SyncTube
          </h1>
        </div>

        {initialRoomCode && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C96A44]/30 bg-[#C96A44]/10 px-4 py-3 text-sm text-[#E5DCD5]">
            <span>
              Invited to room{' '}
              <span className="font-mono font-bold text-[#C89B4B]">{initialRoomCode}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                onClearInvite();
              }}
              className="text-xs font-semibold text-[#C89B4B] hover:underline cursor-pointer"
            >
              Create new room
            </button>
          </div>
        )}

        {displayError && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-5 rounded-xl border border-rose-400/35 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
          >
            {displayError}
          </div>
        )}

        <form onSubmit={initialRoomCode ? handleJoin : handleCreate} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="display-name"
              className="block text-sm font-medium text-[#E5DCD5] mb-1.5"
            >
              Display Name
            </label>
            <input
              id="display-name"
              name="username"
              type="text"
              value={username}
              onChange={(e) => handleNameChange(e.target.value)}
              maxLength={30}
              required
              autoComplete="nickname"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Enter your name"
              aria-invalid={Boolean(displayError)}
              className="w-full min-h-12 rounded-xl border border-[#2B2320] bg-[#120F0E] px-4 text-base text-[#E5DCD5] placeholder:text-[#665954] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C96A44]"
            />
          </div>

          {!initialRoomCode && (
            <button
              type="submit"
              disabled={joining}
              className="w-full min-h-12 flex items-center justify-center rounded-xl bg-gradient-to-r from-[#C96A44] to-[#C89B4B] hover:brightness-110 disabled:opacity-60 px-4 font-semibold text-[#120F0E] transition-all cursor-pointer"
            >
              {joining ? 'Creating room...' : 'Create Watch Room'}
            </button>
          )}
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#2B2320]" />
          <span className="text-xs uppercase tracking-wider text-[#8D7E78]">
            {initialRoomCode ? 'Join Room' : 'Or join with code'}
          </span>
          <div className="h-px flex-1 bg-[#2B2320]" />
        </div>

        <form onSubmit={handleJoin} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label htmlFor="room-code" className="sr-only">
              Room Code
            </label>
            <input
              id="room-code"
              name="roomCode"
              type="text"
              value={roomCode}
              onChange={(e) => handleCodeChange(e.target.value)}
              maxLength={12}
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Room code (e.g. XK92PA)"
              className="w-full min-h-12 rounded-xl border border-[#2B2320] bg-[#120F0E] px-4 font-mono text-base uppercase tracking-wider text-[#E5DCD5] placeholder:text-[#665954] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C96A44]"
            />
          </div>
          <button
            type="submit"
            disabled={joining}
            className="min-h-12 flex items-center justify-center rounded-xl bg-[#C96A44] hover:bg-[#D67B56] disabled:opacity-60 px-6 font-semibold text-[#120F0E] transition-colors cursor-pointer"
          >
            {joining ? 'Joining...' : 'Join'}
          </button>
        </form>
      </div>
    </main>
  );
}
