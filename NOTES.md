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

## Phase 2: Player & Play/Pause Sync
- **Preventing Infinite Event Loops (`isRemoteUpdate` guard):** Calling `player.playVideo()` or `player.pauseVideo()` in code causes the YouTube IFrame player to fire `onStateChange`. Without a guard flag (`isRemoteUpdate.current = true` for `600ms`), Client B would emit `play`/`pause` back to the server in an infinite ping-pong loop.
- **Keeping the Player Container Always Visible in DOM:** Avoided toggling `display: none` (`hidden`) on the YouTube player mount `<div>` before a video loads; instead, the empty-state message sits as an overlay (`absolute inset-0 z-10`) over the player container so YouTube's `YT.Player` initializes cleanly with full 16:9 dimensions.
- **Cue vs Load on `change_video`:** When `playState` is `'paused'`, the client calls `player.cueVideoById()` so the video thumbnail appears ready without fighting browser autoplay restrictions; when `'playing'`, it calls `player.loadVideoById()`.

## Phase 3: Seek, Late Joiner & Drift Correction
- **Detecting Manual YouTube Seeks (`500ms` polling):** Because YouTube's IFrame API has no native `onSeek` event, `useYouTubeSync.ts` polls `player.getCurrentTime()` every `500ms`, calculates expected playback time (`lastTime + elapsedSeconds` while playing), and emits `seek` whenever the difference exceeds `1.5s`.
- **Avoiding Clock Skew on Late Join:** Instead of subtracting client `Date.now() - serverTime` (which breaks if a user's laptop clock is wrong), `useRoom.ts` records `videoReceivedAt = Date.now()` locally when `sync_state` arrives. That lets late joiners add only the local wait time while the YouTube iframe loads.
- **Heartbeat & 1-Second Drift Tolerance:** The Host sends `host_heartbeat` every `5s`. The server broadcasts live `sync_state` to other viewers (`socket.to(roomId)`), and viewers only call `seekTo()` if drift is `> 1.0s` (ignoring small network jitter and buffering pauses so video never stutters).
- **Autoplay Blocked Helper:** If a late joiner's browser blocks unmuted autoplay on entering an active room, `VideoPlayer` shows a `"Join Playback in Sync"` button so one click grants browser permission and jumps straight to the live second.

## Phase 4: Roles & Server Permission Enforcement
- **Never Trust Client UI Alone:** Disabled buttons and a transparent `z-10` overlay over the YouTube iframe stop accidental clicks by Participants, while every Socket.IO handler (`PlaybackHandler`, `RoleHandler`) checks `PermissionService.can(participant.role, action)` on the server using `socket.data` so forged console events are rejected with `error` (`FORBIDDEN`).
- **Keeping Iframe Mounted on Role Change:** Instead of destroying and recreating `YT.Player` when a Participant is promoted to Moderator (which would reload the video), we toggle a transparent click-blocker overlay over the player so promotion unlocks controls with zero playback interruption.
- **Clearing Grace Timers on Kick (`remove_participant`):** Added `RoomHandler.clearTimerForUser()` when the Host removes someone so an old disconnect timer can never interfere after removal, and added the removed `userId` to `bannedUserIds`.

## Phase 5: Request & Approval Flow
- **Single Path for Playback Mutations:** Approved requests inside `RequestHandler.executeApprovedAction()` call the exact same `Room.play()`, `Room.pause()`, `Room.seek()`, and `Room.changeVideo()` methods as direct Host controls so video state only mutates in one place.
- **Anti-Spam & Auto-Cleanup:** Limited requests to 1 active pending request per `(userId, type)`, expired stale requests after `120_000ms` (2 minutes), and deleted pending requests automatically if the requester leaves or is removed.
- **Targeted `action_requested` Delivery:** The server sends `action_requested` only to connected Host and Moderator sockets (never to other regular Participants), while the requester tracks their own requests via the `ack` response.

## Phase 6: Transfer Host, Room Chat, Rate Limit & Warm Theme
- **Atomic Host Transfer:** `Room.transferHost(targetUserId)` swaps the target to `'host'`, sets `room.hostId`, and demotes the old Host to `'moderator'` in one synchronous step before broadcasting `host_changed`.
- **Chat Cap & Safe Rendering:** `Room.addChatMessage()` trims messages to `500` characters and caps `room.chat` at `100` messages (evicting oldest entries via `shift()`). React renders chat text directly without `dangerouslySetInnerHTML`.
- **Silent Packet Drop Rate Limiter:** `attachSocketRateLimiter()` intercepts incoming packets via `socket.use()`, limits each socket to `20` events per `1000ms`, emits `error` (`RATE_LIMITED`) + `ack({ ok: false })`, and drops excess packets cleanly without disconnecting the user.
- **Deep Midnight Indigo + Violet/Coral Theme:** Updated all UI components to a low-glare streaming lounge palette (`#0B0D17` night indigo background, `#141829` surface cards, `#232942` subtle borders, `#F3F4F8` primary text, `#7C5CFF` soft violet primary actions, and `#FF6B6B` coral live/alert indicators).
