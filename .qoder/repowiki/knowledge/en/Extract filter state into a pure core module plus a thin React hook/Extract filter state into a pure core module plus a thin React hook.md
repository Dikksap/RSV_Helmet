---
kind: design
name: Extract filter state into a pure core module plus a thin React hook
source: session
category: adr
---

# Extract filter state into a pure core module plus a thin React hook

_Source: coding plans from commit period 2adc062 → 594b391 — records intent at planning time; the implementation may lag or differ._

**Status:** proposed

## Context
`DaftarBarang.tsx` held 15 `useState` declarations, inline filter-parsing logic, duplicate option fetching, and tightly coupled UI concerns (chips, labels, status options) making it hard to test and refactor.

## Decision drivers
- testability of filter invariants
- separation of state from UI rendering
- reusability across pages

## Considered options
- **Keep filter state inline in the page component** — pros: fewer files; cons: hard to unit-test exclusivity/page-reset rules; couples state to chips/status options
- **URL-synced filter state** — pros: shareable links; cons: large diff, no bug value in this pass
- **A Redux/Zustand store** — pros: global state; cons: unnecessary complexity for one page's filters

## Decision
Create `frontend/src/lib/barangFilters.ts` (pure `patchFilters`/`toListParams`/`activeFilterCount`/`describeFilters`) and `frontend/src/lib/useBarangFilters.ts` (owns `useState`, 400 ms debounce, memoized params, request key). The page swaps in the hook and passes props down; no option fetching, labels, or chips live in the hook.

## Consequences
Filter invariants (page reset, gudang↔tanpaGudang, dus↔tanpaDus, preset↔manual date) are unit-tested independently of React. The hook has a hard review gate (>100 lines = reject) to prevent scope creep. Existing page CRUD/bulk/modal code is left untouched during the swap.