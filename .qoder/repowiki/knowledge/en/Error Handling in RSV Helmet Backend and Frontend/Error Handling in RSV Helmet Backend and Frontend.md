---
kind: error_handling
name: Error Handling in RSV Helmet Backend and Frontend
category: error_handling
scope:
    - '**'
source_files:
    - backend/src/model/user/user.ts
    - backend/src/controller/user/user.ts
    - backend/src/middleware/auth.ts
    - backend/src/app.ts
    - frontend/src/api/errors.ts
    - frontend/src/components/AppErrorBoundary.tsx
    - frontend/src/api/auth.ts
---

## Overview

The repository uses a mixed, mostly ad-hoc error-handling approach across the TypeScript/Express backend and the React/Vite frontend. There is no single global error middleware; instead, controllers catch errors locally and map them to HTTP responses. The frontend centralizes user-facing message formatting in one module and wraps the app with a React Error Boundary.

## Backend (Express)

### Custom domain error type

`backend/src/model/user/user.ts` defines `UserError extends Error` carrying a `code: string` field, plus the sentinel constant `DIVISI_TIDAK_DITEMUKAN = "DIVISI_TIDAK_DITEMUKAN"`. Model functions throw `new UserError(DIVISI_TIDAK_DITEMUKAN, "Divisi tidak ditemukan")` when a referenced divisi does not exist. Controllers then branch on `error instanceof UserError` and `error.code === DIVISI_TIDAK_DITEMUKAN` to return 404 vs 400 with `{ message, kode }`.

This pattern is used only in the user module so far — other modules throw plain `new Error("...")` strings (e.g. `barang.generate.ts`, `barang.status.ts`, `tanggalBisnis.ts`).

### Prisma error code mapping

Controllers consistently inspect `error?.code` against Prisma error codes:
- `P2002` → duplicate unique constraint → mapped to HTTP 409 (`Email sudah terdaftar`) or 400 depending on context.
- `P2025` → record not found → mapped to HTTP 404 (`User tidak ditemukan`, etc.).

Checks are written defensively as `if (error && typeof error === "object" && "code" in error && error.code === "P2025")` in several files (`auth.ts`, `gudang.ts`, `item.ts`, `firebase.ts`) and more concisely as `error?.code === "P2025"` elsewhere.

### File-system / I/O errors

File operations check for `ENOENT` (e.g. `backend/src/controller/auth/auth.ts`, `backend/src/controller/item/item.ts`) to produce friendly messages when uploaded assets are missing.

### Application-level sentinel codes

Beyond Prisma codes, the codebase also uses its own string codes attached to thrown objects:
- `GROUP_FULL` is assigned via `error.code = "GROUP_FULL"` in `backend/src/model/barangGroup/barangGroup.ts` and matched in `backend/src/controller/barangGroup/barangGroup.ts`.

### Catch-and-map pattern in controllers

Every controller handler follows the same shape: wrap body in `try { ... } catch (error: any) { ... }`, branch on `instanceof UserError`, then on `error.code`, then fall through to `res.status(500).json({ message: "...", error })`. This is repeated across `user.ts`, `auth.ts`, `gudang.ts`, `divisi.ts`, `color.ts`, `size.ts`, `batch.ts`, `karyawan.ts`, `barang/crud.controller.ts`, `barang/export.controller.ts`, `barang/generate.controller.ts`, `barang/scan.controller.ts`, `barang/status.controller.ts`, `bom/resolver.ts`, and others.

### No global Express error handler

`backend/src/app.ts` registers routes but does **not** register an `app.use((err, req, res, next) => {...})` error-handling middleware. Unhandled promise rejections and uncaught exceptions therefore bubble to Node's default behavior rather than being converted to JSON responses.

### Auth middleware errors

`backend/src/middleware/auth.ts` returns explicit JSON responses directly from middleware:
- Missing/invalid Bearer token → 401 `{ message: "Token tidak ditemukan" | "Token tidak valid atau kedaluwarsa" }`.
- Revoked token → 401 `{ message: "Token sudah logout" }`.
- Role lookup failure → 500 `{ message: "Gagal memverifikasi role", error }`.
- Forbidden role → 403 `{ message: "Akses ditolak. Memerlukan role: ..." }`.
- Permission lookup failure → 500 `{ message: "Gagal memverifikasi permission", error }`.
- Forbidden permission → 403 `{ message: "Akses ditolak. Memerlukan permission: ..." }`.

## Frontend (React + Vite)

### Centralized message helpers

`frontend/src/api/errors.ts` exports:
- `API_UNAVAILABLE_MESSAGE` — Indonesian text for network failures.
- `reportApiConnection(message)` — dispatches a `CustomEvent` named `rsv:api-connection` on `window`.
- `getApiErrorMessage(error, fallback)` — converts `TypeError` (network down) to `API_UNAVAILABLE_MESSAGE`, otherwise returns `error.message` or `fallback`.
- `getHttpErrorMessage(status, message?, fallback?)` — prefers server `message`; falls back to hardcoded Indonesian strings for 5xx (`Server mengalami gangguan...`), 404 (`Endpoint tidak ditemukan...`), and finally `` Permintaan gagal (HTTP ${status}). ``

These helpers are consumed by API modules such as `frontend/src/api/auth.ts`, which throw `new Error(getHttpErrorMessage(response.status, payload?.message, "..."))` on non-OK responses.

### Error boundary

`frontend/src/components/AppErrorBoundary.tsx` is a class component wrapping the app. It sets `hasError` via `getDerivedStateFromError`, logs via `console.error("Kesalahan saat merender aplikasi:", ...)`, and renders a full-page alert UI offering "Muat ulang" (reload) and "Kembali ke beranda" (go home).

### Network error handling in API layer

Each `frontend/src/api/*.ts` file wraps `fetch` calls in `try/catch`, inspects `response.status`, and throws `new Error(...)` using `getHttpErrorMessage`. Some modules additionally try to parse `response.json()` inside a nested try/catch to extract `payload.message` before falling back.

## Conventions observed

- Backend controller handlers use `try/catch` blocks that branch on `error instanceof UserError`, then `error.code`, then Prisma codes (`P2002`, `P2025`), then `ENOENT`, then default to 500.
- Domain-specific validation errors are expressed as `throw new UserError(CODE, message)` with a string code constant exported alongside the class.
- Prisma errors are detected by string-matching `error.code` rather than importing Prisma error classes.
- Authentication/authorization failures are returned as JSON from middleware with consistent keys (`message`, sometimes `kode`).
- Frontend normalizes all user-visible error text through `getHttpErrorMessage` / `getApiErrorMessage` in `frontend/src/api/errors.ts`.
- Frontend catches render-time crashes with `AppErrorBoundary` and surfaces a reload/home action.
- There is no centralized Express error middleware; error conversion lives per-controller.
- No `panic`/`recover` equivalents exist (TypeScript/Node); uncaught exceptions are not globally handled in the backend.