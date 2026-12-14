# SyncTube — YouTube Watch Party

A real-time YouTube Watch Party web app built with React, TypeScript, Express, Socket.IO, and the YouTube IFrame Player API. Multiple users join a room by code or invite link and watch videos together with server-enforced role permissions.

- **Live URL:** https://web3task-z2yv.onrender.com/

## Demo

![SyncTube Player, Sync, and Floating Emoji Reactions](docs/demo-player.jpg)
*Synced at `00:59` with live floating emoji reactions: Participant (`View Only`, left) and Host (right).*

![SyncTube Watch Party Demo](docs/demo-sync.jpg)
*Two synced clients on the live Render deployment: Participant requesting a seek (left) and Host approving it (right).*

![SyncTube Live Chat Demo](docs/demo-chat.jpg)
*Live room text chat and emoji reaction bar across Host and Participant views.*

---

## Features

- **Room codes & invite links:** Create a 6-character room or join directly via `/room/:roomId`.
- **Real-time video sync:** Synchronized Play, Pause, Seek (scrubber drag + `-10s`/`+10s`), and Change Video (`youtu.be`, `watch?v=`, `shorts`, `embed`, or 11-char ID).
- **Late-joiner & drift sync:** New joiners jump straight to the live playback timestamp; a 5s Host heartbeat keeps viewers aligned within ~1s.
- **Role-based access control (RBAC):**
  - **Host:** Full playback control, promote/demote Moderators, transfer Host, remove & ban users.
  - **Moderator:** Control playback and approve/reject viewer requests.
  - **Participant (Viewer):** Watch-only player (server blocks forged playback events); can suggest videos and request Play/Pause/Seek.
- **Request & approval queue:** Deduplicated per user/action type with 2-minute expiry; approved requests run through the same server playback methods.
- **Extras:** Live room text chat (last 100 messages stored), live floating emoji reactions, 15s reconnect grace timer, automatic Host promotion on exit, and per-socket rate limiting (20 events/sec).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| Video Player | YouTube IFrame Player API |
| Backend | Node.js, Express, TypeScript |
| Real-Time | Socket.IO |
| Room State | In-memory OOP classes (`RoomManager`, `Room`, `PermissionService`) |
| Deployment | Render (single Web Service serving API + WebSockets + `client/dist`) |

---

## Local Setup & Commands

```bash
npm install
npm run install:all
npm run dev
```

- Frontend: `http://localhost:5173` (Vite proxies `/health` and `/socket.io` to port `3001`)#
- Backend health check: `http://localhost:3001/health`

### Test & Production Build

```bash
# Run server unit tests (Room & PermissionService)
npm test

# Full install + client/server production build
npm run build

# Run production server (serves client/dist + Socket.IO on one origin)
NODE_ENV=production npm start
```

### Environment Variables (`server`)

- `PORT` — Server port (defaults to `3001`; Render sets this automatically)
- `NODE_ENV` — Set to `production` when deployed so Express serves `client/dist`
- `CLIENT_ORIGIN` — Allowed CORS origin in dev (defaults to `http://localhost:5173`)
- `SESSION_SECRET` — Optional secret used to sign HMAC session tokens (auto-generated on startup if unset)

---

## Architecture Overview

The server acts as the **single source of truth**. Clients never trust or talk to each other directly.

```text
React Client (useRoom + useYouTubeSync)
        │
        │  1. POST /api/session  ──► Server signs HMAC token (userId.signature)
        │  2. Socket.IO (auth: { token })
        ▼
Express + Socket.IO Server (index.ts + sessionAuth.ts + rateLimit.ts)
        │
        ├── RoomHandler      ──► RoomManager ──► Room (participants, videoState, requests, chat)
        ├── PlaybackHandler  ──► PermissionService.can(role, action) ──► Room
        ├── RoleHandler      ──► PermissionService.can(role, action) ──► Room
        ├── RequestHandler   ──► PermissionService.can(role, action) ──► Room
        └── ChatHandler      ──► PermissionService.can(role, action) ──► Room
        │
        ▼
Broadcast sync_state / room events to io.to(roomId)
```

---

## Permission Matrix

| Action | Host | Moderator | Participant |
| :--- | :---: | :---: | :---: |
| `play`, `pause`, `seek`, `change_video` | Yes | Yes | No (can request) |
| `approve_request`, `reject_request` | Yes | Yes | No |
| `assign_role`, `remove_participant`, `transfer_host` | Yes | No | No |
| `request_action`, `chat_message`, `send_reaction` | Yes | Yes | Yes |

All checks live in `server/src/PermissionService.ts` and read the sender's role from server state (`socket.data.userId`, verified from the signed HMAC session token in `io.use()`), never from the client payload.

---

## WebSocket Events

**Client → Server**
- Rooms: `create_room`, `join_room`, `leave_room`
- Playback: `change_video`, `play`, `pause`, `seek`, `host_heartbeat`
- Roles: `assign_role`, `remove_participant`, `transfer_host`
- Requests & Chat: `request_action`, `approve_request`, `reject_request`, `chat_message`, `send_reaction`

**Server → Clients**
- `sync_state` (`{ videoId, playState, currentTime, serverTime }`)
- `user_joined`, `user_left`, `participants_updated`
- `role_assigned`, `host_changed`, `participant_removed`, `you_were_removed`
- `action_requested` (Host/Mods only), `request_resolved`
- `chat_message`, `emoji_reaction`, `error`

---

## How Video Sync Works

1. **Reference-time math:** Instead of running a `setInterval` clock per room, `Room` stores `{ currentTime, playState, updatedAt }` and calculates live position on demand:
   `playState === 'playing' ? currentTime + (Date.now() - updatedAt) / 1000 : currentTime`.
2. **Preventing event loops:** When a client applies `sync_state` to YouTube's player, an `isRemoteUpdate` flag prevents YouTube's `onStateChange` from echoing `play`/`pause` back to the server.
3. **Seek detection:** Because YouTube's IFrame API has no seek event, the controller polls `getCurrentTime()` every `500ms` (plus checks on `BUFFERING`/`PLAYING`/`PAUSED`) and emits `seek` when playback jumps by `> 1.5s`.
4. **Drift correction:** The Host sends `host_heartbeat` every `5s`. Viewers only call `seekTo()` if their offset exceeds `1.0s` (ignoring small jitter and buffering).

---

## Deploying to Render

1. Create one **Web Service** on Render linked to this repository.
2. **Build Command:** `npm run build`
3. **Start Command:** `npm start`
4. **Environment Variables:** `NODE_ENV=production`
5. Express serves `client/dist` with a wildcard fallback to `index.html` so direct `/room/:roomId` links work on refresh.

---

## Known Limitations & Scaling Plan

- **Current limitations:** Room state sits in server memory (`Map`), so a server restart clears active rooms, and sync runs on a single Node instance limited by YouTube player seek precision and network latency.
- **Scaling to 1,000+ users:** Place multiple Node instances behind a load balancer with sticky sessions, attach `@socket.io/redis-adapter` (Redis Pub/Sub) so broadcasts cross instances, and move `Room` state from RAM to Redis/PostgreSQL.
