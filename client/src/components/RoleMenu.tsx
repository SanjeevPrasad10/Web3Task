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
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#232942] pt-2">
      {isModerator ? (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'participant')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#232942] bg-[#141829] hover:bg-[#1E243D] px-2.5 py-1 text-xs font-medium text-[#F3F4F8] transition-colors cursor-pointer"
        >
          <User className="h-3 w-3" />
          <span>Make Viewer</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'moderator')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#7C5CFF]/35 bg-[#7C5CFF]/15 hover:bg-[#7C5CFF]/25 px-2.5 py-1 text-xs font-medium text-[#C1B2FF] transition-colors cursor-pointer"
        >
          <Shield className="h-3 w-3" />
          <span>Make Mod</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => onTransferHost(participant.userId)}
        className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 text-xs font-medium text-amber-200 transition-colors cursor-pointer"
      >
        <Crown className="h-3 w-3" />
        <span>Make Host</span>
      </button>

      <button
        type="button"
        onClick={() => onRemoveParticipant(participant.userId)}
        className="inline-flex items-center gap-1 rounded-lg border border-[#FF6B6B]/35 bg-[#FF6B6B]/10 hover:bg-[#FF6B6B]/20 px-2.5 py-1 text-xs font-medium text-[#FF9494] transition-colors cursor-pointer"
      >
        <UserX className="h-3 w-3" />
        <span>Remove</span>
      </button>
    </div>
  );
}
