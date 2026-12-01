# WIP Repair Attempt Model

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/routes/quality.ts)
- [20261025120000_add_simple_wip_reject_flow/migration.sql](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql)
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
This document explains the data model and operational behavior of the `WipRejectRepairAttempt` entity within the WIP reject repair workflow. It covers:
- How repair execution is tracked through attempted versus repaired quantities, notes, timestamps, and review outcomes.
- The relationship between `WipReject`, repair divisions, routing stages, inventory lots, and inspection processes.
- The repair attempt lifecycle from creation to completion or rework.
- Quality control integration, approval requirements, and performance metrics collection for repair operations.

The model supports two repair paths:
- Simple QC path: repair results are moved to a QC location and reviewed before acceptance.
- Routing-based path: accepted repair output continues into the next production routing stage.

## Project Structure
The relevant implementation spans database schema, migration history, API routes, controller logic, and domain service code:
- Database schema defines `WipReject`, `WipRejectRepairAttempt`, `WipRejectRepairLot`, related entities, and indexes.
- Migration files show how the model evolved, including linking repair attempts to inspection lines and adding output item tracking.
- Routes expose endpoints for claiming rejects, creating repair attempts, and reviewing repair results.
- Controller validates inputs and delegates to domain logic.
- Domain logic enforces business rules, inventory movements, status transitions, and completion checks.

```mermaid
graph TB
Client["Client Application"] --> Routes["Quality Routes"]
Routes --> Controller["Quality Controller"]
Controller --> Domain["WIP Reject Domain Logic"]
Domain --> Schema["Prisma Schema<br/>WipReject, WipRejectRepairAttempt,<br/>WipRejectRepairLot, Item, Divisi, User"]
Domain --> Inventory["Inventory Movement Posting"]
Domain --> QC["QC Division & Location"]
```

