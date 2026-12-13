import { Crown, Shield, User, UserX } from 'lucide-react';
import type { Participant } from '../types';

interface RoleMenuProps {
  participant: Participant;
  onAssignRole: (userId: string, role: 'moderator' | 'participant') => void;
  onTransferHost: (userId: string) => void;
  onRemoveParticipant: (userId: string) => void;
}

/**
 * Action buttons shown only to the Host for managing roles, transferring host, or removing a user.
 */
export function RoleMenu({
  participant,
  onAssignRole,
  onTransferHost,
  onRemoveParticipant,
}: RoleMenuProps) {
  const isModerator = participant.role === 'moderator';

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#352A27] pt-2">
      {isModerator ? (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'participant')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#352A27] bg-[#211A18] hover:bg-[#2B221F] px-2.5 py-1 text-xs font-medium text-[#FBF4EF] transition-colors cursor-pointer"
        >
          <User className="h-3 w-3" />
          <span>Make Viewer</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'moderator')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#FF7A45]/40 bg-[#FF7A45]/15 hover:bg-[#FF7A45]/25 px-2.5 py-1 text-xs font-medium text-[#FF9E75] transition-colors cursor-pointer"
        >
          <Shield className="h-3 w-3" />
          <span>Make Mod</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => onTransferHost(participant.userId)}
        className="inline-flex items-center gap-1 rounded-lg border border-[#FFC857]/35 bg-[#FFC857]/12 hover:bg-[#FFC857]/22 px-2.5 py-1 text-xs font-medium text-[#FFC857] transition-colors cursor-pointer"
      >
        <Crown className="h-3 w-3" />
        <span>Make Host</span>
      </button>

      <button
        type="button"
        onClick={() => onRemoveParticipant(participant.userId)}
        className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/12 hover:bg-rose-500/22 px-2.5 py-1 text-xs font-medium text-rose-200 transition-colors cursor-pointer"
      >
        <UserX className="h-3 w-3" />
        <span>Remove</span>
      </button>
    </div>
  );
}
