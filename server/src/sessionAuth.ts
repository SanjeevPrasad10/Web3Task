import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { config } from './config';

function signUserId(userId: string): string {
  return createHmac('sha256', config.sessionSecret).update(userId).digest('hex');
}

/**
 * Generates a fresh userId and an HMAC-SHA256 signed token ("userId.signature").
 * Only the server knows config.sessionSecret, so clients cannot forge another user's ID.
 */
export function createSessionToken(): { userId: string; token: string } {
  const userId = randomUUID();
  const signature = signUserId(userId);
  return {
    userId,
    token: `${userId}.${signature}`,
  };
}

/**
 * Verifies a signed token and returns the trusted userId, or null if tampered/invalid.
 */
export function verifySessionToken(rawToken: unknown): string | null {
  if (typeof rawToken !== 'string') {
    return null;
  }

  const parts = rawToken.trim().split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [userId, providedSig] = parts;
  if (!userId || userId.length < 6 || userId.length > 100 || !providedSig) {
    return null;
  }

  const expectedSig = signUserId(userId);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }

  if (!timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  return userId;
}
