# Engineering Notes — Bugs Hit & Fixes

This file records real bugs, edge cases, and fixes encountered during development so every engineering trade-off can be explained clearly during interviews.

## Phase 0: Setup
- **Monorepo + Same-Origin Serving:** Configured `client/vite.config.ts` to proxy `/health` and `/socket.io` to `http://localhost:3001` in development, while `server/src/index.ts` serves `client/dist` directly when `NODE_ENV=production`. This eliminates cross-origin issues in production on a single Render Web Service.
- **Nanoid CommonJS compatibility:** Chose `nanoid@^3.3.8` in `server/` instead of v5 (ESM-only) so TypeScript compiles clean CommonJS modules without Node ESM import-extension friction.
