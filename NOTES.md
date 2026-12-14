# Dev Notes

Bugs and decisions I ran into while building SyncTube, and how I sorted them out. Mostly written so I remember why things are the way they are.

## Setup and build

**Vite complained about `import.meta.env`.**
The client build failed on `import.meta.env.VITE_SERVER_URL` with a TypeScript error. TypeScript didn't know what Vite's env object looked like. Adding `client/src/vite-env.d.ts` with `/// <reference types="vite/client" />` fixed it.

**nanoid v5 broke the server build.**
The server compiles to CommonJS, and nanoid v5 is ESM only, so it crashed on import. I pinned `nanoid@^3.3.8`, which works with CommonJS.

**Render builds were skipping dev dependencies.**
With `NODE_ENV=production`, `npm install` skipped `typescript`, `vite` and `@types/react`, so the build failed. I added `--include=dev` to the `install:all` script.

**Leftover local dependencies.**
My `package.json` files still had `file:` dependencies pointing to my old devboard project. They'd never resolve on Render, so I removed them.

## Identity and security

**Two tabs were treated as one user.**
I first stored `userId` in `localStorage`, so two tabs in the same browser shared an ID. Tab 2 just overwrote Tab 1 instead of joining as a second person, which made testing roles impossible. I moved `userId` and username to `sessionStorage`. Each tab is now its own user, and a refresh (F5) still keeps the identity.

**Anyone could copy the Host's ID.**
The participant list sends every `userId` to everyone in the room, so someone could copy the Host's ID into their own storage and be treated as the Host. I added `POST /api/session` (`server/src/sessionAuth.ts`), which hands out a signed token (`userId.signature`, HMAC-SHA256). The `io.use()` middleware verifies it with `timingSafeEqual` before the socket connects. Now knowing someone's ID isn't enough.
