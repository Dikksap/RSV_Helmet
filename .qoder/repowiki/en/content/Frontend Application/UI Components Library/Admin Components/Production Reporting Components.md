# Production Reporting Components

<cite>
**Referenced Files in This Document**
- [LaporanProduksiContent.tsx](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx)
- [FinishedGoodsTab.tsx](file://frontend/src/components/admin/LaporanProduksi/FinishedGoodsTab.tsx)
- [MaterialConsumptionTab.tsx](file://frontend/src/components/admin/LaporanProduksi/MaterialConsumptionTab.tsx)
- [ReconciliationTab.tsx](file://frontend/src/components/admin/LaporanProduksi/ReconciliationTab.tsx)
- [TraceabilityTab.tsx](file://frontend/src/components/admin/LaporanProduksi/TraceabilityTab.tsx)
- [PeriodFilter.tsx](file://frontend/src/components/admin/LaporanProduksi/PeriodFilter.tsx)
- [WarningsBanner.tsx](file://frontend/src/components/admin/LaporanProduksi/WarningsBanner.tsx)
- [types.ts](file://frontend/src/components/admin/LaporanProduksi/types.ts)
- [reports.ts (frontend API)](file://frontend/src/api/reports.ts)
- [reports.ts (backend controller)](file://backend/src/controller/reports/reports.ts)
- [reports.ts (backend model)](file://backend/src/model/reports/reports.ts)
- [genealogy.ts](file://backend/src/model/reports/genealogy.ts)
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
10. [Appendices](#appendices)

## Introduction
This document explains the production reporting and analytics components used to generate Finished Goods summaries, track material consumption, reconcile production with finished goods, and trace product lineage. It covers the main container, tabbed interfaces, date range filter, shared types, warning banners, data aggregation patterns, chart-ready data structures, and backend processing logic. The goal is to help developers and analysts understand how reports are built, how data flows from filters to charts, and how to optimize performance for large datasets.

## Project Structure
The production reporting feature spans frontend React components, a frontend API client, backend controllers, backend report models, and a genealogy utility for lot-based material tracing.

```mermaid
graph TB
subgraph "Frontend"
LPC["LaporanProduksiContent.tsx"]
FG["FinishedGoodsTab.tsx"]
MC["MaterialConsumptionTab.tsx"]
REC["ReconciliationTab.tsx"]
TR["TraceabilityTab.tsx"]
PF["PeriodFilter.tsx"]
WB["WarningsBanner.tsx"]
TYP["types.ts"]
RAPIS["reports.ts (frontend API)"]
end
subgraph "Backend"
RC["reports.ts (controller)"]
RM["reports.ts (model)"]
GEN["genealogy.ts"]
end
LPC --> FG
LPC --> MC
LPC --> REC
LPC --> TR
LPC --> PF
LPC --> TYP
FG --> RAPIS
MC --> RAPIS
REC --> RAPIS
TR --> RAPIS
RAPIS --> RC
RC --> RM
RM --> GEN
```

**Diagram sources**
- [LaporanProduksiContent.tsx:21-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L21-L131)
- [FinishedGoodsTab.tsx:32-59](file://frontend/src/components/admin/LaporanProduksi/FinishedGoodsTab.tsx#L32-L59)
- [MaterialConsumptionTab.tsx:84-113](file://frontend/src/components/admin/LaporanProduksi/MaterialConsumptionTab.tsx#L84-L113)
- [ReconciliationTab.tsx:15-42](file://frontend/src/components/admin/LaporanProduksi/ReconciliationTab.tsx#L15-L42)
- [TraceabilityTab.tsx:27-60](file://frontend/src/components/admin/LaporanProduksi/TraceabilityTab.tsx#L27-L60)
- [PeriodFilter.tsx:21-31](file://frontend/src/components/admin/LaporanProduksi/PeriodFilter.tsx#L21-L31)
- [reports.ts (frontend API):178-237](file://frontend/src/api/reports.ts#L178-L237)
- [reports.ts (backend controller):22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [reports.ts (backend model):63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [genealogy.ts:56-140](file://backend/src/model/reports/genealogy.ts#L56-L140)

**Section sources**
- [LaporanProduksiContent.tsx:30-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L30-L131)
- [reports.ts (frontend API):178-237](file://frontend/src/api/reports.ts#L178-L237)
- [reports.ts (backend controller):22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [reports.ts (backend model):63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [genealogy.ts:56-140](file://backend/src/model/reports/genealogy.ts#L56-L140)

## Core Components
- LaporanProduksiContent: Main container that manages tabs, master data loading, filter state, and renders the active tab.
- PeriodFilter: Date range selector plus product, variant, division, item, and optional status filters.
- WarningsBanner: Displays structured warnings returned by reports.
- types.ts: Shared filter state, default period, conversion helpers, and formatting utilities.
- Tab components:
  - FinishedGoodsTab: Summary and per-variant breakdown of output vs first FINISHGOOD.
  - MaterialConsumptionTab: Actual vs theoretical consumption with BOM projection.
  - ReconciliationTab: Production-to-finished-goods reconciliation and WIP summary.
  - TraceabilityTab: Unit-level traceability with production documents, lot, materials, and status history.

Key responsibilities:
- Filter normalization and validation.
- Data fetching via the frontend API client.
- Error handling and user-facing messages.
- Rendering KPI-like cards and tables suitable for charting.

**Section sources**
- [LaporanProduksiContent.tsx:30-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L30-L131)
- [PeriodFilter.tsx:21-158](file://frontend/src/components/admin/LaporanProduksi/PeriodFilter.tsx#L21-L158)
- [WarningsBanner.tsx:15-34](file://frontend/src/components/admin/LaporanProduksi/WarningsBanner.tsx#L15-L34)
- [types.ts:3-52](file://frontend/src/components/admin/LaporanProduksi/types.ts#L3-L52)

## Architecture Overview
The system follows a layered architecture:
- UI layer: Tabs render KPIs and tables; they do not perform business logic.
- Client API layer: Builds query parameters, handles authentication headers, and maps errors.
- Controller layer: Validates queries, enforces business dates, applies role-based scope, and delegates to models.
- Model layer: Performs aggregations, BOM explosion, lot genealogy expansion, and returns typed report payloads.
- Genealogy layer: Traces material leaf quantities across split/merge lots and transfers.

```mermaid
sequenceDiagram
participant User as "User"
participant Tab as "Report Tab"
participant API as "reports.ts (frontend)"
participant Ctrl as "reports.ts (controller)"
participant Mod as "reports.ts (model)"
participant Gen as "genealogy.ts"
User->>Tab : Change filters or basis
Tab->>API : get*() with ReportFilters
API->>Ctrl : HTTP GET /reports/*
Ctrl->>Ctrl : parseQuery() validate & scope
Ctrl->>Mod : get*() with ReportFilter
Mod->>Gen : leavesForLotQuantity() when needed
Gen-->>Mod : Leaf quantities + incomplete flags
Mod-->>Ctrl : Typed report payload
Ctrl-->>API : JSON response
API-->>Tab : Parsed result
Tab->>Tab : Render KPIs, tables, warnings
```

**Diagram sources**
- [reports.ts (frontend API):178-237](file://frontend/src/api/reports.ts#L178-L237)
- [reports.ts (backend controller):22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [reports.ts (backend model):63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [genealogy.ts:234-248](file://backend/src/model/reports/genealogy.ts#L234-L248)

## Detailed Component Analysis

### LaporanProduksiContent
Responsibilities:
- Loads master data (products, variants, divisions, items).
- Locks divisiId for non-admin users.
- Normalizes filters per tab; disables status filter except for Traceability.
- Renders PeriodFilter and tab navigation.
- Delegates rendering to the selected tab component.

Data flow:
- Master data fetches run once on mount.
- Filters are converted to ReportFilters using toReportFilters.
- Each tab receives normalized filters and fetches its own report.

Error handling:
- Shows error banner if master data fails.
- Loading spinner while master data loads.

```mermaid
flowchart TD
Start(["Mount LaporanProduksiContent"]) --> LoadMaster["Load products, variants, divisions, items"]
LoadMaster --> BuildFilters["Build ReportFilters<br/>disable status unless Traceability"]
BuildFilters --> RenderUI["Render PeriodFilter + Tabs"]
RenderUI --> ActiveTab{"Active tab?"}
ActiveTab --> |FG| FGTab["FinishedGoodsTab"]
ActiveTab --> |Konsumsi| MCTab["MaterialConsumptionTab"]
ActiveTab --> |Trace| TRTab["TraceabilityTab"]
ActiveTab --> |Rekonsiliasi| RCTab["ReconciliationTab"]
```

**Diagram sources**
- [LaporanProduksiContent.tsx:46-76](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L46-L76)
- [LaporanProduksiContent.tsx:103-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L103-L131)

**Section sources**
- [LaporanProduksiContent.tsx:30-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L30-L131)

### PeriodFilter
Responsibilities:
- Provides from/to date inputs.
- Product and dependent Variant dropdowns.
- Division and Item selectors.
- Optional Status selector for Traceability.
- Reset to current month.

State management:
- Controlled by LaporanFiltersState.
- onChange patches state; parent normalizes to ReportFilters.

Validation:
- Enforces from ≤ to via HTML attributes.
- Converts empty strings to null IDs in toReportFilters.

**Section sources**
- [PeriodFilter.tsx:21-158](file://frontend/src/components/admin/LaporanProduksi/PeriodFilter.tsx#L21-L158)
- [types.ts:17-52](file://frontend/src/components/admin/LaporanProduksi/types.ts#L17-L52)

### WarningsBanner
Responsibilities:
- Renders warnings returned by reports.
- Applies tone classes based on warning codes.
- Displays count when available.

Common warning codes:
- LEGACY_UNLINKED, LOT_TIDAK_LENGKAP, BOM_TIDAK_LENGKAP, BOM_NOT_FOUND, PH_LEGACY, REJECT_TIDAK_DAPAT_DIATRIBUSIKAN, FILTER_VARIAN.

**Section sources**
- [WarningsBanner.tsx:5-34](file://frontend/src/components/admin/LaporanProduksi/WarningsBanner.tsx#L5-L34)

### types.ts
Responsibilities:
- Defines LaporanFiltersState shape.
- Default period helper for current month.
- Conversion to backend ReportFilters.
- Formatting utilities for quantities and dates.

Complexity:
- O(1) conversions and formatting helpers.

**Section sources**
- [types.ts:3-79](file://frontend/src/components/admin/LaporanProduksi/types.ts#L3-L79)

### FinishedGoodsTab
Responsibilities:
- Fetches Finished Goods summary.
- Displays KPI cards: production output, first FINISHGOOD, REGISTER not FG, gap, generated, retur, OUT, BAD, reject, repair, status changes, legacy/unlinked.
- Per-variant table with output, FG first count, and gap.

Data source:
- Frontend API getFinishedGoodsSummary.
- Backend model aggregates output, first FG counts, status transitions, and legacy unlinked units.

Chart readiness:
- totals object provides KPI values.
- perVariant array provides series for bar or line charts.

**Section sources**
- [FinishedGoodsTab.tsx:32-153](file://frontend/src/components/admin/LaporanProduksi/FinishedGoodsTab.tsx#L32-L153)
- [reports.ts (frontend API):215-216](file://frontend/src/api/reports.ts#L215-L216)
- [reports.ts (backend model):63-222](file://backend/src/model/reports/reports.ts#L63-L222)

### MaterialConsumptionTab
Responsibilities:
- Supports two bases: FINISHGOOD and PRODUKSI.
- Shows summary metrics: output, FINISHGOOD units, linked units, unlinked units.
- Per-item table with theoretical, actual, variance, percentage, and comparison status.
- BOM projection calculator for a target number of helmets.

Data source:
- Frontend API getMaterialConsumption with basis parameter.
- Backend model computes theoretical via BOM explosion and actual via lot genealogy.

Key logic:
- Denominator depends on basis: linked FINISHGOOD units for FINISHGOOD, total output for PRODUKSI.
- Variance = actual − theoretical; percentage computed only when theoretical > 0.
- Projection uses unitRate derived from effective BOM per linked unit.

**Section sources**
- [MaterialConsumptionTab.tsx:84-390](file://frontend/src/components/admin/LaporanProduksi/MaterialConsumptionTab.tsx#L84-L390)
- [reports.ts (frontend API):218-225](file://frontend/src/api/reports.ts#L218-L225)
- [reports.ts (backend model):276-518](file://backend/src/model/reports/reports.ts#L276-L518)

### ReconciliationTab
Responsibilities:
- Reconciles produced quantity vs barang generated and shows status buckets.
- Displays remaining WIP for the period.
- Highlights legacy/unlinked counts and legacy ProduksiHarian transactions.

Data source:
- Frontend API getReconciliation.
- Backend model aggregates output, generated, status counts, FG counts, and legacy indicators.

**Section sources**
- [ReconciliationTab.tsx:15-167](file://frontend/src/components/admin/LaporanProduksi/ReconciliationTab.tsx#L15-L167)
- [reports.ts (frontend API):236-237](file://frontend/src/api/reports.ts#L236-L237)
- [reports.ts (backend model):675-800](file://backend/src/model/reports/reports.ts#L675-L800)

### TraceabilityTab
Responsibilities:
- Allows searching by QR code or listing FINISHGOOD units within a period.
- For each unit, shows production document, lot, materials per unit, and status history.
- Flags indicate LEGACY_UNLINKED or LOT_TIDAK_LENGKAP conditions.

Data source:
- Frontend API getTraceability with optional kodeBarang/barangId.
- Backend model resolves production link, lot ID, genealogy source, and per-unit materials.

**Section sources**
- [TraceabilityTab.tsx:27-212](file://frontend/src/components/admin/LaporanProduksi/TraceabilityTab.tsx#L27-L212)
- [reports.ts (frontend API):227-234](file://frontend/src/api/reports.ts#L227-L234)
- [reports.ts (backend model):524-669](file://backend/src/model/reports/reports.ts#L524-L669)

## Dependency Analysis
Component relationships:
- LaporanProduksiContent orchestrates tabs and filters.
- Each tab depends on reports.ts (frontend API) for data.
- Backend controller validates and scopes requests before delegating to models.
- Models depend on genealogy.ts for lot-based material expansion.

```mermaid
graph LR
LPC["LaporanProduksiContent.tsx"] --> TABS["Tabs (FG/MC/REC/TR)"]
TABS --> RAPIS["reports.ts (frontend)"]
RAPIS --> RC["reports.ts (controller)"]
RC --> RM["reports.ts (model)"]
RM --> GEN["genealogy.ts"]
```

**Diagram sources**
- [LaporanProduksiContent.tsx:113-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L113-L131)
- [reports.ts (frontend API):178-237](file://frontend/src/api/reports.ts#L178-L237)
- [reports.ts (backend controller):22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [reports.ts (backend model):63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [genealogy.ts:56-140](file://backend/src/model/reports/genealogy.ts#L56-L140)

**Section sources**
- [LaporanProduksiContent.tsx:113-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L113-L131)
- [reports.ts (frontend API):178-237](file://frontend/src/api/reports.ts#L178-L237)
- [reports.ts (backend controller):22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [reports.ts (backend model):63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [genealogy.ts:56-140](file://backend/src/model/reports/genealogy.ts#L56-L140)

## Performance Considerations
- Batched master data loading: LaporanProduksiContent fetches all master data in parallel to reduce round trips.
- Query scoping: Backend controller enforces divisiId for non-admin users, reducing dataset size.
- Limiting traceability results: Backend limits traceability rows to prevent large responses.
- Caching in model layer:
  - Lot graph loader caches leaf expansions to avoid recomputation.
  - BOM explosion cache avoids repeated BOM lookups per variant/date.
- Efficient aggregation: Backend uses groupBy and aggregate operations to minimize data transfer.
- Frontend memoization: Tabs derive request keys from serialized filters to avoid unnecessary re-renders.

Recommendations:
- Use narrower date ranges and specific product/variant filters for large datasets.
- Prefer FINISHGOOD basis when possible to limit denominator to linked units.
- Avoid overly broad status filters except in Traceability where they are supported.
- Export large datasets server-side when possible; currently, CSV export is provided by other features but not directly in these tabs.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- No data shown:
  - Verify date range is valid and includes expected periods.
  - Check product/variant/division/item filters.
  - For Traceability, ensure either a QR code or a valid period is provided.
- Warnings displayed:
  - LEGACY_UNLINKED: Some units lack production/QC links; genealogy cannot be traced.
  - LOT_TIDAK_LENGKAP: Lot genealogy is incomplete; actual consumption may be partial.
  - BOM_TIDAK_LENGKAP/BOM_NOT_FOUND: BOM explosion stopped or missing; theoretical consumption may be incomplete.
  - FILTER_VARIAN: Material actual is not filtered by variant at lot level; warnings clarify behavior.
  - PH_LEGACY: Legacy ProduksiHarian transactions exist; canonical report excludes them to avoid double counting.
- Errors:
  - Unauthorized access: Ensure user has permission to view production reports.
  - Invalid query parameters: Validate from/to dates and basis values.

**Section sources**
- [reports.ts (frontend API):157-176](file://frontend/src/api/reports.ts#L157-L176)
- [reports.ts (backend controller):22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [reports.ts (backend model):194-200](file://backend/src/model/reports/reports.ts#L194-L200)
- [reports.ts (backend model):473-498](file://backend/src/model/reports/reports.ts#L473-L498)
- [reports.ts (backend model):651-658](file://backend/src/model/reports/reports.ts#L651-L658)
- [reports.ts (backend model):790-800](file://backend/src/model/reports/reports.ts#L790-L800)

## Conclusion
The production reporting components provide a robust, tab-driven interface for analyzing finished goods, material consumption, reconciliation, and traceability. The frontend focuses on filtering, presentation, and error handling, while the backend performs precise aggregations, BOM explosions, and lot genealogy traversal. By leveraging scoped queries, caching, and clear warning signals, the system supports both operational monitoring and deep audits. For large-scale usage, narrow filters, prefer FINISHGOOD basis, and consider server-side exports for heavy datasets.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Generating Reports
- Finished Goods:
  - Select period, product/variant, division, and item filters.
  - Review KPIs and per-variant gaps between output and first FINISHGOOD.
- Material Consumption:
  - Choose basis (FINISHGOOD or PRODUKSI).
  - Inspect theoretical vs actual consumption and variance.
  - Use projection table to estimate BOM needs for a target helmet count.
- Reconciliation:
  - Compare produced quantity vs barang generated.
  - Inspect WIP remaining and legacy/unlinked counts.
- Traceability:
  - Enter QR code to trace a single unit or list units by period.
  - Review production document, lot, materials per unit, and status history.

[No sources needed since this section provides general guidance]

### Chart Implementation Guidance
- Finished Goods:
  - Use totals for KPI strip.
  - Use perVariant for grouped bar charts (output vs FG first count).
- Material Consumption:
  - Use rows for stacked bar charts (theoretical vs actual).
  - Use summary metrics for KPI strip.
- Reconciliation:
  - Use perVariant for bucket visualization (REGISTER, RETUR, OUT, BAD, FG).
  - Use wip table for WIP inventory charts.
- Traceability:
  - Use rows for timeline or tree diagrams showing production → lot → materials.

[No sources needed since this section provides general guidance]