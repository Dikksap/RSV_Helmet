---
kind: design
name: Unify Barang listing behind a single GET /api/barang with q/sort, deprecating /search
source: session
category: adr
---

# Unify Barang listing behind a single GET /api/barang with q/sort, deprecating /search

_Source: coding plans from commit period 2adc062 → 594b391 — records intent at planning time; the implementation may lag or differ._

**Status:** proposed

## Context
The Barang list had two data paths: `GET /api/barang` (filtered, paginated) and `GET /api/barang/search` (keyword-only, capped at 50, non-paginated). Search could not be combined with filters, export duplicated ~120 lines of parsing, and the search route silently ignored filter params. The root cause was duplicated query-building logic across controllers.

## Decision drivers
- single source of truth for filtering/pagination/export
- backward compatibility with stale mobile/Electron builds
- no new shared state or cache wiring

## Considered options
- **Keep dual path and only raise the search cap** — pros: minimal change; cons: search still cannot combine with filters, cannot paginate or export; duplication remains
- **Delete `/api/barang/search` outright** — pros: cleanest API surface; cons: stale mobile/Electron builds would 404
- **Prefix-only (`startsWith`) search to use a B-tree index** — pros: indexable on large tables; cons: changes user-visible semantics (users paste code fragments); irrelevant at current ~5k rows

## Decision
Extend `GET /api/barang` with `q`, `sort`, `withGudangGroup`, `withRetur`; move all filter/sort/export parsing into a shared `parseBarangListQuery` in `backend/src/controller/barang/listQuery.ts`. Keep `/api/barang/search` as a documented shim that forwards to `listBarang({ q, limit: 50, sort: 'kode_asc' })` so stale clients keep working. Frontend deletes its `searchBarang` client and uses the unified endpoint.

## Consequences
One data path serves list, search, and export. The shim costs ~10 lines but preserves the wire contract `{ data, meta: { q, count } }`. `q` uses MySQL `LIKE '%...%'` (no index), acceptable at current volume; prefix/FULLTEXT is deferred until p95 degrades. Export now reuses the same filter object, fixing `gudang`/`pernahRetur` columns and `groupId`+`q` support.