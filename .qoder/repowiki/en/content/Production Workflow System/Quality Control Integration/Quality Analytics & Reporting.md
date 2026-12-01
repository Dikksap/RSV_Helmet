# Quality Analytics & Reporting

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [quality controller](file://backend/src/controller/quality/quality.ts)
- [app.ts](file://backend/src/app.ts)
- [DESIGN.md](file://.agents/DESIGN.md)
- [todolist.md](file://todolist.md)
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
This document explains the quality analytics and reporting capabilities implemented in the system, focusing on how quality metrics are collected, aggregated, and traced across inspections, defects, repairs, production batches, materials, and processes. It also covers statistical analysis opportunities, report generation examples, integration with production reporting systems, and audit trail support for compliance and quality assurance.

The system models quality control through:
- Quality inspections with per-line pass, repair, and reject quantities.
- Defect records linked to inspection lines and divisions.
- Repair assignments and attempts with review outcomes.
- WIP reject workflows for items that need rework before final QC.
- Production routing definitions that tie process stages, divisions, and item types together.
- Inventory movements that provide an auditable ledger linking quality events to physical stock changes.

## Project Structure
Quality-related functionality is primarily located under the backend model and controller layers:
- Data model and relationships are defined in Prisma schema.
- Business logic for inspections, defects, repair assignments, WIP rejects, and routing lives in dedicated model files.
- HTTP endpoints are exposed by a quality controller and mounted into the application router.

```mermaid
graph TB
Client["Client or Integration"] --> API["Express App<br/>/api/quality"]
API --> Controller["Quality Controller"]
Controller --> ModelQuality["Quality Model<br/>Inspections, Defects, Repair Assignments"]
Controller --> ModelWipReject["WIP Reject Model<br/>Rejects, Attempts, Reasons"]
Controller --> ModelRouting["Routing Model<br/>Active Routing Lookup"]
ModelQuality --> DB["Database<br/>Prisma Schema"]
ModelWipReject --> DB
ModelRouting --> DB
```

**Diagram sources**
- [app.ts:37-86](file://backend/src/app.ts#L37-L86)
- [quality controller:1-33](file://backend/src/controller/quality/quality.ts#L1-L33)
- [quality.ts:1-11](file://backend/src/model/quality/quality.ts#L1-L11)
- [wipReject.ts:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [routing.ts:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

**Section sources**
- [app.ts:37-86](file://backend/src/app.ts#L37-L86)
- [quality controller:1-33](file://backend/src/controller/quality/quality.ts#L1-L33)

## Core Components
The core quality components are:
- Quality Inspection: captures inspected, passed, repaired, and rejected quantities per line, with defect details and links to WIP lots, product variants, and production routing.
- Quality Defect: describes defect type, quantity, and divisional attribution (found at, origin, repair).
- Repair Assignment and Attempt: tracks assignment of defects to repair divisions, work attempts, review decisions, and completion status.
- WIP Reject: manages items sent to repair outside the inspection flow, including lot allocation, inventory movement, attempt recording, and QC review.
- Production Routing: defines active process stages, input/output items, and division ownership, used to validate and route repair outputs back into production.

These components collectively enable:
- Metric collection: counts of inspected, passed, repaired, and rejected units.
- Aggregation: totals per inspection, per variant, per division, per defect reason, per routing stage, and per time window.
- Traceability: links from finished goods and individual items back to WIP lots, material consumption, production batches, and inspection history.
- Audit trails: timestamps, user IDs, notes, approval states, and idempotent inventory movements.

**Section sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)

## Architecture Overview
The quality analytics architecture connects operational transactions to analytical data through structured models and validated business rules.

```mermaid
classDiagram
class QualityInspection {
+number
+status
+inspectedAt
+inspectorId
+reopenedFromId
+reopenReason
+notes
}
class QualityInspectionLine {
+inspectionId
+pemakaianMaterialItemId
+barangId
+reopenedFromLineId
+repairAttemptId
+productionRoutingId
+productVariantId
+inspectedQuantity
+passedQuantity
+repairQuantity
+rejectedQuantity
}
class QualityDefect {
+inspectionLineId
+description
+quantity
+foundAtDivisionId
+originDivisionId
+repairDivisionId
}
class RepairAssignment {
+inspectionLineId
+defectId
+repairDivisionId
+quantity
+status
+assignedById
+assignedAt
+completedAt
+reviewedById
+reviewedAt
+reviewNotes
}
class RepairAttempt {
+assignmentId
+performedById
+outcome
+quantityAttempted
+quantityRepaired
+quantityRemaining
+notes
+performedAt
+reviewedById
+reviewedAt
+reviewApproved
+reviewNotes
}
class WipReject {
+number
+itemId
+quantity
+reasonId
+repairDivisionId
+recordedById
+claimedById
+status
+createdAt
+claimedAt
+completedAt
}
class WipRejectRepairAttempt {
+rejectId
+performedById
+quantityAttempted
+quantityRepaired
+notes
+performedAt
+reviewedById
+reviewedAt
+reviewApproved
+reviewNotes
+outputItemId
}
class ProductionRouting {
+version
+isActive
}
class ProductVariant {
+kodeVariant
}
class Divisi {
+nama
}
class PemakaianMaterialItem {
+jumlahSisa
+satuan
}
QualityInspection "1" --> "*" QualityInspectionLine : "has lines"
QualityInspectionLine "1" --> "*" QualityDefect : "records defects"
QualityInspectionLine "1" --> "1" RepairAssignment : "creates assignments"
RepairAssignment "1" --> "*" RepairAttempt : "tracks attempts"
WipReject "1" --> "*" WipRejectRepairAttempt : "tracks repair attempts"
QualityInspectionLine "1" --> "1" ProductVariant : "variant link"
QualityDefect "1" --> "1" Divisi : "found at / origin / repair"
QualityInspectionLine "1" --> "1" PemakaianMaterialItem : "WIP lot"
QualityInspectionLine "1" --> "1" ProductionRouting : "routing context"
```

**Diagram sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)
- [schema.prisma:268-291](file://backend/prisma/schema.prisma#L268-L291)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)

## Detailed Component Analysis

### Quality Inspections and Defect Metrics
Quality inspections capture per-line metrics:
- Inspected quantity.
- Passed quantity.
- Repair quantity.
- Rejected quantity.
- Defect descriptions and quantities.
- Links to WIP lots (`PemakaianMaterialItem`), product variants, and active production routing.

Validation ensures:
- Inspected quantity is positive.
- Passed + repair + rejected equals inspected.
- Variants are required when passed quantity is greater than zero.
- Defect quantities are positive integers.
- Repair capacity must be covered by defects where origin and repair divisions match.

```mermaid
flowchart TD
Start(["Create or Update Inspection Line"]) --> ValidateQuantities["Validate inspected, passed, repair, rejected"]
ValidateQuantities --> VariantCheck{"Passed > 0?"}
VariantCheck --> |Yes| RequireVariant["Require product variant"]
VariantCheck --> |No| SkipVariant["Skip variant requirement"]
RequireVariant --> ValidateDefects["Validate defect descriptions and quantities"]
SkipVariant --> ValidateDefects
ValidateDefects --> RoutingCheck["Validate active routing and final stage"]
RoutingCheck --> SaveLine["Save inspection line and defects"]
SaveLine --> End(["Inspection Line Ready"])
```

**Diagram sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:556-625](file://backend/src/model/quality/quality.ts#L556-L625)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)

Analytics use cases:
- Defect rate per inspection line: `rejectedQuantity / inspectedQuantity`.
- Repair rate per inspection line: `repairQuantity / inspectedQuantity`.
- Pass rate per inspection line: `passedQuantity / inspectedQuantity`.
- Aggregate by product variant: sum quantities grouped by `productVariantId`.
- Aggregate by division: join defects with `foundAtDivisionId`, `originDivisionId`, and `repairDivisionId`.
- Time-based trends: group by `inspectedAt` or defect `createdAt`.

**Section sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:556-625](file://backend/src/model/quality/quality.ts#L556-L625)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [schema.prisma:1560-1638](file://backend/prisma/schema.prisma#L1560-L1638)

### Repair Assignments and Attempts
Repair assignments originate from inspection defects and track:
- Assigned division.
- Quantity to repair.
- Status transitions: assigned, in progress, submitted, completed, cancelled.
- Attempts with performed and reviewed users, outcome, and approved quantities.

Reviewing an attempt can:
- Move repaired output back into production routing.
- Create a new WIP lot for the next stage.
- Trigger a final QC inspection if the last routing stage is reached.
- Mark the assignment completed when accepted quantity meets the assigned quantity.

```mermaid
sequenceDiagram
participant QC as "QC User"
participant Controller as "Quality Controller"
participant Model as "Quality Model"
participant DB as "Database"
QC->>Controller : Submit repair attempt
Controller->>Model : createRepairAttempt(assignmentId, input, userId, divisiId)
Model->>DB : Lock assignment and load attempts
Model->>Model : Validate outstanding quantity and scope
Model->>DB : Create attempt and update assignment status
Model-->>Controller : Return updated assignment
Controller-->>QC : Success response
```

**Diagram sources**
- [quality controller:290-318](file://backend/src/controller/quality/quality.ts#L290-L318)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)

Analytics use cases:
- Repair effectiveness: ratio of approved repaired quantity to attempted quantity.
- First-pass repair success: percentage of attempts marked REPAIRED without further attempts.
- Division performance: compare repair completion rates by `repairDivisionId`.
- Cycle time: difference between `assignedAt` and `completedAt`.
- Repeat defect rate: defects reopened or requiring multiple attempts.

**Section sources**
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)

### WIP Reject Workflow
WIP rejects handle items sent directly to repair outside the inspection flow:
- Reject reasons and active reasons list.
- Lot allocation from available WIP stock.
- Inventory movement from production division to repair division.
- Repair attempts with optional routed output creation.
- QC review of repair results.

```mermaid
flowchart TD
Start(["Create WIP Reject"]) --> ValidateInput["Validate item, reason, repair division, quantity"]
ValidateInput --> CheckFinalRouting["Check final routing output and SM item"]
CheckFinalRouting --> AllocateLots["Allocate WIP lots by oldest first"]
AllocateLots --> MoveToRepair["Move stock to repair division"]
MoveToRepair --> RecordReject["Record reject and lot allocations"]
RecordReject --> End(["Reject Ready for Repair"])
subgraph Repair Flow
Claim["Claim Reject"] --> Attempt["Record Repair Attempt"]
Attempt --> RoutedOutput{"Routed repair output?"}
RoutedOutput --> |Yes| CreateOutputLot["Create output lot and move stock"]
RoutedOutput --> |No| SendToQC["Move repaired stock to QC location"]
CreateOutputLot --> Review["QC Review"]
SendToQC --> Review
Review --> Approve{"Approved?"}
Approve --> |Yes| Complete["Mark reject completed"]
Approve --> |No| ReturnToRepair["Return to repair division"]
end
```

**Diagram sources**
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

Analytics use cases:
- Reject volume by reason and division.
- Repair throughput: number of attempts per reject and average attempts to complete.
- Stock impact: total quantity moved to repair and returned to QC.
- Defect recurrence: rejects linked to specific items and routing stages.

**Section sources**
- [wipReject.ts:86-250](file://backend/src/model/quality/wipReject.ts#L86-L250)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

### Production Routing and Process Context
Production routing defines:
- Active versioned routing.
- Stages with sequence, division, input items, and output items.
- Validation that inspection lines and repair outputs align with the active routing.

Routing is used to:
- Confirm that an inspection line corresponds to the final stage of an active routing.
- Determine whether repaired output should continue to the next stage or go to final QC.
- Identify which item types are eligible for repair flows.

```mermaid
flowchart TD
Input["Output Item ID"] --> FindRouting["Find active routing containing output item"]
FindRouting --> LastStage["Identify last stage"]
LastStage --> Match["Match lot division and routing context"]
Match --> Valid{"Valid routing context?"}
Valid --> |Yes| Proceed["Proceed with inspection or repair routing"]
Valid --> |No| Error["Throw routing invalid error"]
```

**Diagram sources**
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [routing.ts:76-169](file://backend/src/model/quality/routing.ts#L76-L169)
- [quality.ts:591-595](file://backend/src/model/quality/quality.ts#L591-L595)

**Section sources**
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [routing.ts:76-169](file://backend/src/model/quality/routing.ts#L76-L169)
- [quality.ts:591-595](file://backend/src/model/quality/quality.ts#L591-L595)

### Traceability Across Batches, Materials, and Processes
Traceability is supported through several linked entities:
- `Barang` represents individual items and can link to a `ProductionBatch`.
- `PemakaianMaterialItem` represents WIP lots consumed and produced during manufacturing.
- `QualityInspectionLine` links to WIP lots and optionally to `Barang`.
- `QualityDefect` links to divisions and repair assignments.
- `WipReject` and `WipRejectRepairAttempt` link to items, lots, and routing stages.
- `FinishedGoodsReceiptLine` links approved inspection lines to finished goods receipts and individual items.

```mermaid
graph TB
Batch["ProductionBatch"] --> Barang["Barang"]
Barang --> InspectionLine["QualityInspectionLine"]
InspectionLine --> Defect["QualityDefect"]
InspectionLine --> Assignment["RepairAssignment"]
Assignment --> Attempt["RepairAttempt"]
WipReject["WipReject"] --> RejectAttempt["WipRejectRepairAttempt"]
InspectionLine --> FGReceipt["FinishedGoodsReceiptLine"]
FGReceipt --> Barang
```

**Diagram sources**
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:1582-1608](file://backend/prisma/schema.prisma#L1582-L1608)
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)
- [schema.prisma:1696-1727](file://backend/prisma/schema.prisma#L1696-L1727)

Report examples:
- Trace a finished good back to its batch, variant, inspection, defects, and repair history.
- Trace a WIP lot to its material consumption, production stage, and any subsequent repair or QC events.
- Link a defect to the originating process division and the repair division responsible.

**Section sources**
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:1582-1727](file://backend/prisma/schema.prisma#L1582-L1727)

### Statistical Analysis Capabilities
Statistical analysis can be built on top of the existing models:
- Defect rate by product variant: aggregate `rejectedQuantity` and `inspectedQuantity` by `productVariantId`.
- Defect rate by production stage: join inspection lines with `productionRoutingId` and routing stages.
- Repair effectiveness by division: compare approved repaired quantity to attempted quantity per `repairDivisionId`.
- Trend analysis over time: group inspections and defects by date ranges.
- Root cause analysis: correlate defect descriptions and origin divisions with repeat occurrences.
- Process improvement indicators: monitor reduction in reject volume, repair attempts, and reopen rates after process changes.

Implementation guidance:
- Use SQL aggregation or Prisma queries to compute sums, averages, and ratios.
- Cache frequent aggregations for dashboards.
- Expose analytical endpoints via additional controllers or reports module.

[No sources needed since this section provides general guidance]

### Generating Quality Reports
Example report scenarios:
- Daily quality summary: total inspected, passed, repaired, rejected; defect counts by reason; repair attempts and approvals.
- Variant quality scorecard: pass rate, repair rate, reject rate per variant over a period.
- Division defect heatmap: defect frequency by origin division and repair division.
- Repair cycle report: assignment-to-completion duration, attempts per assignment, approval rate.
- Traceability report: item-level lineage from batch to finished goods receipt.

Data sources:
- `QualityInspection` and `QualityInspectionLine` for inspection metrics.
- `QualityDefect` for defect categorization and division attribution.
- `RepairAssignment` and `RepairAttempt` for repair workflow metrics.
- `WipReject` and `WipRejectRepairAttempt` for WIP reject metrics.
- `ProductionRouting` and routing stages for process context.
- `PemakaianMaterialItem` and `InventoryMovement` for material and stock traceability.
- `Barang` and `FinishedGoodsReceiptLine` for finished goods linkage.

**Section sources**
- [schema.prisma:1560-1727](file://backend/prisma/schema.prisma#L1560-L1727)
- [quality.ts:146-156](file://backend/src/model/quality/quality.ts#L146-L156)
- [wipReject.ts:414-446](file://backend/src/model/quality/wipReject.ts#L414-L446)

### Integration with Production Reporting Systems
Quality data integrates with production reporting through:
- Production orders and realizations: `ProductionOrder`, `ProductionRealization`, `ProductionRealizationStage`.
- Daily production results: `HasilProduksiHarian` and related models.
- Routing and stages: `ProductionRouting` and `ProductionRoutingStage`.
- Inventory movements: `InventoryMovement` provides an append-only ledger for stock changes caused by QC and repair.

Integration points:
- Map inspection outcomes to production realization reject counts.
- Correlate repair attempts with daily production rejection logs.
- Use routing stage names to align quality metrics with production stage KPIs.
- Export quality metrics alongside production volumes for overall manufacturing performance dashboards.

**Section sources**
- [schema.prisma:607-720](file://backend/prisma/schema.prisma#L607-L720)
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)
- [schema.prisma:1500-1524](file://backend/prisma/schema.prisma#L1500-L1524)

### Audit Trail and Compliance
Audit trail features include:
- Timestamps for creation, updates, claims, completions, and reviews.
- User attribution for inspectors, repair performers, and reviewers.
- Notes and review notes for contextual decisions.
- Idempotency keys on inventory movements to prevent duplicate stock adjustments.
- Versioned production routing to preserve historical process definitions.
- Reopen workflows for inspections with explicit reasons and lineage.

Compliance considerations:
- Maintain immutable records of inspection decisions and defect attributions.
- Preserve repair attempt history and approval decisions.
- Ensure inventory movements are traceable to quality events.
- Support access controls via roles and permissions for QC and repair operations.

**Section sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [quality.ts:632-725](file://backend/src/model/quality/quality.ts#L632-L725)
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [routing.ts:76-169](file://backend/src/model/quality/routing.ts#L76-L169)

## Dependency Analysis
Quality components depend on:
- Prisma client for database access.
- Inventory utilities for ensuring division locations and posting inventory movements.
- Routing utilities for validating active routing contexts.
- Controllers for request validation, authorization, and error mapping.

```mermaid
graph LR
Controller["Quality Controller"] --> QualityModel["Quality Model"]
Controller --> WipRejectModel["WIP Reject Model"]
Controller --> RoutingModel["Routing Model"]
QualityModel --> Inventory["Inventory Utilities"]
WipRejectModel --> Inventory
QualityModel --> RoutingModel
QualityModel --> Prisma["Prisma Client"]
WipRejectModel --> Prisma
RoutingModel --> Prisma
```

**Diagram sources**
- [quality controller:1-33](file://backend/src/controller/quality/quality.ts#L1-L33)
- [quality.ts:1-11](file://backend/src/model/quality/quality.ts#L1-L11)
- [wipReject.ts:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [routing.ts:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

**Section sources**
- [quality controller:1-33](file://backend/src/controller/quality/quality.ts#L1-L33)
- [quality.ts:1-11](file://backend/src/model/quality/quality.ts#L1-L11)
- [wipReject.ts:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [routing.ts:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

## Performance Considerations
- Use indexed fields for frequent filters: inspection status, inspector, defect division IDs, reject status, and repair division.
- Limit query result sizes via `take` and pagination parameters in controllers.
- Avoid N+1 queries by using Prisma includes judiciously; the model already defines useful include structures for inspection and reject listings.
- Cache static master data such as routing stages, defect reasons, and division lists.
- For large-scale analytics, consider materialized views or scheduled aggregation jobs.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid inspection quantities: ensure passed + repair + rejected equals inspected.
- Missing variant for passed units: assign a valid product variant when passing units.
- Routing mismatch: confirm the inspection line’s lot matches the active routing’s final stage.
- Insufficient WIP stock: verify lot balances and division inventory locations before creating rejects or attempts.
- Scope denied: ensure the user’s division matches the repair assignment or reject target.
- Already reviewed or finalized: do not modify finalized inspections or already reviewed attempts.

Error handling strategy:
- Controllers map domain errors to HTTP status codes and return structured messages.
- Domain-specific error classes carry codes for consistent client-side handling.

**Section sources**
- [quality controller:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [wipReject.ts:283-296](file://backend/src/model/quality/wipReject.ts#L283-L296)

## Conclusion
The quality analytics and reporting foundation in this system is built around robust inspection, defect, repair, and WIP reject models, tightly integrated with production routing and inventory movements. These components enable comprehensive metric collection, aggregation, traceability, and auditability. With the current data structure, it is straightforward to build analytical reports for defect rates, repair effectiveness, process improvements, and compliance-ready audit trails. Extending the system with additional analytical endpoints and dashboards will further enhance visibility into manufacturing quality performance.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Design Intent for Quality Control and Traceability
The design documents emphasize clear QC decisions, separation of reject and repair statuses, and full traceability from batch to finished goods, including process steps, production transactions, stock/WIP movements, QC/reject/repair events, packing, finished goods, timestamps, and users.

**Section sources**
- [DESIGN.md:363-426](file://.agents/DESIGN.md#L363-L426)

### Current Audit Boundaries
The project’s audit documentation highlights the current state of master data, planning, realization, process transactions, inventory, WIP, individual items, QC/repair/shipping gaps, and finished goods interpretation. This context informs where quality analytics can leverage existing data and where additional modeling may be needed.

**Section sources**
- [todolist.md:35-63](file://todolist.md#L35-L63)