# PROJECT_GUIDE.md — SyncTube YouTube Watch Party

> Living architectural & interview study guide. Updated after every phase.

---

## 1. Project Overview
**SyncTube** lets multiple users watch YouTube videos together in real time inside private rooms using a short code or invite link. One **Host** controls the room and assigns roles (`Moderator`, `Participant`), while the server acts as the **single source of truth** for playback state and permissions.

## 2. Tech Stack & Reasons for Choosing It
| Layer | Choice | Why We Chose It |
| :--- | :--- | :--- |
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS | Fast hot-reload, strong types for Socket payloads, clean responsive styling |
| Video Player | YouTube IFrame Player API | Required by assignment; exposes `playVideo`, `pauseVideo`, `seekTo`, `getCurrentTime` |
| Backend | Node.js + Express + TypeScript | Lightweight HTTP server + static file serving + clean container for Socket.IO |
| Real-Time | Socket.IO | Built-in rooms (`socket.join`), callbacks (`ack`), auto-reconnect, polling fallback |
| State | In-memory `Map` inside OOP classes | Fast zero-latency state for MVP; easy to swap to Redis later |
| Room IDs | `nanoid` (`customAlphabet`) | Short, collision-resistant, human-readable room codes |
| Deployment | Render (Single Web Service) | Supports persistent WebSockets and serves `client/dist` on the same origin |

## 3. Folder Structure (Current — Phase 6)
```text
Web3Task/
├── package.json            # Root scripts (dev, build, start)
├── .gitignore
├── README.md
├── NOTES.md                # Bugs hit & fixes log
├── PROJECT_GUIDE.md        # This guide
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── config.ts            # Environment variables & room limits
│       ├── types.ts             # Shared TypeScript interfaces
│       ├── validators.ts        # Room codes, username sanitization, YouTube IDs, role check
│       ├── PermissionService.ts # Central role -> action permission lookup table
│       ├── rateLimit.ts         # Per-socket 20 events/sec rate limiter
│       ├── Room.ts              # OOP room model (participants, roles, chat, requests, videoState)
│       ├── RoomManager.ts       # OOP registry managing active Room instances in a Map
│       ├── handlers/
│       │   ├── RoomHandler.ts     # Socket.IO room events (create/join/leave/disconnect)
│       │   ├── PlaybackHandler.ts # Socket.IO video events (enforces PermissionService)
│       │   ├── RoleHandler.ts     # Socket.IO role events (assign_role, remove_participant, transfer_host)
│       │   ├── RequestHandler.ts  # Socket.IO request/approve/reject events
│       │   └── ChatHandler.ts     # Socket.IO chat_message handler (max 500 chars)
│       └── index.ts             # Express + HTTP + Socket.IO server, auth middleware, /health
└── client/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts      # Dev server + proxy for /health and /socket.io
    ├── index.html
    └── src/
        ├── vite-env.d.ts   # Vite client type declarations (import.meta.env)
        ├── main.tsx
        ├── index.css
        ├── types.ts        # Frontend TypeScript interfaces matching server payloads
        ├── socket.ts       # Stable localStorage userId/username + singleton Socket.IO client
        ├── utils/
        │   └── youtube.ts  # parseYouTubeId() helper for pasting YouTube links
        ├── hooks/
        │   ├── useRoom.ts          # Room state, socket listeners, role actions, URL sync
        │   ├── useYouTubePlayer.ts # Loads YouTube IFrame API once and creates YT.Player
        │   └── useYouTubeSync.ts   # Applies sync_state, loop guard, seek poll, heartbeat, drift sync
        ├── components/
        │   ├── Landing.tsx         # Create Room & Join Room forms
        │   ├── RoomPage.tsx        # Room header, copy link, VideoPlayer, participant panel
        │   ├── VideoUrlInput.tsx   # Paste YouTube URL / ID form (disabled for Participants)
        │   ├── VideoPlayer.tsx     # 16:9 YouTube player + View-Only overlay + Play/Pause/Seek bar
        │   ├── ParticipantList.tsx # Live list of participants with role badges & Host RoleMenu
        │   ├── RoleMenu.tsx        # Make Mod / Make Viewer / Make Host / Remove buttons for Host
        │   ├── RequestsPanel.tsx   # Pending Requests (Approve/Reject) & My Requests tab
        │   ├── Chat.tsx            # Real-time room text chat (last 100 messages)
        │   └── Toasts.tsx          # Accessible toast notifications
        └── App.tsx         # Top-level view switcher (Landing vs RoomPage) & Toast container
```

