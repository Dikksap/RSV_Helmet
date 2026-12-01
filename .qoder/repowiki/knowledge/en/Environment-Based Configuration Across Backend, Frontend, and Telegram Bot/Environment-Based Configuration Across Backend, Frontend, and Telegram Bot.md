---
kind: configuration_system
name: Environment-Based Configuration Across Backend, Frontend, and Telegram Bot
category: configuration_system
scope:
    - '**'
source_files:
    - backend/.env.example
    - backend/.env
    - frontend/.env.example
    - frontend/.env.production
    - frontend/.env.electron
    - telegram_bot/.env
    - backend/src/app.ts
    - backend/prisma.config.ts
    - backend/src/lib/prisma.ts
    - backend/src/lib/redis.ts
    - backend/src/lib/firebase.ts
    - backend/src/lib/jwt.ts
    - backend/src/lib/mekari.ts
    - backend/src/lib/imageStorage.ts
    - backend/Dockerfile.production
    - telegram_bot/src/bot.ts
---

## Approach

The repository uses a flat `.env`-based configuration system with no dedicated config loader library. Each Node.js/TypeScript process reads `process.env` directly after calling `dotenv.config()` (or `import "dotenv/config"`). The frontend uses Vite's `import.meta.env.VITE_*` variables, which are baked into the bundle at build time.

There is no centralized configuration schema, validation layer, or feature-flag framework — each module that needs a setting reads it from `process.env` and supplies its own defaults.

## Key Files

- `backend/.env`, `backend/.env.example` — backend environment variables (DB, Redis, JWT, MEKARI, Firebase).
- `frontend/.env`, `frontend/.env.production`, `frontend/.env.electron`, `frontend/.env.example` — Vite client-side variables (`VITE_API_URL`, `VITE_WS_URL`, `VITE_FIREBASE_*`).
- `telegram_bot/.env` — bot token, API URL, OpenRouter key.
- `backend/src/app.ts` — calls `dotenv.config()` before any route registration; this is the single place where dotenv is invoked for the Express app.
- `backend/prisma.config.ts` — Prisma v7 config using `prisma/config` `defineConfig` + `env("DATABASE_URL")`.
- `backend/src/lib/prisma.ts` — MariaDB adapter wired from individual `DB_HOST`/`DB_PORT`/`DB_USER`/`DB_PASSWORD`/`DB_NAME` env vars.
- `backend/src/lib/redis.ts` — ioredis client from `REDIS_URL`.
- `backend/src/lib/firebase.ts` — service account loaded from either `FIREBASE_SERVICE_ACCOUNT_JSON` (inline JSON) or `FIREBASE_SERVICE_ACCOUNT_PATH` (file path), with cross-check against `FIREBASE_PROJECT_ID`.
- `backend/Dockerfile.production` — runtime entrypoint runs `npx prisma migrate deploy && node dist/api/index.js`; sets `NODE_ENV=production`, `TZ=Asia/Jakarta`, exposes port 8000.
- `docker-compose.yml` (root) / `backend/docker-compose.yml` / `frontend/docker-compose.yml` — compose files that wire env vars to containers.

## Architecture and Conventions

### Backend (Express + Prisma)

1. **dotenv loading**: `backend/src/app.ts` calls `dotenv.config()` at module load time. Individual lib modules also call `import "dotenv/config"` so they can be imported independently (e.g., in tests or scripts).
2. **Database connection**: Two parallel paths exist:
   - `prisma.config.ts` uses Prisma v7's typed `env("DATABASE_URL")` for CLI operations (`prisma generate`, `prisma migrate`).
   - `src/lib/prisma.ts` constructs a `PrismaMariaDb` adapter from the five granular `DB_*` env vars (`host`, `port`, `user`, `password`, `database`) and instantiates `PrismaClient` with `connectionLimit: 5`. This means the runtime Prisma client does NOT use `DATABASE_URL` — it uses the split fields.
