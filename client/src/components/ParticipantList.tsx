import { Crown, Shield, User } from 'lucide-react';
import type { Participant, Role } from '../types';
import { RoleMenu } from './RoleMenu';

interface ParticipantListProps {
  participants: Participant[];
  myUserId: string;
  myRole: Role;
  onAssignRole: (userId: string, role: 'moderator' | 'participant') => void;
  onRemoveParticipant: (userId: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function RoleBadge({ role }: { role: Role }) {
  if (role === 'host') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-xs font-medium text-amber-300">
        <Crown className="h-3 w-3" />
        Host
      </span>
    );
  }
  if (role === 'moderator') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-xs font-medium text-sky-300">
        <Shield className="h-3 w-3" />
        Mod
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 border border-slate-700 px-2 py-0.5 text-xs font-medium text-slate-300">
      <User className="h-3 w-3" />
      Viewer
    </span>
  );
}

export function ParticipantList({
  participants,
  myUserId,
  myRole,
  onAssignRole,
  onRemoveParticipant,
}: ParticipantListProps) {
  const canManageUsers = myRole === 'host';

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Participants ({participants.length})
        </h2>
      </div>

      <ul className="space-y-2">
        {participants.map((p) => {
          const isMe = p.userId === myUserId;
          const showRoleMenu = canManageUsers && !isMe && p.role !== 'host';

          return (
            <li
              key={p.userId}
              className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-slate-200">
                    {getInitials(p.username)}
                    <span
                      title={p.connected ? 'Connected' : 'Reconnecting'}
                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 ${
                        p.connected ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {p.username}{' '}
                      {isMe && <span className="text-xs text-slate-400">(You)</span>}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.connected ? 'Online' : 'Reconnecting...'}
                    </p>
                  </div>
                </div>

                <RoleBadge role={p.role} />
              </div>

              {showRoleMenu && (
                <RoleMenu
                  participant={p}
                  onAssignRole={onAssignRole}
                  onRemoveParticipant={onRemoveParticipant}
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
