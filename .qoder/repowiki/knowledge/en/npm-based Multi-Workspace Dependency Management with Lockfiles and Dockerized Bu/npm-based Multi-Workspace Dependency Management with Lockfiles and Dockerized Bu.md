---
kind: dependency_management
name: npm-based Multi-Workspace Dependency Management with Lockfiles and Dockerized Builds
category: dependency_management
scope:
    - '**'
source_files:
    - backend/package.json
    - backend/package-lock.json
    - frontend/package.json
    - frontend/package-lock.json
    - telegram_bot/package.json
    - telegram_bot/package-lock.json
    - .github/workflows/docker.yml
    - backend/.gitignore
    - frontend/.gitignore
---

## Approach

The repository is a multi-package Node.js/TypeScript project (backend Express API, React/Vite frontend, Telegram bot) managed through **npm** per workspace. Each subproject has its own `package.json` plus a committed `package-lock.json`, so dependency resolution is deterministic across environments. There is no monorepo tool (no `pnpm-workspace.yaml`, `yarn workspaces`, or Turborepo); each package is installed independently.

## Key Files

- `backend/package.json` — Express + Prisma backend dependencies (`express`, `@prisma/client`, `firebase-admin`, `ioredis`, `mariadb`, `bcryptjs`, `jsonwebtoken`, `ws`, `sharp`, etc.) and dev deps (`tsx`, `vitest`, `supertest`, `puppeteer`, `typescript`).
- `frontend/package.json` — React/Vite/Capacitor/Electron app dependencies (`react`, `vite`, `electron`, `electron-builder`, `@capacitor/*`, `chart.js`, `jspdf`, `maplibre-gl`, `framer-motion`, etc.).
- `telegram_bot/package.json` — Minimal bot deps (`telegraf`, `node-cron`, `dotenv`) plus `tsx` and `typescript` in devDependencies.
- `backend/package-lock.json`, `frontend/package-lock.json`, `telegram_bot/package-lock.json` — committed lockfiles pin exact transitive versions for reproducible installs.
- `.github/workflows/docker.yml` — CI builds Docker images from the two main packages; it does not run `npm install` explicitly because the Dockerfiles handle installation.
- `backend/.gitignore`, `frontend/.gitignore` — both ignore `node_modules/`, confirming that dependencies are never vendored into the repo.

## Architecture and Conventions

1. **Per-package npm manifests.** Each of the three Node.js packages declares its own `dependencies` and `devDependencies`. There is no shared root manifest or workspace configuration.
2. **Lockfiles are committed.** All three `package-lock.json` files are tracked in version control, ensuring that CI and local installs resolve to identical trees.
3. **No vendoring.** `node_modules/` is gitignored everywhere; third-party code is fetched from the public npm registry at install time.
4. **Version ranges use caret (`^`).** Dependencies across all three packages are pinned via semver ranges (e.g. `"express": "^4.19.2"`, `"react": "^19.2.8"`, `"telegraf": "^4.16.3"`), allowing minor/patch upgrades while blocking major bumps.
5. **Dockerfile-driven installs.** The backend uses `backend/Dockerfile.production` and the frontend uses `frontend/dockerfile`; the CI workflow pushes images tagged with both `latest` and the commit SHA to GHCR (`ghcr.io/dikksap/rsv-backend`, `ghcr.io/dikksap/rsv-frontend`). This means runtime dependency resolution happens inside the image build rather than on the host.
6. **Separate TypeScript toolchains per package.** Backend pins `typescript: ^5.5.2` and `tsx: ^4.23.13`; frontend pins `typescript: ~6.0.2` and `tsx` is absent (it uses `tsc -b`); telegram bot pins `typescript: ^7.0.2` and `tsx: ^4.23.13`. Each package manages its own compiler version.
7. **No private registry or auth configured in manifests.** There is no `.npmrc`, no `publishConfig.registry`, no `GOPRIVATE` equivalent, and no custom registry URL in any `package.json`. Packages are resolved from the default public npm registry.
8. **Prisma skill lockfile.** `backend/skills-lock.json` exists alongside `backend/skills/` (agent skills under `.agents/skills/`), but this is unrelated to npm dependencies — it locks agent skill references.

## Constraints and Rules Observed

- `node_modules/` is ignored by every package's `.gitignore` — dependencies are never committed.
- `package-lock.json` is present and committed for all three packages, enforcing deterministic installs.
- Version specifiers are uniformly caret-ranged (`^x.y.z`); no exact pinning of runtime dependencies in `package.json` (exact pins live only in lockfiles).
- CI does not run `npm ci` / `npm install` directly; dependency installation is delegated to the Docker build steps, making the container image the source of truth for runtime dependency versions.
- No private npm registry, token, or proxy is configured in the repository.