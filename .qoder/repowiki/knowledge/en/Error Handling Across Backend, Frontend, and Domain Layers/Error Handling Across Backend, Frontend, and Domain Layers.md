---
kind: error_handling
name: Error Handling Across Backend, Frontend, and Domain Layers
category: error_handling
scope:
    - '**'
source_files:
    - backend/src/app.ts
    - backend/src/middleware/auth.ts
    - backend/src/model/quality/qualityError.ts
    - backend/src/model/quality/quality.ts
    - backend/src/controller/auth/auth.ts
    - frontend/src/api/errors.ts
    - frontend/src/api/errors.test.ts
    - frontend/src/components/AppErrorBoundary.tsx
    - frontend/src/api/auth.ts
---

## Overview

The RSV Helmet Production & Inventory Platform uses three complementary error-handling strategies:

1. **Backend (Express/TypeScript)** — Controllers and middleware return HTTP responses directly via `res.status(...).json({ message })`. There is no centralized Express error-handler middleware; uncaught errors bubble to Node's default process-level handler.
2. **Domain-layer sentinel errors** — A typed `QualityError` class encapsulates business-rule violations with a finite set of string codes, thrown from domain logic and caught by controllers.
3. **Frontend (React/Vite)** — A small utility module (`frontend/src/api/errors.ts`) normalizes network failures into user-facing Indonesian messages, plus an `AppErrorBoundary` React component that catches synchronous render-time crashes.

There is no `panic/recover` equivalent (this is not Go), no structured logging framework, and no global exception-to-HTTP mapper on the server side.

---

## Backend: Controller/Middleware Response Pattern

### Central file
- `backend/src/app.ts` — mounts all route modules under `/api/*` prefixes. It does **not** register any `app.use((err, req, res, next) => ...)` error handler, so unhandled promise rejections or thrown exceptions are not converted to JSON responses.

### Auth middleware (`backend/src/middleware/auth.ts`)
- `authenticate` returns `401 { message }` for missing Bearer header, revoked tokens, and invalid/expired JWTs.
- `requireRole` / `adminOnly` return `401` when `req.user` is absent, `403` when the role is not allowed, and `500` when the database lookup fails.
- `authorize` loads role + permissions from the DB and attaches them to `req.access`; it returns `401` for unknown accounts and `500` on DB failure.
- `requirePermission` returns `401` if `req.access` is missing and `403` otherwise.

All error responses follow the shape `{ message: string }`, sometimes augmented with the raw `error` object (e.g. `"Gagal memverifikasi role", error`).

### Controllers
Controllers in `backend/src/controller/*/` validate inputs inline and return `400` for malformed fields, `401`/`403` for authz failures, and `500` for unexpected failures. Example from `controller/auth/auth.ts`:

```ts
return res.status(400).json({ message: "Field 'email' wajib diisi" });
```

No shared `sendError(res, code, message)` helper exists; each controller writes its own response.

---

## Domain Sentinel Errors: `QualityError`

`backend/src/model/quality/qualityError.ts` defines a single sentinel type:

```ts
export class QualityError extends Error {
  constructor(
    public readonly code: "INPUT_INVALID" | "INSPECTION_NOT_FOUND" | "INSPECTION_FINALIZED" | ...
    message: string,
  ) {
    super(message);
    this.name = "QualityError";
  }
}
```

The `code` union is exhaustive (~20 domain-specific codes such as `REPAIR_SCOPE_DENIED`, `ROUTING_INVALID`, `STOCKTAKE_CONFLICT`). All domain logic lives in `backend/src/model/quality/quality.ts`, which throws `QualityError` for every business-rule violation (e.g. variant required, defect assignment mismatch, repair quantity exceeded).

Usage pattern in `quality.ts`:

```ts
throw new QualityError("VARIANT_REQUIRED", "Varian wajib untuk hasil QC yang lolos");
throw new QualityError("REPAIR_SCOPE_DENIED", "Penugasan hanya dapat dikerjakan oleh divisi yang ditugaskan");
```

