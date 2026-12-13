import { Shield, User, UserX } from 'lucide-react';
import type { Participant } from '../types';

interface RoleMenuProps {
  participant: Participant;
  onAssignRole: (userId: string, role: 'moderator' | 'participant') => void;
  onRemoveParticipant: (userId: string) => void;
}

/**
 * Action buttons shown only to the Host for promoting, demoting, or removing a user.
 */
export function RoleMenu({
  participant,
  onAssignRole,
  onRemoveParticipant,
}: RoleMenuProps) {
  const isModerator = participant.role === 'moderator';

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2">
      {isModerator ? (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'participant')}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <User className="h-3 w-3" />
          <span>Make Viewer</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAssignRole(participant.userId, 'moderator')}
          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 px-2.5 py-1 text-xs font-medium text-sky-300 transition-colors cursor-pointer"
        >
          <Shield className="h-3 w-3" />
          <span>Make Mod</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => onRemoveParticipant(participant.userId)}
        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-300 transition-colors cursor-pointer"
      >
        <UserX className="h-3 w-3" />
        <span>Remove</span>
      </button>
    </div>
  );
}
