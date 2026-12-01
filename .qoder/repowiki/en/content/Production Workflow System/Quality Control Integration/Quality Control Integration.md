# Quality Control Integration

<cite>
**Referenced Files in This Document**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [quality.ts](file://backend/src/routes/quality.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [20261025120000_add_simple_wip_reject_flow/migration.sql](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql)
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
This document explains the quality control integration embedded in the production workflow. It covers how quality inspections are triggered at specific production stages, how they integrate with Work-in-Progress tracking, and how defect classification, rejection workflows, and repair processes are modeled. It also documents the relationship between quality decisions and inventory movements, the routing-based validation that ties QC to active production routes, and the audit trail created by inspection records, reject records, repair attempts, and inventory movements. Finally, it addresses statistical quality control capabilities and compliance reporting based on the available data structures.

## Project Structure
The quality control feature is implemented primarily in the backend:
- Routes expose REST endpoints for WIP rejects, repair attempts, routing administration, and quality inspections.
- Controllers validate input, enforce permissions, and delegate business logic to model functions.
- Model functions implement transactional workflows for inspections, defects, repairs, and WIP rejects.
- The Prisma schema defines the core entities: `QualityInspection`, `QualityInspectionLine`, `QualityDefect`, `RepairAssignment`, `WipReject`, `WipRejectRepairAttempt`, and related routing and inventory references.

```mermaid
graph TB
Client["Client App"] --> Routes["Express Routes<br/>/api/quality/*"]
Routes --> Controller["Quality Controller<br/>quality.ts"]
Controller --> ModelQC["Quality Model<br/>quality.ts"]
Controller --> ModelReject["WIP Reject Model<br/>wipReject.ts"]
Controller --> RoutingModel["Routing Model<br/>routing.ts"]
ModelQC --> DB["Prisma / Database"]
ModelReject --> DB
RoutingModel --> DB
```

**Diagram sources**
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-117](file://backend/src/controller/quality/quality.ts#L1-L117)
- [quality.ts:1-12](file://backend/src/model/quality/quality.ts#L1-L12)
- [wipReject.ts:1-8](file://backend/src/model/quality/wipReject.ts#L1-L8)
- [routing.ts:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

**Section sources**
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-117](file://backend/src/controller/quality/quality.ts#L1-L117)

## Core Components
- Quality Inspections: Create, update, finalize, reopen, and list inspections for final-stage outputs.
- Defects and Repair Assignments: Record defects per inspection line, assign repair tasks, perform repair attempts, and review outcomes.
- WIP Rejects: Record rejections from final-stage items, allocate lots, track repair attempts, and manage QC review.
- Production Routing: Validate and replace active routing definitions used to constrain QC and repair flows.
- Inventory Integration: All major transitions post inventory movements to reflect physical flow between division locations and QC.

Key responsibilities:
- Input validation and business rule enforcement occur in controllers and models.
- Transactional integrity is enforced using database transactions and row-level locking where needed.
- Auditability is achieved through timestamps, user references, and append-only inventory movement records.

**Section sources**
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)
- [wipReject.ts:86-250](file://backend/src/model/quality/wipReject.ts#L86-L250)
- [routing.ts:52-170](file://backend/src/model/quality/routing.ts#L52-L170)
- [schema.prisma:1572-1661](file://backend/prisma/schema.prisma#L1572-L1661)

## Architecture Overview
The system integrates three main domains:
1. Quality Inspections: Operate on final-stage WIP lots linked to an active production routing.
2. WIP Rejection and Repair: Handles defect-driven rework with lot allocation, attempt tracking, and QC review.
3. Routing Administration: Defines stage-to-stage item transformations that constrain valid QC and repair operations.

```mermaid
sequenceDiagram
participant UI as "UI"
participant API as "Routes"
participant Ctrl as "Controller"
participant Model as "Model"
participant Inv as "Inventory Layer"
participant DB as "Database"
UI->>API : POST /quality/wip-rejects
API->>Ctrl : createWipRejectHandler()
Ctrl->>Model : createWipReject(...)
Model->>DB : lock & validate item, reason, division
Model->>Inv : postInventoryMovementInTransaction(...)
Inv-->>Model : movement recorded
Model-->>Ctrl : WipReject created
Ctrl-->>UI : 201 + reject record
UI->>API : POST /quality/wip-rejects/ : id/attempts
API->>Ctrl : createWipRejectRepairAttemptHandler()
Ctrl->>Model : createWipRejectRepairAttempt(...)
Model->>DB : lock reject & lots
Model->>Inv : consume input lot(s), produce output or move to QC
Inv-->>Model : movements recorded
Model-->>Ctrl : attempt + updated reject status
Ctrl-->>UI : 201 + attempt details
```

**Diagram sources**
- [quality.ts:18-30](file://backend/src/routes/quality.ts#L18-L30)
- [quality.ts:148-168](file://backend/src/controller/quality/quality.ts#L148-L168)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

## Detailed Component Analysis

### Quality Inspection Workflow
Quality inspections target final-stage outputs validated against the active production routing. Each inspection contains one or more lines, each representing a WIP lot with quantities inspected, passed, repaired, and rejected. Defects can be recorded per line, including origin and repair divisions.

Key behaviors:
- Creation validates that the lot belongs to the final stage of an active routing and that quantities balance.
- Updates allow editing draft inspection lines; finalized inspections cannot be changed.
- Finalization enforces routing linkage, variant assignment, and posts inventory movements to the QC location.
- Reopening allows re-inspecting previously rejected lines under a new inspection with a required reason.

```mermaid
flowchart TD
Start(["Create Quality Inspection"]) --> ValidateLines["Validate lines:<br/>quantities balanced,<br/>variant required if passed"]
ValidateLines --> CheckLot["Check WIP lot exists<br/>and has sufficient quantity"]
CheckLot --> CheckRouting["Get active routing for output item"]
CheckRouting --> FinalStage{"Is final stage?"}
FinalStage --> |No| ErrorRouting["Error: not final stage"]
FinalStage --> |Yes| CreateInspection["Create inspection + lines + defects"]
CreateInspection --> End(["Return inspection"])
ErrorRouting --> End
```

**Diagram sources**
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)

**Section sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [quality.ts:632-725](file://backend/src/model/quality/quality.ts#L632-L725)

### Defect Classification and Repair Assignment
Defects are attached to inspection lines and include descriptive text, quantity, and optional division fields indicating where the defect was found, its origin, and which division should repair it. Repair assignments link a defect to a repair division and track multiple repair attempts with review outcomes.

Important rules:
- Repair assignments require consistent origin and repair divisions.
- Attempt outcomes are classified as failed, repaired, or partial based on attempted vs repaired quantities.
- Approved final-stage repairs may trigger a re-inspection or forward the repaired output to the next routing stage.

```mermaid
classDiagram
class QualityInspectionLine {
+int id
+int inspectionId
+int pemakaianMaterialItemId
+int productVariantId
+decimal inspectedQuantity
+decimal passedQuantity
+decimal repairQuantity
+decimal rejectedQuantity
}
class QualityDefect {
+int id
+int inspectionLineId
+string description
+decimal quantity
+int? foundAtDivisionId
+int? originDivisionId
+int? repairDivisionId
}
class RepairAssignment {
+int id
+int inspectionLineId
+int defectId
+int repairDivisionId
+decimal quantity
+string status
}
class RepairAttempt {
+int id
+int assignmentId
+decimal quantityAttempted
+decimal quantityRepaired
+boolean reviewApproved
+datetime reviewedAt
}
QualityInspectionLine "1" --> "many" QualityDefect : "has"
QualityDefect "1" --> "1..*" RepairAssignment : "assigned"
RepairAssignment "1" --> "1..*" RepairAttempt : "attempts"
```

**Diagram sources**
- [schema.prisma:1618-1661](file://backend/prisma/schema.prisma#L1618-L1661)

**Section sources**
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

### WIP Reject Flow
WIP rejects capture rejections from final-stage items. The flow includes:
- Listing available options (reasons, divisions, routings, and items with stock).
- Creating a reject record with lot allocation and inventory movement to the repair division.
- Claiming the reject by a repair worker.
- Recording repair attempts with lot consumption and either producing a routed output or moving items to QC.
- QC reviewing attempts and approving or rejecting them, updating reject status accordingly.

```mermaid
stateDiagram-v2
[*] --> OPEN
OPEN --> IN_PROGRESS : "claim"
IN_PROGRESS --> WAITING_QC : "attempt with repaired qty"
WAITING_QC --> COMPLETED : "QC approve completes total"
WAITING_QC --> OPEN : "QC reject returns to repair"
IN_PROGRESS --> OPEN : "attempt without repair"
COMPLETED --> [*]
```

**Diagram sources**
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

**Section sources**
- [wipReject.ts:86-250](file://backend/src/model/quality/wipReject.ts#L86-L250)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:414-446](file://backend/src/model/quality/wipReject.ts#L414-L446)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

### Routing Administration
Production routing defines the sequence of stages, responsible divisions, and input/output items. QC and repair flows depend on the active routing to ensure only valid final-stage outputs are inspected and repaired.

Key points:
- Active routing replacement creates a new version and deactivates the previous active routing unless scoped to a specific routing lineage.
- Validation ensures unique stage names, required input/output items, and valid division/item references.
- QC creation and finalization use the active routing to confirm the lot belongs to the final stage.

```mermaid
flowchart TD
Admin["Admin submits stages"] --> ValidateStages["Validate stage names, divisi, input/output items"]
ValidateStages --> Versioning["Compute next version"]
Versioning --> DeactivateOld{"Scoped replacement?"}
DeactivateOld --> |Yes| DeactivateSpecific["Deactivate specific routing"]
DeactivateOld --> |No| DeactivateAll["Deactivate all active routings"]
DeactivateSpecific --> CreateNew["Create new routing with stages"]
DeactivateAll --> CreateNew
CreateNew --> End(["Active routing set"])
```

**Diagram sources**
- [routing.ts:76-170](file://backend/src/model/quality/routing.ts#L76-L170)

**Section sources**
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [routing.ts:52-170](file://backend/src/model/quality/routing.ts#L52-L170)

### Integration with WIP Tracking and Inventory
Quality-related actions consistently interact with WIP tracking via `PemakaianMaterialItem` (lot) records and inventory movements:
- WIP rejects consume available lots at the production division and move them to the repair division.
- Repair attempts consume input lots and either produce a routed output lot or move items to QC.
- Finalized inspections and approved final-stage repairs may move items into QC inventory or generate new inspection records.

This ensures traceability from production output through QC decisions and repair outcomes.

**Section sources**
- [wipReject.ts:342-412](file://backend/src/model/quality/wipReject.ts#L342-L412)
- [wipReject.ts:579-658](file://backend/src/model/quality/wipReject.ts#L579-L658)
- [quality.ts:322-434](file://backend/src/model/quality/quality.ts#L322-L434)

### API Surface for Quality Control
The quality module exposes endpoints for:
- WIP reject options, reasons, listing, creation, claiming, attempts, and QC review.
- Routing listing and replacement.
- Quality inspection listing, retrieval, line updates, creation, finalization, and reopening.

Permissions:
- `QUALITY_INSPECT`: QC inspection and reject management.
- `QUALITY_VIEW`: Read access to QC data.
- `REPAIR_WORK`: Repair work claim and attempt submission.
- `QUALITY_FINALIZE`: QC review and finalization.
- `QUALITY_ROUTING_MANAGE`: Routing administration.

**Section sources**
- [quality.ts:18-42](file://backend/src/routes/quality.ts#L18-L42)
- [quality.ts:41-87](file://backend/src/controller/quality/quality.ts#L41-L87)
- [quality.ts:423-525](file://backend/src/controller/quality/quality.ts#L423-L525)

## Dependency Analysis
The quality control subsystem depends on:
- Production routing to constrain valid QC and repair operations.
- Inventory layer to post movements and maintain lot balances.
- User and division master data for ownership and scope checks.
- Prisma models for persistence and relationships.

```mermaid
graph LR
Routes["Routes"] --> Controller["Controller"]
Controller --> ModelQC["Quality Model"]
Controller --> ModelReject["WIP Reject Model"]
Controller --> RoutingModel["Routing Model"]
ModelQC --> Inventory["Inventory Layer"]
ModelReject --> Inventory
ModelQC --> DB["Database Models"]
ModelReject --> DB
RoutingModel --> DB
```

**Diagram sources**
- [quality.ts:1-34](file://backend/src/controller/quality/quality.ts#L1-L34)
- [quality.ts:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wipReject.ts:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [routing.ts:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

**Section sources**
- [quality.ts:1-34](file://backend/src/controller/quality/quality.ts#L1-L34)
- [quality.ts:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wipReject.ts:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [routing.ts:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

## Performance Considerations
- Batch operations: Inspection creation and reopen operations process multiple lines within a single transaction, reducing round trips.
- Row-level locking: Critical sections use explicit row locks to prevent race conditions during lot allocation and reject handling.
- Indexed queries: Frequent filters on status, division, and timestamps benefit from indexes defined in the schema.
- Pagination limits: List endpoints enforce maximum take/limit values to avoid excessive payloads.

Recommendations:
- Keep payload sizes small by filtering lists with status and division parameters.
- Use batch endpoints where available to reduce network overhead.
- Monitor slow queries on defect and repair attempt joins; consider adding composite indexes if usage patterns change.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid input: Ensure integers are positive, decimals are finite, and required fields like variant, reason, and division are provided.
- Routing mismatch: Verify the lot belongs to the final stage of the active routing before creating or finalizing inspections.
- Insufficient stock: Confirm available lot balances at the relevant division location before creating rejects or recording repair attempts.
- Scope denied: Repair workers must claim rejects assigned to their division; QC users must have appropriate permissions.
- Already reviewed: Attempts can only be reviewed once; check status transitions.

Actionable steps:
- Validate request payloads using the controller parsing helpers.
- Check error codes returned by model functions (`INPUT_INVALID`, `ROUTING_INVALID`, `INSUFFICIENT_STOCK`, `SCOPE_DENIED`, `ALREADY_REVIEWED`).
- Review inventory movements to understand physical flow discrepancies.

**Section sources**
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)
- [wipReject.ts:283-296](file://backend/src/model/quality/wipReject.ts#L283-L296)
- [wipReject.ts:687-717](file://backend/src/model/quality/wipReject.ts#L687-L717)

## Conclusion
The quality control integration tightly couples inspection, defect classification, rejection, and repair processes with production routing and WIP tracking. Transactions and inventory movements provide strong consistency and auditability. While statistical quality control features such as SPC charts are not explicitly implemented, the underlying data structures support trend analysis and compliance reporting by aggregating inspection outcomes, defect counts, repair attempts, and inventory movements over time. External quality management systems can integrate via the exposed REST endpoints and leverage the rich audit trail for compliance requirements.

[No sources needed since this section summarizes without analyzing specific files]