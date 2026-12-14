import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PermissionService } from '../PermissionService';

describe('PermissionService', () => {
  it('allows host to perform all playback and management actions', () => {
    assert.equal(PermissionService.can('host', 'play'), true);
    assert.equal(PermissionService.can('host', 'pause'), true);
    assert.equal(PermissionService.can('host', 'seek'), true);
    assert.equal(PermissionService.can('host', 'change_video'), true);
    assert.equal(PermissionService.can('host', 'assign_role'), true);
    assert.equal(PermissionService.can('host', 'remove_participant'), true);
    assert.equal(PermissionService.can('host', 'transfer_host'), true);
    assert.equal(PermissionService.can('host', 'approve_request'), true);
    assert.equal(PermissionService.can('host', 'reject_request'), true);
    assert.equal(PermissionService.can('host', 'chat'), true);
  });

  it('allows moderator playback & approvals, but blocks host-only admin actions', () => {
    assert.equal(PermissionService.can('moderator', 'play'), true);
    assert.equal(PermissionService.can('moderator', 'pause'), true);
    assert.equal(PermissionService.can('moderator', 'seek'), true);
    assert.equal(PermissionService.can('moderator', 'change_video'), true);
    assert.equal(PermissionService.can('moderator', 'approve_request'), true);
    assert.equal(PermissionService.can('moderator', 'reject_request'), true);

    assert.equal(PermissionService.can('moderator', 'assign_role'), false);
    assert.equal(PermissionService.can('moderator', 'remove_participant'), false);
    assert.equal(PermissionService.can('moderator', 'transfer_host'), false);
  });

  it('restricts participant to chat and requests only', () => {
    assert.equal(PermissionService.can('participant', 'chat'), true);
    assert.equal(PermissionService.can('participant', 'send_reaction'), true);
    assert.equal(PermissionService.can('participant', 'request_action'), true);

    assert.equal(PermissionService.can('participant', 'play'), false);
    assert.equal(PermissionService.can('participant', 'pause'), false);
    assert.equal(PermissionService.can('participant', 'seek'), false);
    assert.equal(PermissionService.can('participant', 'change_video'), false);
    assert.equal(PermissionService.can('participant', 'assign_role'), false);
    assert.equal(PermissionService.can('participant', 'remove_participant'), false);
    assert.equal(PermissionService.can('participant', 'transfer_host'), false);
    assert.equal(PermissionService.can('participant', 'approve_request'), false);
    assert.equal(PermissionService.can('participant', 'reject_request'), false);
  });
});
