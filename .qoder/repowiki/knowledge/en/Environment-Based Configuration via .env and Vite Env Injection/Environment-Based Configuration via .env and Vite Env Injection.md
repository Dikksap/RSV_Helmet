---
kind: configuration_system
name: Environment-Based Configuration via .env and Vite Env Injection
category: configuration_system
scope:
    - '**'
source_files:
    - backend/.env.example
    - backend/src/app.ts
    - backend/prisma.config.ts
    - backend/src/lib/jwt.ts
    - backend/src/lib/redis.ts
    - backend/src/lib/firebase.ts
    - backend/src/lib/mekari.ts
    - backend/src/lib/imageStorage.ts
    - frontend/.env.example
    - frontend/vite.config.ts
    - frontend/src/lib/firebase.ts
---

## Overview

The RSV Helmet Operator Platform uses a plain `.env`-based configuration system with no dedicated config library. Each runtime process reads its own `process.env` (backend) or `import.meta.env` (frontend), loaded by the framework/tooling that boots it.

## Backend (Node/Express)

**Loading mechanism.** `backend/src/app.ts` calls `dotenv.config()` at startup, which populates `process.env` from `.env` in the working directory. Every other module then reads values directly from `process.env` — there is no central config object or validation layer.

**Key environment variables** (documented in `backend/.env.example`):

| Variable | Used by | Notes |
|---|---|---|
| `NODE_ENV`, `PORT` | App bootstrap | Default port `8000` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Prisma / database clients | Legacy fields; `DATABASE_URL` is the canonical connection string (`mysql://USER:PASSWORD@HOST:PORT/DATABASE`) |
| `DATABASE_URL` | `prisma.config.ts` | Loaded via `prisma/config`'s `env("DATABASE_URL")` |
| `REDIS_URL` | `backend/src/lib/redis.ts` | Defaults to `redis://localhost:6379` when absent |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | `backend/src/lib/jwt.ts` | Secret defaults to empty string if missing; expiry defaults to `"8h"` |
| `TZ` | Timezone handling | Default `Asia/Jakarta` |
| `MEKARI_BASE_URL`, `MEKARI_CLIENT_ID`, `MEKARI_CLIENT_SECRET` | `backend/src/lib/mekari.ts` | HMAC-SHA256 signing for Mekari Jurnal integration; `mekariConfigured()` returns false when credentials are missing |
| `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_PATH`, `FIREBASE_SERVICE_ACCOUNT_JSON` | `backend/src/lib/firebase.ts` | Service account JSON can be supplied inline or via file path; project ID must match the service account's `project_id` |
| `UPLOADS_DIR` | `backend/src/lib/imageStorage.ts` | Defaults to `uploads` relative to CWD |

**Prisma config.** `backend/prisma.config.ts` imports `dotenv/config` and uses `prisma/config`'s `defineConfig` + `env("DATABASE_URL")` to resolve the datasource URL.

**Secret handling conventions.**
- Firebase service account JSON is never committed; `backend/.env.example` documents mounting the file read-only into the container and pointing `FIREBASE_SERVICE_ACCOUNT_PATH` at it, with an inline `FIREBASE_SERVICE_ACCOUNT_JSON` fallback for serverless platforms.
- A top-level `secrets/rsv-helemet-firebase-adminsdk-fbsvc-cedbd760cc.json` exists but is excluded from version control via `.gitignore`; the repo also ships a copy under `secrets/` for local use.
- `MEKARI_CLIENT_SECRET` is documented as "never goes to the browser; all via backend".

**Validation.** There is no schema validator. Failures surface as thrown errors:
- `FirebaseConfigError` / `FirebaseTokenError` in `backend/src/lib/firebase.ts` (with explicit error-code sets for config vs token failures).
- `InvalidImageError` in `backend/src/lib/imageStorage.ts`.
- `MEKARI_NO_CRED` / `MEKARI_UPSTREAM` codes attached to errors in `backend/src/lib/mekari.ts`.

## Frontend (React/Vite)

**Loading mechanism.** Vite injects any `VITE_*` prefixed variable into `import.meta.env` at build time. The frontend has multiple env files: `.env`, `.env.electron`, `.env.production`, plus `.env.example`. `vite.config.ts` switches behavior by `mode` (`electron`, `mobile`, default) — e.g., `base` becomes `./` for Electron, and `basicSsl` is enabled only in `mobile` mode.

**Key environment variables** (documented in `frontend/.env.example`):

| Variable | Used by | Notes |
|---|---|---|
| `VITE_API_URL` | Every `frontend/src/api/*.ts` | Defaults to `http://127.0.0.1:8000/api` |
| `VITE_WS_URL` | `frontend/src/lib/LiveSocketContext.tsx` | Defaults to `ws://localhost:8000` |
| `VITE_FIREBASE_*` (6 keys) | `frontend/src/lib/firebase.ts` | Public values; `isFirebaseWebConfigComplete()` requires `apiKey`, `authDomain`, `projectId`, `appId` |
| `MEKARI_*` | Frontend API layer | Client-side IDs only |
| `ELECTRON_START_URL` | Electron entry | Dev server address |

**Frontend config pattern.** `frontend/src/lib/firebase.ts` defines `readFirebaseWebConfig(import.meta.env)` which trims each value and exposes `isFirebaseWebConfigComplete()`. Callers gate Google Sign-In on this check and throw `FirebaseNotConfiguredError` when incomplete. Error messages are mapped through `getGoogleAuthErrorMessage()` so raw Firebase codes never reach users.

**Build-time vs runtime split.** Only `VITE_`-prefixed vars are baked into the frontend bundle; secrets like `MEKARI_CLIENT_SECRET` are intentionally not exposed to the browser (the comment in `.env.example` states they should be restricted via Authorized Domains instead).

## Conventions Observed

- **No shared config module.** Each subsystem reads `process.env` / `import.meta.env` directly where it needs it.
- **`.env.example` mirrors production env shape** for both `backend` and `frontend`, serving as the single source of truth for required variables.
- **Defaults are provided inline** in code rather than enforced centrally (e.g., `JWT_EXPIRES_IN || "8h"`, `REDIS_URL || "redis://localhost:6379"`, `VITE_API_URL ?? "http://127.0.0.1:8000/api"`).
- **Feature toggles are implicit:** optional integrations (Mekari, Firebase) are detected at runtime via presence checks (`mekariConfigured()`, `isFirebaseConfigured`) rather than explicit flags.
- **Caching of resolved config:** Firebase Admin app and Auth instances are cached in module scope (`cachedConfig`, `cachedAuth`) to avoid re-initialization across requests.
- **Docker/container awareness:** `backend/.env.example` documents mounting the service-account file read-only and using `FIREBASE_SERVICE_ACCOUNT_PATH`; `docker-compose.yml` and `Dockerfile`/`Dockerfile.production` carry the deployment wiring.