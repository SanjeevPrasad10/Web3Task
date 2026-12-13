import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { Server } from 'socket.io';
import { config } from './config';
import { RoomManager } from './RoomManager';
import { ChatHandler } from './handlers/ChatHandler';
import { PlaybackHandler } from './handlers/PlaybackHandler';
import { RequestHandler } from './handlers/RequestHandler';
import { RoleHandler } from './handlers/RoleHandler';
import { RoomHandler } from './handlers/RoomHandler';
import { attachSocketRateLimiter } from './rateLimit';
import { createSessionToken, verifySessionToken } from './sessionAuth';
import type { SocketUserData } from './types';

const app = express();
const server = http.createServer(app);

const corsOrigin =
  config.nodeEnv === 'production' && !process.env.CLIENT_ORIGIN
    ? true
    : config.clientOrigin;

app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.use(express.json());

// Health check endpoint (used by Render & local verification)
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'watch-party-server',
    env: config.nodeEnv,
    activeRooms: roomManager.count(),
    timestamp: new Date().toISOString(),
  });
});

// Issues a server-signed session token before WebSocket connection
app.post('/api/session', (_req, res) => {
  const session = createSessionToken();
  res.json(session);
});

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
});

const roomManager = new RoomManager();

// Authenticate every socket connection by verifying the server-signed HMAC token
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  const verifiedUserId = verifySessionToken(token);
  if (!verifiedUserId) {
    return next(new Error('Invalid or missing session token.'));
  }
  (socket.data as SocketUserData).userId = verifiedUserId;
  next();
});

io.on('connection', (socket) => {
  attachSocketRateLimiter(socket);
  new RoomHandler(io, roomManager).register(socket);
  new PlaybackHandler(io, roomManager).register(socket);
  new RoleHandler(io, roomManager).register(socket);
  new RequestHandler(io, roomManager).register(socket);
  new ChatHandler(io, roomManager).register(socket);
});

// Serve built React frontend in production so WebSockets and UI share one origin
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (config.nodeEnv === 'production' && fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

server.listen(config.port, () => {
  console.log(`Watch Party server listening on http://localhost:${config.port} (${config.nodeEnv})`);
});
