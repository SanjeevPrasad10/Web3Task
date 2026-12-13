import { Crown, Shield, User } from 'lucide-react';
import type { Participant, Role } from '../types';
import { RoleMenu } from './RoleMenu';

interface ParticipantListProps {
  participants: Participant[];
  myUserId: string;
  myRole: Role;
  onAssignRole: (userId: string, role: 'moderator' | 'participant') => void;
  onTransferHost: (userId: string) => void;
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
      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FF7A45]/25 to-[#FFC857]/25 border border-[#FF7A45]/40 px-2.5 py-0.5 text-xs font-semibold text-[#FFC857]">
        <Crown className="h-3 w-3" />
        Host
      </span>
    );
  }
  if (role === 'moderator') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#FF7A45]/15 border border-[#FF7A45]/35 px-2.5 py-0.5 text-xs font-semibold text-[#FF9E75]">
        <Shield className="h-3 w-3" />
        Mod
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#2B221F] border border-[#352A27] px-2.5 py-0.5 text-xs font-medium text-[#A89690]">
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
  onTransferHost,
  onRemoveParticipant,
}: ParticipantListProps) {
  const canManageUsers = myRole === 'host';

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A89690]">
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
              className="rounded-xl border border-[#352A27] bg-[#14100F] px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2B221F] text-xs font-bold text-[#FBF4EF]">
                    {getInitials(p.username)}
                    <span
                      title={p.connected ? 'Connected' : 'Reconnecting'}
                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#14100F] ${
                        p.connected ? 'bg-[#FFC857]' : 'bg-[#FF7A45]'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#FBF4EF]">
                      {p.username}{' '}
                      {isMe && <span className="text-xs text-[#A89690]">(You)</span>}
                    </p>
                    <p className="text-xs text-[#A89690]">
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
                  onTransferHost={onTransferHost}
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
