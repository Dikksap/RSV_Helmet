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

## Update Summary
**Changes Made**
- Removed all references to production reporting components that were tied to the eliminated daily production tracking system
- Updated project structure diagrams to reflect component removal
- Revised architecture overview to document the current state of removed functionality
- Updated detailed component analysis sections to indicate component removal
- Modified dependency analysis to show removed relationships
- Updated troubleshooting guide to remove obsolete component-specific issues
- Maintained historical documentation for reference while clearly marking removed functionality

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
This document provides historical documentation for production reporting and analytics components that have been removed from the RSV Helmet system. The production reporting feature, including finished goods summaries, material consumption tracking, reconciliation reports, and traceability interfaces, was tied to the daily production tracking system which has been eliminated. 

The components documented here included LaporanProduksiContent as the main container, tabbed interfaces for different report types, period filters for date range selection, KPI displays, summary charts, warning banners, and shared type definitions. These components provided comprehensive production analytics but are no longer part of the active codebase.

This documentation serves as a reference for understanding the previous implementation and may be useful for future similar features or migration purposes.

## Project Structure
The production reporting feature previously spanned frontend React components, a frontend API client, backend controllers, backend report models, and a genealogy utility for lot-based material tracing. All these components have been removed as part of eliminating the daily production tracking system.

