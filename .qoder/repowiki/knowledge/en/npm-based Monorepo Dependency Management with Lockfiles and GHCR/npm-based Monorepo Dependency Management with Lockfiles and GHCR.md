---
kind: dependency_management
name: npm-based Monorepo Dependency Management with Lockfiles and GHCR
category: dependency_management
scope:
    - '**'
source_files:
    - backend/package.json
    - backend/package-lock.json
    - frontend/package.json
    - frontend/package-lock.json
    - backend/skills-lock.json
    - .github/workflows/docker.yml
---

## System / Approach

The repository is a JavaScript/TypeScript monorepo (backend + frontend) that uses **npm** as its package manager. Dependencies are declared per workspace in `package.json` files, and deterministic installs are enforced via committed `package-lock.json` lockfiles (lockfileVersion 3). There is no yarn/pnpm/bun usage, no vendored `node_modules`, and no private npm registry configured — all packages resolve from the public `https://registry.npmjs.org`. A second, non-npm dependency system exists for AI agent skills: `backend/skills-lock.json` pins Prisma skill documents fetched from GitHub (`prisma/skills`).

## Key Files

- `backend/package.json` — declares runtime deps (`express`, `@prisma/client`, `firebase-admin`, `ioredis`, `mariadb`, `sharp`, `ws`, …) and dev deps (`typescript`, `vitest`, `tsx`, `puppeteer`, `prisma-erd-generator`).
- `backend/package-lock.json` — full resolved tree for the backend (9594 lines).
- `frontend/package.json` — declares runtime deps (`react`, `react-router-dom`, `chart.js`, `jspdf`, `electron`, `@capacitor/*`, `firebase`, …) and dev deps (`vite`, `typescript`, `eslint`, `electron-builder`, `vitest`).
- `frontend/package-lock.json` — full resolved tree for the frontend.
- `backend/skills-lock.json` — pins AI "skills" (Prisma documentation bundles) sourced from GitHub.
- `.github/workflows/docker.yml` — CI build step; does not run `npm install` explicitly but relies on Docker images built from `Dockerfile.production` / `frontend/dockerfile` which pull dependencies at image build time.
- `backend/Dockerfile.production`, `frontend/dockerfile` — container definitions that install deps during image build.

## Architecture and Conventions

- **Per-workspace manifests**: The backend lives under `backend/` and the frontend under `frontend/`; each has its own `package.json`, `package-lock.json`, and `node_modules`. There is no root-level `package.json` or npm workspaces configuration.
- **Caret ranges only**: All version specifiers use caret (`^`) ranges (e.g. `"express": "^4.19.2"`, `"@prisma/client": "^7.9.1"`, `"react": "^19.2.8"`). No exact pinning in manifests; exact versions are captured by the lockfile.
- **Lockfiles committed**: Both `package-lock.json` files are present in the repo, so CI and developers get reproducible installs without needing to regenerate them.
- **No private registry / no `npmrc`**: No `.npmrc`, `~/.npmrc`, `NPM_TOKEN`, `GOOGLE_APPLICATION_CREDENTIALS`-style auth, or `--registry` overrides were found. Packages come from the default public npm registry.
- **No vendoring**: `node_modules` directories exist locally but are gitignored; nothing is vendored into source control.
- **AI skill pinning**: `backend/skills-lock.json` uses a custom schema (`version`, `skills.<name>.source`, `sourceType: "github"`, `skillPath`, `computedHash`) to pin Prisma skill documents. This is separate from npm dependency management.
- **Build-time dependency resolution**: The CI workflow builds Docker images using `docker/build-push-action@v6` against `backend/Dockerfile.production` and `frontend/dockerfile`; dependency installation happens inside those Dockerfiles rather than via an explicit `npm ci` step in the workflow.

## Conventions and Constraints Observed

- Dependencies are split between `dependencies` (runtime) and `devDependencies` (build/test/tooling) in both `package.json` files.
- Version ranges are consistently expressed with `^` semver prefixes across both workspaces.
- Deterministic builds rely on committed `package-lock.json` (lockfileVersion 3) rather than exact manifest pins.
- Third-party code is pulled from the public npm registry; there is no evidence of private registries, scoped private packages, or proxy configuration.
- Non-npm artifacts (Prisma AI skills) are pinned separately via `backend/skills-lock.json` with a `computedHash` field, keeping them out of the npm graph.