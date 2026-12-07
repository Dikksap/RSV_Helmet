---
kind: design
name: Opt-in relation loading via `withGudangGroup`/`withRetur` flags instead of mutating the shared include
source: session
category: adr
---

# Opt-in relation loading via `withGudangGroup`/`withRetur` flags instead of mutating the shared include

_Source: coding plans from commit period 2adc062 → 594b391 — records intent at planning time; the implementation may lag or differ._

**Status:** proposed

## Context
`barangInclude` is used by both the admin list and the unauthenticated `GET /api/public/barang`. Adding `gudang`/`group` to the shared include would leak warehouse/dus names on the public endpoint and break its contract.

## Decision drivers
- public API contract stability
- avoid leaking internal location data
- minimize regression surface

## Considered options
- **Add gudang/group directly to the shared `barangInclude`** — pros: simpler model code; cons: leaks warehouse/dus names on `GET /api/public/barang`; changes that endpoint's payload
- **Duplicate a second include in listBarang** — pros: explicit per-call shape; cons: two similar include objects to maintain

## Decision
Keep `barangInclude` untouched for the public endpoint. Introduce `withGudangGroup` (swaps to `barangListInclude` carrying `group` + `gudang`) and `withRetur` (post-transaction `attachReturInfo`). Both default to `false` and are set explicitly by the admin list and export handlers.

## Consequences
Public endpoint stays unchanged (test `barang-publik.test.ts` passes without edits). Admin list and export pay the extra joins only when needed. Future consumers must opt in rather than accidentally receiving internal fields.