import { useState, type FormEvent } from 'react';
import { Play, Users, Sparkles, ArrowRight } from 'lucide-react';
import { getSavedUsername } from '../socket';

interface LandingProps {
  initialRoomCode: string | null;
  joining: boolean;
  error: string | null;
  onCreateRoom: (username: string) => void;
  onJoinRoom: (roomCode: string, username: string) => void;
  onClearError: () => void;
}

export function Landing({
  initialRoomCode,
  joining,
  error,
  onCreateRoom,
  onJoinRoom,
  onClearError,
}: LandingProps) {
  const [username, setUsername] = useState(() => getSavedUsername());
  const [roomCode, setRoomCode] = useState(() => initialRoomCode || '');
  const [localError, setLocalError] = useState<string | null>(null);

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
    <main className="min-h-dvh flex items-center justify-center p-4 sm:p-6 bg-[#FBF8F3] text-[#1E1B18]">
      <div className="w-full max-w-lg rounded-2xl border border-[#E5DDD0] bg-[#F2ECE1] p-6 sm:p-8 shadow-md">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#C84B31]/15 border border-[#C84B31]/30 text-[#C84B31]">
            <Play className="h-5 w-5 fill-current" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E1B18]">
              SyncTube Watch Party
            </h1>
            <p className="text-sm text-[#6B6257]">
              Watch YouTube videos together in real-time sync
            </p>
          </div>
        </div>

        {initialRoomCode && (
          <div className="mt-5 rounded-xl border border-[#2A6F68]/30 bg-[#2A6F68]/10 px-4 py-3 text-sm text-[#1E1B18]">
            You were invited to room{' '}
            <span className="font-mono font-bold text-[#2A6F68]">{initialRoomCode}</span>. Enter your
            name below to join.
          </div>
        )}

        {displayError && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-5 rounded-xl border border-[#C84B31]/40 bg-[#C84B31]/10 px-4 py-3 text-sm text-[#9F331D]"
          >
            {displayError}
          </div>
        )}

        <form onSubmit={initialRoomCode ? handleJoin : handleCreate} className="mt-6 space-y-5">
          <div>
            <label
              htmlFor="display-name"
              className="block text-sm font-medium text-[#1E1B18] mb-1.5"
            >
              Your Display Name <span className="text-[#C84B31]" aria-hidden="true">*</span>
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
              placeholder="e.g. Sanjeev"
              aria-invalid={Boolean(displayError)}
              className="w-full min-h-12 rounded-xl border border-[#E5DDD0] bg-[#FBF8F3] px-4 text-base text-[#1E1B18] placeholder:text-[#8A8075] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C84B31]"
            />
            <p className="mt-1 text-xs text-[#6B6257]">1–30 characters visible to others in the room.</p>
          </div>

          {!initialRoomCode && (
            <button
              type="submit"
              disabled={joining}
              className="w-full min-h-12 flex items-center justify-center gap-2 rounded-xl bg-[#C84B31] hover:bg-[#B23E26] disabled:opacity-60 px-4 font-semibold text-white transition-colors cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {joining ? 'Creating room...' : 'Create Watch Room'}
            </button>
          )}
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E5DDD0]" />
          <span className="text-xs uppercase tracking-wider text-[#6B6257]">
            {initialRoomCode ? 'Join Invited Room' : 'Or join with code'}
          </span>
          <div className="h-px flex-1 bg-[#E5DDD0]" />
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
              placeholder="Enter code (e.g. XK92PA)"
              className="w-full min-h-12 rounded-xl border border-[#E5DDD0] bg-[#FBF8F3] px-4 font-mono text-base uppercase tracking-wider text-[#1E1B18] placeholder:text-[#8A8075] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2A6F68]"
            />
          </div>
          <button
            type="submit"
            disabled={joining}
            className="min-h-12 flex items-center justify-center gap-2 rounded-xl bg-[#2A6F68] hover:bg-[#225A54] disabled:opacity-60 px-5 font-semibold text-white transition-colors cursor-pointer"
          >
            <Users className="h-4 w-4" />
            <span>{joining ? 'Joining...' : 'Join'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </main>
  );
}
