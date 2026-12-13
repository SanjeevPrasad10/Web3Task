# Engineering Notes — Bugs & Fixes

Real issues encountered while building SyncTube and how each one was fixed.

- **Vite `ImportMeta.env` TypeScript error:** Client build failed on `import.meta.env.VITE_SERVER_URL`. Fixed by adding `client/src/vite-env.d.ts` with `/// <reference types="vite/client" />`.
- **Two tabs overwriting the Host (`localStorage` vs `sessionStorage`):** Using `localStorage` for `userId` caused two tabs in the same browser to share one `userId`, so Tab 2 overwrote Tab 1's username instead of joining as a second participant. Moved `userId` and `username` to `sessionStorage` so each tab is a separate user while still surviving `F5` refreshes.
- **Scrubber drag snapping back to old timestamp:** Dragging YouTube's timeline fired `PAUSED` and `BUFFERING` before the 500ms seek poll detected the jump, sending `pause` at the old server timestamp and snapping the player back. Fixed by checking timestamp jumps on state changes + adding a `350ms` debounce before emitting `pause`.
- **Stuck invite banner after leaving a room:** `window.history.pushState('/')` does not fire `popstate`, so `App.tsx` kept the old invite code in state and hid the "Create Watch Room" button. Fixed by re-reading the path when `roomId` becomes `null` and adding a "Create new room instead" button on `Landing`.
- **Infinite play/pause loop:** Programmatic `player.playVideo()` / `pauseVideo()` triggers YouTube's `onStateChange`. Guarded player calls with an `isRemoteUpdate` ref flag (`500ms`) whenever the client instructs the player to change.
- **Client clock skew on late join:** Subtracting `Date.now() - serverTime` breaks if a user's system clock is off. Recorded `videoReceivedAt = Date.now()` locally when `sync_state` arrives so late joiners only compensate for iframe startup time on their own clock.
- **Role change reloading the video:** Recreating `YT.Player` when promoting a Viewer to Moderator would interrupt playback. Kept the iframe mounted and toggled a transparent `z-10` overlay above it instead.
- **Nanoid v5 ESM issue in CommonJS server:** Used `nanoid@^3.3.8` so `tsc` compiles cleanly to CommonJS without ESM loader errors.
- **Deployment prep (`package.json` cleanup):** Removed stray local `devboard` `file:` dependencies from root, server, and client `package.json` files so Render builds cleanly in a clean container.
- **Preventing `sessionStorage` Host impersonation:** Because `participants` lists expose `userId`, trusting a raw client `auth.userId` would let someone edit `sessionStorage` to copy the Host's `userId`. Added `POST /api/session` (`server/src/sessionAuth.ts`) to issue HMAC-SHA256 signed tokens (`userId.signature`) verified with `timingSafeEqual` in `io.use()` before any socket connects.
