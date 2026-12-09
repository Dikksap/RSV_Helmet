---
kind: error_handling
name: Error Handling Across Backend and Frontend
category: error_handling
scope:
    - '**'
source_files:
    - backend/src/app.ts
    - backend/src/middleware/auth.ts
    - backend/src/controller/barang/helpers.ts
    - backend/src/controller/barang/crud.controller.ts
    - backend/src/controller/barang/generate.controller.ts
    - backend/src/controller/barang/query.controller.ts
    - backend/src/controller/barang/scan.controller.ts
    - frontend/src/api/errors.ts
    - frontend/src/api/errors.test.ts
    - frontend/src/api/auth.ts
    - frontend/src/components/AppErrorBoundary.tsx
---

## Overview

The RSV Helmet Operator Platform uses a two-tier error-handling approach: the Express backend returns plain JSON `{ message }` responses with HTTP status codes, while the React frontend centralizes user-facing error messages in `frontend/src/api/errors.ts` and surfaces them via a global React Error Boundary.

There is no centralized error-type hierarchy (no custom `Error` subclasses or sentinel errors) on either side. Errors are represented as strings inside a `{ message }` envelope on the wire, and as thrown `Error` objects locally in the frontend API layer.

## Backend (Express)

### Response shape

Every controller responds directly through `res.status(...).json({ message })`. There is no global Express error handler (`app.use((err, req, res, next) => ...)`) registered in `backend/src/app.ts`; routes are mounted without wrapping them in an error middleware. The only top-level route is the health check at `/` returning `{ message: "API berjalan" }`.

### Centralized helpers in `backend/src/controller/barang/helpers.ts`

- `errorMessage(error, fallback)` — extracts `error.message` from an `Error`, otherwise returns the fallback string.
- `errorStatus(message)` — infers the HTTP status code by substring matching on the message:
  - contains `"tidak ditemukan"` → 404
  - contains `"tidak valid"`, `"Jumlah"`, or `"wajib"` → 400
  - otherwise → 500
  A comment notes that Prisma duplicate-key errors (P2002) are handled via this message-based fallback.
- `statusDeniedMessage(status)` — produces `Status '${status}' tidak diizinkan untuk role Anda` for 403 responses when a status is outside the caller's scope.

These helpers are imported by `crud.controller.ts`, `generate.controller.ts`, `scan.controller.ts`, `query.controller.ts`, and `status.controller.ts`, which use them to build consistent `{ message }` responses.

### Validation and business-rule errors

Controllers validate inputs inline and return 400/401/403/404 with descriptive Indonesian messages, e.g. `Parameter 'id' tidak valid`, `Barang tidak ditemukan`, `Akses ditolak. Memerlukan permission: ...`.

### Auth middleware (`backend/src/middleware/auth.ts`)

- `authenticate` — returns 401 `{ message: "Token tidak ditemukan" }` if no Bearer header; 401 `{ message: "Token sudah logout" }` if token is blacklisted; 401 `{ message: "Token tidak valid atau kedaluwarsa" }` on verification failure.
- `requireRole(...)` — re-reads the role from the database per request (comment explains this avoids stale JWT roles), returns 401 if no role, 403 with `Akses ditolak. Memerlukan role: ...`.
- `authorize` — loads `role`, `permissions`, and `statusView` from DB into `req.access`; returns 401 if account not found, 500 on DB lookup failure.
- `requirePermission(...)` — checks `req.access.permissions` against allowed codes; admin bypasses all permissions.

### Status-scope enforcement

`helpers.ts` exposes `barangScope(req)` and `isStatusInView(scope, status)` so controllers can deny access based on the caller's `statusView` scope, using `statusDeniedMessage` for the 403 body.

### No panic/recover

No `try/catch` around route registration and no `process.on('uncaughtException')` handlers were found in `app.ts`; unhandled promise rejections would propagate as Node's default behavior.

## Frontend (React/Vite)

### Centralized message utilities (`frontend/src/api/errors.ts`)

- `reportApiConnection(message)` — dispatches a `CustomEvent` named `rsv:api-connection` on `window` with the message, guarded by `typeof window !== "undefined"`.
- `getApiErrorMessage(error, fallback)` — maps `TypeError` (network failures) to `"Backend tidak dapat dihubungi..."`; otherwise returns `error.message` if present, else the fallback.
- `getHttpErrorMessage(status, message?, fallback?)` — prefers `message` from the server payload; falls back to Indonesian strings for 5xx (`"Server mengalami gangguan..."`) and 404 (`"Endpoint tidak ditemukan..."`); finally returns `` `Permintaan gagal (HTTP ${status}).` ``.

### API client pattern (`frontend/src/api/auth.ts`)

- `authFetch(path, init)` wraps `fetch`: on success it calls `reportApiConnection(null)`; on network failure it derives a message via `getApiErrorMessage` and throws `new Error(message, { cause: error })`.
- Every exported function (`login`, `loginWithGoogle`, `logout`, `updateProfile`, avatar operations, `checkSession`) follows the same shape: call `authFetch`, then check `response.ok`; if not ok, parse the JSON body (guarded by `.catch(() => null)`) and throw `new Error(getHttpErrorMessage(response.status, payload?.message, <contextual fallback>))`.
- `profileAvatarRequest` special-cases 401 to call `redirectToLogin()` before throwing.
- `redirectToLogin()` clears auth state, signs out of Firebase, and navigates to `/login?session=expired`.

### Global UI error boundary (`frontend/src/components/AppErrorBoundary.tsx`)

A class component implementing `getDerivedStateFromError` and `componentDidCatch` that logs via `console.error` and renders a full-page alert banner with a reload button and a link back to home. It does not forward errors to any telemetry service.

### Tests

`frontend/src/api/errors.test.ts` asserts the three behaviors of `getApiErrorMessage` and `getHttpErrorMessage` (network error mapping, preservation of server message, and 5xx fallback).

## Conventions Observed

- **Wire format**: backend always responds with `{ message: string }` plus an HTTP status code; there is no unified error object schema beyond that field.
- **Status inference**: `errorStatus` in `backend/src/controller/barang/helpers.ts` derives 400/404/500 from message substrings rather than from typed error codes.
- **Language**: all user-visible messages are in Indonesian; technical details (e.g. `error` field in some 500 responses) may leak raw values.
- **Frontend translation**: `getHttpErrorMessage` and `getApiErrorMessage` translate raw server payloads and network failures into localized strings; callers pass contextual fallbacks per operation.
- **Auth flow**: 401 responses trigger `redirectToLogin()` in the frontend API layer; the backend distinguishes missing token, revoked token, and invalid/expired token.
- **No global Express error handler**: `backend/src/app.ts` mounts routers without an `err, req, res, next` middleware, so uncaught exceptions inside routes do not go through a shared serializer.
- **No custom error types**: neither backend nor frontend defines domain-specific error classes; errors are strings and thrown `Error` instances.