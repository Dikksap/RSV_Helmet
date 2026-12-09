---
kind: logging_system
name: Logging System — Ad-hoc console.log Usage Without a Centralized Logger
category: logging_system
scope:
    - '**'
source_files:
    - backend/src/app.ts
    - backend/src/lib/redis.ts
    - backend/src/websocket/socket.ts
    - backend/src/controller/auth/auth.ts
    - backend/src/controller/item/item.ts
    - backend/src/lib/tokenBlacklist.ts
    - backend/src/lib/imageStorage.ts
    - frontend/src/components/AppErrorBoundary.tsx
    - frontend/src/api/auth.ts
    - frontend/src/lib/firebase.ts
    - frontend/src/layouts/RoleLayout.tsx
    - frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx
---

## What system/approach is used

The repository does **not** use a dedicated logging framework. There is no Winston, Pino, Bunyan, log4js, Morgan, `debug`, or similar logger dependency declared in either the backend or frontend package manifests. The backend (`backend/package.json`) lists only Express, Prisma, Firebase Admin, ioredis, JWT, MariaDB driver, Multer, Sharp, and WebSocket libraries; no logging library appears. The frontend (`frontend/package.json`) declares `electron-log` as a dependency but it is not imported anywhere in the source tree.

Instead, both sides rely on the platform's built-in `console` API:
- Backend: `console.log`, `console.error` (and occasionally `console.warn`/`console.info` via the same family) are called directly from controllers, lib modules, and websocket handlers.
- Frontend: `console.error` is used sparingly inside API helpers, Firebase integration, and error-boundary components.

There is no structured log object, no log-level configuration, no formatter, and no sink abstraction.

## Key files and packages

- `backend/src/app.ts` — Express application bootstrap. It registers CORS, JSON parsing, URL-encoded parsing, and mounts all route routers under `/api/*`. No logging middleware (e.g., Morgan) is installed here, and there is no global error handler that would centralize error output.
- `backend/src/lib/redis.ts` — uses `console.log("Redis terhubung")` on connect and `console.error("Redis error:", error.message)` on failure.
- `backend/src/websocket/socket.ts` — emits `console.error(...)` for Redis publisher/subscriber failures and broadcast errors to clients.
- `backend/src/controller/auth/auth.ts` — multiple `console.error(...)` calls for Google login, avatar upload/download/delete failures.
- `backend/src/controller/item/item.ts` — `console.error(...)` around image upload/save/cleanup operations.
- `backend/src/lib/tokenBlacklist.ts` — `console.error(...)` for token revoke/check-blacklist failures.
- `backend/src/lib/imageStorage.ts` — `console.error(...)` when reading uploaded images fails.
- `frontend/src/components/AppErrorBoundary.tsx` — `console.error("Kesalahan saat merender aplikasi:", error, errorInfo.componentStack)`.
- `frontend/src/api/auth.ts` — `console.error(...)` for local avatar cache read/write failures.
- `frontend/src/lib/firebase.ts` — `console.error(...)` for Firebase logout failures.
- `frontend/src/layouts/RoleLayout.tsx` — `console.error(...)` when loading header avatar fails.
- `frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx` — `console.error(...)` for print errors.

## Architecture and conventions

- **No central logger module.** There is no `src/lib/logger.ts` or equivalent file that exports a configured logger instance. Each call site imports nothing and calls `console` directly.
- **No request/response logging.** `app.ts` has no Morgan or custom HTTP access logger, so incoming requests, response status codes, and latency are not recorded by the application itself.
- **No log levels.** All calls use the default `console` methods; there is no concept of DEBUG/INFO/WARN/ERROR routing or filtering.
- **No structured fields.** Log messages are plain strings concatenated with the error object (e.g., `console.error("Gagal login dengan Google:", error)`), producing unstructured text rather than JSON records with consistent keys.
- **No sinks or rotation.** Output goes straight to Node.js stdout/stderr; there is no file sink, syslog, remote collector, or log rotation configured.
- **Frontend side is similarly minimal.** Only `console.error` is used, mostly for user-facing error paths (error boundary, auth cache, Firebase). No browser-side logger wrapper exists.

## Conventions and constraints

Observed patterns (descriptive):
- Error conditions are reported via `console.error` with a human-readable Indonesian prefix such as `"Gagal ..."` followed by the thrown `error` object or `error.message`.
- Connection/lifecycle events (e.g., Redis connected) are reported via `console.log`.
- No `console.debug` or `console.info` usage was observed in the searched scope.

Enforced rules (none found):
- There is no lint rule, ESLint config, or TypeScript constraint that forbids or standardizes `console.*` usage.
- There is no CI step that scans for or rejects bare `console.log`/`console.error` calls.
- There is no documented logging convention in `.agents/`, `AGENTS.md`, or `README` files within this repository.

In short: the logging concern is effectively unimplemented beyond raw `console` calls scattered across controllers and lib modules, with no framework, levels, structure, or routing in place.