# Production Realization Components

<cite>
**Referenced Files in This Document**
- [DashboardTab.tsx](file://frontend/src/components/admin/RealisasiProduksi/DashboardTab.tsx)
- [InputTab.tsx](file://frontend/src/components/admin/RealisasiProduksi/InputTab.tsx)
- [JadwalTab.tsx](file://frontend/src/components/admin/RealisasiProduksi/JadwalTab.tsx)
- [RekapTab.tsx](file://frontend/src/components/admin/RealisasiProduksi/RekapTab.tsx)
- [utils.ts](file://frontend/src/components/admin/RealisasiProduksi/utils.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)
- [hasilProduksiHarian.ts](file://frontend/src/api/hasilProduksiHarian.ts)
- [hasilProduksiHarian controller](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts)
- [hasilProduksiHarian model](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts)
- [hasil-produksi-harian routes](file://backend/src/routes/hasil-produksi-harian.ts)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)

## Introduction
This document explains the production realization and execution components that bridge planned production with actual output. It covers:
- DashboardTab for production overview, KPIs, yield rate, progress, and per-stage performance.
- InputTab for daily data entry of variant output, reject, and stage-level realisasi.
- JadwalTab for schedule management, planned vs actual comparison, and autofill helpers.
- RekapTab for summary reports across all dates, with optional size grouping.
- Shared utilities in utils.ts for stage keys, date helpers, and calculation patterns.
- The end-to-end workflow from planning to recording daily production, validating inputs, tracking progress, analyzing variance, and generating realization reports.

The system supports real-time updates through last-update indicators, error handling via typed API errors, and data consistency through idempotency keys, business-date parsing, and strict input validation on both frontend and backend.

## Project Structure
The production realization feature spans React components under the admin RealisasiProduksi folder, shared API clients, and backend controllers/models for daily production records.

```mermaid
graph TB
subgraph "Frontend"
D["DashboardTab.tsx"]
I["InputTab.tsx"]
J["JadwalTab.tsx"]
R["RekapTab.tsx"]
U["utils.ts"]
PO["productionOrders.ts"]
HPAPI["hasilProduksiHarian.ts"]
end
subgraph "Backend"
HRoutes["hasil-produksi-harian routes"]
HCtrl["hasilProduksiHarian controller"]
HModel["hasilProduksiHarian model"]
end
D --> PO
I --> PO
J --> PO
R --> PO
I --> HPAPI
HPAPI --> HRoutes
HRoutes --> HCtrl
HCtrl --> HModel
```

**Diagram sources**
- [DashboardTab.tsx:1-226](file://frontend/src/components/admin/RealisasiProduksi/DashboardTab.tsx#L1-L226)
- [InputTab.tsx:1-99](file://frontend/src/components/admin/RealisasiProduksi/InputTab.tsx#L1-L99)
- [JadwalTab.tsx:1-800](file://frontend/src/components/admin/RealisasiProduksi/JadwalTab.tsx#L1-L800)
- [RekapTab.tsx:1-30](file://frontend/src/components/admin/RealisasiProduksi/RekapTab.tsx#L1-L30)
- [productionOrders.ts:1-296](file://frontend/src/api/productionOrders.ts#L1-L296)
- [hasilProduksiHarian.ts:1-219](file://frontend/src/api/hasilProduksiHarian.ts#L1-L219)
- [hasil-produksi-harian routes:1-18](file://backend/src/routes/hasil-produksi-harian.ts#L1-L18)
- [hasilProduksiHarian controller:1-236](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L236)
- [hasilProduksiHarian model:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)

**Section sources**
- [DashboardTab.tsx:1-226](file://frontend/src/components/admin/RealisasiProduksi/DashboardTab.tsx#L1-L226)
- [InputTab.tsx:1-99](file://frontend/src/components/admin/RealisasiProduksi/InputTab.tsx#L1-L99)
- [JadwalTab.tsx:1-800](file://frontend/src/components/admin/RealisasiProduksi/JadwalTab.tsx#L1-L800)
- [RekapTab.tsx:1-30](file://frontend/src/components/admin/RealisasiProduksi/RekapTab.tsx#L1-L30)
- [productionOrders.ts:1-296](file://frontend/src/api/productionOrders.ts#L1-L296)
- [hasilProduksiHarian.ts:1-219](file://frontend/src/api/hasilProduksiHarian.ts#L1-L219)
- [hasil-produksi-harian routes:1-18](file://backend/src/routes/hasil-produksi-harian.ts#L1-L18)
- [hasilProduksiHarian controller:1-236](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L236)
- [hasilProduksiHarian model:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)

## Core Components
- DashboardTab: Aggregates order summary, schedule, and realized rows to compute KPIs (target, realisasi, reject, yield rate, progress, remaining), per-item detail, per-division progress, daily trend, weekly progress, and donut charts.
- InputTab: Provides date navigation, lock/unlock behavior, stage-level realisasi inputs, variant-level realisasi inputs, totals, day status, and save actions.
- JadwalTab: Displays planned vs actual by date, stage totals, variant breakdown, progress, and actions like “Isi Realisasi” and “Tambah Finishgood”.
- RekapTab: Shows aggregated realization across all dates, toggleable by size, with target, baik, reject, and progress bars.
- utils.ts: Defines STAGE_KEYS, date formatting, shiftDay, todayKey, and shared calculation helpers used by tabs.

These components rely on productionOrders.ts for order, schedule, and realisasi APIs, and hasilProduksiHarian.ts for daily production record creation and listing.

**Section sources**
- [DashboardTab.tsx:1-226](file://frontend/src/components/admin/RealisasiProduksi/DashboardTab.tsx#L1-L226)
- [InputTab.tsx:1-99](file://frontend/src/components/admin/RealisasiProduksi/InputTab.tsx#L1-L99)
- [JadwalTab.tsx:1-800](file://frontend/src/components/admin/RealisasiProduksi/JadwalTab.tsx#L1-L800)
- [RekapTab.tsx:1-30](file://frontend/src/components/admin/RealisasiProduksi/RekapTab.tsx#L1-L30)
- [productionOrders.ts:1-296](file://frontend/src/api/productionOrders.ts#L1-L296)
- [hasilProduksiHarian.ts:1-219](file://frontend/src/api/hasilProduksiHarian.ts#L1-L219)

## Architecture Overview
The production realization flow connects UI tabs to API clients and backend services:

```mermaid
sequenceDiagram
participant User as "User"
participant Dashboard as "DashboardTab"
participant Input as "InputTab"
participant Jadwal as "JadwalTab"
participant PO as "productionOrders.ts"
participant HPAPI as "hasilProduksiHarian.ts"
participant Routes as "hasil-produksi-harian routes"
participant Ctrl as "hasilProduksiHarian controller"
participant Model as "hasilProduksiHarian model"
User->>Dashboard : Select order / view dashboard
Dashboard->>PO : getProductionOrderSummary()
Dashboard->>PO : getProductionSchedule()
Dashboard->>PO : getRealisasi()
Dashboard-->>User : KPIs, trends, division progress
User->>Input : Enter variant/stage realisasi
Input->>PO : saveRealisasi()
Input->>HPAPI : createHasilProduksi()
HPAPI->>Routes : POST /hasil-produksi-harian
Routes->>Ctrl : createHasilProduksiHandler()
Ctrl->>Model : createHasilProduksi()
Model-->>Ctrl : HasilProduksiRecord
Ctrl-->>HPAPI : 201 Created
HPAPI-->>Input : Success response
User->>Jadwal : View schedule / autofill
Jadwal->>PO : getProductionSchedule()
Jadwal->>PO : saveScheduleTarget()/saveScheduleAlloc()
```

**Diagram sources**
- [DashboardTab.tsx:1-226](file://frontend/src/components/admin/RealisasiProduksi/DashboardTab.tsx#L1-L226)
- [InputTab.tsx:1-99](file://frontend/src/components/admin/RealisasiProduksi/InputTab.tsx#L1-L99)
- [JadwalTab.tsx:1-800](file://frontend/src/components/admin/RealisasiProduksi/JadwalTab.tsx#L1-L800)
- [productionOrders.ts:127-273](file://frontend/src/api/productionOrders.ts#L127-L273)
- [hasilProduksiHarian.ts:198-219](file://frontend/src/api/hasilProduksiHarian.ts#L198-L219)
- [hasil-produksi-harian routes:11-15](file://backend/src/routes/hasil-produksi-harian.ts#L11-L15)
- [hasilProduksiHarian controller:118-177](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L118-L177)
- [hasilProduksiHarian model:698-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L698-L800)

## Detailed Component Analysis

### DashboardTab Analysis
DashboardTab computes:
- KPIs: target, realisasi, reject, yieldRate, progress, sisa, hariProduksi, status.
- Detail progress per item: aggregates dashRows by variantId, maps to order items, calculates progress and yield.
- Division progress: compares planned schedule rows with actual stage rows, computes mode-based daily target, rak conversion, and completion days.
- Daily trend and weekly progress: aggregates good/reject per date and groups into weeks.
- Charts: Bar for item detail, horizontal Bar for division progress, Line for daily trend, Donuts for completed vs remaining and quality split.

```mermaid
flowchart TD
Start(["DashboardTab render"]) --> LoadData["Load order summary, schedule, realisasi rows"]
LoadData --> ComputeKPI["Compute KPIs<br/>target, realisasi, reject, yield, progress, sisa"]
ComputeKPI --> DetailProgress["Aggregate by variantId<br/>map to items<br/>compute progress & yield"]
DetailProgress --> DivProgress["Compare planned vs actual by stage<br/>mode(targetHari)<br/>rak conversion"]
DivProgress --> TrendWeekly["Aggregate daily trend<br/>group by week"]
TrendWeekly --> RenderCharts["Render Bar/Line/Donut charts"]
RenderCharts --> End(["UI updated"])
```

**Diagram sources**
- [DashboardTab.tsx:30-116](file://frontend/src/components/admin/RealisasiProduksi/DashboardTab.tsx#L30-L116)
- [DashboardTab.tsx:118-222](file://frontend/src/components/admin/RealisasiProduksi/DashboardTab.tsx#L118-L222)

**Section sources**
- [DashboardTab.tsx:1-226](file://frontend/src/components/admin/RealisasiProduksi/DashboardTab.tsx#L1-L226)

### InputTab Analysis
InputTab provides:
- Date navigation with shiftDay and locking mechanism for historical dates.
- Stage-level realisasi inputs for each stage key, with reject tracking and status badges.
- Variant-level realisasi table showing rencana, finishgood, aktual, reject, and status.
- Totals for rencana, aktual, selisih; day status indicator; save button with saving state and locked guard.

```mermaid
flowchart TD
Start(["InputTab render"]) --> CheckLock["Check if date is locked"]
CheckLock --> StageInputs["Render stage inputs<br/>actual + reject"]
StageInputs --> VariantTable["Render variant table<br/>rencana, finishgood, aktual, reject"]
VariantTable --> Totals["Compute totals<br/>rencana, aktual, selisih"]
Totals --> SaveAction["Save realisasi<br/>validate canSave"]
SaveAction --> End(["Persisted or error shown"])
```

**Diagram sources**
- [InputTab.tsx:19-98](file://frontend/src/components/admin/RealisasiProduksi/InputTab.tsx#L19-L98)

**Section sources**
- [InputTab.tsx:1-99](file://frontend/src/components/admin/RealisasiProduksi/InputTab.tsx#L1-L99)

### JadwalTab Analysis
JadwalTab displays:
- Summary cards for total rencana, total aktual, selisih, and overall progress.
- Toolbar with date range filters.
- Legend explaining planned vs actual color coding.
- Main table with stages, variant list, jumlah, status, and actions (“Isi Realisasi”, “Tambah Finishgood”).
- Autofill support for adding missing finishgood entries.

```mermaid
flowchart TD
Start(["JadwalTab render"]) --> Summary["Compute summary<br/>total rencana, aktual, selisih, progress"]
Summary --> Table["Render schedule table<br/>stages, variants, jumlah, status"]
Table --> Actions["Actions:<br/>Isi Realisasi, Tambah Finishgood"]
Actions --> End(["User navigates or autofills"])
```

**Diagram sources**
- [JadwalTab.tsx:52-80](file://frontend/src/components/admin/RealisasiProduksi/JadwalTab.tsx#L52-L80)
- [JadwalTab.tsx:177-732](file://frontend/src/components/admin/RealisasiProduksi/JadwalTab.tsx#L177-L732)

**Section sources**
- [JadwalTab.tsx:1-800](file://frontend/src/components/admin/RealisasiProduksi/JadwalTab.tsx#L1-L800)

### RekapTab Analysis
RekapTab shows:
- Aggregated realization across all dates with target, baik, reject, and % progress.
- Toggle between without size and per size views.
- Progress bars and totals row.

```mermaid
flowchart TD
Start(["RekapTab render"]) --> Toggle["Toggle bySize"]
Toggle --> Table["Render rekap table<br/>item, size, target, baik, reject, pct"]
Table --> Totals["Compute totals<br/>target, baik, reject, pct"]
Totals --> End(["Report displayed"])
```

**Diagram sources**
- [RekapTab.tsx:3-29](file://frontend/src/components/admin/RealisasiProduksi/RekapTab.tsx#L3-L29)

**Section sources**
- [RekapTab.tsx:1-30](file://frontend/src/components/admin/RealisasiProduksi/RekapTab.tsx#L1-L30)

### Shared Utilities Analysis
utils.ts provides:
- STAGE_KEYS defining the production stages used across tabs.
- Date helpers: fmtDate, shiftDay, todayKey.
- Calculation patterns and types used by tabs for scheduling and realisasi.

These utilities ensure consistent stage labeling, date manipulation, and calculation logic across components.

**Section sources**
- [utils.ts](file://frontend/src/components/admin/RealisasiProduksi/utils.ts)

## Dependency Analysis
Components depend on:
- productionOrders.ts for order summaries, schedules, capacities, and realisasi endpoints.
- hasilProduksiHarian.ts for creating and listing daily production records.
- Backend routes/controllers/models for validation, idempotency, routing resolution, inventory posting, and WIP handling.

```mermaid
graph LR
Dashboard["DashboardTab"] --> PO["productionOrders.ts"]
Input["InputTab"] --> PO
Jadwal["JadwalTab"] --> PO
Rekap["RekapTab"] --> PO
Input --> HPAPI["hasilProduksiHarian.ts"]
HPAPI --> Routes["hasil-produksi-harian routes"]
Routes --> Ctrl["hasilProduksiHarian controller"]
Ctrl --> Model["hasilProduksiHarian model"]
```

**Diagram sources**
- [productionOrders.ts:127-273](file://frontend/src/api/productionOrders.ts#L127-L273)
- [hasilProduksiHarian.ts:198-219](file://frontend/src/api/hasilProduksiHarian.ts#L198-L219)
- [hasil-produksi-harian routes:11-15](file://backend/src/routes/hasil-produksi-harian.ts#L11-L15)
- [hasilProduksiHarian controller:118-177](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L118-L177)
- [hasilProduksiHarian model:698-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L698-L800)

**Section sources**
- [productionOrders.ts:1-296](file://frontend/src/api/productionOrders.ts#L1-L296)
- [hasilProduksiHarian.ts:1-219](file://frontend/src/api/hasilProduksiHarian.ts#L1-L219)
- [hasil-produksi-harian routes:1-18](file://backend/src/routes/hasil-produksi-harian.ts#L1-L18)
- [hasilProduksiHarian controller:1-236](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L236)
- [hasilProduksiHarian model:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)

## Performance Considerations
- DashboardTab uses useMemo to compute KPIs, detail progress, division progress, daily trend, and weekly progress, minimizing recomputation when inputs change.
- Chart rendering is constrained to visible ranges; daily trend slices to a limited number of points to avoid heavy datasets.
- JadwalTab renders expanded variant lists lazily (showing first three items and expand/collapse).
- InputTab disables editing for locked dates to prevent unnecessary state changes.
- Backend uses pagination and limits for listing results, and validates inputs early to reduce processing overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures: Frontend redirects to login on 401 responses.
- Invalid input: Backend returns structured error codes (e.g., INPUT_TIDAK_VALID, ROUTING_INVALID, BOM_NOT_FOUND) with messages; frontend surfaces user-friendly messages.
- Idempotency conflicts: Duplicate submissions are rejected with IDEMPOTENCY_CONFLICT; users should reload forms before retrying.
- WIP shortage: Backend returns WIP_KURANG with suggestions for transfer; frontend can guide users to create requests or transfers.
- Routing configuration errors: Ensure active routing stages match input/output items; otherwise ROUTING_INVALID is returned.

Error handling flows:
- Frontend request wrapper throws typed errors and handles 401 redirection.
- Backend controller maps domain errors to HTTP statuses and JSON payloads.
- Model layer enforces business rules and raises specific exceptions.

**Section sources**
- [hasilProduksiHarian.ts:100-165](file://frontend/src/api/hasilProduksiHarian.ts#L100-L165)
- [hasilProduksiHarian controller:76-116](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L76-L116)
- [hasilProduksiHarian model:23-56](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L23-L56)

## Conclusion
The production realization components provide a cohesive workflow from planning to execution:
- DashboardTab offers comprehensive visibility into targets, yields, progress, and per-division performance.
- InputTab enables accurate daily recording of variant outputs and stage-level realisasi with locking and validation.
- JadwalTab manages schedules, compares planned vs actual, and supports autofill for missing finishgoods.
- RekapTab generates summary reports across dates with size-based aggregation.
- Shared utilities standardize stage keys and date calculations.
- Backend ensures data integrity through robust validation, idempotency, routing checks, and inventory/WIP management.

Together, these components deliver reliable, auditable, and user-friendly production tracking with clear error handling and consistent data across input methods.

[No sources needed since this section summarizes without analyzing specific files]