## 4. Architecture Explanation
### Core Pipeline (Single Source of Truth)
1. Client sends an intent (e.g., `play`, `seek`, `change_video`).
2. Server identifies who sent it from server-side `socket.data` (never from client payload).
3. Server validates role permissions via `PermissionService`.
4. Server updates `Room` state and broadcasts `sync_state` to everyone in the room.
5. Every client's YouTube player updates to match the broadcast.

### Important Files & Responsibilities (Phase 1)
- `server/src/config.ts`: Reads `PORT`, `NODE_ENV`, `CLIENT_ORIGIN` and stores room limits (`maxParticipantsPerRoom: 50`, `maxRooms: 500`, `disconnectGraceMs: 15_000`).
- `server/src/types.ts`: Defines `Role`, `Participant`, `VideoState`, `RoomSnapshot`, `AckResponse`, and `SocketUserData` so server modules share one contract.
- `server/src/validators.ts`: Generates unambiguous 6-character room codes (`generateRoomCode()`), cleans usernames (`sanitizeUsername()`), and normalizes room codes (`normalizeRoomId()`).
- `server/src/Room.ts`: OOP entity holding `id`, `hostId`, `participants` (`Map<string, Participant>`), and `state` (`VideoState`). Handles joins/reconnects (`addOrReconnect`), disconnect flagging (`markDisconnected`), removal (`remove`), and deterministic Host promotion (`promoteNextHost`).
- `server/src/RoomManager.ts`: OOP service managing all active rooms in a `Map<string, Room>` (`create`, `get`, `delete`, `cleanupEmpty`, `count`).
- `server/src/handlers/RoomHandler.ts`: Binds Socket.IO events (`create_room`, `join_room`, `leave_room`, `disconnect`), enforces the 15-second disconnect grace timer, tracks `socket.data`, and broadcasts `user_joined`, `user_left`, `participants_updated`, and `host_changed`.
- `server/src/index.ts`: Creates HTTP + Express + Socket.IO server, validates `socket.handshake.auth.userId` in `io.use()`, exposes `GET /health` with `activeRooms`, and serves `client/dist` in production.
- `client/src/socket.ts`: Creates and persists a stable `userId` (`synctube_user_id` in `localStorage`) and exports one shared `socket` instance configured with `autoConnect: false`.
- `client/src/hooks/useRoom.ts`: Manages room UI state via `useReducer`, connects/emits `create_room` / `join_room` / `leave_room`, subscribes to room broadcasts, syncs browser URL to `/room/:roomId`, and auto-rejoins on transient reconnects.
- `client/src/components/Landing.tsx`, `RoomPage.tsx`, `ParticipantList.tsx`, `Toasts.tsx`: Accessible UI components for creating/joining rooms, copying invite links, viewing live participants/roles, and reading event notifications.
- `server/src/handlers/PlaybackHandler.ts` (Phase 2–3): Listens for `change_video`, `play`, `pause`, `seek`, and `host_heartbeat`, validates inputs, updates `Room` video state, and broadcasts `sync_state`.
- `client/src/hooks/useYouTubePlayer.ts` & `useYouTubeSync.ts` (Phase 2–3): Loads YouTube's IFrame API once, applies `sync_state` with the `isRemoteUpdate` loop guard, polls `getCurrentTime()` every 500ms to detect manual seeks, sends 5s Host heartbeats, corrects drift > 1s, and handles late-joiner timestamps.
- `client/src/components/VideoUrlInput.tsx` & `VideoPlayer.tsx` (Phase 2–4): Lets Host/Moderators paste any YouTube URL/ID and control playback, while showing a view-only overlay and disabled controls to regular Participants.
- `server/src/PermissionService.ts` (Phase 4): Holds the single role-to-action lookup table (`PermissionService.can(role, action)`).
- `server/src/handlers/RoleHandler.ts` (Phase 4): Handles `assign_role` and `remove_participant` (Host only), kicking removed sockets and broadcasting `role_assigned` / `participant_removed`.
- `client/src/components/RoleMenu.tsx` (Phase 4): Host-only action buttons per user (`Make Mod`, `Make Viewer`, `Remove`).
- `server/src/handlers/RequestHandler.ts` (Phase 5): Handles `request_action` (Participants only, 1 pending per user per type, 2-min expiry), `approve_request` (reuses `Room.play`/`pause`/`seek`/`changeVideo`), and `reject_request`.
- `client/src/components/RequestsPanel.tsx` (Phase 5): Sidebar tab showing incoming viewer requests with Approve/Reject for Host & Moderators, and pending request status for Participants.
- `server/src/rateLimit.ts` & `server/src/handlers/ChatHandler.ts` (Phase 6): Caps each socket to 20 events/sec (`RATE_LIMITED`) and handles `chat_message` (max 500 chars, last 100 stored).
- `client/src/components/Chat.tsx` (Phase 6): Room chat tab with auto-scroll, timestamped messages, and character limit.