```mermaid
graph TB
subgraph "Previously Active - REMOVED"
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
subgraph "Backend - REMOVED"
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
The following components were part of the production reporting system but have been removed:

### Previously Implemented Components
- **LaporanProduksiContent**: Main container that managed tabs, master data loading, filter state, and rendered the active tab
- **PeriodFilter**: Date range selector plus product, variant, division, item, and optional status filters
- **WarningsBanner**: Displayed structured warnings returned by reports
- **types.ts**: Shared filter state, default period, conversion helpers, and formatting utilities
- **Tab components**:
  - **FinishedGoodsTab**: Summary and per-variant breakdown of output vs first FINISHGOOD
  - **MaterialConsumptionTab**: Actual vs theoretical consumption with BOM projection
  - **ReconciliationTab**: Production-to-finished-goods reconciliation and WIP summary
  - **TraceabilityTab**: Unit-level traceability with production documents, lot, materials, and status history

### Key Responsibilities (Historical)
- Filter normalization and validation
- Data fetching via the frontend API client
- Error handling and user-facing messages
- Rendering KPI-like cards and tables suitable for charting

**Section sources**
- [LaporanProduksiContent.tsx:30-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L30-L131)
- [PeriodFilter.tsx:21-158](file://frontend/src/components/admin/LaporanProduksi/PeriodFilter.tsx#L21-L158)
- [WarningsBanner.tsx:15-34](file://frontend/src/components/admin/LaporanProduksi/WarningsBanner.tsx#L15-L34)
- [types.ts:3-52](file://frontend/src/components/admin/LaporanProduksi/types.ts#L3-L52)

## Architecture Overview
The production reporting system previously followed a layered architecture:
- **UI layer**: Tabs rendered KPIs and tables; they did not perform business logic
- **Client API layer**: Built query parameters, handled authentication headers, and mapped errors
- **Controller layer**: Validated queries, enforced business dates, applied role-based scope, and delegated to models
- **Model layer**: Performed aggregations, BOM explosion, lot genealogy expansion, and returned typed report payloads
- **Genealogy layer**: Traced material leaf quantities across split/merge lots and transfers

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

### LaporanProduksiContent (REMOVED)
**Previous Responsibilities:**
- Loaded master data (products, variants, divisions, items)
- Locked divisiId for non-admin users
- Normalized filters per tab; disabled status filter except for Traceability
- Rendered PeriodFilter and tab navigation
- Delegated rendering to the selected tab component

**Data Flow (Historical):**
- Master data fetches ran once on mount
- Filters were converted to ReportFilters using toReportFilters
- Each tab received normalized filters and fetched its own report

**Error Handling (Historical):**
- Showed error banner if master data failed
- Loading spinner while master data loaded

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

### PeriodFilter (REMOVED)
**Previous Responsibilities:**
- Provided from/to date inputs
- Product and dependent Variant dropdowns
- Division and Item selectors
- Optional Status selector for Traceability
- Reset to current month

**State Management (Historical):**
- Controlled by LaporanFiltersState
- onChange patches state; parent normalizes to ReportFilters

**Validation (Historical):**
- Enforced from ≤ to via HTML attributes
- Converted empty strings to null IDs in toReportFilters

**Section sources**
- [PeriodFilter.tsx:21-158](file://frontend/src/components/admin/LaporanProduksi/PeriodFilter.tsx#L21-L158)
- [types.ts:17-52](file://frontend/src/components/admin/LaporanProduksi/types.ts#L17-L52)

### WarningsBanner (REMOVED)
**Previous Responsibilities:**
- Rendered warnings returned by reports
- Applied tone classes based on warning codes
- Displayed count when available

**Common Warning Codes (Historical):**
- LEGACY_UNLINKED, LOT_TIDAK_LENGKAP, BOM_TIDAK_LENGKAP, BOM_NOT_FOUND, PH_LEGACY, REJECT_TIDAK_DAPAT_DIATRIBUSIKAN, FILTER_VARIAN

**Section sources**
- [WarningsBanner.tsx:5-34](file://frontend/src/components/admin/LaporanProduksi/WarningsBanner.tsx#L5-L34)

### types.ts (REMOVED)
**Previous Responsibilities:**
- Defined LaporanFiltersState shape
- Default period helper for current month
- Conversion to backend ReportFilters
- Formatting utilities for quantities and dates

**Complexity (Historical):**
- O(1) conversions and formatting helpers

**Section sources**
- [types.ts:3-79](file://frontend/src/components/admin/LaporanProduksi/types.ts#L3-L79)

### FinishedGoodsTab (REMOVED)
**Previous Responsibilities:**
- Fetched Finished Goods summary
- Displayed KPI cards: production output, first FINISHGOOD, REGISTER not FG, gap, generated, retur, OUT, BAD, reject, repair, status changes, legacy/unlinked
- Per-variant table with output, FG first count, and gap

**Data Source (Historical):**
- Frontend API getFinishedGoodsSummary
- Backend model aggregated output, first FG counts, status transitions, and legacy unlinked units

**Chart Readiness (Historical):**
- totals object provided KPI values
- perVariant array provided series for bar or line charts

**Section sources**
- [FinishedGoodsTab.tsx:32-153](file://frontend/src/components/admin/LaporanProduksi/FinishedGoodsTab.tsx#L32-L153)
- [reports.ts (frontend API):215-216](file://frontend/src/api/reports.ts#L215-L216)
- [reports.ts (backend model):63-222](file://backend/src/model/reports/reports.ts#L63-L222)

### MaterialConsumptionTab (REMOVED)
**Previous Responsibilities:**
- Supported two bases: FINISHGOOD and PRODUKSI
- Showed summary metrics: output, FINISHGOOD units, linked units, unlinked units
- Per-item table with theoretical, actual, variance, percentage, and comparison status
- BOM projection calculator for a target number of helmets

**Data Source (Historical):**
- Frontend API getMaterialConsumption with basis parameter
- Backend model computed theoretical via BOM explosion and actual via lot genealogy

**Key Logic (Historical):**
- Denominator depended on basis: linked FINISHGOOD units for FINISHGOOD, total output for PRODUKSI
- Variance = actual − theoretical; percentage computed only when theoretical > 0
- Projection used unitRate derived from effective BOM per linked unit

**Section sources**
- [MaterialConsumptionTab.tsx:84-390](file://frontend/src/components/admin/LaporanProduksi/MaterialConsumptionTab.tsx#L84-L390)
- [reports.ts (frontend API):218-225](file://frontend/src/api/reports.ts#L218-L225)
- [reports.ts (backend model):276-518](file://backend/src/model/reports/reports.ts#L276-518)

### ReconciliationTab (REMOVED)
**Previous Responsibilities:**
- Reconciled produced quantity vs barang generated and showed status buckets
- Displayed remaining WIP for the period
- Highlighted legacy/unlinked counts and legacy ProduksiHarian transactions

**Data Source (Historical):**
- Frontend API getReconciliation
- Backend model aggregated output, generated, status counts, FG counts, and legacy indicators

**Section sources**
- [ReconciliationTab.tsx:15-167](file://frontend/src/components/admin/LaporanProduksi/ReconciliationTab.tsx#L15-L167)
- [reports.ts (frontend API):236-237](file://frontend/src/api/reports.ts#L236-L237)
- [reports.ts (backend model):675-800](file://backend/src/model/reports/reports.ts#L675-L800)

### TraceabilityTab (REMOVED)
**Previous Responsibilities:**
- Allowed searching by QR code or listing FINISHGOOD units within a period
- For each unit, showed production document, lot, materials per unit, and status history
- Flags indicated LEGACY_UNLINKED or LOT_TIDAK_LENGKAP conditions

**Data Source (Historical):**
- Frontend API getTraceability with optional kodeBarang/barangId
- Backend model resolved production link, lot ID, genealogy source, and per-unit materials

**Section sources**
- [TraceabilityTab.tsx:27-212](file://frontend/src/components/admin/LaporanProduksi/TraceabilityTab.tsx#L27-L212)
- [reports.ts (frontend API):227-234](file://frontend/src/api/reports.ts#L227-L234)
- [reports.ts (backend model):524-669](file://backend/src/model/reports/reports.ts#L524-L669)

## Dependency Analysis
Component relationships were as follows:
- LaporanProduksiContent orchestrated tabs and filters
- Each tab depended on reports.ts (frontend API) for data
- Backend controller validated and scoped requests before delegating to models
- Models depended on genealogy.ts for lot-based material expansion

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
The production reporting system previously implemented several performance optimizations:

### Historical Optimizations
- **Batched master data loading**: LaporanProduksiContent fetched all master data in parallel to reduce round trips
- **Query scoping**: Backend controller enforced divisiId for non-admin users, reducing dataset size
- **Limiting traceability results**: Backend limited traceability rows to prevent large responses
- **Caching in model layer**:
  - Lot graph loader cached leaf expansions to avoid recomputation
  - BOM explosion cache avoided repeated BOM lookups per variant/date
- **Efficient aggregation**: Backend used groupBy and aggregate operations to minimize data transfer
- **Frontend memoization**: Tabs derived request keys from serialized filters to avoid unnecessary re-renders

### Recommendations (Historical)
- Use narrower date ranges and specific product/variant filters for large datasets
- Prefer FINISHGOOD basis when possible to limit denominator to linked units
- Avoid overly broad status filters except in Traceability where they were supported
- Export large datasets server-side when possible; currently, CSV export was provided by other features but not directly in these tabs

## Troubleshooting Guide
Common issues and resolutions for the production reporting system (historical):

### Previous Issues and Resolutions
- **No data shown**:
  - Verify date range is valid and includes expected periods
  - Check product/variant/division/item filters
  - For Traceability, ensure either a QR code or a valid period was provided
- **Warnings displayed**:
  - LEGACY_UNLINKED: Some units lacked production/QC links; genealogy could not be traced
  - LOT_TIDAK_LENGKAP: Lot genealogy was incomplete; actual consumption may have been partial
  - BOM_TIDAK_LENGKAP/BOM_NOT_FOUND: BOM explosion stopped or missing; theoretical consumption may have been incomplete
  - FILTER_VARIAN: Material actual was not filtered by variant at lot level; warnings clarified behavior
  - PH_LEGACY: Legacy ProduksiHarian transactions existed; canonical report excluded them to avoid double counting
- **Errors**:
  - Unauthorized access: Ensure user had permission to view production reports
  - Invalid query parameters: Validate from/to dates and basis values

**Section sources**
- [reports.ts (frontend API):157-176](file://frontend/src/api/reports.ts#L157-L176)
- [reports.ts (backend controller):22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [reports.ts (backend model):194-200](file://backend/src/model/reports/reports.ts#L194-L200)
- [reports.ts (backend model):473-498](file://backend/src/model/reports/reports.ts#L473-L498)
- [reports.ts (backend model):651-658](file://backend/src/model/reports/reports.ts#L651-L658)
- [reports.ts (backend model):790-800](file://backend/src/model/reports/reports.ts#L790-L800)

## Conclusion
The production reporting components previously provided a robust, tab-driven interface for analyzing finished goods, material consumption, reconciliation, and traceability. The frontend focused on filtering, presentation, and error handling, while the backend performed precise aggregations, BOM explosions, and lot genealogy traversal. By leveraging scoped queries, caching, and clear warning signals, the system supported both operational monitoring and deep audits.

These components have been removed as part of eliminating the daily production tracking system. The architectural patterns and data flow concepts documented here may serve as reference for future similar implementations or migration efforts.

## Appendices

### Generating Reports (Historical)
- **Finished Goods**:
  - Select period, product/variant, division, and item filters
  - Review KPIs and per-variant gaps between output and first FINISHGOOD
- **Material Consumption**:
  - Choose basis (FINISHGOOD or PRODUKSI)
  - Inspect theoretical vs actual consumption and variance
  - Use projection table to estimate BOM needs for a target helmet count
- **Reconciliation**:
  - Compare produced quantity vs barang generated
  - Inspect WIP remaining and legacy/unlinked counts
- **Traceability**:
  - Enter QR code to trace a single unit or list units by period
  - Review production document, lot, materials per unit, and status history

### Chart Implementation Guidance (Historical)
- **Finished Goods**:
  - Use totals for KPI strip
  - Use perVariant for grouped bar charts (output vs FG first count)
- **Material Consumption**:
  - Use rows for stacked bar charts (theoretical vs actual)
  - Use summary metrics for KPI strip
- **Reconciliation**:
  - Use perVariant for bucket visualization (REGISTER, RETUR, OUT, BAD, FG)
  - Use wip table for WIP inventory charts
- **Traceability**:
  - Use rows for timeline or tree diagrams showing production → lot → materials