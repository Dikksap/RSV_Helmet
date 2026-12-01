# Quality Control Administration

<cite>
**Referenced Files in This Document**
- [QualityControl.tsx](file://frontend/src/pages/admin/QualityControl.tsx)
- [LaporanProduksi.tsx](file://frontend/src/pages/admin/LaporanProduksi.tsx)
- [LaporanProduksiContent.tsx](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality-model.ts](file://backend/src/model/quality/quality.ts)
- [reports-model.ts](file://backend/src/model/reports/reports.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [erp-api.ts](file://frontend/src/api/erp.ts)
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
This document explains the quality control administration pages in the RSV Helmet system. It covers:

- The **QualityControl** page for final inspection, defect tracking, rejection processing, and repair workflow management.
- The **Laporan Produksi** (Production Reports) page for finished goods reporting, material consumption analysis, traceability, and reconciliation.
- Report generation capabilities, data visualization patterns, and export-oriented usage across time periods and production batches.
- Practical examples for conducting inspections, generating reports, and analyzing quality metrics.

The documentation is written for both technical readers who need implementation details and non-technical users who need operational guidance.

## Project Structure
The relevant code spans frontend pages, backend controllers, domain models, database schema, and API bindings:

- Frontend pages:
  - `frontend/src/pages/admin/QualityControl.tsx` — QC Akhir and repair queue UI.
  - `frontend/src/pages/admin/LaporanProduksi.tsx` — Production report shell.
  - `frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx` — Report tabs and filters.
- Backend:
  - `backend/src/controller/quality/quality.ts` — HTTP handlers for QC, defects, WIP reject, repair assignments, routing.
  - `backend/src/model/quality/quality.ts` — Domain logic for inspections, defects, repair attempts, inventory movement, routing validation.
  - `backend/src/model/reports/reports.ts` — Finished goods, material consumption, traceability, and reconciliation queries.
- Database:
  - `backend/prisma/schema.prisma` — Quality inspection, defect, repair assignment, and related model definitions.
- Frontend API binding:
  - `frontend/src/api/erp.ts` — Client functions used by the QC page to call ERP endpoints.

```mermaid
graph TB
subgraph "Frontend"
QCPage["QualityControl.tsx"]
LaporanPage["LaporanProduksi.tsx"]
LaporanContent["LaporanProduksiContent.tsx"]
ErpApi["erp.ts"]
end
subgraph "Backend"
QualityController["quality.ts<br/>HTTP handlers"]
QualityModel["quality.ts<br/>QC domain logic"]
ReportsModel["reports.ts<br/>Report queries"]
end
subgraph "Database"
Schema["schema.prisma<br/>QualityInspection / Defect / RepairAssignment"]
end
QCPage --> ErpApi
LaporanPage --> LaporanContent
LaporanContent --> ReportsModel
QCPage --> QualityController
QualityController --> QualityModel
QualityModel --> Schema
ReportsModel --> Schema
```

**Diagram sources**
- [QualityControl.tsx:1-652](file://frontend/src/pages/admin/QualityControl.tsx#L1-L652)
- [LaporanProduksi.tsx:1-21](file://frontend/src/pages/admin/LaporanProduksi.tsx#L1-L21)
- [LaporanProduksiContent.tsx:1-135](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L1-L135)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [quality-model.ts:1-800](file://backend/src/model/quality/quality.ts#L1-L800)
- [reports-model.ts:1-820](file://backend/src/model/reports/reports.ts#L1-L820)
- [schema.prisma:1572-1661](file://backend/prisma/schema.prisma#L1572-L1661)

**Section sources**
- [QualityControl.tsx:1-652](file://frontend/src/pages/admin/QualityControl.tsx#L1-L652)
- [LaporanProduksi.tsx:1-21](file://frontend/src/pages/admin/LaporanProduksi.tsx#L1-L21)
- [LaporanProduksiContent.tsx:1-135](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L1-L135)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [quality-model.ts:1-800](file://backend/src/model/quality/quality.ts#L1-L800)
- [reports-model.ts:1-820](file://backend/src/model/reports/reports.ts#L1-L820)
- [schema.prisma:1572-1661](file://backend/prisma/schema.prisma#L1572-L1661)

## Core Components
This section summarizes the main responsibilities of each component.

### QualityControl Page
- Final inspection form: select final-stage output item, record passed and rejected quantities, choose reject reason and rework stage.
- Reject reason management: add new reject reasons for future use.
- Repair queue: view open, in-progress, waiting-QC, and completed rejects; claim tasks; submit repair attempts; review repair results as QC.
- Daily production summary: display normal output and approved repair output for a selected date.

### Laporan Produksi Page
- Tabs:
  - Finished Goods: first-time finish-good counts, production output, status buckets, warnings.
  - Material Consumption: theoretical vs actual material usage with BOM explosion and lot genealogy.
  - Traceability: per-unit material lineage, production linkage, and status history.
  - Reconciliation: produced vs generated vs finish-good vs legacy WIP and transactions.
- Filters: period, product, variant, division, item, order, and status (traceability only).

**Section sources**
- [QualityControl.tsx:48-480](file://frontend/src/pages/admin/QualityControl.tsx#L48-L480)
- [LaporanProduksi.tsx:1-21](file://frontend/src/pages/admin/LaporanProduksi.tsx#L1-L21)
- [LaporanProduksiContent.tsx:21-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L21-L131)

## Architecture Overview
The QC and production report features follow a layered architecture:

- Frontend pages manage user interaction, local state, and permission checks.
- The QC page calls ERP-bound API functions from `erp.ts`, which route to backend routes.
- The backend controller validates input, enforces role-based access, and delegates to domain models.
- Domain models perform transactional operations, validate business rules, update inventory movements, and interact with Prisma.
- Reports are computed from multiple tables: daily production, barang, quality inspection lines, WIP reject, pemakaian material, BOM, and routing.

```mermaid
sequenceDiagram
participant User as "User"
participant QCPage as "QualityControl.tsx"
participant ErpApi as "erp.ts"
participant Controller as "quality.ts"
participant Model as "quality-model.ts"
participant DB as "Prisma / schema.prisma"
User->>QCPage : Select final-stage item, enter passed/rejected
QCPage->>ErpApi : inspectFinalWip(...)
ErpApi->>Controller : POST create/finalize inspection or WIP reject
Controller->>Model : createQualityInspection / createWipReject
Model->>DB : Validate routing, lot, inventory location
DB-->>Model : Persist inspection line, defect, reject
Model-->>Controller : Result with updated entities
Controller-->>ErpApi : JSON response
ErpApi-->>QCPage : Success + updated queue/report
QCPage->>QCPage : Refresh queue and daily report
```

**Diagram sources**
- [QualityControl.tsx:160-187](file://frontend/src/pages/admin/QualityControl.tsx#L160-L187)
- [quality.ts:482-525](file://backend/src/controller/quality/quality.ts#L482-L525)
- [quality-model.ts:556-625](file://backend/src/model/quality/quality.ts#L556-L625)
- [schema.prisma:1572-1661](file://backend/prisma/schema.prisma#L1572-L1661)

## Detailed Component Analysis

### QualityControl Page: Inspection Scheduling, Defect Tracking, Rejection Processing, Repair Workflow
The QC page implements an operational workflow rather than a traditional scheduling calendar. “Scheduling” here means selecting available final-stage output items and assigning them to QC inspection slots. Defects are captured through reject reasons and rework stages. Rejection processing creates WIP reject records that flow into repair queues. Repair workflow management includes claiming tasks, submitting repair attempts, and QC review.

#### Key Behaviors
- **Final inspection**:
  - Selects an available final-stage item.
  - Validates that passed plus rejected does not exceed available quantity.
  - Requires a reject reason and rework stage when rejecting.
  - Moves passed units to QC inventory and sends rejected units to the repair division.
- **Reject reasons**:
  - Allows adding new reject reasons for future use.
- **Repair queue**:
  - Shows rejects filtered by role: QC can see all statuses; repair workers see active statuses.
  - Supports claiming, submitting repair attempts, and reviewing repair outcomes.
- **Daily production summary**:
  - Displays normal output and approved repair output for a chosen date.

```mermaid
flowchart TD
Start(["Open QualityControl"]) --> LoadData["Load options, rejects, daily report"]
LoadData --> InspectForm{"Submit final inspection?"}
InspectForm --> |Yes| ValidateInput["Validate item, passed, rejected, reason, stage"]
ValidateInput --> CreateRecord["Create inspection or WIP reject"]
CreateRecord --> UpdateInventory["Update inventory locations"]
UpdateInventory --> RefreshQueue["Refresh reject queue and report"]
InspectForm --> |No| RepairFlow{"Claim or repair task?"}
RepairFlow --> |Claim| ClaimTask["Claim WIP reject"]
RepairFlow --> |Repair| SubmitAttempt["Submit repair attempt"]
SubmitAttempt --> ReviewDecision{"QC review decision"}
ReviewDecision --> |Approve| MoveForward["Move to next routing stage or QC final"]
ReviewDecision --> |Reject| ReturnToRepair["Return to repair queue"]
ClaimTask --> RefreshQueue
MoveForward --> RefreshQueue
ReturnToRepair --> RefreshQueue
RefreshQueue --> End(["Ready for next action"])
```

**Diagram sources**
- [QualityControl.tsx:82-130](file://frontend/src/pages/admin/QualityControl.tsx#L82-L130)
- [QualityControl.tsx:160-214](file://frontend/src/pages/admin/QualityControl.tsx#L160-L214)
- [QualityControl.tsx:482-617](file://frontend/src/pages/admin/QualityControl.tsx#L482-L617)

#### Data Model Relationships
The QC workflow relies on several tightly coupled models:

```mermaid
classDiagram
class QualityInspection {
+number
+status
+inspectorId
+lines
+reopenedFrom
}
class QualityInspectionLine {
+pemakaianMaterialItemId
+productVariantId
+inspectedQuantity
+passedQuantity
+repairQuantity
+rejectedQuantity
+productionRoutingId
+defects
}
class QualityDefect {
+description
+quantity
+foundAtDivisionId
+originDivisionId
+repairDivisionId
+assignments
}
class RepairAssignment {
+inspectionLineId
+defectId
+repairDivisionId
+quantity
+status
+attempts
}
class RepairAttempt {
+assignmentId
+quantityAttempted
+quantityRepaired
+reviewApproved
+performedBy
+reviewedBy
}
QualityInspection --> QualityInspectionLine : "has many"
QualityInspectionLine --> QualityDefect : "has many"
QualityDefect --> RepairAssignment : "has many"
RepairAssignment --> RepairAttempt : "has many"
```

**Diagram sources**
- [schema.prisma:1572-1661](file://backend/prisma/schema.prisma#L1572-L1661)

#### Backend Validation and Error Handling
- Input parsing ensures integers for IDs and safe numbers for quantities.
- Role checks restrict QC-only endpoints and repair work permissions.
- Business rules enforce:
  - Passed + repair + rejected equals inspected quantity.
  - Variant required when passing units.
  - Defect origin division must match repair division.
  - Routing must be active and aligned with final stage.
  - Lot availability must cover inspected quantity.
- Errors are normalized into structured codes and HTTP statuses.

**Section sources**
- [quality.ts:35-116](file://backend/src/controller/quality/quality.ts#L35-L116)
- [quality.ts:118-340](file://backend/src/controller/quality/quality.ts#L118-L340)
- [quality.ts:342-525](file://backend/src/controller/quality/quality.ts#L342-L525)
- [quality-model.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality-model.ts:208-466](file://backend/src/model/quality/quality.ts#L208-L466)
- [quality-model.ts:477-625](file://backend/src/model/quality/quality.ts#L477-L625)

### Laporan Produksi: Daily Production Reporting, Reconciliation, Traceability, Material Consumption
The Laporan Produksi page provides four analytical views driven by backend report models.

#### Finished Goods Tab
- Aggregates production output and first-time finish-good counts.
- Counts status transitions such as REGISTER, RETUR, OUT, BAD.
- Warns about unlinked legacy units and gaps between production output and first finish good.

#### Material Consumption Tab
- Compares theoretical material needs derived from BOM against actual consumption traced through lot genealogy.
- Supports two bases: FINISHGOOD and PRODUKSI.
- Reports warnings for incomplete BOM, incomplete lot genealogy, missing BOM for variants, and filter limitations.

#### Traceability Tab
- Traces individual units back to production output or quality inspection lot.
- Shows materials per unit, production linkage, routing stage, BOM version, and status history.
- Flags legacy unlinked units and incomplete lot chains.

#### Reconciliation Tab
- Reconciles produced output, generated barang, finish-good units, and legacy transactions.
- Shows WIP remaining at the item level when no variant filter is applied.
- Explains bucketing rules and legacy handling.

```mermaid
flowchart TD
Filters["Period, product, variant, division, item, order, status"] --> FG["Finished Goods Summary"]
Filters --> MC["Material Consumption"]
Filters --> TR["Traceability"]
Filters --> RC["Reconciliation"]
FG --> OutputAgg["Aggregate hasilProduksiHarianItem output"]
FG --> FGCount["Count first finishGoodAt"]
FG --> StatusBuckets["Count REGISTER/RETUR/OUT/BAD"]
FG --> WarningsFG["Warn unlinked, gap, reject attribution"]
MC --> Actual["Trace actual consumption via lot genealogy"]
MC --> Theoretical["Explode BOM for theoretical needs"]
MC --> Variance["Compute variance and percentage"]
MC --> WarningsMC["Warn incomplete BOM/genealogy/missing BOM"]
TR --> UnitQuery["Query barang with production/QC linkage"]
TR --> Genealogy["Resolve leaves per unit"]
TR --> History["Attach status history"]
TR --> Flags["Flag LEGACY_UNLINKED or LOT_TIDAK_LENGKAP"]
RC --> ProducedVsGenerated["Compare produced vs generated"]
RC --> FGvsStatus["Compare finishGood vs status buckets"]
RC --> WIP["Show WIP remaining when not filtered by variant"]
RC --> Legacy["Warn legacy PH transactions and unlinked barang"]
```

**Diagram sources**
- [reports-model.ts:63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [reports-model.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)
- [reports-model.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)
- [reports-model.ts:675-820](file://backend/src/model/reports/reports.ts#L675-L820)

**Section sources**
- [LaporanProduksi.tsx:1-21](file://frontend/src/pages/admin/LaporanProduksi.tsx#L1-L21)
- [LaporanProduksiContent.tsx:21-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L21-L131)
- [reports-model.ts:63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [reports-model.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)
- [reports-model.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)
- [reports-model.ts:675-820](file://backend/src/model/reports/reports.ts#L675-L820)

## Dependency Analysis
The QC and report features depend on shared master data and cross-cutting concerns:

- Master data loaded by the Laporan Produksi content:
  - Products, variants, divisions, and active items.
- Permission-driven behavior:
  - QC inspection requires QC role or admin plus optional permissions.
  - Repair work requires production role, admin, or REPAIR_WORK permission.
  - Finalization requires QUALITY_FINALIZE permission or admin.
- External integration points:
  - Inventory movement for moving passed units to QC locations and repair outputs to next stages.
  - BOM explosion for theoretical material calculation.
  - Routing validation to ensure final-stage alignment.

```mermaid
graph LR
QCPage["QualityControl.tsx"] --> Permissions["getUserPermissions()"]
QCPage --> ErpApi["erp.ts"]
LaporanContent["LaporanProduksiContent.tsx"] --> MasterData["getProducts/getVariantProduk/getDivisi/getItems"]
ReportsModel["reports.ts"] --> BOM["explodeVariantBom"]
ReportsModel --> Genealogy["lot genealogy loaders"]
QualityModel["quality-model.ts"] --> Inventory["inventory movement"]
QualityModel --> Routing["production routing"]
```

**Diagram sources**
- [QualityControl.tsx:48-56](file://frontend/src/pages/admin/QualityControl.tsx#L48-L56)
- [LaporanProduksiContent.tsx:31-68](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L31-L68)
- [reports-model.ts:1-11](file://backend/src/model/reports/reports.ts#L1-L11)
- [quality-model.ts:1-10](file://backend/src/model/quality/quality.ts#L1-L10)

**Section sources**
- [QualityControl.tsx:48-56](file://frontend/src/pages/admin/QualityControl.tsx#L48-L56)
- [LaporanProduksiContent.tsx:31-68](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L31-L68)
- [reports-model.ts:1-11](file://backend/src/model/reports/reports.ts#L1-L11)
- [quality-model.ts:1-10](file://backend/src/model/quality/quality.ts#L1-L10)

## Performance Considerations
- **Batch loading**: Laporan Produksi loads master data in parallel to reduce initial load time.
- **Limits and pagination**: QC inspection list uses take limits; traceability limits rows to avoid heavy genealogy resolution.
- **Caching strategies**:
  - Report model caches lot genealogy results and BOM explosions per variant/date to avoid repeated computation.
- **Transaction safety**: Critical QC operations use database transactions with row-level locking where necessary to prevent race conditions during repair reviews and inspection finalization.
- **Indexing**: Database indexes support frequent filters on status, dates, division, and foreign keys.

Recommendations:
- Keep report filters specific to reduce genealogy traversal scope.
- Avoid overly broad date ranges for traceability when possible.
- Monitor BOM completeness to minimize incomplete theoretical calculations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their likely causes:

- **Cannot submit final inspection**:
  - Passed plus rejected exceeds available quantity.
  - Missing reject reason or rework stage when rejecting.
  - Item is not a final-stage output of the active routing.
- **Repair task cannot be claimed**:
  - Account lacks REPAIR_WORK permission or is not attached to a division.
  - Admin workspace division not selected.
- **Repair attempt rejected**:
  - Attempt quantity exceeds outstanding assignment quantity.
  - Assignment already submitted or completed.
- **QC review fails**:
  - Attempt already reviewed or assignment not in SUBMITTED state.
  - Source lot missing or routing invalid.
- **Reports show warnings**:
  - Unlinked legacy barang without production/QC linkage.
  - Incomplete BOM or incomplete lot genealogy.
  - Variant filter applied but reject/repair totals cannot be attributed per variant.

Operational steps:
- Verify user role and permissions.
- Confirm active routing includes the final stage and correct division.
- Ensure BOM exists for the variant and date context.
- Check whether barang has a production output link or quality inspection link.

**Section sources**
- [QualityControl.tsx:160-214](file://frontend/src/pages/admin/QualityControl.tsx#L160-L214)
- [quality.ts:35-116](file://backend/src/controller/quality/quality.ts#L35-L116)
- [quality-model.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality-model.ts:208-466](file://backend/src/model/quality/quality.ts#L208-L466)
- [reports-model.ts:194-222](file://backend/src/model/reports/reports.ts#L194-L222)
- [reports-model.ts:473-518](file://backend/src/model/reports/reports.ts#L473-L518)
- [reports-model.ts:651-669](file://backend/src/model/reports/reports.ts#L651-L669)
- [reports-model.ts:790-820](file://backend/src/model/reports/reports.ts#L790-L820)

## Conclusion
The RSV Helmet quality control administration combines a practical QC Akhir interface with robust backend workflows and comprehensive production reports. The QualityControl page manages inspection, defect tracking, rejection processing, and repair lifecycle. The Laporan Produksi page delivers finished goods summaries, material consumption analysis, traceability, and reconciliation. Together, they provide end-to-end visibility from production output through quality decisions, repair loops, and final reporting.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Example: Conducting a Quality Inspection
1. Open the QualityControl page.
2. Select an available final-stage output item.
3. Enter passed quantity and reject quantity; ensure total does not exceed available stock.
4. If rejecting, choose a reject reason and the rework stage/division.
5. Submit the inspection.
6. Review the updated reject queue and daily production summary.

**Section sources**
- [QualityControl.tsx:283-381](file://frontend/src/pages/admin/QualityControl.tsx#L283-L381)
- [QualityControl.tsx:160-187](file://frontend/src/pages/admin/QualityControl.tsx#L160-L187)

### Example: Generating a Production Report
1. Open Laporan Produksi.
2. Choose a tab: Finished Goods, Material Consumption, Traceability, or Reconciliation.
3. Set the period and optional filters: product, variant, division, item, order, status.
4. Review the summary, rows, and warnings.
5. Use the data for analysis; export-ready structures are returned by the backend.

**Section sources**
- [LaporanProduksi.tsx:1-21](file://frontend/src/pages/admin/LaporanProduksi.tsx#L1-L21)
- [LaporanProduksiContent.tsx:21-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L21-L131)
- [reports-model.ts:63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [reports-model.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)
- [reports-model.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)
- [reports-model.ts:675-820](file://backend/src/model/reports/reports.ts#L675-L820)

### Example: Analyzing Quality Metrics Across Time Periods and Batches
- Use Finished Goods to compare production output versus first finish-good counts over a month or quarter.
- Use Material Consumption to identify variance trends by item and unit.
- Use Traceability to investigate problematic batches by kodeBarang or barangId.
- Use Reconciliation to understand discrepancies between produced, generated, and final status buckets, including legacy data.

**Section sources**
- [reports-model.ts:63-222](file://backend/src/model/reports/reports.ts#L63-L222)
- [reports-model.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)
- [reports-model.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)
- [reports-model.ts:675-820](file://backend/src/model/reports/reports.ts#L675-L820)