# Quality Control Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [20261025090000_add_repair_review_and_inspection_link/migration.sql](file://backend/prisma/migrations/20261025090000_add_repair_review_and_inspection_link/migration.sql)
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
This document describes the quality control data model for inspection, defect tracking, work-in-progress rejection, and repair workflows. It focuses on:
- Inspection records and line-item inspections
- Defect tracking with origin and repair division associations
- WIP rejection handling with repair attempts and lot management
- Repair assignments and repair attempts linked to both inspection lines and WIP rejections

The models support end-to-end quality flows: inspecting final-stage production lots, recording defects, assigning repair work, executing repair attempts, reviewing outcomes, and routing repaired items back into production or final QC.

## Project Structure
Quality-related data is defined in the Prisma schema and implemented through backend service modules:
- The database schema defines core entities such as `QualityInspection`, `QualityInspectionLine`, `QualityDefect`, `RepairAssignment`, `RepairAttempt`, `WipReject`, `WipRejectLot`, and `WipRejectRepairAttempt`.
- Backend logic lives under `backend/src/model/quality`, where `quality.ts` implements inspection and repair assignment workflows, and `wipReject.ts` implements WIP reject creation, claim, repair attempt, and review flows.

```mermaid
graph TB
subgraph "Database Schema"
QI["QualityInspection"]
QIL["QualityInspectionLine"]
QD["QualityDefect"]
RA["RepairAssignment"]
RP["RepairAttempt"]
WR["WipReject"]
WRL["WipRejectLot"]
WRA["WipRejectRepairAttempt"]
end
subgraph "Backend Services"
QS["quality.ts"]
WS["wipReject.ts"]
end
QS --> QI
QS --> QIL
QS --> QD
QS --> RA
QS --> RP
WS --> WR
WS --> WRL
WS --> WRA
```

