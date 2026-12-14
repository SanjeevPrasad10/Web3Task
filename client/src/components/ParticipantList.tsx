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
      <span className="inline-flex items-center rounded-full bg-[#C89B4B]/15 border border-[#C89B4B]/35 px-2.5 py-0.5 text-xs font-semibold text-[#C89B4B]">
        Host
      </span>
    );
  }
  if (role === 'moderator') {
    return (
      <span className="inline-flex items-center rounded-full bg-[#C96A44]/15 border border-[#C96A44]/30 px-2.5 py-0.5 text-xs font-semibold text-[#D68565]">
        Mod
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-[#241D1B] border border-[#2B2320] px-2.5 py-0.5 text-xs font-medium text-[#8D7E78]">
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
      <ul className="space-y-2">
        {participants.map((p) => {
          const isMe = p.userId === myUserId;
          const showRoleMenu = canManageUsers && !isMe && p.role !== 'host';

          return (
            <li
              key={p.userId}
              className="rounded-xl border border-[#2B2320] bg-[#120F0E] px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#241D1B] text-xs font-bold text-[#E5DCD5]">
                    {getInitials(p.username)}
                    <span
                      title={p.connected ? 'Online' : 'Reconnecting'}
                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#120F0E] ${
                        p.connected ? 'bg-[#C89B4B]' : 'bg-[#C96A44]'
                      }`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#E5DCD5]">
                      {p.username}{' '}
                      {isMe && <span className="text-xs text-[#8D7E78]">(You)</span>}
                    </p>
                    <p className="text-xs text-[#8D7E78]">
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
