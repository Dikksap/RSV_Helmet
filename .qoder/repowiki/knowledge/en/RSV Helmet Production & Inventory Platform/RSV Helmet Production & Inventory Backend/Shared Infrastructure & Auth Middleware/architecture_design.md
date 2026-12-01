Two sub-trees with a clear dependency direction: `src/middleware/auth.ts` depends on `src/lib/*`, never the reverse.

- Database layer (`prisma.ts`) exports a singleton `PrismaClient` backed by `@prisma/adapter-mariadb` with a MariaDB connection pool; it also re-exports a transaction-safe client type.
- Cache layer (`redis.ts`) is a singleton `ioredis` client initialized lazily from `REDIS_URL`; every cache consumer (`barangCache.ts`, `notificationCache.ts`, `tokenBlacklist.ts`) imports this shared instance rather than constructing its own.
- External integrations are isolated per provider: `firebase.ts` (Firebase Admin SDK with service-account JSON or file, custom `FirebaseConfigError` / `FirebaseTokenError`), `mekari.ts` (HMAC-SHA256 signed HTTP calls to Mekari Jurnal), and `imageStorage.ts` (multer + sharp, writes WebP under `UPLOADS_DIR`).
- Auth pipeline in `middleware/auth.ts` composes three middlewares — `authenticate` (JWT verify + blacklist check), `requireRole` (role read from DB via `getUserRole`), `authorize` (role+permissions via `getRoleAccess`), `requirePermission` (permission gate) — and augments Express `Request` with `user` and `access`.
- Business helpers (`divisiScope.ts`, `tanggalBisnis.ts`) are pure functions derived from `RoleAccess` and `Intl.DateTimeFormat` in `Asia/Jakarta`.

Dependency direction is strictly outward: middleware → lib utilities → external clients; no cross-imports between sibling libs except `tokenBlacklist.ts → redis.ts`.