These are caught at the controller layer where the route handler translates them into HTTP responses (typically `400` for input/domain errors, `404` for not-found).

---

## Frontend: API Error Utilities + Error Boundary

### `frontend/src/api/errors.ts`
Two pure functions normalize errors into Indonesian strings:

- `getApiErrorMessage(error: unknown, fallback: string)` — maps `TypeError` (network unreachable) to `"Backend tidak dapat dihubungi..."`; otherwise returns `error.message` or `fallback`.
- `getHttpErrorMessage(status, message?, fallback?)` — prefers `message` from the server payload; falls back to localized status-based messages (`5xx` → `"Server mengalami gangguan..."`, `404` → `"Endpoint tidak ditemukan..."`, else `"Permintaan gagal (HTTP ${status})."`).
- `reportApiConnection(message)` dispatches a `CustomEvent` named `rsv:api-connection` on `window` so UI components can show a connection banner.

### Usage across frontend API clients
Every API client (e.g. `frontend/src/api/auth.ts`) wraps fetch calls like:

```ts
try {
  const response = await fetch(...);
  if (!response.ok) throw new Error(getHttpErrorMessage(response.status, payload?.message, "Email atau password salah"));
} catch (error) {
  reportApiConnection(message); // surface connectivity loss
  throw new Error(getApiErrorMessage(error, "Gagal menghubungi server API"));
}
```

### `frontend/src/components/AppErrorBoundary.tsx`
A class-component React `ErrorBoundary` catches synchronous render errors, logs them via `console.error`, and renders a static Indonesian error page with a reload button and a link back to home. It is mounted at the app root.

### Tests
`frontend/src/api/errors.test.ts` asserts the two normalization helpers against `TypeError`, plain `Error`, and `503` status — ensuring the localized messages stay stable.

---

## Architecture & Conventions Observed

| Layer | Mechanism | Convention |
|---|---|---|
| Backend routes | Direct `res.status(code).json({ message })` | No global error middleware; each route handles its own try/catch |
| Backend middleware | `authenticate`, `requireRole`, `authorize`, `requirePermission` | Return `401`/`403`/`500` with `{ message }` |
| Domain logic | Throw typed sentinel classes (currently only `QualityError`) | Business-rule violations use a `code` + `message` pair |
| Frontend API layer | `getApiErrorMessage` / `getHttpErrorMessage` | Network errors get a localized Indonesian message; server payloads are forwarded when present |
| Frontend UI | `AppErrorBoundary` | Catches render-time crashes and shows a static recovery UI |
| Connectivity | `reportApiConnection` + `API_CONNECTION_EVENT` CustomEvent | Components subscribe to detect offline state |

---

## Conventions and Constraints

- **Response shape**: Backend error responses consistently use `{ message: string }` (sometimes with a raw `error` field attached). This is enforced by the uniform usage in `middleware/auth.ts` and `controller/auth/auth.ts`.
- **Localized messages**: User-facing strings are written in Indonesian throughout both backend responses and frontend utilities — no i18n framework is used.
- **Domain error taxonomy**: `QualityError.code` is a closed union literal; adding a new domain error requires updating the union, which TypeScript enforces at compile time.
- **Auth flow separation**: Authentication (`authenticate`) is decoupled from authorization (`requireRole` / `authorize` / `requirePermission`), and the latter re-reads roles from the database rather than trusting the token — documented in the middleware comments.
- **Frontend error propagation**: API client methods throw `Error` objects whose `message` is already normalized through `getHttpErrorMessage`, so calling code receives a human-readable string rather than raw HTTP details.
- **No global Express error handler**: `backend/src/app.ts` contains no `app.use((err, req, res, next) => ...)`. Unhandled promise rejections and thrown exceptions therefore propagate to Node's default unhandled-rejection behavior rather than being turned into JSON responses.
- **No `panic`/`recover`**: The project is JavaScript/TypeScript; there is no equivalent construct.