### Execution Flow: Transfer Host & Chat (Phase 6)
1. **Transfer Host:** Host clicks **Make Host** in `RoleMenu.tsx` -> emits `transfer_host` -> `RoleHandler` verifies Host role and calls `room.transferHost()`, atomically switching the target to `'host'` and old Host to `'moderator'`, then emits `host_changed`.
2. **Room Chat:** Any member submits a message in `Chat.tsx` -> `ChatHandler` trims to 500 chars, saves in `Room.chat` (max 100 messages), and broadcasts `chat_message` to the room.

### Execution Flow: Request & Approval (Phase 5)
1. Participant clicks **Request Pause** (or submits **Suggest Video**) -> emits `request_action`.
2. `RequestHandler` validates inputs, adds an `ActionRequest` to `Room.pendingRequests`, returns it to the requester via `ack`, and emits `action_requested` ONLY to Host & Moderator sockets.
3. Host or Moderator clicks **Approve** -> `RequestHandler` checks `PermissionService.can(role, 'approve_request')`, resolves & executes the action through `Room.pause()`/`changeVideo()`, and broadcasts `sync_state` + `request_resolved`.

### Execution Flow: Role Enforcement & Assignment (Phase 4)
1. **Forged Event Blocked:** Even if a Participant runs `socket.emit('pause')` in the browser console, `PlaybackHandler` checks `PermissionService.can('participant', 'pause')` using the role saved on the server (`Room`), rejects it, and emits `error` (`FORBIDDEN`).
2. **Assign Role:** Host clicks **Make Mod** in `RoleMenu.tsx` -> emits `assign_role { userId, role: 'moderator' }` -> `RoleHandler` verifies Host permission, calls `room.setRole()`, and emits `role_assigned` -> UI unlocks controls for that user immediately.
3. **Remove Participant:** Host clicks **Remove** -> `RoleHandler` calls `room.banAndRemove()`, emits `you_were_removed` to the target, kicks their socket from the Socket.IO room, and emits `participant_removed` to the room.