3. **Redis**: A singleton `ioredis` instance created from `REDIS_URL` with `lazyConnect: true` and `maxRetriesPerRequest: 3`. Connection errors are logged via `redis.on("error", ...)`.
4. **Firebase Admin SDK**: `backend/src/lib/firebase.ts` implements a two-source fallback: if `FIREBASE_SERVICE_ACCOUNT_JSON` is set, parse it inline; otherwise read the file at `FIREBASE_SERVICE_ACCOUNT_PATH`. It validates required fields (`project_id`, `client_email`, `private_key`) and throws `FirebaseConfigError` on misconfiguration. If `FIREBASE_PROJECT_ID` is provided, it must match the project ID inside the service account JSON.
5. **JWT**: `backend/src/lib/jwt.ts` reads `JWT_SECRET` and `JWT_EXPIRES_IN` with empty-string default for secret.
6. **Mekari integration**: `backend/src/lib/mekari.ts` reads `MEKARI_BASE_URL`, `MEKARI_CLIENT_ID`, `MEKARI_CLIENT_SECRET`; `isMekariEnabled()` returns false unless both client id and secret are present.
7. **Feature flag**: `backend/src/model/produksiHarian/produksiHarian.ts` checks `process.env.PRODUKSI_HARIAN_POSTING !== "true"` to gate posting behavior.
8. **Uploads directory**: `backend/src/lib/imageStorage.ts` resolves uploads from `process.env.UPLOADS_DIR ?? "uploads"`.
9. **Timezone**: `TZ=Asia/Jakarta` is set in `.env` and also in `Dockerfile.production`.

### Frontend (React + Vite)

- All API clients under `frontend/src/api/*.ts` read `import.meta.env.VITE_API_URL` (defaulting to `http://127.0.0.1:8000/api`) and `import.meta.env.VITE_WS_URL` for WebSocket endpoints.
- Firebase Web SDK keys (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, etc.) are public values exposed to the browser; the `.env.example` comments explicitly note these are not secrets and should be restricted via Authorized Domains.
- `ELECTRON_START_URL` supports Electron dev server startup.
- Separate `.env.production` and `.env.electron` allow per-target overrides.

### Telegram Bot

- `telegram_bot/src/bot.ts` requires `TELEGRAM_BOT_TOKEN` at startup and throws `Error("TELEGRAM_BOT_TOKEN belum diset")` if missing — one of the few places that enforces a required env var.
- Reads `API_URL` (points at the backend), `OPENROUTER_API_KEY`, and `TELEGRAM_CHAT_ID`.

### Secrets Management

- No vault or encrypted secret store is used. Secrets live in plain `.env` files and in `secrets/rsv-helemet-firebase-adminsdk-fbsvc-cedbd760cc.json` at the repo root.
- The `.env.example` for Firebase documents the intended Docker pattern: mount the service-account JSON as a read-only volume and point `FIREBASE_SERVICE_ACCOUNT_PATH` at it, with an alternative `FIREBASE_SERVICE_ACCOUNT_JSON` for platforms that cannot mount files.
- `.gitignore` excludes `.env` files (per-module) and the `secrets/` directory.

## Conventions and Constraints

- **Every process loads dotenv itself** — there is no shared bootstrap module that centralizes `dotenv.config()`. Each top-level script (`backend/src/app.ts`, `telegram_bot/src/bot.ts`, `backend/src/lib/*.ts`) imports `dotenv/config`.
- **Backend env vars are read directly from `process.env`** — no config object, no schema validation, no type-safe accessor helper.
- **Frontend env vars must be prefixed with `VITE_`** to be accessible via `import.meta.env`.
- **Database credentials are split into five `DB_*` variables** for the runtime Prisma client, while `DATABASE_URL` is used only by Prisma CLI via `prisma.config.ts`.
- **Firebase service account is dual-sourced**: inline JSON via `FIREBASE_SERVICE_ACCOUNT_JSON` or file path via `FIREBASE_SERVICE_ACCOUNT_PATH`; the former takes precedence when both are set.
- **Required env vars are enforced at startup** only in a few places: `telegram_bot/src/bot.ts` throws if `TELEGRAM_BOT_TOKEN` is missing; `backend/src/lib/firebase.ts` throws `FirebaseConfigError` if service account fields are missing or mismatched.
- **Runtime defaults are embedded in code** rather than declared centrally (e.g., Redis `redis://localhost:6379`, DB defaults `localhost:3306/root/express_api`, JWT expiry `8h`, upload dir `uploads`).
- **Production container** (`Dockerfile.production`) sets `NODE_ENV=production`, `TZ=Asia/Jakarta`, runs `npx prisma migrate deploy` before starting the app, and healthchecks the `/` endpoint.