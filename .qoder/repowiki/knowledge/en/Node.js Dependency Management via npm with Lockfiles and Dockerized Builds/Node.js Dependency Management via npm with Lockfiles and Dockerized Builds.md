---
kind: dependency_management
name: Node.js Dependency Management via npm with Lockfiles and Dockerized Builds
category: dependency_management
scope:
    - '**'
source_files:
    - backend/package.json
    - backend/package-lock.json
    - frontend/package.json
    - frontend/package-lock.json
    - backend/Dockerfile
    - backend/Dockerfile.production
    - backend/.gitignore
    - frontend/.gitignore
    - frontend/dockerfile
    - frontend/android/gradle/wrapper/gradle-wrapper.jar
---

## System / Approach

The repository is a multi-package Node.js project (backend Express API + frontend React/Vite app) managed with **npm** as the package manager. Each workspace (`backend/`, `frontend/`) has its own `package.json` manifest and a committed `package-lock.json` lockfile. There is no monorepo tool (no `pnpm-workspace.yaml`, `lerna.json`, or root `package.json`); each side is an independent npm project.

Dependency resolution uses the public npm registry by default — no `.npmrc`, `GOPRIVATE`, private registry, or vendoring strategy is present in the repo. The only non-npm dependency subsystem is the Android build under `frontend/android/`, which uses Gradle (wrapper files `gradlew`, `gradle/wrapper/gradle-wrapper.jar`, `gradle.properties`, `settings.gradle`).

## Key Files

- `backend/package.json` — backend runtime deps (`express`, `@prisma/client`, `firebase-admin`, `ioredis`, `mariadb`, `jsonwebtoken`, `bcryptjs`, `multer`, `sharp`, `ws`, `cors`, `dotenv`) plus dev deps (`typescript`, `tsx`, `vitest`, `supertest`, `puppeteer`, `@types/*`, `prisma-erd-generator`, `@mermaid-js/mermaid-cli`).
- `backend/package-lock.json` — deterministic lockfile for the backend.
- `frontend/package.json` — frontend runtime deps (`react`, `react-dom`, `react-router-dom`, `chart.js`, `jspdf`, `xlsx`, `firebase`, `electron`, `@capacitor/*`, `tailwindcss`, `vite`, etc.) plus dev deps (`typescript`, `eslint`, `vitest`, `electron-builder`, `concurrently`, `wait-on`).
- `frontend/package-lock.json` — deterministic lockfile for the frontend.
- `backend/Dockerfile` and `backend/Dockerfile.production` — two-stage builds that install dependencies inside containers.
- `backend/.gitignore` — ignores `node_modules/`, `.env`, `dist/`, `generated/`, uploads, Firebase service account JSONs, and `*.sql` dumps (except Prisma migrations).
- `frontend/.gitignore` — ignores `node_modules/`, `dist/`, `release/`, Android build artifacts, logs.
- `frontend/android/gradle/wrapper/gradle-wrapper.jar` and `gradle/wrapper/gradle-wrapper.properties` — pinned Gradle wrapper used to bootstrap the native Android build.
- `backend/skills-lock.json` — locks agent skill definitions (not npm packages).

## Architecture and Conventions

- **Per-project manifests**: Backend and frontend are separate npm projects; there is no shared dependency graph between them.
- **Version ranges use caret (`^`)**: All versions in both `package.json` files are declared with `^` (e.g. `"express": "^4.19.2"`, `"react": "^19.2.8"`), allowing minor/patch updates within the major version. One exception is `typescript` in the frontend, pinned with `~6.0.2`.
- **Lockfiles committed**: Both `package-lock.json` files are tracked in git, ensuring reproducible installs across environments.
- **Dockerized installs use `npm ci`**: Production and development Dockerfiles all run `npm ci` (never `npm install`), which enforces exact versions from the lockfile. The production image additionally runs `npm ci --omit=dev` in the runtime stage to exclude devDependencies.
- **Dev-only deps separated**: Runtime vs. development dependencies are split into `dependencies` and `devDependencies` in both manifests.
- **No vendoring / no private registry**: No `vendor/`, no `.npmrc`, no `registry=` override, no `GOPRIVATE`. Dependencies are fetched from the public npm registry.
- **Android native deps via Gradle wrapper**: The Capacitor/Android build relies on the checked-in Gradle wrapper rather than a globally installed Gradle.

## Conventions and Constraints

- **Install command**: Build scripts and CI use `npm ci` (see `backend/Dockerfile` line 22, `backend/Dockerfile.production` lines 11 and 40, `frontend/dockerfile` line 10). This constrains installs to the committed `package-lock.json`.
- **Dev deps excluded from production images**: `backend/Dockerfile.production` runs `npm ci --omit=dev` in the runtime stage, so `devDependencies` are not shipped to production.
- **Prisma client generated at build time**: `backend/Dockerfile.production` runs `DATABASE_URL=... npx prisma generate --generator client` before `npm run build`, so the generated Prisma client is part of the build artifact rather than installed at runtime.
- **`node_modules/` never committed**: Both `backend/.gitignore` and `frontend/.gitignore` explicitly ignore `node_modules/`; the lockfiles are the source of truth for exact versions.
- **Firebase Admin SDK key excluded**: `backend/.gitignore` ignores `*firebase-adminsdk*.json` and the `secrets/` directory, keeping credentials out of the repo.
- **Gradle wrapper pinned**: `frontend/android/gradle/wrapper/gradle-wrapper.jar` is checked in, pinning the Gradle distribution used for the Android build.