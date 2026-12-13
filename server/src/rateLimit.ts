import type { Socket } from 'socket.io';
import { config } from './config';

/**
 * Simple per-socket rate limiter (max 20 events per 1 second).
 * Protects the server from accidental loops or intentional event spam.
 */
export function attachSocketRateLimiter(socket: Socket): void {
  let windowStart = Date.now();
  let eventCount = 0;

  socket.use((packet, next) => {
    const now = Date.now();

    if (now - windowStart > config.rateLimitWindowMs) {
      windowStart = now;
      eventCount = 1;
      next();
      return;
    }

    eventCount += 1;

    if (eventCount > config.rateLimitMaxEvents) {
      const errorMsg = 'You are sending actions too fast. Please wait a second.';
      socket.emit('error', { code: 'RATE_LIMITED', message: errorMsg });

      // If client passed an acknowledgment callback, reply cleanly with ok: false
      const lastArg = packet[packet.length - 1];
      if (typeof lastArg === 'function') {
        lastArg({ ok: false, error: errorMsg });
      }
      return;
    }

    next();
  });
}
