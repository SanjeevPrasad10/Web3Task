import type { Role } from './types';

export type PermissionAction =
  | 'play'
  | 'pause'
  | 'seek'
  | 'change_video'
  | 'approve_request'
  | 'reject_request'
  | 'assign_role'
  | 'remove_participant'
  | 'transfer_host'
  | 'chat'
  | 'send_reaction'
  | 'request_action';

/**
 * Central permission matrix.
 * All role rules live in this one lookup table so handlers never duplicate if/else checks.
 */
const PERMISSIONS: Record<Role, Record<PermissionAction, boolean>> = {
  host: {
    play: true,
    pause: true,
    seek: true,
    change_video: true,
    approve_request: true,
    reject_request: true,
    assign_role: true,
    remove_participant: true,
    transfer_host: true,
    chat: true,
    send_reaction: true,
    request_action: true,
  },
  moderator: {
    play: true,
    pause: true,
    seek: true,
    change_video: true,
    approve_request: true,
    reject_request: true,
    assign_role: false,
    remove_participant: false,
    transfer_host: false,
    chat: true,
    send_reaction: true,
    request_action: true,
  },
  participant: {
    play: false,
    pause: false,
    seek: false,
    change_video: false,
    approve_request: false,
    reject_request: false,
    assign_role: false,
    remove_participant: false,
    transfer_host: false,
    chat: true,
    send_reaction: true,
    request_action: true,
  },
};

export class PermissionService {
  /**
   * Returns true if the given role is allowed to perform the given action.
   */
  public static can(role: Role, action: PermissionAction): boolean {
    const roleRules = PERMISSIONS[role];
    if (!roleRules) {
      return false;
    }
    return Boolean(roleRules[action]);
  }
}
