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

## 3. Folder Structure (Current — Phase 0)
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
│       ├── config.ts       # Environment variables (PORT, NODE_ENV, CLIENT_ORIGIN)
│       └── index.ts        # Express server + /health + static client/dist serving
└── client/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts      # Dev server + proxy for /health and /socket.io
    ├── index.html
    └── src/
        ├── main.tsx
        ├── index.css
        └── App.tsx         # Phase 0 health-check shell
```

## 4. Architecture Explanation
### Core Pipeline (Single Source of Truth)
1. Client sends an intent (e.g., `play`, `seek`, `change_video`).
2. Server identifies who sent it from server-side `socket.data` (never from client payload).
3. Server validates role permissions via `PermissionService`.
4. Server updates `Room` state and broadcasts `sync_state` to everyone in the room.
5. Every client's YouTube player updates to match the broadcast.

### Important Files & Responsibilities (Phase 0)
- `server/src/config.ts`: Reads `PORT`, `NODE_ENV`, and `CLIENT_ORIGIN` via `dotenv`.
- `server/src/index.ts`: Creates the HTTP + Express app, enables CORS for dev, exposes `GET /health`, and serves `client/dist` in production.
- `client/vite.config.ts`: Proxies `/health` and `/socket.io` from `:5173` to `:3001` in dev so frontend code can use relative URLs.
- `client/src/App.tsx`: Verifies the frontend can talk to `/health` on the backend.

## 5. Database Design
_(Phase 0 uses in-memory state; Room / Participant / VideoState OOP models will be added in Phase 1.)_

## 6. API & WebSocket Documentation
### HTTP Endpoints
- `GET /health` → Returns `{ ok: true, service: "watch-party-server", env, timestamp }`

_(WebSocket events will be added starting in Phase 1.)_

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
