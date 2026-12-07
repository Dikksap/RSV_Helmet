---
kind: configuration_system
name: Environment-Based Configuration via dotenv and Per-Module Env Readers
category: configuration_system
scope:
    - '**'
source_files:
    - backend/.env.example
    - frontend/.env.example
    - backend/src/app.ts
    - backend/prisma.config.ts
    - backend/src/lib/jwt.ts
    - backend/src/lib/redis.ts
    - backend/src/lib/mekari.ts
    - backend/src/lib/firebase.ts
    - backend/src/lib/imageStorage.ts
    - backend/docker-compose.yml
    - backend/Dockerfile.production
    - frontend/vite.config.ts
---

## Overview

The RSV Helmet Production & Inventory Management System uses a flat, environment-variable-driven configuration approach. There is no centralized config loader or typed config object; each module reads `process.env` directly at import time (or on first call), with `.env` files loaded by `dotenv` at the entry points.

## Key Files

- `backend/.env.example` — canonical list of backend env vars (`NODE_ENV`, `PORT`, `DB_*`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `TZ`, `MEKARI_*`, `FIREBASE_*`).
- `frontend/.env.example` — frontend build-time vars prefixed with `VITE_` plus `ELECTRON_START_URL`.
- `backend/src/app.ts` — calls `dotenv.config()` before anything else, then mounts routers.
- `backend/prisma.config.ts` — imports `dotenv/config` and uses Prisma's `defineConfig` + `env("DATABASE_URL")` to read the connection string for migrations/seed.
- `backend/src/lib/jwt.ts` — reads `JWT_SECRET` / `JWT_EXPIRES_IN` from `process.env`.
- `backend/src/lib/redis.ts` — reads `REDIS_URL` from `process.env` (with `redis://localhost:6379` fallback).
- `backend/src/lib/mekari.ts` — reads `MEKARI_BASE_URL`, `MEKARI_CLIENT_ID`, `MEKARI_CLIENT_SECRET`; exposes `mekariConfigured()` boolean guard.
- `backend/src/lib/firebase.ts` — reads `FIREBASE_SERVICE_ACCOUNT_PATH` or `FIREBASE_SERVICE_ACCOUNT_JSON` (inline JSON) plus `FIREBASE_PROJECT_ID`; validates that the project IDs match and throws `FirebaseConfigError` if missing/invalid.
- `backend/src/lib/imageStorage.ts` — reads `UPLOADS_DIR` (default `uploads`) and hardcodes `MAX_UPLOAD_BYTES = 5MB`, `MAX_IMAGE_PIXELS = 25,000,000`.
- `backend/docker-compose.yml` — declares all runtime env vars for dev (MariaDB, Redis, JWT, Firebase path mounted read-only from `../secrets`).
- `backend/Dockerfile.production` — sets `NODE_ENV=production`, `TZ=Asia/Jakarta`, runs `prisma migrate deploy` then `node dist/api/index.js`; healthcheck hits `/` on `$PORT`.
- `frontend/vite.config.ts` — Vite config; mode-aware `base` (`./` for electron, `/` otherwise); build output `dist/app`.

## Architecture and Conventions

1. **Single source of truth per module.** Each subsystem owns its own env var names:
   - Database: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DATABASE_URL`.
   - Cache: `REDIS_URL`.
   - Auth: `JWT_SECRET`, `JWT_EXPIRES_IN`.
   - Timezone: `TZ=Asia/Jakarta` (also set in MariaDB via `--default-time-zone=+07:00`).
   - External integrations: `MEKARI_*` and `FIREBASE_*`.
   - Storage: `UPLOADS_DIR`.

2. **`.env` loading is explicit per process.** `backend/src/app.ts` calls `dotenv.config()` at startup. `backend/src/lib/redis.ts` and `backend/prisma.config.ts` each `import "dotenv/config"` so they can be used independently of the app bootstrap.

3. **No typed config registry.** Values are consumed as raw strings from `process.env` inside each lib file. Defaults are provided inline (e.g., `REDIS_URL || "redis://localhost:6379"`, `UPLOADS_DIR ?? "uploads"`, `JWT_EXPIRES_IN || "8h"`).

4. **Secrets are injected, not committed.** The comment in `backend/.env.example` states the service account JSON must not be committed; Docker Compose bind-mounts `../secrets:/app/secrets:ro` and points `FIREBASE_SERVICE_ACCOUNT_PATH` there. `FIREBASE_SERVICE_ACCOUNT_JSON` is an alternative for platforms without file mounts.

5. **Feature toggles via env booleans.** `mekariConfigured()` returns `Boolean(MEKARI_CLIENT_ID && MEKARI_CLIENT_SECRET)` so callers can gate Mekari integration. `DISABLE_ERD="true"` disables ERD generation in containers.

6. **Frontend build-time vs runtime separation.** Frontend vars are prefixed `VITE_` (Vite convention) and baked into the bundle at build time (`VITE_API_URL=/api`, `VITE_WS_URL=/ws`, `VITE_FIREBASE_*`). `ELECTRON_START_URL` controls Electron dev server URL. Backend secrets never reach the browser.

7. **Prisma config is separate from runtime.** `prisma.config.ts` is a dedicated Prisma config file using `defineConfig` + `env("DATABASE_URL")`, distinct from the runtime `src/lib/prisma.ts` client.

## Conventions and Constraints

- **Env var naming**: Backend vars are uppercase with underscores (`DB_HOST`, `REDIS_URL`, `JWT_SECRET`, `MEKARI_BASE_URL`, `FIREBASE_PROJECT_ID`, `UPLOADS_DIR`). Frontend vars use the `VITE_` prefix.
- **Defaults are documented in `.env.example`** and mirrored as inline fallbacks in code (e.g., `REDIS_URL || "redis://localhost:6379"`).
- **Timezone is enforced at two layers**: `TZ=Asia/Jakarta` in `.env.example` and Docker Compose, plus MariaDB `command: --default-time-zone=+07:00`.
- **Firebase credentials validation**: `firebase.ts` throws `FirebaseConfigError` when `FIREBASE_SERVICE_ACCOUNT_PATH` / `FIREBASE_SERVICE_ACCOUNT_JSON` are absent, when the JSON is invalid, when required fields (`project_id`, `client_email`, `private_key`) are missing, or when `FIREBASE_PROJECT_ID` conflicts with the account's `project_id`.
- **Mekari gating**: `mekariGet` throws an error with `code: "MEKARI_NO_CRED"` when `MEKARI_CLIENT_ID` / `MEKARI_CLIENT_SECRET` are empty, and `mekariConfigured()` provides a boolean check.
- **Upload limits are constants, not env-configurable**: `MAX_UPLOAD_BYTES = 5 * 1024 * 1024` and `MAX_IMAGE_PIXELS = 25_000_000` are hardcoded in `imageStorage.ts`.
- **Production image**: `Dockerfile.production` sets `NODE_ENV=production`, `TZ=Asia/Jakarta`, creates `/app/uploads` owned by `node`, runs `prisma migrate deploy`, and exposes port 8000 with a healthcheck against `/`.
- **Docker Compose overrides**: `docker-compose.yml` passes `PORT`, `TZ`, DB creds, `REDIS_URL`, `UPLOADS_DIR`, `DISABLE_ERD`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_PATH` as container environment variables.