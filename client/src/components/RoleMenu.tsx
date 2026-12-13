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
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#E5DDD0] pt-2">
      {isModerator ? (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'participant')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E5DDD0] bg-[#FBF8F3] hover:bg-[#EAE1D3] px-2.5 py-1 text-xs font-medium text-[#1E1B18] transition-colors cursor-pointer"
        >
          <User className="h-3 w-3" />
          <span>Make Viewer</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'moderator')}
          className="inline-flex items-center gap-1 rounded-lg border border-[#2A6F68]/30 bg-[#2A6F68]/10 hover:bg-[#2A6F68]/20 px-2.5 py-1 text-xs font-medium text-[#2A6F68] transition-colors cursor-pointer"
        >
          <Shield className="h-3 w-3" />
          <span>Make Mod</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => onTransferHost(participant.userId)}
        className="inline-flex items-center gap-1 rounded-lg border border-amber-700/25 bg-amber-500/15 hover:bg-amber-500/25 px-2.5 py-1 text-xs font-medium text-amber-900 transition-colors cursor-pointer"
      >
        <Crown className="h-3 w-3" />
        <span>Make Host</span>
      </button>

      <button
        type="button"
        onClick={() => onRemoveParticipant(participant.userId)}
        className="inline-flex items-center gap-1 rounded-lg border border-[#C84B31]/30 bg-[#C84B31]/10 hover:bg-[#C84B31]/20 px-2.5 py-1 text-xs font-medium text-[#9F331D] transition-colors cursor-pointer"
      >
        <UserX className="h-3 w-3" />
        <span>Remove</span>
      </button>
    </div>
  );
}
