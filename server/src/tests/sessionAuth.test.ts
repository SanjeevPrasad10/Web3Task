import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createSessionToken, verifySessionToken } from '../sessionAuth';

describe('sessionAuth HMAC tokens', () => {
  it('issues and verifies a valid session token', () => {
    const { userId, token } = createSessionToken();
    assert.ok(userId.length >= 6);
    assert.equal(verifySessionToken(token), userId);
  });

  it('rejects a tampered userId or forged signature', () => {
    const { token } = createSessionToken();
    const [, realSig] = token.split('.');

    // Attacker tries swapping userId to host's userId while keeping signature
    const spoofedToken = `host-user-id-12345.${realSig}`;
    assert.equal(verifySessionToken(spoofedToken), null);

    // Attacker sends plain userId without signature
    assert.equal(verifySessionToken('host-user-id-12345'), null);
    assert.equal(verifySessionToken(undefined), null);
  });
});