**Diagram sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [quality.ts:1-120](file://backend/src/model/quality/quality.ts#L1-L120)
- [wipReject.ts:1-60](file://backend/src/model/quality/wipReject.ts#L1-L60)

**Section sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [quality.ts:1-120](file://backend/src/model/quality/quality.ts#L1-L120)
- [wipReject.ts:1-60](file://backend/src/model/quality/wipReject.ts#L1-L60)

## Core Components
The following components form the backbone of the quality control system:

| Model | Purpose | Key Relationships | Notes |
|---|---|---|---|
| `QualityInspection` | Represents a QC inspection session with status, inspector, and optional reopening linkage | Inspector (`User`), optional parent inspection via `reopenedFromId`, multiple `QualityInspectionLine` rows | Supports DRAFT and COMPLETED states; can be reopened from another completed inspection |
| `QualityInspectionLine` | Line-level inspection result per WIP lot or produced item | Links to `PemakaianMaterialItem` (lot), optional `Barang`, optional `ProductVariant`, optional `ProductionRouting`, optional linked `RepairAttempt` | Tracks inspected, passed, repaired, and rejected quantities; supports reopen lineage |
| `QualityDefect` | Records a defect found during inspection | Parent `QualityInspectionLine`; optional divisions for found-at, origin, and repair | Drives repair assignments and tracks defect quantity |
| `RepairAssignment` | Assigns repair work for a defect to a division | Linked to `QualityInspectionLine` and `QualityDefect`; assigned by a user; reviewed by a user | Has lifecycle statuses including ASSIGNED, IN_PROGRESS, SUBMITTED, COMPLETED, CANCELLED |
| `RepairAttempt` | Records an execution of repair work against an assignment | Parent `RepairAssignment`; optional link back to `QualityInspectionLine`; performed and reviewed by users | Outcome includes REPAIRED, PARTIAL, FAILED; supports review approval |
| `WipReject` | Captures WIP rejection for final-stage items needing repair | Item, reason, repair division, recorded and claimed users; optional repair stage | Statuses include OPEN, IN_PROGRESS, WAITING_QC, COMPLETED |
| `WipRejectLot` | Allocates specific WIP lots to a reject record | Parent `WipReject`; links to `PemakaianMaterialItem` | Ensures lot-level traceability for rejects |
| `WipRejectRepairAttempt` | Records repair attempts for a WIP reject | Parent `WipReject`; optional output item; performed and reviewed by users | Can create new repair lots and move inventory based on routing |

**Section sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Architecture Overview
The quality control architecture connects inspection, defect resolution, and WIP rejection repair through shared domain entities and inventory movements:

```mermaid
classDiagram
class User {
+id
+name
+email
}
class Divisi {
+id
+nama
}
class Item {
+id
+kode
+nama
+unit
}
class ProductVariant {
+id
+kodeVariant
}
class ProductionRouting {
+id
+version
}
class PemakaianMaterialItem {
+id
+jumlahSisa
}
class Barang {
+id
+kodeBarang
+status
}
class QualityInspection {
+id
+number
+status
+inspectedAt
+inspectorId
+reopenedFromId
+reopenReason
+notes
}
class QualityInspectionLine {
+id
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
+id
+inspectionLineId
+description
+quantity
+foundAtDivisionId
+originDivisionId
+repairDivisionId
}
class RepairAssignment {
+id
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
+id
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
+id
+number
+itemId
+quantity
+reasonId
+repairDivisionId
+repairStageId
+recordedById
+claimedById
+status
+createdAt
+claimedAt
+completedAt
}
class WipRejectLot {
+id
+rejectId
+pemakaianMaterialItemId
+quantity
}
class WipRejectRepairAttempt {
+id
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
QualityInspection --> QualityInspectionLine : "has many"
QualityInspectionLine --> QualityDefect : "has many"
QualityInspectionLine --> RepairAssignment : "has many"
RepairAssignment --> RepairAttempt : "has many"
QualityInspectionLine --> RepairAttempt : "optional one-to-one link"
QualityInspectionLine --> ProductVariant : "optional"
QualityInspectionLine --> ProductionRouting : "optional"
QualityInspectionLine --> PemakaianMaterialItem : "optional lot"
QualityInspectionLine --> Barang : "optional target"
QualityDefect --> Divisi : "found at / origin / repair"
RepairAssignment --> Divisi : "repair division"
RepairAssignment --> User : "assigned by / reviewed by"
RepairAttempt --> User : "performed by / reviewed by"
WipReject --> Item : "item"
WipReject --> Divisi : "repair division"
WipReject --> WipRejectLot : "has many"
WipReject --> WipRejectRepairAttempt : "has many"
WipRejectRepairAttempt --> Item : "optional output"
```

**Diagram sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Detailed Component Analysis

### QualityInspection and QualityInspectionLine
`QualityInspection` represents a QC session that inspects final-stage production outputs. Each inspection has one or more `QualityInspectionLine` entries, each tied to a WIP lot (`PemakaianMaterialItem`) and optionally to a produced item (`Barang`). Lines track:
- Inspected quantity
- Passed quantity
- Repair quantity
- Rejected quantity
- Optional product variant and production routing
- Optional link to a repair attempt when the line originates from a repaired item

Validation ensures:
- Inspected quantity is positive
- Passed + repair + rejected equals inspected
- Passing requires a product variant
- Defects must have valid descriptions and positive quantities
- Repair quantity must align with defect assignments

Reopening allows a completed inspection to spawn a new inspection for previously rejected lines, preserving lineage via `reopenedFromLineId`.

```mermaid
flowchart TD
Start(["Create or Update Inspection Line"]) --> ValidateQuantities["Validate inspected, passed, repair, rejected"]
ValidateQuantities --> QuantitiesValid{"Quantities valid?"}
QuantitiesValid --> |No| ErrorInvalid["Throw input validation error"]
QuantitiesValid --> |Yes| CheckVariant["Check variant requirement for passed quantity"]
CheckVariant --> VariantOk{"Variant present if passed > 0?"}
VariantOk --> |No| ErrorVariant["Throw variant required error"]
VariantOk --> |Yes| ValidateDefects["Validate defect descriptions and quantities"]
ValidateDefects --> DefectsOk{"Defects valid?"}
DefectsOk --> |No| ErrorDefect["Throw defect validation error"]
DefectsOk --> |Yes| Persist["Persist inspection line and defects"]
Persist --> End(["Done"])
ErrorInvalid --> End
ErrorVariant --> End
ErrorDefect --> End
```

**Diagram sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)

**Section sources**
- [schema.prisma:1560-1616](file://backend/prisma/schema.prisma#L1560-L1616)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)

### QualityDefect
`QualityDefect` captures defect details discovered during inspection. It associates:
- The inspection line where the defect was found
- Optional division where it was found
- Optional origin division responsible for the defect
- Optional repair division tasked with fixing it

Defects drive repair assignments and are validated to ensure meaningful descriptions and positive quantities.

```mermaid
erDiagram
QUALITY_INSPECTION_LINE ||--o{ QUALITY_DEFECT : "has many"
DIVISI ||--o{ QUALITY_DEFECT : "found at / origin / repair"
```

**Diagram sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)

**Section sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)

### RepairAssignment and RepairAttempt
`RepairAssignment` assigns repair work for a defect to a specific division. It tracks:
- Quantity to repair
- Assignment status (ASSIGNED, IN_PROGRESS, SUBMITTED, COMPLETED, CANCELLED)
- Assigned and reviewed users
- Completion timestamps

`RepairAttempt` records actual repair execution:
- Attempted and repaired quantities
- Remaining quantity
- Outcome (REPAIRED, PARTIAL, FAILED)
- Review approval and notes

When an attempt is approved and the repaired quantity is positive, the system may:
- Move inventory from repair location to QC for final inspection
- Create a new inspection for repaired items
- Route repaired items to subsequent production stages based on routing configuration

```mermaid
sequenceDiagram
participant QC as "QC Inspector"
participant Service as "quality.ts"
participant DB as "Database"
participant Inventory as "Inventory System"
QC->>Service : "Submit repair attempt"
Service->>DB : "Lock assignment and attempt"
Service->>DB : "Read assignment, attempts, inspection line"
Service->>DB : "Validate defect origin vs repair division"
Service->>Inventory : "Post inventory movement if approved"
Inventory-->>Service : "Movement recorded"
Service->>DB : "Update attempt review status"
Service->>DB : "Update assignment status to IN_PROGRESS or COMPLETED"
Service-->>QC : "Return updated attempt and assignment"
```

**Diagram sources**
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

**Section sources**
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

### WipReject, WipRejectLot, and WipRejectRepairAttempt
`WipReject` handles WIP rejection for final-stage items requiring repair. It includes:
- Item and quantity to reject
- Reason for rejection
- Repair division and optional repair stage
- Recorded and claimed users
- Status progression: OPEN → IN_PROGRESS → WAITING_QC → COMPLETED

`WipRejectLot` allocates specific WIP lots to the reject, ensuring lot-level traceability.

`WipRejectRepairAttempt` records repair attempts:
- Attempted and repaired quantities
- Optional output item when routed repair produces a new item
- Performed and reviewed users
- Lot allocations for consumed and produced items

The workflow enforces:
- Only final-stage active routing outputs can be rejected
- Repair division cannot be QC
- Stock availability at the production division location
- Routing-based output selection when configured
- Inventory movements between repair and QC locations

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant RejectService as "wipReject.ts"
participant DB as "Database"
participant Inventory as "Inventory System"
Operator->>RejectService : "Create WIP reject"
RejectService->>DB : "Validate item, reason, division"
RejectService->>DB : "Allocate lots and decrement stock"
RejectService->>Inventory : "Move items to repair division"
Inventory-->>RejectService : "Movement recorded"
RejectService-->>Operator : "Return reject with lots"
Operator->>RejectService : "Claim reject"
RejectService->>DB : "Set status IN_PROGRESS and assign claimant"
RejectService-->>Operator : "Return updated reject"
Operator->>RejectService : "Create repair attempt"
RejectService->>DB : "Validate attempt quantities and routing"
RejectService->>Inventory : "Consume input lots and produce output lot if routed"
Inventory-->>RejectService : "Movements recorded"
RejectService->>DB : "Update reject status to WAITING_QC or COMPLETED"
RejectService-->>Operator : "Return attempt"
Operator->>RejectService : "Review repair attempt"
RejectService->>DB : "Lock reject and attempt"
RejectService->>Inventory : "Move items back to repair or finalize"
Inventory-->>RejectService : "Movement recorded"
RejectService->>DB : "Mark attempt reviewed and update reject status"
RejectService-->>Operator : "Return reviewed attempt"
```

**Diagram sources**
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)

### Examples of Workflows

#### Quality Inspection Workflow
1. Inspector creates a `QualityInspection` with one or more `QualityInspectionLine` entries.
2. Each line references a WIP lot and validates quantities and defects.
3. If passing, a product variant is required.
4. Defects are recorded with optional origin and repair divisions.
5. The inspection can be finalized, moving passed items to QC inventory and linking to production routing.

```mermaid
flowchart TD
A["Inspector creates inspection"] --> B["Add inspection lines"]
B --> C["Validate quantities and defects"]
C --> D{"Pass, repair, or reject?"}
D --> |Pass| E["Link product variant and routing"]
D --> |Repair| F["Record defects and assign repair"]
D --> |Reject| G["Reject quantity and route to WIP reject flow"]
E --> H["Finalize inspection"]
F --> I["Create repair assignment"]
G --> J["Start WIP reject process"]
```

**Diagram sources**
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality.ts:727-800](file://backend/src/model/quality/quality.ts#L727-L800)

#### Defect Resolution Process
1. Defects are attached to inspection lines.
2. Repair assignments are created for defects, specifying repair division and quantity.
3. Repair attempts are submitted with attempted and repaired quantities.
4. Reviews approve or reject attempts; approved attempts may trigger inventory movements and new inspections.
5. Assignments progress to COMPLETED when accepted quantities meet assigned quantities.

```mermaid
flowchart TD
A["Defect recorded"] --> B["Create repair assignment"]
B --> C["Submit repair attempt"]
C --> D{"Review approved?"}
D --> |Yes| E["Approve attempt and update assignment"]
D --> |No| F["Reject attempt and return to repair"]
E --> G{"All assigned quantity repaired?"}
G --> |Yes| H["Mark assignment COMPLETED"]
G --> |No| I["Keep assignment IN_PROGRESS"]
```

**Diagram sources**
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

#### Repair Tracking Mechanism
1. Final-stage items are rejected via `WipReject`.
2. Lots are allocated to the reject and moved to the repair division.
3. Operators claim the reject and perform repairs.
4. Repair attempts consume input lots and may produce output lots based on routing.
5. QC reviews repair attempts; approved attempts complete the reject or keep it open for further work.

```mermaid
flowchart TD
A["Reject final-stage item"] --> B["Allocate WIP lots"]
B --> C["Move to repair division"]
C --> D["Claim reject"]
D --> E["Perform repair attempt"]
E --> F{"Routed repair output?"}
F --> |Yes| G["Produce output lot and continue routing"]
F --> |No| H["Move to QC for review"]
G --> I["Update reject status"]
H --> I
I --> J{"QC approved?"}
J --> |Yes| K["Complete reject"]
J --> |No| L["Return to repair"]
```

**Diagram sources**
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)

## Dependency Analysis
Key dependencies and relationships:
- `QualityInspection` depends on `User` (inspector) and can reference another `QualityInspection` for reopening.
- `QualityInspectionLine` depends on `PemakaianMaterialItem` (WIP lot), optional `Barang`, optional `ProductVariant`, optional `ProductionRouting`, and optional `RepairAttempt`.
- `QualityDefect` depends on `QualityInspectionLine` and optional `Divisi` for found-at, origin, and repair.
- `RepairAssignment` depends on `QualityInspectionLine`, `QualityDefect`, `Divisi`, and `User` for assignment and review.
- `RepairAttempt` depends on `RepairAssignment`, optional `QualityInspectionLine`, and `User` for performance and review.
- `WipReject` depends on `Item`, `QualityRejectReason`, `Divisi`, optional `ProductionRoutingStage`, and `User` for recording and claiming.
- `WipRejectLot` depends on `WipReject` and `PemakaianMaterialItem`.
- `WipRejectRepairAttempt` depends on `WipReject`, optional `Item`, and `User` for performance and review.

```mermaid
graph LR
User --> QualityInspection
QualityInspection --> QualityInspectionLine
QualityInspectionLine --> PemakaianMaterialItem
QualityInspectionLine --> Barang
QualityInspectionLine --> ProductVariant
QualityInspectionLine --> ProductionRouting
QualityInspectionLine --> RepairAttempt
QualityInspectionLine --> RepairAssignment
RepairAssignment --> QualityDefect
QualityDefect --> Divisi
RepairAssignment --> Divisi
RepairAttempt --> User
WipReject --> Item
WipReject --> Divisi
WipReject --> WipRejectLot
WipReject --> WipRejectRepairAttempt
WipRejectLot --> PemakaianMaterialItem
WipRejectRepairAttempt --> Item
```

**Diagram sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

**Section sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Performance Considerations
- Use indexes on frequently filtered fields such as `repairDivisionId`, `status`, `createdAt`, `itemId`, `reasonId`, `recordedById`, `claimedById`, `inspectionLineId`, `defectId`, and `assignmentId`.
- Avoid excessive N+1 queries by using include/select patterns in service methods.
- Lock rows with explicit SELECT FOR UPDATE before mutating critical state like assignments and attempts.
- Batch inventory movements with idempotency keys to prevent duplicate postings.
- Keep decimal precision consistent across models to avoid rounding issues.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and their causes:
- Input validation failures: invalid quantities, missing variants, or malformed defect descriptions.
- Routing mismatches: inspection lines not linked to active routing or final-stage outputs.
- Division scope violations: attempting repair outside the assigned division or using QC as repair division.
- Stock shortages: insufficient WIP lot balances at division locations.
- State transitions: attempting to modify finalized inspections or submit attempts on non-ready assignments.
- Review conflicts: reviewing already reviewed attempts or submitting attempts when assignment is not ready.

Resolution strategies:
- Validate inputs before persistence.
- Ensure routing configuration matches item and division.
- Enforce division scope checks in service methods.
- Check lot balances and inventory movements before creating rejects or attempts.
- Respect state machine constraints for inspections and repairs.
- Use transaction boundaries to maintain consistency across related updates.

**Section sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [wipReject.ts:283-340](file://backend/src/model/quality/wipReject.ts#L283-L340)
- [wipReject.ts:470-557](file://backend/src/model/quality/wipReject.ts#L470-L557)

## Conclusion
The quality control models provide a robust foundation for inspecting final-stage production, tracking defects, assigning and executing repair work, and managing WIP rejections with lot-level traceability. The integration with production routing and inventory systems ensures that repaired items flow correctly back into production or final QC, while strict validation and state management maintain data integrity throughout the workflow.

[No sources needed since this section summarizes without analyzing specific files]