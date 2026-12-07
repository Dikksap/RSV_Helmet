---
kind: build_system
name: Build & Artifact Management (Docker, Vite, Prisma, GitHub Actions)
category: build_system
scope:
    - '**'
source_files:
    - backend/package.json
    - frontend/package.json
    - backend/Dockerfile
    - backend/Dockerfile.production
    - frontend/dockerfile
    - backend/docker-compose.yml
    - docker-compose.prod.yml
    - .github/workflows/docker.yml
    - frontend/vite.config.ts
---

## Overview

The repository is a full-stack TypeScript application with three build targets: a Node/Express API (`backend/`), a React/Vite SPA (`frontend/`), and native desktop/mobile bundles for the frontend. Build orchestration is split across npm scripts, Dockerfiles, Compose files, and a single GitHub Actions workflow that publishes images to GitHub Container Registry (GHCR).

## Key Files and Packages

- `backend/package.json` — defines `dev` (tsx watch), `build` (tsc), `test` (vitest), `start`, and a family of `db:*` / `docker:*` scripts.
- `frontend/package.json` — defines `dev`, `build` (tsc -b && vite build), `build:electron`, `electron-*` packaging scripts, and `android:*` Capacitor scripts.
- `backend/Dockerfile` — development image based on `node:22-bookworm-slim`; installs `openssl` + `tzdata`, runs `npm ci`, then `CMD ["sh", "-c", "npx prisma generate && npm run dev"]`.
- `backend/Dockerfile.production` — two-stage build: Stage 1 compiles TS and generates Prisma client; Stage 2 copies only runtime deps (`npm ci --omit=dev`) plus compiled `dist/` and `prisma/`. Runtime `CMD` runs `npx prisma migrate deploy && node dist/api/index.js`.
- `frontend/dockerfile` — multi-stage: `node:22-alpine` builder produces `dist/app`, then an `nginx:alpine` image serves it. Firebase Web SDK values are injected via `--build-arg` (`VITE_FIREBASE_*`).
- `backend/docker-compose.yml` — local compose: `api`, `db` (mariadb:11), `phpmyadmin`, `redis` (7-alpine). The api service bind-mounts the whole project (`.` → `/app`) and sets `DISABLE_ERD=true` because Chromium used by `prisma-erd-generator` refuses to run as root in the container.
- `docker-compose.prod.yml` — production compose pulling prebuilt images from `ghcr.io/dikksap/rsv-backend:latest` and `ghcr.io/dikksap/rsv-frontend:latest`; includes healthchecks for MariaDB and Redis.
- `.github/workflows/docker.yml` — triggers on push to `master`; builds both images with `docker/build-push-action@v6`, tags them as `:latest` and `:${{ github.sha }}`, and pushes to GHCR under `dikksap`.
- `frontend/vite.config.ts` — outputs to `dist/app`, uses manual chunks (`xlsx`, `vendor`), enables Tailwind via `@tailwindcss/vite`, and conditionally adds `basicSsl` when mode is `mobile`.
- `frontend/electron/` — Electron main/preload/print entry points consumed by `electron-builder` (configured in `package.json` `build` block).

## Architecture and Conventions

### Two-tier Docker strategy
Development and production use separate Dockerfiles:
- `backend/Dockerfile` keeps source mounted and runs `tsx watch` for hot reload; Prisma client is generated at startup rather than build time because `schema.prisma` is bind-mounted from the host.
- `backend/Dockerfile.production` performs a clean `npm ci`, `prisma generate`, and `tsc` in a dedicated stage, then ships only production dependencies.

### Image tagging and registry
Images are pushed to `ghcr.io/dikksap/<service>:latest` and `ghcr.io/dikksap/<service>:<commit-sha>` on every `master` push. Production servers pull `:latest` via `docker compose -f docker-compose.prod.yml pull && up -d` (documented in the compose file header comment).

### Environment injection
- Backend secrets (`JWT_SECRET`, Firebase service account) are supplied through environment variables or read-only volume mounts (`./secrets/firebase-service-account.json:/run/secrets/firebase-service-account.json:ro`).
- Frontend public Firebase keys are passed as `--build-arg` and unset if empty so they do not override `.env.production` (see `frontend/dockerfile` loop).

### Database migrations
Migrations live in `backend/prisma/migrations/` and are applied at runtime in production via `npx prisma migrate deploy` in the production CMD. Development uses `prisma migrate dev` / `prisma db push` through npm scripts that exec into the running container.

### Frontend packaging
Beyond the web build, the frontend supports:
- Desktop: `electron-builder` producing NSIS/portable installers for Windows, and DMG/zip for macOS/Linux (`electron-build-win|mac|linux`).
- Android: Capacitor (`capacitor.config.ts`) with Gradle-based debug APK build and ADB install/run scripts.

### Timezone convention
Both containers set `TZ=Asia/Jakarta` and MariaDB is started with `--default-time-zone=+07:00`, keeping server and database time consistent.

## Conventions and Constraints

- **Base image**: All Node images use `node:22` (bookworm-slim for backend, alpine for frontend builder); MariaDB is pinned to `11`, Redis to `7-alpine`.
- **Dependency installation**: `npm ci` is used in all Docker layers (never `npm install`), ensuring reproducible installs from `package-lock.json`.
- **Prisma client generation**: In development it runs at container start (`npx prisma generate`); in production it runs during the build stage against a temporary `DATABASE_URL` pointing at the compose `db` service.
- **Migration execution**: Migrations are NOT auto-applied in development; the development Dockerfile comment explicitly states they must be run manually. Production applies them at startup via `npx prisma migrate deploy`.
- **Health checks**: MariaDB uses `healthcheck.sh --connect --innodb_initialized`; Redis uses `redis-cli ping`; the backend production image exposes a `HEALTHCHECK` that fetches `http://127.0.0.1:<PORT>/`.
- **Uploads ownership**: The production Dockerfile creates `/app/uploads/avatars` and `/app/uploads/items` owned by `node:node` so the non-root process can write uploaded images.
- **ERD generation disabled in container**: `DISABLE_ERD="true"` is set in the local compose because `prisma-erd-generator`' bundled Chromium refuses to run as root.
- **GitHub Actions trigger**: Only pushes to `master` trigger image builds; no branch filtering beyond that.
- **Frontend base path**: `base` is `./` in `electron` mode and `/` otherwise, per `vite.config.ts`.
- **Output directories**: Backend compiled output goes to `dist/`; frontend static assets go to `dist/app`.
- **Secrets handling**: Firebase service account JSON is gitignored and mounted read-only; JWT secret is required via `${JWT_SECRET:?Set JWT_SECRET di .env}`.