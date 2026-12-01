---
kind: logging_system
name: Console-Based Logging with No Centralized Framework
category: logging_system
scope:
    - '**'
source_files:
    - backend/api/index.ts
    - backend/src/websocket/socket.ts
    - backend/src/lib/redis.ts
    - backend/src/lib/tokenBlacklist.ts
    - backend/src/controller/auth/auth.ts
    - backend/src/controller/item/item.ts
    - backend/scripts/smoke-reports.ts
    - frontend/src/components/AppErrorBoundary.tsx
    - frontend/src/api/auth.ts
    - telegram_bot/src/bot.ts
    - telegram_bot/src/handlers/chat.handler.ts
    - telegram_bot/src/services/openrouter.service.ts
---

## What system/approach is used

The repository has **no centralized logging framework**. There is no `pino`, `winston`, `bunyan`, `debug`, or any other logger dependency declared in any `package.json`. All three Node.js components — the Express backend (`backend/`), the React/Vite frontend (`frontend/`), and the Telegram bot (`telegram_bot/`) — write output directly to the process stdout/stderr via the built-in `console.log`, `console.error`, and (in the Telegram bot) `console.warn`.

No structured log fields, log levels, request IDs, correlation IDs, or log sinks are configured. Output is plain text concatenated strings.

## Key files where logging occurs

- `backend/api/index.ts` — prints server startup messages (`Server berjalan di http://0.0.0.0:${PORT}`, `WebSocket berjalan di ws://0.0.0.0:${PORT}`).
- `backend/src/lib/redis.ts` — logs Redis connection success and errors.
- `backend/src/websocket/socket.ts` — logs Redis publisher/subscriber failures and broadcast errors.
- `backend/src/controller/auth/auth.ts` — logs Google login, avatar upload/save/delete failures.
- `backend/src/controller/item/item.ts` — logs item image read/save/delete failures.
- `backend/src/lib/tokenBlacklist.ts` — logs token revoke/check failures.
- `backend/scripts/smoke-reports.ts` — uses a `print(label, value)` helper wrapping `console.log` for smoke-test output.
- `frontend/src/components/AppErrorBoundary.tsx` — catches React render errors and calls `console.error`.
- `frontend/src/api/auth.ts`, `frontend/src/layouts/RoleLayout.tsx`, `frontend/src/lib/firebase.ts`, `frontend/src/pages/public/CetakLabel.tsx` — scattered `console.error` calls for API/cache/Firebase/print failures.
- `telegram_bot/src/bot.js` / `bot.ts` — prints bot startup and unhandled update errors.
- `telegram_bot/src/handlers/chat.handler.ts` — logs OpenRouter rate-limiting (429/402) and fallback behavior.
- `telegram_bot/src/services/openrouter.service.ts` — logs retry attempts on 429 responses.

## Architecture and conventions

- **Per-component, ad-hoc logging**: Each module decides locally whether to call `console.log`/`console.error`/`console.warn`. There is no shared logger utility, no middleware that wraps requests, and no global error handler that formats exceptions.
- **Language of messages**: Error messages are written in Indonesian (e.g. `"Gagal login dengan Google:"`, `"Token tidak valid atau kedaluwarsa"`, `"Kesalahan saat merender aplikasi:"`). Startup/status messages use emoji prefixes in the Telegram bot (`🤖 Telegram bot berjalan...`, `⏰ Laporan otomatis dijadwalkan...`).
- **Level usage is informal**:
  - `console.log` is used for startup, progress, and informational traces.
  - `console.error` is used for failures and unexpected conditions.
  - `console.warn` appears only in the Telegram bot's OpenRouter integration to signal recoverable conditions (rate limits, credits exhausted).
- **No log filtering by component or level**: Because there is no framework, filtering relies entirely on the runtime environment (e.g. Docker/container stderr capture, systemd journal, or shell redirection).
- **No request-scoped context**: Request identifiers, user IDs, paths, or response times are not attached to log lines. The only contextual data comes from string interpolation at the call site.
- **Frontend vs backend separation**: Frontend code uses browser `console.*`; backend and bot use Node `console.*`. There is no shared logging library between them.

## Conventions and constraints observed

- **Convention**: Failures in controllers/libraries are reported via `console.error` with an Indonesian prefix describing what failed (e.g. `"Gagal mengirim gambar avatar:"`, `"Gagal membaca unggahan gambar:"`). This pattern is repeated across `controller/auth/auth.ts`, `controller/item/item.ts`, `lib/imageStorage.ts`, `lib/tokenBlacklist.ts`, and `websocket/socket.ts`.
- **Convention**: Bot startup and scheduling status messages use `console.log` with emoji markers (`🤖`, `⏰`) so they stand out in terminal output.
- **Constraint (informal)**: The Telegram bot's OpenRouter integration treats HTTP 429 and 402 as special cases — it logs them via `console.warn` and implements retry/fallback logic rather than throwing. This is the only place in the repo where a warning-level path carries operational semantics beyond "something went wrong".
- **Not enforced by tooling**: There is no ESLint rule, lint configuration, or CI check that bans `console.*` or mandates a structured logger. The absence of such rules means new code can freely add more `console.log`/`console.error` calls without build-time feedback.
- **No audit trail in logs**: Authentication and authorization flows (see `middleware/auth.ts`) do not emit log entries for successful/failed auth, role checks, or permission denials, even though those are security-sensitive operations.