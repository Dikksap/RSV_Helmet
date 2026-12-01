# Defect Management & Rejection Processing

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [quality.ts (controller)](file://backend/src/controller/quality/quality.ts)
- [qualityError.ts](file://backend/src/model/quality/qualityError.ts)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [20261025090000_add_repair_review_and_inspection_link/migration.sql](file://backend/prisma/migrations/20261025090000_add_repair_review_and_inspection_link/migration.sql)
- [20261026200000_route_repaired_wip_forward/migration.sql](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql)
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
This document explains the defect management and rejection processing system used by the production quality workflow. It covers two complementary flows:

- **Defect-based repair assignments**: defects recorded during final QC are classified, assigned to a specific division, tracked through repair attempts, and approved or rejected by review.
- **WIP reject flow**: finished items that fail final QC can be moved into a dedicated reject pipeline with lot-level inventory tracking, optional routing-aware repair stages, attempt recording, and QC approval.

The system integrates tightly with inventory movements so that rejected items move from production locations to repair locations, then either return to production routing or remain under QC control until disposition is complete.

## Project Structure
The defect and rejection logic lives primarily in the backend quality module:

| Area | Responsibility |
|---|---|
| Database schema | Defines defect records, repair assignments, repair attempts, WIP rejects, reject lots, reject attempts, and related master data such as divisions, items, users, and routing stages. |
| Quality model | Implements inspection creation, defect validation, repair assignment listing, repair attempt submission, and review workflows. |
| WIP reject model | Implements reject reason management, reject creation, claim handling, repair attempt recording, and QC review for rejects. |
| Quality controller | Exposes HTTP endpoints for inspectors, repair workers, and administrators; enforces roles, permissions, and input validation. |
| Migrations | Add tables, indexes, foreign keys, and fields such as `repairStageId` and `outputItemId` for routing-aware repair. |

```mermaid
graph TB
subgraph "Quality Domain"
Inspection["QualityInspection<br/>Final QC inspection"]
Line["QualityInspectionLine<br/>Per-lot line"]
Defect["QualityDefect<br/>Defect classification"]
Assignment["RepairAssignment<br/>Division repair task"]
Attempt["RepairAttempt<br/>Attempt history"]
end
subgraph "WIP Reject Domain"
Reject["WipReject<br/>Reject record"]
RejectLot["WipRejectLot<br/>Reject lot allocation"]
RejectAttempt["WipRejectRepairAttempt<br/>Repair attempt"]
end
subgraph "Production Context"
Routing["ProductionRouting<br/>Active routing"]
Stage["ProductionRoutingStage<br/>Stage + division"]
Item["Item<br/>Output item"]
Division["Divisi<br/>Production/QC division"]
end
subgraph "Inventory"
Location["InventoryLocation<br/>Division location"]
Movement["InventoryMovement<br/>Ledger movement"]
Lot["PemakaianMaterialItem<br/>WIP lot"]
end
Inspection --> Line
Line --> Defect
Defect --> Assignment
Assignment --> Attempt
Reject --> RejectLot
Reject --> RejectAttempt
Line --> Routing
Routing --> Stage
Reject --> Stage
Line --> Item
Reject --> Item
Assignment --> Division
RejectAttempt --> Division
Movement --> Location
Movement --> Lot
```

**Diagram sources**
- [schema.prisma:9-115](file://backend/prisma/schema.prisma#L9-L115)
- [schema.prisma:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)
- [schema.prisma:1305-1367](file://backend/prisma/schema.prisma#L1305-L1367)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)

**Section sources**
- [quality.ts:1-144](file://backend/src/model/quality/quality.ts#L1-L144)
- [wipReject.ts:1-115](file://backend/src/model/quality/wipReject.ts#L1-L115)
- [quality.ts (controller):118-272](file://backend/src/controller/quality/quality.ts#L118-L272)

## Core Components
The system has two main defect/rejection entry points:

1. **Quality inspection defects**
   - Final QC creates an inspection with lines per WIP lot.
   - Each line can contain defects with descriptions, quantities, and optional division assignments.
   - Repair assignments are created per defect and tracked through attempts and reviews.

2. **WIP reject records**
   - A reject is created for a final output item, a quantity, a reject reason, and a repair division.
   - The system allocates physical WIP lots from the production division to the repair division.
   - Repair workers claim the reject, record attempts, and optionally route repaired output forward through production routing.
   - QC reviews non-routed repairs and approves or returns them.

Key domain concepts:

| Concept | Meaning |
|---|---|
| Defect | A categorized quality issue with description, quantity, and optional origin/repair division. |
| Repair assignment | A task tied to a defect, division, and remaining quantity. |
| Repair attempt | A worker’s recorded effort with attempted and repaired quantities. |
| WIP reject | A top-level reject record linked to an item, reason, repair division, and WIP lots. |
| Repair stage | An optional routing stage used when repair should continue through production routing. |
| Inventory movement | Ledger entries that move stock between division locations for QC, repair, and routing outputs. |

**Section sources**
- [schema.prisma:20-115](file://backend/prisma/schema.prisma#L20-L115)
- [schema.prisma:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)

## Architecture Overview
The defect and rejection architecture separates inspection-time defect classification from operational reject handling:

```mermaid
sequenceDiagram
participant Inspector as "QC Inspector"
participant Controller as "Quality Controller"
participant Model as "Quality/WipReject Model"
participant DB as "Database"
participant Inv as "Inventory Layer"
Inspector->>Controller : Create inspection / update line with defects
Controller->>Model : Validate outcome and defects
Model->>DB : Persist inspection line and defects
Model->>Inv : Ensure division locations and routing context
Inspector->>Controller : Create WIP reject
Controller->>Model : Validate item, reason, division, quantity
Model->>DB : Allocate WIP lots and create reject
Model->>Inv : Move stock from production to repair location
Worker->>Controller : Claim reject and submit attempt
Controller->>Model : Check ownership, status, stock balance
Model->>DB : Record attempt and update reject status
Model->>Inv : Consume input or move to QC location
QC->>Controller : Review repair attempt
Controller->>Model : Approve or reject review
Model->>DB : Update attempt and reject status
Model->>Inv : Return to repair if rejected
```

**Diagram sources**
- [quality.ts (controller):148-272](file://backend/src/controller/quality/quality.ts#L148-L272)
- [quality.ts:556-625](file://backend/src/model/quality/quality.ts#L556-L625)
- [wipReject.ts:298-411](file://backend/src/model/quality/wipReject.ts#L298-L411)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

## Detailed Component Analysis

### Defect Classification System
A defect is attached to a quality inspection line and captures:

- **Description**: free-text defect description.
- **Quantity**: integer quantity of defective units.
- **Found-at division**: optional division where the defect was observed.
- **Origin division**: mandatory when assigning repair; must match the repair division.
- **Repair division**: the division responsible for fixing the defect.

Validation rules ensure:

- Defect descriptions are non-empty.
- Defect quantities are positive integers.
- Every unit counted as repair must have a matching origin-to-repair division pair.
- Repair division cannot differ from origin division.

```mermaid
flowchart TD
Start(["Create or update inspection line"]) --> Parse["Parse inspected, passed, repair, rejected quantities"]
Parse --> ValidateOutcome{"Quantities valid<br/>and sum matches?"}
ValidateOutcome --> |No| Error["Return INPUT_INVALID"]
ValidateOutcome --> |Yes| ParseDefects["Parse defects"]
ParseDefects --> ValidateDefects["Validate defect description, quantity, and division rules"]
ValidateDefects --> |No| DefectError["Return DEFECT_ASSIGNMENT_REQUIRED or INPUT_INVALID"]
ValidateDefects --> |Yes| Persist["Persist line and defects"]
Persist --> End(["Inspection line ready"])
```

**Diagram sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)

**Section sources**
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)

### Repair Assignment Workflow
Repair assignments connect a defect to a repair division and track progress:

- **Status lifecycle**: ASSIGNED → IN_PROGRESS → SUBMITTED → COMPLETED or CANCELLED.
- **Attempts**: multiple repair attempts can be recorded against one assignment.
- **Review**: each attempt can be reviewed and approved; only approved repaired quantities count toward completion.
- **Completion**: an assignment completes when accepted repaired quantities reach its assigned quantity.

```mermaid
classDiagram
class RepairAssignment {
+number id
+number inspectionLineId
+number defectId
+number repairDivisionId
+decimal quantity
+string status
+datetime assignedAt
+datetime completedAt
+number reviewedById
+datetime reviewedAt
+string reviewNotes
}
class RepairAttempt {
+number id
+number assignmentId
+number performedById
+string outcome
+decimal quantityAttempted
+decimal quantityRepaired
+decimal quantityRemaining
+datetime performedAt
+number reviewedById
+datetime reviewedAt
+boolean reviewApproved
+string reviewNotes
}
class QualityDefect {
+number id
+string description
+decimal quantity
+number foundAtDivisionId
+number originDivisionId
+number repairDivisionId
}
class QualityInspectionLine {
+number id
+number inspectionId
+number pemakaianMaterialItemId
}
RepairAssignment --> QualityInspectionLine : "inspectionLineId"
RepairAssignment --> QualityDefect : "defectId"
RepairAssignment --> RepairAttempt : "attempts"
```

**Diagram sources**
- [schema.prisma:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)

**Section sources**
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)
- [quality.ts:158-276](file://backend/src/model/quality/quality.ts#L158-L276)
- [quality.ts (controller):274-340](file://backend/src/controller/quality/quality.ts#L274-L340)

### WIP Reject Lifecycle
The WIP reject flow handles items that fail final QC and need repair outside the normal inspection defect path:

1. **Record reject**: QC selects a final output item, quantity, reject reason, and repair division.
2. **Allocate WIP lots**: the system finds available lots at the production division and locks them.
3. **Move inventory**: stock moves from the production division location to the repair division location.
4. **Claim work**: a repair worker claims the reject; only the assigned division can claim it.
5. **Record attempt**: the worker records attempted and repaired quantities.
6. **Disposition**:
   - If routed repair is configured, repaired output may advance to the next routing stage.
   - Otherwise, items move to QC location and wait for QC review.
7. **QC review**: QC approves or rejects the attempt; approval can complete the reject, while rejection returns items to repair.

```mermaid
stateDiagram-v2
[*] --> OPEN
OPEN --> IN_PROGRESS : "Claimed by repair division"
IN_PROGRESS --> WAITING_QC : "Attempt recorded with repaired quantity"
IN_PROGRESS --> OPEN : "Routed repair continues"
WAITING_QC --> OPEN : "QC rejects attempt"
WAITING_QC --> COMPLETED : "QC approves and total reached"
OPEN --> COMPLETED : "Routed repair completes full quantity"
```

**Diagram sources**
- [schema.prisma:9-14](file://backend/prisma/schema.prisma#L9-L14)
- [wipReject.ts:448-467](file://backend/src/model/quality/wipReject.ts#L448-L467)
- [wipReject.ts:665-676](file://backend/src/model/quality/wipReject.ts#L665-L676)
- [wipReject.ts:755-764](file://backend/src/model/quality/wipReject.ts#L755-L764)

**Section sources**
- [wipReject.ts:298-411](file://backend/src/model/quality/wipReject.ts#L298-L411)
- [wipReject.ts:448-467](file://backend/src/model/quality/wipReject.ts#L448-L467)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

### Repair Assignment Process and Approval Mechanism
For defect-based repair assignments:

- **Listing**: admins or authorized users list assignments filtered by division.
- **Submitting attempts**: repair workers submit attempted and repaired quantities; the assignment becomes SUBMITTED.
- **Reviewing attempts**: reviewers approve or reject attempts; approved repaired quantities accumulate.
- **Routing integration**: when approved, the system may:
  - Move final-stage repair output to QC for re-inspection.
  - Convert intermediate-stage output into a new WIP lot for the next routing stage.

```mermaid
sequenceDiagram
participant Admin as "Admin/Authorized User"
participant Worker as "Repair Worker"
participant Reviewer as "Reviewer"
participant Controller as "Quality Controller"
participant Model as "Quality Model"
participant Inv as "Inventory Layer"
Admin->>Controller : List repair assignments
Controller->>Model : Query assignments by division
Model-->>Controller : Assignments with defects and attempts
Worker->>Controller : Submit repair attempt
Controller->>Model : Validate outstanding quantity
Model->>Model : Mark assignment SUBMITTED
Reviewer->>Controller : Review attempt
Controller->>Model : Approve or reject
alt Approved and final stage
Model->>Inv : Move repaired quantity to QC
Model->>Model : Create follow-up QC inspection
else Approved and intermediate stage
Model->>Inv : Consume final item and create next-stage lot
end
Model-->>Controller : Updated assignment and attempt
```

**Diagram sources**
- [quality.ts (controller):274-340](file://backend/src/controller/quality/quality.ts#L274-L340)
- [quality.ts:208-465](file://backend/src/model/quality/quality.ts#L208-L465)

**Section sources**
- [quality.ts:158-276](file://backend/src/model/quality/quality.ts#L158-L276)
- [quality.ts:279-465](file://backend/src/model/quality/quality.ts#L279-L465)
- [quality.ts (controller):274-340](file://backend/src/controller/quality/quality.ts#L274-L340)

### Integration Between Defect Management and Inventory Movements
Inventory movements provide the audit trail for all defect and rejection-related stock changes:

| Event | Source Location | Destination Location | Movement Type | Purpose |
|---|---|---|---|---|
| Create WIP reject | Production division location | Repair division location | QC | Reserve rejected WIP for repair. |
| Record repair attempt without routing | Repair division location | QC division location | REPAIR | Send repaired items to QC review. |
| Record routed repair output | Repair division location | Repair division location | REPAIR | Consume input and produce next-stage output. |
| QC rejects repair attempt | QC division location | Repair division location | QC | Return items for rework. |
| Approved final-stage repair | Repair division location | QC division location | REPAIR | Route repaired final item back to QC. |
| Approved intermediate-stage repair | Repair division location | Repair division location | REPAIR | Create next-stage WIP lot. |

The system uses helper functions to:

- Ensure division inventory locations exist.
- Post idempotent inventory movements.
- Tie movements to source documents such as rejects, repair attempts, and reviews.

```mermaid
flowchart TD
Reject["WIP Reject Created"] --> MoveToRepair["Move from production to repair location"]
MoveToRepair --> Claim["Repair worker claims reject"]
Claim --> Attempt["Record repair attempt"]
Attempt --> Routed{"Routed repair?"}
Routed --> |Yes| Output["Consume input and create output lot"]
Routed --> |No| ToQC["Move to QC location"]
Output --> NextStage["Advance to next routing stage"]
ToQC --> Review["QC reviews attempt"]
Review --> Approved{"Approved?"}
Approved --> |Yes| Complete["Complete reject or assignment"]
Approved --> |No| Return["Return to repair location"]
```

**Diagram sources**
- [wipReject.ts:342-411](file://backend/src/model/quality/wipReject.ts#L342-L411)
- [wipReject.ts:528-658](file://backend/src/model/quality/wipReject.ts#L528-L658)
- [wipReject.ts:725-740](file://backend/src/model/quality/wipReject.ts#L725-L740)
- [quality.ts:323-433](file://backend/src/model/quality/quality.ts#L323-L433)

**Section sources**
- [wipReject.ts:342-411](file://backend/src/model/quality/wipReject.ts#L342-L411)
- [wipReject.ts:528-658](file://backend/src/model/quality/wipReject.ts#L528-L658)
- [quality.ts:323-433](file://backend/src/model/quality/quality.ts#L323-L433)

### Examples of Recording Defects, Assigning Repair Tasks, Tracking Attempts, and Managing Approval

#### Example 1: Recording a defect during final QC
- Create a final QC inspection for a WIP lot.
- Set inspected, passed, repair, and rejected quantities.
- Add defects with descriptions and quantities.
- For repair defects, set both origin division and repair division to the same division.
- Update or finalize the inspection line.

**Section sources**
- [quality.ts:556-625](file://backend/src/model/quality/quality.ts#L556-L625)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [quality.ts (controller):450-480](file://backend/src/controller/quality/quality.ts#L450-L480)

#### Example 2: Listing and working on repair assignments
- Authorized users list repair assignments filtered by division.
- Workers submit repair attempts with attempted and repaired quantities.
- Reviewers approve attempts; approved quantities accumulate toward assignment completion.

**Section sources**
- [quality.ts (controller):274-340](file://backend/src/controller/quality/quality.ts#L274-L340)
- [quality.ts:208-276](file://backend/src/model/quality/quality.ts#L208-L276)
- [quality.ts:279-465](file://backend/src/model/quality/quality.ts#L279-L465)

#### Example 3: Creating and claiming a WIP reject
- QC creates a reject for a final output item, quantity, reason, and repair division.
- The system validates the item as a final routing output and allocates WIP lots.
- Stock moves from production to repair location.
- A repair worker claims the reject and begins work.

**Section sources**
- [wipReject.ts:298-411](file://backend/src/model/quality/wipReject.ts#L298-L411)
- [wipReject.ts:448-467](file://backend/src/model/quality/wipReject.ts#L448-L467)
- [quality.ts (controller):148-168](file://backend/src/controller/quality/quality.ts#L148-L168)

#### Example 4: Tracking repair attempts and routing-aware repair
- Record an attempt with attempted and repaired quantities.
- If routing is configured, validate the output item and advance to the next stage.
- If no routing, move repaired items to QC for review.

**Section sources**
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [20261026200000_route_repaired_wip_forward/migration.sql:1-11](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql#L1-L11)

#### Example 5: Managing QC approval for repaired items
- QC reviews a repair attempt.
- If approved, the reject may complete or continue depending on quantity and routing.
- If rejected, items move back to the repair division.

**Section sources**
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)
- [quality.ts (controller):251-272](file://backend/src/controller/quality/quality.ts#L251-L272)

## Dependency Analysis
The defect and rejection system depends on several shared components:

| Dependency | Role |
|---|---|
| Prisma schema | Central source of truth for models, enums, relations, and indexes. |
| Quality model | Business logic for inspections, defects, assignments, attempts, and reviews. |
| WIP reject model | Business logic for reject records, lot allocation, claim handling, and routing-aware repair. |
| Quality controller | HTTP layer enforcing roles, permissions, and request validation. |
| Inventory helpers | Division location management and idempotent inventory movement posting. |
| Migrations | Structural evolution including repair review fields and routing links. |

```mermaid
graph LR
Schema["Prisma Schema"] --> QualityModel["Quality Model"]
Schema --> WipRejectModel["WipReject Model"]
Controller["Quality Controller"] --> QualityModel
Controller --> WipRejectModel
QualityModel --> Inventory["Inventory Helpers"]
WipRejectModel --> Inventory
Migrations["Migrations"] --> Schema
```

**Diagram sources**
- [schema.prisma:9-115](file://backend/prisma/schema.prisma#L9-L115)
- [schema.prisma:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)
- [quality.ts:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wipReject.ts:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [quality.ts (controller):1-33](file://backend/src/controller/quality/quality.ts#L1-L33)

**Section sources**
- [schema.prisma:9-115](file://backend/prisma/schema.prisma#L9-L115)
- [schema.prisma:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)
- [quality.ts:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wipReject.ts:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [quality.ts (controller):1-33](file://backend/src/controller/quality/quality.ts#L1-L33)

## Performance Considerations
- **Transaction safety**: Both defect and reject operations use database transactions to keep inspection lines, defects, assignments, attempts, and inventory movements consistent.
- **Row locking**: Critical rows such as rejects, reject lots, assignments, and attempts are locked before updates to prevent race conditions.
- **FIFO lot allocation**: Reject creation and repair attempts allocate lots in order, reducing fragmentation and improving traceability.
- **Idempotent movements**: Inventory movements use idempotency keys to avoid duplicate ledger entries.
- **Indexes**: Frequently filtered columns such as repair division, status, inspection line ID, defect ID, and performance timestamps are indexed.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Common Errors and Resolutions
| Error Code | Meaning | Likely Cause | Resolution |
|---|---|---|---|
| INVALID_INPUT | Input validation failed | Missing or invalid IDs, quantities, or text fields. | Verify required fields, integer constraints, and allowed ranges. |
| ITEM_NOT_FOUND | Final output item not found | Invalid or inactive item selected. | Select an active final routing output item. |
| TOPCOAT_ITEM_REQUIRED | Not a valid final routing output | Item does not belong to the last routing stage or wrong division. | Use an item that matches the active routing’s final stage and division. |
| REASON_NOT_FOUND | Reject reason missing or inactive | Invalid or deactivated reason ID. | Choose an active reject reason. |
| DIVISION_NOT_FOUND | Repair division missing | Invalid division ID. | Select a valid production division. |
| INSUFFICIENT_STOCK | Insufficient WIP stock | Not enough available lots at the expected location. | Confirm physical stock and lot availability. |
| SCOPE_DENIED | Wrong division or user scope | User tried to work on another division’s reject or assignment. | Use the correct division or role. |
| INVALID_STATUS | Workflow state mismatch | Claiming or updating a reject/assignment in the wrong state. | Follow the documented state transitions. |
| ATTEMPT_NOT_FOUND | Repair attempt not found | Invalid attempt ID or mismatched reject. | Verify attempt belongs to the reject. |
| ALREADY_REVIEWED | Attempt already reviewed | Duplicate review or wrong workflow state. | Only review pending attempts. |
| LOT_NOT_FOUND | WIP lot missing | Output lot creation or lookup failed. | Check routing configuration and lot creation steps. |
| ROUTING_INVALID | Routing configuration invalid | Missing or incorrect routing/stage mapping. | Configure active routing with correct input/output items and divisions. |
| LOCATION_NOT_FOUND | Division location missing | QC or division location not configured. | Create the required division inventory location. |

**Section sources**
- [qualityError.ts:1-26](file://backend/src/model/quality/qualityError.ts#L1-L26)
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)
- [quality.ts (controller):95-108](file://backend/src/controller/quality/quality.ts#L95-L108)

## Conclusion
The defect management and rejection processing system provides two complementary paths for handling quality issues:

- **Defect-based repair assignments** tie inspection defects to divisions, track repair attempts, and integrate with routing to move repaired items forward or back to QC.
- **WIP reject records** manage physical stock movement from production to repair, support optional routing-aware repair stages, and enforce QC approval before completing or returning rejected items.

Both flows rely on strong validation, transactional integrity, lot-level traceability, and idempotent inventory movements. This design ensures that rejected items are visible, accountable, and traceable from initial detection through repair and final disposition.

[No sources needed since this section summarizes without analyzing specific files]