### Execution Flow: Seek, Late Join & Drift Sync (Phase 3)
1. **Manual Seek:** When a user drags YouTube's timeline bar (or clicks `-10s`/`+10s`), the 500ms poll in `useYouTubeSync.ts` notices `|currentTime - expectedTime| > 1.5s` and emits `seek { time }`. `PlaybackHandler` updates `Room.seek(time)` and broadcasts `sync_state` so everyone jumps together.
2. **Late Joiner:** When Window C joins mid-video, `Room.getSyncState()` computes `currentTime + (Date.now() - updatedAt) / 1000`. Window C tracks `videoReceivedAt` while YouTube's iframe initializes, adds those elapsed load seconds + `0.15s` network allowance, and loads directly into the live position.
3. **Drift Correction:** Every 5 seconds the Host emits `host_heartbeat`. The server emits live `sync_state` to other viewers; viewers call `seekTo()` only if their difference exceeds `1.0s` (and skip while buffering).

### Execution Flow: Play / Pause & Change Video (Phase 2)
1. User A pastes a YouTube link in `VideoUrlInput.tsx` -> `parseYouTubeId()` extracts the 11-char ID -> emits `change_video`.
2. `PlaybackHandler` validates the ID again on the server, calls `room.changeVideo(videoId)`, and emits `sync_state` (`videoId`, `playState: 'paused'`, `currentTime: 0`) to the entire room.
3. Both User A and User B receive `sync_state` in `useRoom.ts` -> `useYouTubeSync.ts` sets `isRemoteUpdate.current = true` and cues the video inside both `YT.Player` instances.
4. When User A clicks Play, `onStateChange(1)` fires -> `isRemoteUpdate.current` is `false` -> client emits `play` -> server calls `room.play()` and broadcasts `sync_state` (`playState: 'playing'`).
5. User B's `useYouTubeSync` sees `sync_state`, sets `isRemoteUpdate.current = true` (for 600ms), calls `player.playVideo()`, and ignores YouTube's echo event so no infinite loop occurs.

### Execution Flow: `create_room` & `join_room`
1. Client loads `socket.ts` -> reads or generates `userId` in `localStorage` and attaches it to `socket.auth`.
2. User submits name in `Landing.tsx` -> calls `useRoom.createRoom(username)` -> connects socket if disconnected.
3. Server `io.use()` middleware checks `socket.handshake.auth.userId` (6–100 chars) and stores it on `socket.data.userId`.
4. Client emits `create_room` with `{ username }` and an acknowledgment callback.
5. `RoomHandler` calls `roomManager.create(userId, username, socket.id)` -> `Room` registers the creator with `role: 'host'` -> socket joins Socket.IO channel `room:<roomId>` -> server replies via `ack` with `{ ok: true, roomId, hostId, role, participants, state }`.
6. Client reducer stores the room snapshot, updates URL to `/room/<roomId>`, and renders `RoomPage.tsx`.
7. When Friend B joins with `<roomId>`, `RoomHandler` calls `room.addOrReconnect()`, adds Friend B (`role: 'participant'`), joins `room:<roomId>`, returns the snapshot to Friend B via `ack`, and broadcasts `user_joined` to Friend A.

## 5. In-Memory State Design (OOP Models)
Phase 1 stores state in RAM inside clean TypeScript OOP classes instead of an external database:
- **`RoomManager`**: `rooms: Map<string, Room>` keyed by 6-character uppercase `roomId` (e.g., `"FQBQMX"`).
- **`Room`**:
  - `id: string`, `hostId: string`, `createdAt: number`
  - `participants: Map<string, Participant>` keyed by `userId` (NOT `socket.id`, so refreshes preserve identity)
  - `state: VideoState` (`videoId`, `playState`, `currentTime`, `serverTime`)
  - **Host Promotion Rule**: On Host exit, `promoteNextHost()` picks the earliest-joined connected participant (or earliest-joined participant if all are briefly offline) by `joinedAt` ascending.

## 6. API & WebSocket Documentation (Phase 6)
### HTTP Endpoints
- `GET /health` → Returns `{ ok: true, service: "watch-party-server", env, activeRooms, timestamp }`

