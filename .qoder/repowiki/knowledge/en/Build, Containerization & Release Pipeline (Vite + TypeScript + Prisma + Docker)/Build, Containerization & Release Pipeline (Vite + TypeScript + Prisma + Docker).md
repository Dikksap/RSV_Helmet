---
kind: build_system
name: Build, Containerization & Release Pipeline (Vite + TypeScript + Prisma + Docker)
category: build_system
scope:
    - '**'
source_files:
    - backend/package.json
    - backend/tsconfig.json
    - backend/Dockerfile
    - backend/Dockerfile.production
    - backend/docker-compose.yml
    - frontend/package.json
    - frontend/vite.config.ts
    - frontend/tsconfig.app.json
    - frontend/dockerfile
    - .github/workflows/docker.yml
    - docker-compose.prod.yml
---

## Overview

The RSV Helmet Operator Platform is a full-stack TypeScript application with two independently built packages — `backend/` (Express API) and `frontend/` (React/Vite). There is no top-level Makefile or monorepo orchestrator; each package owns its own build tooling, and CI composes the two builds into container images pushed to GitHub Container Registry (GHCR).

## Build Tools per Package

### Backend (`backend/`)
- **Compiler**: TypeScript via `tsc` (`npm run build` → `tsc`, output to `dist/`).
- **Dev server**: `tsx watch api/index.ts` (`npm run dev`).
- **Runtime entry**: `node dist/api/index.js` (`npm run start`).
- **Database client generation**: `prisma generate` runs at container startup (dev) or before `migrate deploy` (prod); migrations are applied via `npx prisma migrate deploy` in the production CMD.
- **Tests**: Vitest (`npm run test` / `test:watch`).
- **Config**: `tsconfig.json` targets ES2020, module resolution `bundler`, strict mode on, declarations emitted alongside source.

### Frontend (`frontend/`)
- **Bundler**: Vite (`vite.config.ts`) with React plugin, Tailwind CSS, Babel React Compiler preset, and optional `@vitejs/plugin-basic-ssl` for mobile mode.
- **TypeScript**: `tsc -b` (project references) runs before `vite build`; `tsconfig.app.json` uses `noEmit: true` (Vite emits JS).
- **Output directory**: `dist/app` (configured via `build.outDir`).
- **Modes**:
  - `dev` / `dev:host` / `dev:mobile` (Vite dev server on port 5173).
  - `build` — standard web build.
  - `build:electron` — same build with `--mode electron`, base path set to `./`.
- **Desktop packaging**: Electron + `electron-builder` (`electron-build*` scripts), producing NSIS/portable Windows installers and macOS/Linux artifacts under `release/`.
- **Mobile packaging**: Capacitor (`cap sync android`, Gradle `assembleDebug`), with `android:*` npm scripts.
- **Code splitting**: Rollup `manualChunks` splits `xlsx` and `node_modules` into separate chunks.

## Containerization

### Backend
- **Development image** (`backend/Dockerfile`): `node:22-bookworm-slim`, installs `openssl` + `tzdata`, sets `TZ=Asia/Jakarta`, copies `package*.json` then `npm ci`, then `CMD ["sh", "-c", "npx prisma generate && npm run dev"]`. Source is bind-mounted from host; `generated` and `uploads` are named volumes. Migration is NOT auto-run in dev.
- **Production image** (`backend/Dockerfile.production`): Multi-stage build.
  - Stage 1 (`build`): compiles TS, runs `DATABASE_URL=mysql://root:rootpassword@db:3306/express_api npx prisma generate --generator client`, then `npm run build`.
  - Stage 2 (`runtime`): `npm ci --omit=dev`, copies only `dist`, `prisma`, `prisma.config.ts`; creates `/app/uploads/{avatars,items}` owned by `node`; runs `HEALTHCHECK` against `http://127.0.0.1:$PORT/`; CMD runs `npx prisma migrate deploy && node dist/api/index.js`.

### Frontend
- **Image** (`frontend/dockerfile`): Two stages — `node:22-alpine` builder running `npm ci` + `npm run build` (with `VITE_FIREBASE_*` build args that are unset if empty so `.env.production` values are not overwritten), then `nginx:alpine` serving `dist/app` with `nginx.conf`.

### Compose
- **Dev** (`backend/docker-compose.yml`): services `api` (backend), `db` (MariaDB 11 with `--default-time-zone=+07:00`), `phpmyadmin`, `redis` (Redis 7 Alpine). All use healthchecks; `api` depends on `db` and `redis` being healthy. Secrets mounted read-only from `../secrets`.
- **Prod** (`docker-compose.prod.yml`): pulls prebuilt images `ghcr.io/dikksap/rsv-backend:latest` and `ghcr.io/dikksap/rsv-frontend:latest`; defines `app` bridge network; mounts `uploads_data`, MariaDB data, Redis data, and a read-only Firebase service account JSON.

## CI / Release Flow

- **GitHub Actions** (`.github/workflows/docker.yml`):
  - Triggered on push to `master`.
  - Logs into GHCR using `docker/login-action@v3`.
  - Builds backend with `docker/build-push-action@v6` using `./backend/Dockerfile.production`, tags `ghcr.io/dikksap/rsv-backend:latest` and `:...${{ github.sha }}`.
  - Builds frontend using `./frontend/dockerfile`, passing `VITE_FIREBASE_*` build args from repository **variables** (not secrets, since they are public Web SDK keys), tags `ghcr.io/dikksap/rsv-frontend:latest` and `:...${{ github.sha }}`.
- **Deployment**: The prod compose file documents that servers only run `docker compose -f docker-compose.prod.yml pull` then `up -d`.

## Versioning

- Backend `package.json` version is `1.0.0` (static).
- Frontend `package.json` version is `1.0.3` (manually bumped).
- No automated version bumping is wired into CI; image tags are `latest` + commit SHA.

## Conventions Observed

- Each sub-project manages its own dependencies and build scripts via `package.json`; there is no root-level orchestration script.
- Development containers always run `prisma generate` at startup; production containers additionally run `prisma migrate deploy` before starting the server.
- Timezone is consistently set to `Asia/Jakarta` across all Node, MariaDB, and Redis containers.
- Secrets (Firebase service account, JWT secret) are never baked into images — mounted read-only from host volumes.
- Frontend Firebase Web SDK keys are passed as `--build-arg` and deliberately unset when empty so `.env.production` takes precedence.
- Production images are multi-stage and exclude dev dependencies (`npm ci --omit=dev`).
- Database migrations live under `backend/prisma/migrations/` and are managed through Prisma CLI commands exposed via npm scripts.