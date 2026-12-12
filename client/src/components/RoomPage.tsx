import { useState } from 'react';
import { Check, Copy, LogOut, Play, Wifi, WifiOff } from 'lucide-react';
import type { Participant, Role } from '../types';
import { ParticipantList } from './ParticipantList';

interface RoomPageProps {
  roomId: string;
  myUserId: string;
  myRole: Role;
  connected: boolean;
  participants: Participant[];
  onLeaveRoom: () => void;
}

export function RoomPage({
  roomId,
  myUserId,
  myRole,
  connected,
  participants,
  onLeaveRoom,
}: RoomPageProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    const inviteUrl = `${window.location.origin}/room/${roomId}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div className="min-h-dvh flex flex-col bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80 px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-400">
              <Play className="h-4 w-4 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white">SyncTube</span>
                <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-xs font-semibold text-slate-200">
                  {roomId}
                </span>
              </div>
              <p className="text-xs text-slate-400 capitalize">Your role: {myRole}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                connected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span>{connected ? 'Connected' : 'Reconnecting'}</span>
            </div>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-3 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied Link!' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-3 text-xs sm:text-sm font-medium text-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Leave</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_340px]">
        <section className="flex flex-col gap-4">
          <div className="aspect-video w-full rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 flex flex-col items-center justify-center p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800 text-rose-400 mb-3">
              <Play className="h-7 w-7 fill-current" />
            </div>
            <h2 className="text-lg font-semibold text-white">Room {roomId} is Active</h2>
            <p className="mt-1 max-w-md text-sm text-slate-400">
              Phase 1 verification stage: share this invite link or code with another browser window
              and watch the participant list update live on the right.
            </p>
            <p className="mt-3 rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 font-mono text-xs text-slate-300">
              {window.location.origin}/room/{roomId}
            </p>
          </div>
        </section>

        <aside className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 h-fit">
          <ParticipantList participants={participants} myUserId={myUserId} />
        </aside>
      </main>
    </div>
  );
}