### Socket.IO Handshake & Room Events
- **Handshake Auth**: `auth: { userId: string }` (validated by `io.use()`; must be 6–100 characters).
- **Client → Server (with `ack` callback)**:
  - `create_room({ username })` → `{ ok: true, roomId, hostId, role, participants, state }`
  - `join_room({ roomId, username })` → `{ ok: true, roomId, hostId, role, participants, state }`
  - `leave_room({})` → `{ ok: true }`
- **Server → Room Broadcasts (Room Events)**:
  - `user_joined`: `{ userId, username, role, participants }`
  - `user_left`: `{ userId, username, participants }`
  - `participants_updated`: `{ participants }` (e.g., when someone reconnects or goes temporarily offline)
  - `host_changed`: `{ newHostId, participants }`

### Socket.IO Playback Events (Phase 2–3)
- **Client → Server (with `ack` callback)**:
  - `change_video({ videoId })` → Extracts/validates 11-char ID, resets time to `0`, pauses video, broadcasts `sync_state`.
  - `play({})` → Marks `videoState.playState = 'playing'`, broadcasts `sync_state`.
  - `pause({})` → Saves live time and marks `videoState.playState = 'paused'`, broadcasts `sync_state`.
  - `seek({ time })` → Validates `time >= 0`, saves new reference timestamp, broadcasts `sync_state`.
  - `host_heartbeat({ currentTime, playState })` → Host sends every 5s; server relays live `sync_state` to other viewers (`socket.to(roomId)`).
- **Server → Room Broadcasts**:
  - `sync_state`: `{ videoId, playState, currentTime, serverTime }`
  - `error`: `{ code, message }` (sent to the offending socket)

### Socket.IO Role Management Events (Phase 4 & 6)
- **Client → Server (Host only, with `ack`)**:
  - `assign_role({ userId, role })` → Sets `'moderator'` or `'participant'` (never `'host'`, cannot target self), broadcasts `role_assigned`.
  - `remove_participant({ userId })` → Bans `userId` from rejoining, kicks socket, emits `you_were_removed` to target and `participant_removed` to room.
  - `transfer_host({ userId })` → Atomically makes `userId` the new Host and demotes old Host to Moderator; broadcasts `host_changed`.
- **Server → Clients Broadcasts**:
  - `role_assigned`: `{ userId, username, role, participants }`
  - `participant_removed`: `{ userId, username, participants }`
  - `you_were_removed`: `{ roomId, message }` (sent directly to kicked user)

### Socket.IO Request & Approval Events (Phase 5)
- **Client → Server (with `ack`)**:
  - `request_action({ type, payload })` → Participant only; 1 pending per user per type; 2-min expiry.
  - `approve_request({ requestId })` → Host/Moderator only; executes action and broadcasts `sync_state` + `request_resolved`.
  - `reject_request({ requestId })` → Host/Moderator only; deletes request and emits `request_resolved`.
- **Server → Clients Broadcasts**:
  - `action_requested`: `ActionRequest` (sent only to Host & Moderators)
  - `request_resolved`: `{ requestId, status: 'approved' | 'rejected', type, fromUserId, fromUsername, resolvedByUsername }`

### Socket.IO Chat Events (Phase 6)
- **Client → Server**: `chat_message({ text })` → Trimmed, 1–500 chars, rate-limited at 20 events/sec.
- **Server → Room Broadcast**: `chat_message`: `{ id, userId, username, text, ts }`

## 7. How to Run the Project
```bash
npm install
npm run install:all
npm run dev
```
- Open `http://localhost:5173` (Frontend) and `http://localhost:3001/health` (Backend).

## 8. Common Errors & Solutions
- **`EADDRINUSE: address already in use :::3001`**: Another Node process is still running on port 3001. Stop the old terminal or kill that process.
- **`Cannot find module 'nanoid'` / ESM error**: Ensure `nanoid` v3 (`^3.3.8`) is installed in `server/` when compiling TypeScript to CommonJS.
