# PROJECT_GUIDE.md — SyncTube Quick Study Guide

Concise reference of how SyncTube is structured and how each flow works end-to-end.

## 1. Core Idea
- Server is the **single source of truth**.
- Before connecting over WebSocket, each tab requests a server-signed HMAC-SHA256 token (`POST /api/session` -> `userId.signature`) stored in `sessionStorage` (`socket.ts`). `io.use()` in `server/src/index.ts` verifies the signature and saves the trusted `userId` on `socket.data.userId` so no one can spoof another user's ID in `sessionStorage`.
- Handlers never trust `userId` or `role` from incoming event payloads—they look up `(room, participant)` from `socket.data`.

## 2. Project Structure
```text
Web3Task/
├── server/src/
│   ├── index.ts              # Express + Socket.IO setup, auth middleware, static client/dist
│   ├── config.ts             # Ports, limits (50 users/room, 15s grace, 2m request expiry, 20 req/s)
│   ├── sessionAuth.ts        # Creates and verifies HMAC-SHA256 signed userId tokens
│   ├── types.ts              # Shared TypeScript interfaces
│   ├── validators.ts         # Room codes, YouTube ID parsing, role/username/chat sanitization
│   ├── rateLimit.ts          # Per-socket 20 events/sec packet limiter
│   ├── PermissionService.ts  # Role -> action permission table (can(role, action))
│   ├── RoomManager.ts        # Map<roomId, Room> registry
│   ├── Room.ts               # Pure OOP room state & business rules (zero Socket.IO imports)
│   ├── handlers/
│   │   ├── RoomHandler.ts     # create_room, join_room, leave_room, 15s disconnect grace
│   │   ├── PlaybackHandler.ts # change_video, play, pause, seek, host_heartbeat
│   │   ├── RoleHandler.ts     # assign_role, remove_participant, transfer_host
│   │   ├── RequestHandler.ts  # request_action, approve_request, reject_request
│   │   └── ChatHandler.ts     # chat_message
│   └── tests/
│       ├── permission.test.ts
│       ├── room.test.ts
│       └── sessionAuth.test.ts
└── client/src/
    ├── App.tsx               # Switches Landing vs RoomPage + handles URL invite state
    ├── socket.ts             # Per-tab sessionStorage userId + singleton Socket.IO client
    ├── utils/youtube.ts      # Client-side YouTube URL -> 11-char ID parser
    ├── hooks/
    │   ├── useRoom.ts          # Reducer state + all Socket.IO event listeners/emitters
    │   ├── useYouTubePlayer.ts # Loads iframe_api script once and mounts YT.Player
    │   └── useYouTubeSync.ts   # Loop guard, 500ms seek poll, 5s heartbeat, 1s drift fix
    └── components/
        ├── Landing.tsx, RoomPage.tsx, VideoUrlInput.tsx, VideoPlayer.tsx
        ├── ParticipantList.tsx, RoleMenu.tsx, RequestsPanel.tsx, Chat.tsx, Toasts.tsx
```

## 3. Key Execution Flows

- **Create / Join Room:** `Landing` -> `useRoom.createRoom` / `joinRoom` -> `RoomHandler` creates/finds `Room`, joins Socket.IO channel `roomId`, returns snapshot (`participants`, `videoState`, `requests`, `chat`) via `ack`, and broadcasts `user_joined`.
- **Playback & Seek Sync:** Controller plays/pauses/seeks -> `PlaybackHandler` checks `PermissionService.can(role, action)` -> calls `Room.play()` / `pause()` / `seek()` / `changeVideo()` -> broadcasts `sync_state` -> `useYouTubeSync` applies it with `isRemoteUpdate` so it doesn't bounce back.
- **Role Enforcement:** UI hides/blocks controls with a transparent overlay for Viewers, while the server enforces `PermissionService.can()` on every handler so forged console events return `{ code: 'FORBIDDEN' }`.
- **Request & Approval:** Viewer emits `request_action` -> `RequestHandler` stores it (1 per user/type, 2-min expiry) and sends `action_requested` only to Host & Moderators -> Host/Mod emits `approve_request` -> reuses `Room.play()`/`pause()`/`seek()`/`changeVideo()`, then emits `sync_state` + `request_resolved`.
- **Disconnect & Host Transfer:** Tab close starts a `15_000ms` grace timer (user stays in room as `connected: false` so `F5` refreshes keep Host/Mod role). Explicit `leave_room` or grace timeout removes user and runs `Room.promoteNextHost()` (oldest connected Mod, else oldest Participant). `transfer_host` swaps target to Host and old Host to Moderator in one atomic step.

## 4. Running & Testing
```bash
npm run dev     # Start dev client (:5173) + server (:3001)
npm test        # Build server + run Room & PermissionService unit tests
npm run build   # Production build for client and server
```
