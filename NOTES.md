# Engineering Notes — Bugs Hit & Fixes

This file records real bugs, edge cases, and fixes encountered during development so every engineering trade-off can be explained clearly during interviews.

## Phase 0: Setup
- **Monorepo + Same-Origin Serving:** Configured `client/vite.config.ts` to proxy `/health` and `/socket.io` to `http://localhost:3001` in development, while `server/src/index.ts` serves `client/dist` directly when `NODE_ENV=production`. This eliminates cross-origin issues in production on a single Render Web Service.
- **Nanoid CommonJS compatibility:** Chose `nanoid@^3.3.8` in `server/` instead of v5 (ESM-only) so TypeScript compiles clean CommonJS modules without Node ESM import-extension friction.

## Phase 1: Rooms & Participants
- **Bug Fix — `ImportMeta.env` TypeScript error (`TS2339`):** `npm run build` in `client/` failed on `import.meta.env.VITE_SERVER_URL` in `client/src/socket.ts` because `vite/client` type declarations were missing. Fixed by adding `client/src/vite-env.d.ts` with `/// <reference types="vite/client" />`.
- **Stable `userId` vs Ephemeral `socket.id`:** Socket.IO assigns a new `socket.id` on every refresh or brief network drop. Generating a persistent `userId` (`crypto.randomUUID()` saved in `localStorage`) and sending it in the Socket.IO `auth` handshake lets the server recognize returning users and preserve their Host/Participant role.
- **15-Second Disconnect Grace Timer:** On an abrupt `disconnect` (tab refresh or temporary network drop), `RoomHandler` marks the participant `connected: false` and waits `15_000ms` before removing them or transferring Host. On explicit `leave_room`, removal and Host promotion happen immediately.
- **URL Room Code Routing (`/room/:roomId`):** Updated browser URL with `window.history.pushState` when joining/creating a room and parsed `/room/:roomId` on initial load so invite links pre-fill directly into that room.
