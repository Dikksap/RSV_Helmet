# Reporting & Analytics

<cite>
**Referenced Files in This Document**
- [reports.ts](file://backend/src/model/reports/reports.ts)
- [reports.ts](file://backend/src/controller/reports/reports.ts)
- [reports.ts](file://backend/src/routes/reports.ts)
- [pemakaianMaterial.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts)
- [pemakaianMaterial.ts](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts)
- [pemakaian-material.ts](file://backend/src/routes/pemakaian-material.ts)
- [reports.ts](file://frontend/src/api/reports.ts)
- [pemakaianMaterial.ts](file://frontend/src/api/pemakaianMaterial.ts)
- [smoke-reports.ts](file://backend/scripts/smoke-reports.ts)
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
This document explains the material consumption reporting and analytics capabilities implemented in the backend, including division-level stock aggregation, production-based and finished-goods-based consumption reports, variance analysis against BOM requirements, traceability, reconciliation, pagination, filtering, and frontend integration. It focuses on how the system generates consumption reports by division, time period, and material category, how StokDivisi aggregates received, used, and remaining quantities per division, and how these metrics integrate with production analytics dashboards.

## Project Structure
The reporting and analytics capability spans three layers:

- Routes define protected HTTP endpoints for reports and material usage.
- Controllers parse query parameters, enforce permissions, and delegate to model functions.
- Models perform data aggregation, genealogy traversal, BOM explosion, and report assembly.
- Frontend API clients expose typed interfaces for dashboards and consumption screens.

```mermaid
graph TB
FE_API["Frontend Reports API<br/>frontend/src/api/reports.ts"] --> ROUTES["Reports Routes<br/>backend/src/routes/reports.ts"]
FE_PEMAKAIAN["Frontend Pemakaian Material API<br/>frontend/src/api/pemakaianMaterial.ts"] --> PEMAKAIAN_ROUTES["Pemakaian Material Routes<br/>backend/src/routes/pemakaian-material.ts"]
ROUTES --> CTRL_REPORTS["Reports Controller<br/>backend/src/controller/reports/reports.ts"]
PEMAKAIAN_ROUTES --> CTRL_PEMAKAIAN["Pemakaian Material Controller<br/>backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts"]
CTRL_REPORTS --> MODEL_REPORTS["Reports Model<br/>backend/src/model/reports/reports.ts"]
CTRL_PEMAKAIAN --> MODEL_PEMAKAIAN["Pemakaian Material Model<br/>backend/src/model/pemakaianMaterial/pemakaianMaterial.ts"]
```

**Diagram sources**
- [reports.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [pemakaian-material.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [pemakaianMaterial.ts:1-271](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L271)
- [reports.ts:1-820](file://backend/src/model/reports/reports.ts#L1-L820)
- [pemakaianMaterial.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [reports.ts:1-238](file://frontend/src/api/reports.ts#L1-L238)
- [pemakaianMaterial.ts:1-234](file://frontend/src/api/pemakaianMaterial.ts#L1-L234)

**Section sources**
- [reports.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [pemakaian-material.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [pemakaianMaterial.ts:1-271](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L271)
- [reports.ts:1-820](file://backend/src/model/reports/reports.ts#L1-L820)
- [pemakaianMaterial.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [reports.ts:1-238](file://frontend/src/api/reports.ts#L1-L238)
- [pemakaianMaterial.ts:1-234](file://frontend/src/api/pemakaianMaterial.ts#L1-L234)

## Core Components
- Material Consumption Report: Compares actual material usage from lot genealogy against theoretical BOM requirements, returning per-item variance and status flags.
- Finished Goods Summary: Aggregates production output, first finish-good counts, rejects/repairs, returns/out/bad, and legacy linkage warnings.
- Traceability: Lists finished goods with production/QC links, lot genealogy, materials per unit, and status history.
- Reconciliation: Reconciles produced vs generated units across status buckets and shows WIP leftovers.
- Division Stock (StokDivisi): Aggregates received, moved in, used, and remaining quantities per division using WIP-derived rows.
- Pagination and Filtering: Supports request ID, division, date range, product/variant/item filters, and limit-based pagination.

**Section sources**
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)
- [reports.ts:63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [reports.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)
- [reports.ts:675-820](file://backend/src/model/reports/reports.ts#L675-L820)
- [pemakaianMaterial.ts:402-440](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L402-L440)
- [pemakaianMaterial.ts:353-388](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L353-L388)
- [reports.ts:22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [pemakaianMaterial.ts:180-217](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L180-L217)

## Architecture Overview
The reporting pipeline is permission-gated and parameter-driven:

```mermaid
sequenceDiagram
participant Client as "Dashboard / Client"
participant FE as "Frontend Reports API<br/>frontend/src/api/reports.ts"
participant RT as "Reports Routes<br/>backend/src/routes/reports.ts"
participant CT as "Reports Controller<br/>backend/src/controller/reports/reports.ts"
participant MD as "Reports Model<br/>backend/src/model/reports/reports.ts"
Client->>FE : Build filters and call getMaterialConsumption()
FE->>RT : GET /api/reports/material-consumption?from&to&basis...
RT->>CT : Authenticate, authorize, requirePermission(...)
CT->>CT : parseQuery() validates dates, filters, basis
CT->>MD : getMaterialConsumption(filter + basis)
MD-->>CT : {summary, rows, warnings}
CT-->>FE : JSON report
FE-->>Client : Typed MaterialConsumptionReport
```

**Diagram sources**
- [reports.ts:178-225](file://frontend/src/api/reports.ts#L178-L225)
- [reports.ts:12-18](file://backend/src/routes/reports.ts#L12-L18)
- [reports.ts:22-105](file://backend/src/controller/reports/reports.ts#L22-L105)
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

## Detailed Component Analysis

### Material Consumption Report
The material consumption report supports two bases:

- FINISHGOOD: Uses finished goods within the period, traces lot genealogy for actual consumption, and explodes BOMs for theoretical needs.
- PRODUKSI: Uses daily production headers and their consumption edges, then explodes BOMs per output line.

Key behaviors:
- Variance calculation per item with percentage and comparison status.
- Warnings for incomplete genealogy, incomplete BOM, missing BOM, and unlinked units.
- Optional filtering by item ID; variant/product filters affect output attribution but not actual allocation.

```mermaid
flowchart TD
Start(["getMaterialConsumption"]) --> Basis{"Basis?"}
Basis --> |FINISHGOOD| FG["Load finished goods in period<br/>Map lines to lots"]
FG --> ActualFG["Aggregate actual leaves via genealogy"]
FG --> TheoFG["Explode BOM per variant/date<br/>Aggregate theoretical leaves"]
Basis --> |PRODUKSI| PROD["Load production headers in period"]
PROD --> ActualPROD["Aggregate actual leaves from consumption edges"]
PROD --> TheoPROD["Explode BOM per output line"]
ActualFG --> Merge["Merge actual/theoretical maps"]
ActualPROD --> Merge
TheoFG --> Merge
TheoPROD --> Merge
Merge --> Rows["Build rows with variance and status"]
Rows --> FilterItem{"itemId filter?"}
FilterItem --> |Yes| FilterRows["Filter rows by itemId"]
FilterItem --> |No| KeepRows["Keep all rows"]
FilterRows --> Warn["Attach warnings"]
KeepRows --> Warn
Warn --> End(["Return summary, rows, warnings"])
```

**Diagram sources**
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

**Section sources**
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

### Division Stock Aggregation (StokDivisi)
StokDivisi provides a per-division view of material movement:

- Received: Opening balance or initial receipt for the division.
- Moved In: Movement into the division during the period.
- Used: Movement out of the division during the period.
- Remaining: Closing balance after movements.

It reuses WIP row calculations and groups them by division, sorting materials alphabetically and divisions by name.

```mermaid
flowchart TD
Start(["getStokPerDivisi(dari?, sampai?)"]) --> WIP["getWipRows(dari?, sampai?)"]
WIP --> Group["Group rows by divisiId"]
Group --> Map["Map to StokDivisiMaterial fields:<br/>diterima, masuk, dipakai, sisa"]
Map --> SortMaterials["Sort materials by nama"]
SortMaterials --> SortDivisions["Sort divisions by divisiNama"]
SortDivisions --> End(["Return StokDivisi[]"])
```

**Diagram sources**
- [pemakaianMaterial.ts:402-440](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L402-L440)

**Section sources**
- [pemakaianMaterial.ts:402-440](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L402-L440)

### Pagination and Filtering
Pagination is supported for material usage records:

- Page and limit are normalized and capped.
- Filters include request ID, division ID, and inclusive date ranges.
- Total and total pages are returned alongside paginated data.

Division stock queries support optional date ranges for period-aware aggregation.

```mermaid
flowchart TD
Start(["listPemakaian(params)"]) --> Where["Build where clause<br/>permintaanId, divisiId, tanggal"]
Where --> Count["Count total matching records"]
Where --> Query["FindMany with skip/take"]
Count --> Meta["Compute totalPages"]
Query --> Result["Return {data, meta}"]
Meta --> Result
```

**Diagram sources**
- [pemakaianMaterial.ts:353-388](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L353-L388)

**Section sources**
- [pemakaianMaterial.ts:353-388](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L353-L388)
- [pemakaianMaterial.ts:180-217](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L180-L217)

### Integration with Production Analytics Dashboards
The frontend exposes typed APIs for consumption and division stock:

- `getMaterialConsumption(filters, basis)` builds query parameters and calls `/reports/material-consumption`.
- `getStokDivisi({dari?, sampai?})` calls `/pemakaian-material/stok-divisi`.
- Error handling wraps HTTP responses into typed errors with status and code.

```mermaid
sequenceDiagram
participant UI as "Production Dashboard"
participant FE as "Frontend Reports API"
participant BE as "Backend Reports Controller"
participant MD as "Reports Model"
UI->>FE : Call getMaterialConsumption(filters, basis)
FE->>BE : GET /reports/material-consumption?from&to&basis=...
BE->>MD : getMaterialConsumption(filter + basis)
MD-->>BE : Report payload
BE-->>FE : JSON response
FE-->>UI : Typed MaterialConsumptionReport
```

**Diagram sources**
- [reports.ts:178-225](file://frontend/src/api/reports.ts#L178-L225)
- [reports.ts:97-105](file://backend/src/controller/reports/reports.ts#L97-L105)
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

**Section sources**
- [reports.ts:1-238](file://frontend/src/api/reports.ts#L1-L238)
- [pemakaianMaterial.ts:189-200](file://frontend/src/api/pemakaianMaterial.ts#L189-L200)

### Consumption Variance Analysis Against BOM Requirements
Variance analysis is computed per material item:

- Theoretical quantity comes from BOM explosion scaled by output units.
- Actual quantity comes from lot genealogy leaf aggregation.
- Variance is actual minus theoretical; percentage is relative to theoretical when non-zero.
- Comparison status indicates MATCH, TEORITIS_ONLY, or AKTUAL_ONLY.

Warnings surface issues such as incomplete genealogy, incomplete BOM, missing BOM, and unlinked units.

```mermaid
flowchart TD
Start(["Build rows"]) --> GetMaps["Get theoretical and actual maps"]
GetMaps --> Compute["Compute variance and variancePercentage"]
Compute --> Status{"Both > 0?"}
Status --> |Yes| Match["comparisonStatus = MATCH"]
Status --> |No| TheoOnly{"Theoretical > 0?"}
TheoOnly --> |Yes| TheoOnlyStatus["comparisonStatus = TEORITIS_ONLY"]
TheoOnly --> |No| ActualOnlyStatus["comparisonStatus = AKTUAL_ONLY"]
Match --> Warn["Attach warnings"]
TheoOnlyStatus --> Warn
ActualOnlyStatus --> Warn
Warn --> End(["Sorted rows"])
```

**Diagram sources**
- [reports.ts:438-518](file://backend/src/model/reports/reports.ts#L438-L518)

**Section sources**
- [reports.ts:438-518](file://backend/src/model/reports/reports.ts#L438-L518)

### Trend Analysis for Material Usage Patterns
Trend analysis can be performed by:

- Calling the consumption report over multiple periods (e.g., weekly or monthly).
- Aggregating per-item actualQty and theoreticalQty across periods.
- Computing trend deltas and identifying items with increasing variance.

The smoke script demonstrates querying both FINISHGOOD and PRODUKSI bases and logging summaries and sample rows.

```mermaid
sequenceDiagram
participant Script as "Smoke Script"
participant FE as "Frontend Reports API"
participant BE as "Backend Reports Controller"
participant MD as "Reports Model"
Script->>FE : getMaterialConsumption(from,to,basis=FINISHGOOD)
FE->>BE : GET /reports/material-consumption
BE->>MD : getMaterialConsumption(...)
MD-->>BE : Report
BE-->>FE : JSON
FE-->>Script : Summary + rows
Script->>FE : getMaterialConsumption(from,to,basis=PRODUKSI)
FE->>BE : GET /reports/material-consumption
BE->>MD : getMaterialConsumption(...)
MD-->>BE : Report
BE-->>FE : JSON
FE-->>Script : Summary + rows
```

**Diagram sources**
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)
- [reports.ts:218-225](file://frontend/src/api/reports.ts#L218-L225)
- [reports.ts:97-105](file://backend/src/controller/reports/reports.ts#L97-L105)
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

**Section sources**
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)

### Export Capabilities for Regulatory Compliance
Exportable outputs include:

- Material consumption rows with theoretical, actual, variance, and status.
- Division stock records with received, moved in, used, and remaining quantities.
- Traceability rows with lot genealogy and materials per unit.
- Reconciliation rows with bucket totals and WIP leftovers.

Dashboards should export CSV/JSON snapshots of these datasets for audit and compliance review.

**Section sources**
- [reports.ts:438-518](file://backend/src/model/reports/reports.ts#L438-L518)
- [pemakaianMaterial.ts:402-440](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L402-L440)
- [reports.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)
- [reports.ts:675-820](file://backend/src/model/reports/reports.ts#L675-L820)

### Examples of Queries and Integrations

- Query consumption data:
  - Use the frontend API to call `getMaterialConsumption` with `from`, `to`, and optional `basis`, `productId`, `variantId`, `orderId`, `divisiId`, `itemId`, and `status`.
  - Backend controller parses and enforces business date boundaries and role-scoped division filtering.

- Generate division-level reports:
  - Call `getStokDivisi` with optional `dari` and `sampai` to receive per-division aggregated material balances.

- Integrate consumption metrics with production efficiency:
  - Combine `productionOutput` and `finishGoodUnits` from the consumption summary with finished goods summary totals to compute yield and waste ratios.
  - Use variance percentages to flag inefficiencies and correlate with reject/repair counts.

**Section sources**
- [reports.ts:178-225](file://frontend/src/api/reports.ts#L178-L225)
- [reports.ts:22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [pemakaianMaterial.ts:189-200](file://frontend/src/api/pemakaianMaterial.ts#L189-L200)
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)
- [reports.ts:63-222](file://backend/src/model/reports/reports.ts#L63-L222)

## Dependency Analysis
The components have clear separation of concerns:

- Routes depend only on controllers and middleware.
- Controllers depend on models and parsing utilities.
- Models depend on Prisma client, business logic helpers, and BOM/genealogy utilities.
- Frontend APIs depend on authentication headers and error wrappers.

```mermaid
graph LR
FE_REPORTS["frontend/src/api/reports.ts"] --> RT["backend/src/routes/reports.ts"]
FE_PEMAKAIAN["frontend/src/api/pemakaianMaterial.ts"] --> PR["backend/src/routes/pemakaian-material.ts"]
RT --> CR["backend/src/controller/reports/reports.ts"]
PR --> CP["backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts"]
CR --> MR["backend/src/model/reports/reports.ts"]
CP --> MP["backend/src/model/pemakaianMaterial/pemakaianMaterial.ts"]
```

**Diagram sources**
- [reports.ts:1-238](file://frontend/src/api/reports.ts#L1-L238)
- [pemakaianMaterial.ts:1-234](file://frontend/src/api/pemakaianMaterial.ts#L1-L234)
- [reports.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [pemakaian-material.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [pemakaianMaterial.ts:1-271](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L271)
- [reports.ts:1-820](file://backend/src/model/reports/reports.ts#L1-L820)
- [pemakaianMaterial.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)

**Section sources**
- [reports.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [pemakaian-material.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [pemakaianMaterial.ts:1-271](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L271)
- [reports.ts:1-820](file://backend/src/model/reports/reports.ts#L1-L820)
- [pemakaianMaterial.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)

## Performance Considerations
Optimizations present in the implementation:

- Parallel aggregation: Multiple database aggregations are executed concurrently using parallel queries.
- Caching:
  - Lot leaf results are cached per lot ID to avoid repeated genealogy traversal.
  - BOM explosion results are cached per variant and business date to reduce repeated BOM computation.
- Limiting:
  - Traceability uses a configurable limit capped at a maximum value.
  - Pagination caps page size and computes total pages efficiently.
- Sorting and grouping:
  - Results are sorted deterministically by codes/names to ensure stable outputs.

Recommendations for large dataset queries:

- Prefer narrower filters (product, variant, order, division, item) to reduce result sets.
- Use basis selection appropriately: FINISHGOOD ties to linked units; PRODUKSI covers broader consumption edges.
- Cache frequently accessed reports at the dashboard layer based on period and filters.
- Avoid requesting excessive limits; use pagination for list endpoints.

**Section sources**
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)
- [reports.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)
- [pemakaianMaterial.ts:353-388](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L353-L388)

## Troubleshooting Guide
Common issues and resolutions:

- Invalid or missing dates:
  - Ensure `from` and `to` are valid business dates and `from` does not exceed `to`.
- Unauthorized access:
  - Reports require specific permissions; verify user roles and permissions.
- Incomplete genealogy:
  - If genealogy is incomplete, actual consumption may undercount; check lot linkage and warnings.
- Missing or incomplete BOM:
  - If BOM is missing or incomplete, theoretical consumption may be partial; validate BOM definitions.
- Unlinked units:
  - Legacy units without production/QC links cannot be attributed; investigate linkage gaps.
- Insufficient stock or location errors:
  - When posting inventory movements, insufficient stock or missing locations return conflict errors.

**Section sources**
- [reports.ts:22-80](file://backend/src/controller/reports/reports.ts#L22-L80)
- [reports.ts:473-518](file://backend/src/model/reports/reports.ts#L473-L518)
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)

## Conclusion
The reporting and analytics subsystem provides robust material consumption insights through FINISHGOOD and PRODUKSI bases, division-level stock aggregation, variance analysis against BOM requirements, traceability, and reconciliation. It supports pagination, flexible filtering, and integrates cleanly with frontend dashboards. For large-scale operations, the system leverages parallel queries, caching of genealogy and BOM computations, and deterministic sorting to deliver consistent performance and reliable outputs suitable for regulatory compliance and production efficiency analysis.

## Appendices

### API Reference Summary

- Reports
  - GET `/api/reports/finished-goods/summary`
  - GET `/api/reports/material-consumption`
  - GET `/api/reports/traceability`
  - GET `/api/reports/reconciliation`

- Pemakaian Material
  - GET `/api/pemakaian-material`
  - GET `/api/pemakaian-material/stok-divisi`
  - GET `/api/pemakaian-material/:id`
  - POST `/api/pemakaian-material`
  - PUT `/api/pemakaian-material/:id`
  - DELETE `/api/pemakaian-material/:id`

**Section sources**
- [reports.ts:12-18](file://backend/src/routes/reports.ts#L12-L18)
- [pemakaian-material.ts:14-21](file://backend/src/routes/pemakaian-material.ts#L14-L21)