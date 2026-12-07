Flat collection of standalone Markdown documents with no build step or cross-file imports; each file is a self-contained record:
- `audit-material-traceability-2026-11.md` — pre-implementation audit of the legacy PH/HP/FG three-path architecture (source-of-truth: schema + migrations + source + tests).
- `implementation-report-2026-11.md` — post-implementation verification of the canonical HP flow, single ledger (`InventoryMovement` + `StockBalance`), FINISHGOOD via scan, BOM resolver, routing, and reporting endpoints.
- `frontend-integration-2026-11.md` — maps backend changes to React/Vite pages, API layer files, and form/report components in `frontend/src`.
- `api-publik-barang.md` — read-only public `/api/public/barang*` contract (no auth, CORS open) with request/response examples.
- `google-oauth-firebase.md` — end-to-end guide for Google login via Firebase Auth + Admin SDK, including env vars, service account mounting, and deployment steps.
Dependency direction is one-way: later docs reference earlier ones (e.g. frontend doc cites the implementation report and audit), but there are no executable artifacts inside this module.