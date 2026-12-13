import { randomBytes } from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  sessionSecret: process.env.SESSION_SECRET || randomBytes(32).toString('hex'),
  maxParticipantsPerRoom: 50,
  maxRooms: 500,
  disconnectGraceMs: 15_000,
  requestExpiryMs: 2 * 60 * 1000, // 2 minutes
  maxChatMessages: 100,
  maxChatLength: 500,
  rateLimitMaxEvents: 20,
  rateLimitWindowMs: 1000,
};
