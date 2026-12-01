---
kind: build_system
name: Build System — Multi-Stage Docker, Vite/Electron/Prisma Toolchain, and GHCR CI
category: build_system
scope:
    - '**'
source_files:
    - backend/package.json
    - backend/Dockerfile
    - backend/Dockerfile.production
    - backend/vitest.config.ts
    - frontend/package.json
    - frontend/vite.config.ts
    - frontend/dockerfile
    - docker-compose.prod.yml
    - .github/workflows/docker.yml
---

## Overview

The repository is a multi-service Node.js project (Express backend, React/Vite frontend, Telegram bot) orchestrated with Docker Compose. Build, test, packaging, and deployment are handled through per-package `package.json` scripts, Dockerfiles, and a single GitHub Actions workflow that publishes images to GitHub Container Registry (GHCR).

## Tools and Frameworks

- **Backend**: TypeScript compiled via `tsc` (`npm run build`), development server via `tsx watch` (`npm run dev`). Prisma ORM drives schema generation and migrations.
- **Frontend**: Vite + React + Tailwind; Electron desktop builds via `electron-builder`; Android builds via Capacitor (`capacitor sync`, Gradle).
- **Testing**: Vitest for both backend (`backend/tests/**/*.test.ts`) and frontend; Supertest for HTTP-level tests.
- **Containerization**: Two Dockerfiles per service — a development image (`backend/Dockerfile`) and a two-stage production image (`backend/Dockerfile.production`); frontend uses a builder+Nginx image.
- **CI/CD**: GitHub Actions `.github/workflows/docker.yml` triggers on push to `master`, building and pushing images tagged with `:latest` and the commit SHA to `ghcr.io/dikksap/*`.
- **Deployment**: Production stack defined in `docker-compose.prod.yml` (backend, frontend/Nginx, MariaDB 11, Redis 7 Alpine). The compose file comments state it is pulled and started manually on the production server.

## Key Files

- `backend/package.json` — dev/build/test/start scripts, Prisma CLI wrappers around `docker exec`.
- `backend/Dockerfile` — development container (Node 22 bookworm-slim, TZ Asia/Jakarta, prisma generate + dev server).
- `backend/Dockerfile.production` — multi-stage build: Stage 1 compiles TS + generates Prisma client against a MySQL URL; Stage 2 runs only runtime deps and executes `prisma migrate deploy` then `node dist/api/index.js`.
- `frontend/package.json` — Vite dev/build, Electron targets (`electron-build-win/macos/linux`), Capacitor Android targets (`android:build`, `android:install`, `android:run`).
- `frontend/vite.config.ts` — output dir `dist/app`, manual chunking for `xlsx` and `vendor`, SSL plugin enabled in `mobile` mode.
- `frontend/dockerfile` — Node builder producing `dist/app`, then Nginx serving static assets; accepts `VITE_FIREBASE_*` build args.
- `docker-compose.prod.yml` — production services, healthchecks for DB/Redis, named volumes for uploads and DB data.
- `.github/workflows/docker.yml` — GHCR login, build-push of backend and frontend images.

## Architecture and Conventions

### Backend build pipeline

1. `npm run build` → `tsc` emits to `dist/`.
2. `npm run dev` → `tsx watch api/index.ts` for hot reload.
3. `npm run test` → `vitest run` with config in `backend/vitest.config.ts` (includes `tests/**/*.test.ts`, loads `.env` via `dotenv/config`, sets `TZ=Asia/Jakarta`).
4. Database operations are wrapped as npm scripts that `docker exec` into the running `backend-api-1` container (`db:migrate`, `db:migrate:deploy`, `db:push`, `db:studio`, `db:seed`).
5. E2E/smoke verification scripts live under `backend/scripts/` and are invoked via `verify:reports` and `verify:e2e`.

### Frontend build pipeline

1. `npm run build` → `tsc -b && vite build` (outputs to `dist/app`).
2. `npm run build:electron` → same build but with `--mode electron` (sets Vite `base` to `./`).
3. Desktop packaging: `electron-builder` configured inline in `frontend/package.json` (`appId: com.rsvhelmet.operator`, productName `RSV_Operator`, outputs to `release/`, targets NSIS + portable on Windows).
4. Mobile packaging: `capacitor sync` + Gradle `assembleDebug` via `android:build`.
5. Vite modes: `default` (web), `electron` (desktop base path), `mobile` (enables basic SSL plugin).

### Docker strategy

- Development image (`backend/Dockerfile`): single stage, installs `openssl` + `tzdata`, sets `NODE_ENV=development`, exposes port 8000, runs `npx prisma generate && npm run dev`. Migration is NOT auto-run; the comment explicitly instructs manual `prisma migrate dev`.
- Production image (`backend/Dockerfile.production`): two stages. Build stage copies source + `prisma/`, runs `prisma generate --generator client` against a MySQL URL, then `npm run build`. Runtime stage copies only `dist/`, `prisma/`, `prisma.config.ts`, installs `npm ci --omit=dev`, creates `/app/uploads` owned by `node`, runs `HEALTHCHECK` against the root endpoint, and starts with `npx prisma migrate deploy && node dist/api/index.js`.
- Frontend image: builder stage runs `npm ci` + `npm run build` (with optional Firebase build args), final stage serves from Nginx Alpine on port 80.
- Production compose (`docker-compose.prod.yml`): pulls prebuilt images from `ghcr.io/dikksap/rsv-backend:latest` and `ghcr.io/dikksap/rsv-frontend:latest`; depends on healthy DB and Redis; mounts `secrets/firebase-service-account.json` read-only.

### CI pipeline

- Triggered on `push` to `master`.
- Logs into GHCR using `docker/login-action@v3` with `$GITHUB_TOKEN`.
- Builds backend with `docker/build-push-action@v6` using `backend/Dockerfile.production`, tags as `ghcr.io/dikksap/rsv-backend:latest` and `:...${{ github.sha }}`.
- Builds frontend using `frontend/dockerfile`, passing Firebase Web SDK values as `build-args` from Repository Variables (not Secrets, since they are public keys).
- Tags frontend images as `ghcr.io/dikksap/rsv-frontend:latest` and `:...${{ github.sha }}`.

## Conventions and Constraints

- **Timezone**: Both backend containers set `TZ=Asia/Jakarta` (and symlink `/etc/localtime` in the dev Dockerfile); MariaDB is launched with `--default-time-zone=+07:00`.
- **Prisma migrations**: In development, migrations are not auto-applied — the dev Dockerfile comment states migration must be run manually. In production, `Dockerfile.production` CMD runs `npx prisma migrate deploy` before starting the server.
- **Uploads ownership**: The production Dockerfile creates `/app/uploads/avatars` and `/app/uploads/items` and chowns them to `node:node` so the non-root process can write uploaded files.
- **Secrets handling**: Firebase service account JSON is mounted read-only at `/run/secrets/firebase-service-account.json` in production compose; environment variables use `${VAR:?error}` syntax for required secrets like `JWT_SECRET`.
- **Image tagging**: Every pushed image gets both a `:latest` tag and a commit-SHA tag, enabling deterministic rollbacks.
- **Frontend base path**: Vite `base` is set to `./` when `mode === "electron"` and `/` otherwise, allowing the same build artifact to serve from both Electron and a web server.
- **Test discovery**: Backend tests follow the pattern `tests/<feature>.test.ts` and are matched by the glob `tests/**/*.test.ts` in `vitest.config.ts`.
- **Dependency installation**: All Dockerfiles use `npm ci` (not `npm install`) for reproducible installs.