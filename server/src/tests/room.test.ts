import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Room } from '../Room';

describe('Room domain rules', () => {
  it('assigns host to creator and participant to new joiners, preserving role on reconnect', () => {
    const room = new Room('XK92PA', 'host-1', 'sock-1', 'Sanjeev');

    const joinRes = room.addOrReconnect('user-2', 'sock-2', 'Rahul');
    assert.equal(joinRes.ok, true);
    if (joinRes.ok) {
      assert.equal(joinRes.participant.role, 'participant');
    }

    room.setRole('user-2', 'moderator');
    const reconnectRes = room.addOrReconnect('user-2', 'sock-2-new', 'Rahul');
    assert.equal(reconnectRes.ok, true);
    if (reconnectRes.ok) {
      assert.equal(reconnectRes.isReconnect, true);
      assert.equal(reconnectRes.participant.role, 'moderator');
      assert.equal(reconnectRes.participant.socketId, 'sock-2-new');
    }
  });

  it('blocks removed users from rejoining', () => {
    const room = new Room('XK92PA', 'host-1', 'sock-1', 'Sanjeev');
    room.addOrReconnect('user-2', 'sock-2', 'Rahul');

    const kickRes = room.banAndRemove('user-2');
    assert.equal(kickRes.ok, true);
    assert.equal(room.getParticipant('user-2'), undefined);

    const rejoinRes = room.addOrReconnect('user-2', 'sock-3', 'Rahul');
    assert.equal(rejoinRes.ok, false);
  });

  it('atomically transfers host and demotes previous host to moderator', () => {
    const room = new Room('XK92PA', 'host-1', 'sock-1', 'Sanjeev');
    room.addOrReconnect('user-2', 'sock-2', 'Rahul');

    const transfer = room.transferHost('user-2');
    assert.equal(transfer.ok, true);
    assert.equal(room.hostId, 'user-2');
    assert.equal(room.getParticipant('user-2')?.role, 'host');
    assert.equal(room.getParticipant('host-1')?.role, 'moderator');
  });

  it('promotes oldest connected moderator first when host leaves', () => {
    const room = new Room('XK92PA', 'host-1', 'sock-1', 'Sanjeev');
    room.addOrReconnect('user-2', 'sock-2', 'ViewerFirst');
    room.addOrReconnect('user-3', 'sock-3', 'ModSecond');
    room.setRole('user-3', 'moderator');

    room.remove('host-1');
    const promoted = room.promoteNextHost();
    assert.ok(promoted);
    assert.equal(promoted.newHost.userId, 'user-3');
    assert.equal(promoted.newHost.role, 'host');
  });

  it('tracks playback state and clamps seek times to >= 0', () => {
    const room = new Room('XK92PA', 'host-1', 'sock-1', 'Sanjeev');

    const loaded = room.changeVideo('dQw4w9WgXcQ');
    assert.equal(loaded.videoId, 'dQw4w9WgXcQ');
    assert.equal(loaded.playState, 'paused');
    assert.equal(loaded.currentTime, 0);

    const sought = room.seek(75);
    assert.equal(sought.currentTime, 75);

    const clamped = room.seek(-10);
    assert.equal(clamped.currentTime, 0);

    const playing = room.play();
    assert.equal(playing.playState, 'playing');

    const paused = room.pause();
    assert.equal(paused.playState, 'paused');
  });

  it('prevents duplicate pending requests per user/type and cleans up on leave', () => {
    const room = new Room('XK92PA', 'host-1', 'sock-1', 'Sanjeev');
    room.addOrReconnect('user-2', 'sock-2', 'Rahul');

    const first = room.addRequest('user-2', 'pause', {});
    assert.equal(first.ok, true);

    const duplicate = room.addRequest('user-2', 'pause', {});
    assert.equal(duplicate.ok, false);

    room.remove('user-2');
    assert.equal(room.listPendingRequestsFor('host-1', 'host').length, 0);
  });

  it('caps room chat history at 100 messages', () => {
    const room = new Room('XK92PA', 'host-1', 'sock-1', 'Sanjeev');
    for (let i = 1; i <= 105; i += 1) {
      room.addChatMessage('host-1', `msg-${i}`);
    }

    const chat = room.listChat();
    assert.equal(chat.length, 100);
    assert.equal(chat[0].text, 'msg-6');
    assert.equal(chat[99].text, 'msg-105');
  });
});