**Diagram sources**
- [quality.ts:225-249](file://backend/src/controller/quality/quality.ts#L225-L249)
- [quality.ts:251-272](file://backend/src/controller/quality/quality.ts#L251-L272)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [quality.ts:225-272](file://backend/src/controller/quality/quality.ts#L225-L272)
- [wipReject.ts:470-760](file://backend/src/model/quality/wipReject.ts#L470-L760)

## Core Components
The core components involved in repair attempt tracking are:

- `WipReject`: Represents a rejected batch with quantity, reason, assigned repair division, optional repair routing stage, and lifecycle status.
- `WipRejectRepairAttempt`: Records each repair execution against a reject, including quantities attempted and repaired, operator, timestamp, optional output item, and QC review fields.
- `WipRejectRepairLot`: Links an attempt to specific reject lots (material consumption lots), enabling lot-level traceability.
- Related entities: `Item`, `Divisi`, `User`, `ProductionRoutingStage`, `PemakaianMaterialItem`.

Key responsibilities:
- Track who performed the repair and when.
- Record how many units were attempted and successfully repaired.
- Support optional output item mapping when routing-based repair is used.
- Integrate with QC review and inventory movement posting.
- Maintain audit trails via timestamps and reviewer information.

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [20261025120000_add_simple_wip_reject_flow/migration.sql:48-90](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql#L48-L90)
- [20261026200000_route_repaired_wip_forward/migration.sql:7-11](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql#L7-L11)

## Architecture Overview
The repair attempt architecture connects quality inspection, repair execution, inventory management, and final QC approval.

```mermaid
sequenceDiagram
participant Operator as "Repair Operator"
participant Routes as "Quality Routes"
participant Controller as "Quality Controller"
participant Domain as "WIP Reject Domain"
participant DB as "Database"
participant Inventory as "Inventory Movement"
participant QC as "QC Division"
Operator->>Routes : POST /wip-rejects/ : id/attempts
Routes->>Controller : createWipRejectRepairAttemptHandler
Controller->>Domain : createWipRejectRepairAttempt(input)
Domain->>DB : Lock reject row
Domain->>DB : Load reject, lots, routing, previous attempts
Domain->>Inventory : Consume input lots at repair location
alt Routing-based repair with output
Domain->>DB : Create PemakaianMaterial output lot
Domain->>Inventory : Post output receipt at repair location
Domain->>DB : Update reject status to OPEN or COMPLETED
else Simple QC path
Domain->>Inventory : Move repaired quantity to QC location
Domain->>DB : Update reject status to WAITING_QC
end
Domain-->>Controller : Return created attempt
Controller-->>Operator : 201 Created
```

**Diagram sources**
- [quality.ts:225-249](file://backend/src/controller/quality/quality.ts#L225-L249)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

**Section sources**
- [quality.ts:225-249](file://backend/src/controller/quality/quality.ts#L225-L249)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

## Detailed Component Analysis

### Data Model: WipRejectRepairAttempt
The `WipRejectRepairAttempt` model captures repair execution details and integrates with both simple QC flow and routing-based repair flow.

Attributes:
- `id`: Primary key.
- `rejectId`: Foreign key to `WipReject`.
- `performedById`: Foreign key to `User` who performed the repair.
- `quantityAttempted`: Number of units inspected or processed during the attempt.
- `quantityRepaired`: Number of units considered repaired.
- `notes`: Optional free-text notes about the attempt.
- `performedAt`: Timestamp of repair execution.
- `reviewedById`: Optional reviewer ID.
- `reviewedAt`: Optional review timestamp.
- `reviewApproved`: Optional boolean indicating QC approval.
- `reviewNotes`: Optional QC review notes.
- `outputItemId`: Optional output item ID when routing-based repair produces a routable item.

Relations:
- One-to-many with `WipRejectRepairLot` for lot-level allocation.
- Many-to-one with `WipReject`.
- Many-to-one with `User` for performer and optional reviewer.
- Optional many-to-one with `Item` for output item produced by routing-based repair.

Indexes:
- Composite index on `(rejectId, performedAt)` for querying attempt history per reject.
- Index on `performedById` for operator analytics.
- Index on `reviewedById` for QC review queries.
- Index on `outputItemId` for tracing routed outputs.

Complexity considerations:
- Quantity fields use decimal precision to support fractional units where applicable.
- Review fields are nullable to allow unreviewed attempts until QC completes.
- Output item linkage enables downstream routing validation and inventory posting.

```mermaid
classDiagram
class WipReject {
+int id
+string number
+int itemId
+decimal quantity
+int reasonId
+int repairDivisionId
+int repairStageId
+int recordedById
+int claimedById
+enum status
+datetime createdAt
+datetime claimedAt
+datetime completedAt
}
class WipRejectRepairAttempt {
+int id
+int rejectId
+int performedById
+decimal quantityAttempted
+decimal quantityRepaired
+string notes
+datetime performedAt
+int reviewedById
+datetime reviewedAt
+boolean reviewApproved
+string reviewNotes
+int outputItemId
}
class WipRejectRepairLot {
+int id
+int attemptId
+int rejectLotId
+decimal quantity
}
class User {
+int id
+string name
+string email
+string role
+int divisiId
}
class Item {
+int id
+string unit
+int divisiId
}
class ProductionRoutingStage {
+int id
+int sequence
+int divisiId
}
WipRejectRepairAttempt --> WipReject : "belongs to"
WipRejectRepairAttempt --> User : "performedBy"
WipRejectRepairAttempt --> User : "reviewedBy"
WipRejectRepairAttempt --> Item : "outputItem"
WipRejectRepairAttempt --> WipRejectRepairLot : "has lots"
WipReject --> ProductionRoutingStage : "repairStage"
```

**Diagram sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

**Section sources**
- [schema.prisma:78-115](file://backend/prisma/schema.prisma#L78-L115)
- [20261025120000_add_simple_wip_reject_flow/migration.sql:48-90](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql#L48-L90)
- [20261026200000_route_repaired_wip_forward/migration.sql:7-11](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql#L7-L11)

### Relationship with WipReject Records
A `WipReject` represents a rejected quantity tied to an item, reason, and repair division. It can optionally be linked to a routing stage for advanced repair flows.

Key relationships:
- `WipReject.attempts`: All repair attempts associated with the reject.
- `WipReject.lots`: Material consumption lots that define source inventory for repair.
- `WipReject.repairDivisionId`: Assigns responsibility to a division.
- `WipReject.repairStageId`: Optional routing stage enabling output-driven continuation.

Lifecycle states:
- `OPEN`: Awaiting assignment or initial processing.
- `IN_PROGRESS`: Assigned to a user for repair work.
- `WAITING_QC`: Repair results submitted and awaiting QC review (simple path).
- `COMPLETED`: Fully repaired and accepted; may also occur immediately after routing-based completion.

**Section sources**
- [schema.prisma:32-62](file://backend/prisma/schema.prisma#L32-L62)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

### Relationship with Repair Divisions
Repair division ownership is enforced throughout the workflow:
- `WipReject.repairDivisionId` determines which division performs repairs.
- Input validation ensures the requesting user’s division matches the reject’s division.
- Inventory locations are resolved per division for both repair and QC steps.
- Routing-based repair requires the output item to belong to the same division as the repair stage.

Business rule implications:
- Cross-division repair attempts are rejected.
- QC division lookup is required for simple path; if missing, operation fails.
- Output item validation ensures routing integrity and correct inventory ownership.

**Section sources**
- [wipReject.ts:514-534](file://backend/src/model/quality/wipReject.ts#L514-L534)
- [wipReject.ts:579-592](file://backend/src/model/quality/wipReject.ts#L579-L592)

### Inspection Processes and Quality Control Integration
The system integrates repair attempts with inspection and QC review:
- Simple path: After repair submission, repaired quantity is moved to QC location and reject status becomes `WAITING_QC`.
- QC review endpoint allows approval or rejection:
  - Approved: Accepts repaired quantity; may complete the reject if totals meet the original reject quantity.
  - Rejected: Moves quantity back to repair division for rework; reject status returns to `OPEN`.
- Routing-based path: Accepted output items continue to the next routing stage without explicit QC review step in this flow.

Inspection linkage:
- A separate `RepairAttempt` model exists for assignment-based repair workflows and links to `QualityInspectionLine`.
- For `WipRejectRepairAttempt`, QC review is captured directly on the attempt record (`reviewedById`, `reviewedAt`, `reviewApproved`, `reviewNotes`).

**Section sources**
- [wipReject.ts:687-760](file://backend/src/model/quality/wipReject.ts#L687-L760)
- [schema.prisma:1670-1694](file://backend/prisma/schema.prisma#L1670-L1694)
- [20261025090000_add_repair_review_and_inspection_link/migration.sql:1-20](file://backend/prisma/migrations/20261025090000_add_repair_review_and_inspection_link/migration.sql#L1-L20)

### Repair Attempt Lifecycle
The lifecycle of a repair attempt includes:
1. Claiming the reject by a repair operator.
2. Creating a repair attempt with attempted and repaired quantities.
3. Inventory adjustments based on repair path:
   - Routing-based: consume input lots and produce output lots for next stage.
   - Simple path: move repaired quantity to QC location.
4. Status transition:
   - Routing-based: remain `OPEN` unless cumulative accepted quantity meets reject quantity, then `COMPLETED`.
   - Simple path: become `WAITING_QC`.
5. QC review:
   - Approve: accept quantity; possibly complete reject.
   - Reject: return quantity to repair division; reopen reject.

```mermaid
flowchart TD
Start(["Claim Reject"]) --> Attempt["Create Repair Attempt"]
Attempt --> ValidateInput["Validate quantities and routing"]
ValidateInput --> PathCheck{"Routing-based repair?"}
PathCheck --> |Yes| ConsumeInput["Consume input lots at repair location"]
ConsumeInput --> ProduceOutput["Produce output lot for next stage"]
ProduceOutput --> UpdateStatusOpen["Update reject status to OPEN or COMPLETED"]
PathCheck --> |No| MoveToQC["Move repaired quantity to QC location"]
MoveToQC --> SetWaitingQC["Set reject status to WAITING_QC"]
UpdateStatusOpen --> End(["Await Next Stage or Completion"])
SetWaitingQC --> QCRView["QC Review"]
QCRView --> Decision{"Approved?"}
Decision --> |Yes| Accept["Accept quantity"]
Decision --> |No| Rework["Return to repair division"]
Accept --> CheckComplete["Check total accepted vs reject quantity"]
CheckComplete --> |Meets| Complete["Set reject status to COMPLETED"]
CheckComplete --> |Not Meets| Open["Set reject status to OPEN"]
Rework --> Open
```

**Diagram sources**
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-760](file://backend/src/model/quality/wipReject.ts#L687-L760)

**Section sources**
- [wipReject.ts:470-760](file://backend/src/model/quality/wipReject.ts#L470-L760)

### Success/Failure Tracking and Rework Procedures
Success and failure tracking are implemented through:
- `quantityAttempted` vs `quantityRepaired` comparison.
- `reviewApproved` flag on the attempt.
- Cumulative accepted quantity calculation across attempts to determine completion.
- Rework procedure triggered by QC rejection, moving quantity back to repair division and reopening the reject.

Rework mechanics:
- QC rejection posts inventory movement from QC location back to repair location.
- Reject status transitions back to `OPEN`.
- Operator can claim again and submit another repair attempt.

**Section sources**
- [wipReject.ts:659-676](file://backend/src/model/quality/wipReject.ts#L659-L676)
- [wipReject.ts:725-760](file://backend/src/model/quality/wipReject.ts#L725-L760)

### Examples of Creation, Progress Tracking, and Completion Workflows

#### Repair Attempt Creation
- Endpoint: `POST /wip-rejects/:id/attempts`
- Required permissions: `REPAIR_WORK`
- Inputs:
  - `rejectId`: From route parameter.
  - `divisionId`: Must match reject’s division.
  - `quantityAttempted`: Positive integer.
  - `quantityRepaired`: Non-negative integer not exceeding attempted.
  - `outputItemId`: Optional when routing-based repair is configured.
  - `notes`: Optional text.
- Behavior:
  - Validates input and reject state.
  - Checks available stock at repair division.
  - Creates attempt and allocates lots.
  - Posts inventory movements.
  - Updates reject status accordingly.

**Section sources**
- [quality.ts:225-249](file://backend/src/controller/quality/quality.ts#L225-L249)
- [quality.ts:24-25](file://backend/src/routes/quality.ts#L24-L25)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

#### Progress Tracking
- Query attempts by reject ID using composite index `(rejectId, performedAt)`.
- Sum `quantityRepaired` across approved attempts to track progress toward completion.
- Monitor `status` field for current workflow phase.

**Section sources**
- [schema.prisma:98-101](file://backend/prisma/schema.prisma#L98-L101)
- [wipReject.ts:659-676](file://backend/src/model/quality/wipReject.ts#L659-L676)

#### Completion Workflow
- Routing-based completion occurs when cumulative accepted quantity meets or exceeds reject quantity.
- Simple path completion occurs after QC approval and cumulative accepted quantity meets reject quantity.
- Completed rejects set `completedAt` timestamp and status to `COMPLETED`.

**Section sources**
- [wipReject.ts:665-676](file://backend/src/model/quality/wipReject.ts#L665-L676)
- [wipReject.ts:755-760](file://backend/src/model/quality/wipReject.ts#L755-L760)

### Quality Assurance Checks and Approval Requirements
- QC-only users can review repair attempts via `QUALITY_FINALIZE` permission.
- Review endpoint validates boolean approval and optional notes.
- QC review updates attempt metadata and adjusts reject status.
- If QC division is missing, operations fail early to prevent inconsistent state.

**Section sources**
- [quality.ts:251-272](file://backend/src/controller/quality/quality.ts#L251-L272)
- [quality.ts:26-30](file://backend/src/routes/quality.ts#L26-L30)
- [wipReject.ts:687-760](file://backend/src/model/quality/wipReject.ts#L687-L760)

### Performance Metrics Collection
Metrics can be derived from the model and related tables:
- Repair throughput: count of attempts per time window.
- Success rate: ratio of approved attempts to total attempts.
- Average repair yield: average `quantityRepaired` per attempt.
- Rework frequency: count of rejected attempts leading to reopen.
- Cycle time: difference between `performedAt` and `reviewedAt` for QC turnaround.
- Routing efficiency: proportion of routing-based completions versus simple QC path.

These metrics rely on indexed fields such as `performedAt`, `reviewedAt`, `reviewApproved`, and `status`.

**Section sources**
- [schema.prisma:98-101](file://backend/prisma/schema.prisma#L98-L101)
- [wipReject.ts:659-676](file://backend/src/model/quality/wipReject.ts#L659-L676)

## Dependency Analysis
The following diagram shows dependencies among key components involved in repair attempt handling.

```mermaid
graph LR
Routes["routes/quality.ts"] --> Controller["controller/quality/quality.ts"]
Controller --> Domain["model/quality/wipReject.ts"]
Domain --> Schema["prisma/schema.prisma"]
Domain --> Migrations["migrations/*_add_simple_wip_reject_flow*.sql"]
Domain --> RoutingMigrations["migrations/*_route_repaired_wip_forward*.sql"]
```

**Diagram sources**
- [quality.ts:24-30](file://backend/src/routes/quality.ts#L24-L30)
- [quality.ts:225-272](file://backend/src/controller/quality/quality.ts#L225-L272)
- [wipReject.ts:470-760](file://backend/src/model/quality/wipReject.ts#L470-L760)
- [20261025120000_add_simple_wip_reject_flow/migration.sql:48-90](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql#L48-L90)
- [20261026200000_route_repaired_wip_forward/migration.sql:7-11](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql#L7-L11)

**Section sources**
- [quality.ts:24-30](file://backend/src/routes/quality.ts#L24-L30)
- [quality.ts:225-272](file://backend/src/controller/quality/quality.ts#L225-L272)
- [wipReject.ts:470-760](file://backend/src/model/quality/wipReject.ts#L470-L760)

## Performance Considerations
- Use composite index `(rejectId, performedAt)` for efficient attempt history queries.
- Avoid unnecessary joins when calculating cumulative accepted quantities; pre-aggregate in application layer if needed.
- Batch inventory movement postings within transactions to reduce lock contention.
- Monitor QC division existence to avoid repeated lookups; cache if appropriate.
- Prefer routing-based repair for high-volume operations to streamline downstream production flow.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid input quantities: Ensure `quantityAttempted` is positive and `quantityRepaired` does not exceed it.
- Insufficient stock: Verify available balance at repair division before submitting repair attempt.
- Wrong division scope: Confirm that the request’s division matches the reject’s division.
- Missing QC division: Configure QC division before using simple path; otherwise, switch to routing-based repair.
- Invalid output item: Ensure output item belongs to the repair division and is valid for the next routing stage.
- Already reviewed: QC review can only be performed once per attempt while reject is in `WAITING_QC`.

Operational checks:
- Validate reject status before claiming or submitting attempts.
- Confirm routing configuration includes expected output items and next-stage inputs.
- Review inventory movement logs for REPAIR and QC types to trace lot movements.

**Section sources**
- [wipReject.ts:479-527](file://backend/src/model/quality/wipReject.ts#L479-L527)
- [wipReject.ts:528-557](file://backend/src/model/quality/wipReject.ts#L528-L557)
- [wipReject.ts:579-592](file://backend/src/model/quality/wipReject.ts#L579-L592)
- [wipReject.ts:715-723](file://backend/src/model/quality/wipReject.ts#L715-L723)

## Conclusion
The `WipRejectRepairAttempt` model provides robust tracking of repair execution, integrating quantity accounting, operator attribution, QC review, and inventory movements. It supports both simple QC flows and routing-based repair flows, enabling flexible rework procedures and comprehensive performance metrics. Proper use of indexes, validation rules, and transactional integrity ensures reliable operation and traceability across the WIP repair lifecycle.

[No sources needed since this section summarizes without analyzing specific files]