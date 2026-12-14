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
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-[#2B2320] pt-2">
      {isModerator ? (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'participant')}
          className="inline-flex items-center rounded-lg border border-[#2B2320] bg-[#1A1514] hover:bg-[#241D1B] px-2.5 py-1 text-xs font-medium text-[#E5DCD5] transition-colors cursor-pointer"
        >
          Make Viewer
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'moderator')}
          className="inline-flex items-center rounded-lg border border-[#C96A44]/35 bg-[#C96A44]/12 hover:bg-[#C96A44]/22 px-2.5 py-1 text-xs font-medium text-[#D68565] transition-colors cursor-pointer"
        >
          Make Mod
        </button>
      )}

      <button
        type="button"
        onClick={() => onTransferHost(participant.userId)}
        className="inline-flex items-center rounded-lg border border-[#C89B4B]/30 bg-[#C89B4B]/10 hover:bg-[#C89B4B]/20 px-2.5 py-1 text-xs font-medium text-[#C89B4B] transition-colors cursor-pointer"
      >
        Make Host
      </button>

      <button
        type="button"
        onClick={() => onRemoveParticipant(participant.userId)}
        className="inline-flex items-center rounded-lg border border-rose-400/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-200 transition-colors cursor-pointer"
      >
        Remove
      </button>
    </div>
  );
}
