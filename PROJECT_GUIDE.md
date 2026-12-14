# SyncTube: Project Guide

My quick reference for how SyncTube is built and how each flow works from start to finish. Written so I can re-read it before an interview.

## 1. The core idea

**The server decides everything.** Clients only send requests; the server checks them, updates the room, and tells everyone the result.

Identity works like this:

1. Before a tab opens a socket, it calls `POST /api/session`.
2. The server replies with a signed token (`userId.signature`, HMAC-SHA256). The tab keeps it in `sessionStorage` (`socket.ts`).
3. The `io.use()` middleware in `server/src/index.ts` verifies the signature and saves the trusted ID on `socket.data.userId`.

Because of the signature, nobody can copy another user's ID into their own storage and pretend to be them.

Handlers never trust a `userId` or role sent in an event payload. They take the user from `socket.data`, look up the room and participant on the server, and read the role from there.

## 2. Project structure

~~~
Web3Task/
├── server/src/
│   ├── index.ts              Express + Socket.IO setup, auth middleware, serves client/dist
│   ├── config.ts             Port and limits (50 users/room, 15s grace, 2 min request expiry, 20 events/s)
│   ├── sessionAuth.ts        Creates and verifies the signed userId tokens
│   ├── types.ts              Shared TypeScript types
│   ├── validators.ts         Room codes, YouTube ID parsing, cleaning usernames, roles and chat text
│   ├── rateLimit.ts          Limits each socket to 20 events per second
│   ├── PermissionService.ts  Table of which role can do which action: can(role, action)
│   ├── RoomManager.ts        Keeps all rooms in a
