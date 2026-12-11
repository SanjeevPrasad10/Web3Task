import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import { config } from './config';

const app = express();
const server = http.createServer(app);

// In development, allow Vite (localhost:5173). In production, same origin serves both.
app.use(
  cors({
    origin:
      config.nodeEnv === 'production' && !process.env.CLIENT_ORIGIN
        ? true
        : config.clientOrigin,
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
    timestamp: new Date().toISOString(),
  });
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
