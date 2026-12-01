Flat collection of per-domain client files under `frontend/src/api/`, each exporting typed interfaces plus async functions that call a shared base URL (`import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000/api'`).

- `auth.ts` is the central identity module: it owns token/user storage in `localStorage` (`rsv_auth_token`, `rsv_auth_user`, `rsv_auth_permissions`), exposes `setAuth`/`clearAuth`/`getToken`/`getUser`/`isAuthenticated`/`isAdmin`/`hasPermission`, provides `authHeaders()` used by every other module, and integrates with Firebase via `../lib/firebase` for Google sign-in.
- `errors.ts` is a cross-cutting helper layer providing `getApiErrorMessage`, `getHttpErrorMessage`, and `reportApiConnection` (dispatches `rsv:api-connection` custom event) so callers can surface uniform Indonesian messages.
- Domain clients follow two patterns:
  - Simple CRUD clients (e.g. `masterData.ts`) define a local `request<T>(path, options)` that injects `Content-Type` + `Authorization` headers, redirects on 401, and parses JSON.
  - Feature-rich clients (e.g. `erp.ts`, `barang.ts`) define their own `apiFetch`/`request` wrapper plus per-endpoint functions; `erp.ts` additionally uses `URLSearchParams` for query building and returns raw `Response`-like bodies where needed.
- Each file is self-contained: it imports `authHeaders` / `redirectToLogin` from `./auth` but never the reverse, keeping dependency direction one-way toward auth.
- Test files (`*.test.ts`) sit alongside their source modules and exercise the same exported functions.