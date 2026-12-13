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

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
});

const roomManager = new RoomManager();

// Authenticate every socket connection via client's stable handshake userId
io.use((socket, next) => {
  const userId = socket.handshake.auth?.userId;
  if (typeof userId !== 'string' || userId.trim().length < 6 || userId.trim().length > 100) {
    return next(new Error('Invalid or missing userId in socket auth handshake.'));
  }
  (socket.data as SocketUserData).userId = userId.trim();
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
