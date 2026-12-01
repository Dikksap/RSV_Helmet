# WIP Rejection Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [20261025120000_add_simple_wip_reject_flow/migration.sql](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql)
- [20261026200000_route_repaired_wip_forward/migration.sql](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql)
- [wip-reject.test.ts](file://backend/tests/wip-reject.test.ts)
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
This document explains the work-in-progress rejection data model and workflow used by the system to handle rejected production items. It focuses on three core models:

- **WipReject**: the top-level rejection record with status tracking, quantity management, repair division assignment, optional routing stage linkage, and audit fields.
- **WipRejectLot**: lot-level allocation that ties a rejection to material consumption records (`PemakaianMaterialItem`) so inventory can be tracked per lot.
- **WipRejectRepairAttempt**: execution record for each repair attempt, including attempted vs repaired quantities, notes, review state, optional routed output item, and its own lot allocations.

The implementation supports both simple repair flows and routing-aware repair flows where repaired output can continue into the next production routing stage.

## Project Structure
The WIP rejection feature is implemented primarily in the backend quality module:

| Area | Responsibility |
|---|---|
| `backend/prisma/schema.prisma` | Defines `WipReject`, `WipRejectLot`, `WipRejectRepairAttempt`, and related relationships. |
| `backend/src/model/quality/wipReject.ts` | Business logic for creating rejections, listing options, claiming, recording repair attempts, and QC review. |
| `backend/src/controller/quality/quality.ts` | HTTP handlers that validate requests, enforce roles, and call the model layer. |
| `backend/prisma/migrations/...` | Database migration history for the rejection tables and later routing-related columns. |
| `backend/tests/wip-reject.test.ts` | Tests covering rejection workflows. |

```mermaid
graph TB
subgraph "Backend Quality Module"
Controller["Controller<br/>quality.ts"]
Model["Model<br/>wipReject.ts"]
Schema["Schema<br/>schema.prisma"]
Migrations["Migrations<br/>simple wip reject flow<br/>route repaired wip forward"]
end
Controller --> Model
Model --> Schema
Schema --> Migrations
```

**Diagram sources**
- [quality.ts:18-27](file://backend/src/controller/quality/quality.ts#L18-L27)
- [wipReject.ts:1-30](file://backend/src/model/quality/wipReject.ts#L1-L30)
- [schema.prisma:9-115](file://backend/prisma/schema.prisma#L9-L115)
- [20261025120000_add_simple_wip_reject_flow/migration.sql:14-90](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql#L14-L90)
- [20261026200000_route_repaired_wip_forward/migration.sql:1-11](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql#L1-L11)

**Section sources**
- [schema.prisma:9-115](file://backend/prisma/schema.prisma#L9-L115)
- [wipReject.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [quality.ts:118-272](file://backend/src/controller/quality/quality.ts#L118-L272)
- [20261025120000_add_simple_wip_reject_flow/migration.sql:14-90](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql#L14-L90)
- [20261026200000_route_repaired_wip_forward/migration.sql:1-11](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql#L1-L11)

## Core Components
The WIP rejection domain centers on three entities:

| Model | Purpose | Key Fields | Relationships |
|---|---|---|---|
| `WipReject` | Tracks a single rejection event, including total quantity, reason, assigned repair division, optional routing stage, and lifecycle timestamps. | `id`, `number`, `itemId`, `quantity`, `reasonId`, `repairDivisionId`, `repairStageId`, `recordedById`, `claimedById`, `status`, `createdAt`, `claimedAt`, `completedAt` | One-to-many `WipRejectLot`, one-to-many `WipRejectRepairAttempt`; references `Item`, `QualityRejectReason`, `Divisi`, `ProductionRoutingStage`, `User`. |
| `WipRejectLot` | Allocates part of a rejection to a specific material consumption lot. | `id`, `rejectId`, `pemakaianMaterialItemId`, `quantity` | References `WipReject` and `PemakaianMaterialItem`; one-to-many `WipRejectRepairLot`. |
| `WipRejectRepairAttempt` | Records a repair execution attempt, including attempted quantity, repaired quantity, optional routed output item, and QC review metadata. | `id`, `rejectId`, `performedById`, `quantityAttempted`, `quantityRepaired`, `notes`, `performedAt`, `reviewedById`, `reviewedAt`, `reviewApproved`, `reviewNotes`, `outputItemId` | References `WipReject`, `User`, `Item`; one-to-many `WipRejectRepairLot`. |

The status enum for `WipReject` is:

| Status | Meaning |
|---|---|
| `OPEN` | Rejection created but not yet claimed by a repair worker. |
| `IN_PROGRESS` | A repair worker has claimed the rejection and is working on it. |
| `WAITING_QC` | Repair result is ready for QC inspection. |
| `COMPLETED` | All required repaired quantity has been accepted or routed successfully. |

**Section sources**
- [schema.prisma:9-14](file://backend/prisma/schema.prisma#L9-L14)
- [schema.prisma:32-62](file://backend/prisma/schema.prisma#L32-L62)
- [schema.prisma:64-76](file://backend/prisma/schema.prisma#L64-L76)
- [schema.prisma:78-115](file://backend/prisma/schema.prisma#L78-L115)

## Architecture Overview
The WIP rejection workflow is exposed through REST-style controllers and implemented in a transactional model layer. The controller validates input and role access; the model enforces business rules, updates inventory movements, and transitions statuses.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "quality.ts"
participant Model as "wipReject.ts"
participant DB as "Prisma / MySQL"
Client->>Controller : Create WIP rejection
Controller->>Model : createWipReject(input)
Model->>DB : Validate item, reason, division
Model->>DB : Allocate lots from PemakaianMaterialItem
Model->>DB : Create WipReject + WipRejectLot rows
Model->>DB : Post inventory movement to repair division
DB-->>Model : Persisted rejection
Model-->>Controller : Rejection with relations
Controller-->>Client : 201 Created
Client->>Controller : Claim rejection
Controller->>Model : claimWipReject(id, userId, divisionId)
Model->>DB : Lock row, update status to IN_PROGRESS
DB-->>Model : Updated rejection
Model-->>Controller : In-progress rejection
Controller-->>Client : 200 OK
Client->>Controller : Record repair attempt
Controller->>Model : createWipRejectRepairAttempt(...)
Model->>DB : Validate attempt quantities and routing
Model->>DB : Create WipRejectRepairAttempt + WipRejectRepairLot
Model->>DB : Consume input lots and optionally create output lot
Model->>DB : Update rejection status
DB-->>Model : Attempt with rejection context
Model-->>Controller : Attempt result
Controller-->>Client : 201 Created
Client->>Controller : Review repair attempt
Controller->>Model : reviewWipRejectRepair(...)
Model->>DB : Mark attempt reviewed, move stock if rejected
Model->>DB : Update rejection to OPEN or COMPLETED
DB-->>Model : Reviewed attempt
Model-->>Controller : Reviewed attempt
Controller-->>Client : 200 OK
```

**Diagram sources**
- [quality.ts:148-272](file://backend/src/controller/quality/quality.ts#L148-L272)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

## Detailed Component Analysis

### WipReject Model
`WipReject` represents a rejection record at the highest level. It tracks:

- **Identification**: auto-increment `id` and generated unique `number`.
- **Product context**: `itemId` links to the final item being rejected.
- **Quantity**: total rejected quantity stored as a decimal.
- **Reason**: `reasonId` links to an active `QualityRejectReason`.
- **Repair assignment**: `repairDivisionId` assigns the production division responsible for repair.
- **Optional routing stage**: `repairStageId` links to a `ProductionRoutingStage` when repair should follow a configured routing path.
- **Audit and lifecycle**: `recordedById`, `claimedById`, `status`, `createdAt`, `claimedAt`, `completedAt`.

Status transitions are enforced by the model:

| Transition | Trigger | Result |
|---|---|---|
| `OPEN` → `IN_PROGRESS` | Repair worker claims the rejection. | Sets `claimedById` and `claimedAt`. |
| `IN_PROGRESS` → `WAITING_QC` | Repair attempt records positive repaired quantity without routing output. | Moves stock to QC location. |
| `IN_PROGRESS` → `OPEN` | Routing-aware repair attempt produces output that continues routing. | Clears claim so the next routing step can proceed. |
| `WAITING_QC` → `OPEN` | QC rejects the repair attempt. | Moves stock back to repair division. |
| `WAITING_QC` → `COMPLETED` | QC approves and cumulative repaired quantity meets the rejection total. | Sets `completedAt`. |
| Any → `COMPLETED` | Routing-aware repair completes the full required quantity. | Sets `completedAt`. |

The list endpoint computes `quantityRemaining` by summing previously accepted repaired quantities across attempts.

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
+WipRejectStatus status
+datetime createdAt
+datetime claimedAt
+datetime completedAt
}
class WipRejectLot {
+int id
+int rejectId
+int pemakaianMaterialItemId
+decimal quantity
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
WipReject "1" --> "many" WipRejectLot : "lots"
WipReject "1" --> "many" WipRejectRepairAttempt : "attempts"
WipRejectRepairAttempt "1" --> "many" WipRejectRepairLot : "lots"
WipRejectLot "1" --> "many" WipRejectRepairLot : "repairAllocations"
```

**Diagram sources**
- [schema.prisma:32-62](file://backend/prisma/schema.prisma#L32-L62)
- [schema.prisma:64-76](file://backend/prisma/schema.prisma#L64-L76)
- [schema.prisma:78-115](file://backend/prisma/schema.prisma#L78-L115)

**Section sources**
- [schema.prisma:32-62](file://backend/prisma/schema.prisma#L32-L62)
- [wipReject.ts:414-446](file://backend/src/model/quality/wipReject.ts#L414-L446)
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:667-676](file://backend/src/model/quality/wipReject.ts#L667-L676)
- [wipReject.ts:755-764](file://backend/src/model/quality/wipReject.ts#L755-L764)

### WipRejectLot Model
`WipRejectLot` connects a rejection to a specific material consumption lot. Its responsibilities include:

- **Lot traceability**: Each row stores `pemakaianMaterialItemId`, linking to `PemakaianMaterialItem`.
- **Allocation quantity**: Stores how much of the rejection is allocated to that lot.
- **Uniqueness constraint**: Prevents duplicate allocation of the same lot to the same rejection.
- **Repair allocation linkage**: Connected to `WipRejectRepairLot`, which records how much of the rejection lot was consumed by a repair attempt.

During rejection creation, the system selects candidate lots based on:

1. Item matches the rejected item.
2. Remaining quantity (`jumlahSisa`) is greater than zero.
3. Material consumption belongs to the same production division as the rejected item.
4. Available balance at the division’s inventory location is sufficient.

Lots are processed in order of consumption date and lot ID, locking each candidate before computing available balance.

```mermaid
flowchart TD
Start(["Create WipReject"]) --> SelectCandidates["Select candidate lots from PemakaianMaterialItem"]
SelectCandidates --> IterateLots["Iterate candidate lots"]
IterateLots --> LockLot["Lock lot row"]
LockLot --> ComputeBalance["Compute lot balance at production division location"]
ComputeBalance --> DetermineQuantity["Determine allocatable quantity"]
DetermineQuantity --> Enough{"Enough remaining?"}
Enough --> |Yes| AddAllocation["Add allocation"]
Enough --> |No| NextLot["Skip lot"]
AddAllocation --> CheckRemaining{"Remaining quantity > 0?"}
NextLot --> CheckRemaining
CheckRemaining --> |Yes| IterateLots
CheckRemaining --> |No| CreateReject["Create WipReject + WipRejectLot rows"]
CreateReject --> End(["Done"])
```

**Diagram sources**
- [wipReject.ts:344-412](file://backend/src/model/quality/wipReject.ts#L344-L412)

**Section sources**
- [schema.prisma:64-76](file://backend/prisma/schema.prisma#L64-L76)
- [wipReject.ts:344-412](file://backend/src/model/quality/wipReject.ts#L344-L412)

### WipRejectRepairAttempt Model
`WipRejectRepairAttempt` captures repair execution details:

- **Performer**: `performedById` identifies the repair worker.
- **Quantities**: `quantityAttempted` is the inspected amount; `quantityRepaired` is the amount considered repaired.
- **Notes**: Optional free-text field for repair context.
- **Timestamps**: `performedAt` records when the attempt was submitted.
- **Review metadata**: `reviewedById`, `reviewedAt`, `reviewApproved`, `reviewNotes`.
- **Routing output**: `outputItemId` is present when the repair produces an item that continues into the next routing stage.

Key behaviors:

- If `quantityRepaired` is zero, the attempt is immediately marked as reviewed and rejected.
- If routing-aware repair is configured and `quantityRepaired` is positive, the system validates that the selected output item belongs to the repair division and is valid for the next routing stage.
- For routing-aware repair, the system creates a new material consumption lot for the repaired output and posts inventory movements to consume input lots and add output lots.
- For non-routed repair, the system moves rejected lots to the QC location until QC reviews them.

```mermaid
flowchart TD
Start(["Create Repair Attempt"]) --> ValidateInput["Validate attempted and repaired quantities"]
ValidateInput --> LoadContext["Load rejection, lots, routing, previous attempts"]
LoadContext --> CheckScope["Check repair division and claim ownership"]
CheckScope --> CheckRoutingOutput{"Routing repair with repaired quantity?"}
CheckRoutingOutput --> |Yes| ValidateOutputItem["Validate output item and next routing stage"]
CheckRoutingOutput --> |No| CheckQcDivision["Ensure QC division exists"]
ValidateOutputItem --> ComputeLotBalances["Compute available balances per rejection lot"]
CheckQcDivision --> ComputeLotBalances
ComputeLotBalances --> CheckStock{"Sufficient stock?"}
CheckStock --> |No| Error["Throw insufficient stock error"]
CheckStock --> |Yes| CreateAttempt["Create WipRejectRepairAttempt + WipRejectRepairLot"]
CreateAttempt --> RoutingPath{"Routing repair with output?"}
RoutingPath --> |Yes| CreateOutputLot["Create output material consumption lot"]
RoutingPath --> |No| MoveToQc["Move lots to QC location"]
CreateOutputLot --> ConsumeInput["Consume input lots and post output movement"]
ConsumeInput --> UpdateStatus["Update rejection status"]
MoveToQc --> UpdateStatus
UpdateStatus --> End(["Done"])
```

**Diagram sources**
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

**Section sources**
- [schema.prisma:78-115](file://backend/prisma/schema.prisma#L78-L115)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

### WipRejectRepairLot Model
`WipRejectRepairLot` is a join entity between a repair attempt and a rejection lot. It records:

- Which rejection lot was consumed.
- How much quantity was consumed by the attempt.
- The attempt that caused the consumption.

This enables precise reconciliation between:

- Total rejected quantity.
- Quantity allocated to lots.
- Quantity consumed by repair attempts.
- Inventory movements posted against those lots.

**Section sources**
- [schema.prisma:104-115](file://backend/prisma/schema.prisma#L104-L115)
- [wipReject.ts:559-577](file://backend/src/model/quality/wipReject.ts#L559-L577)

## Dependency Analysis
The WIP rejection models depend on several surrounding entities:

| Dependency | Role in WIP Rejection |
|---|---|
| `Item` | Represents the rejected product and the optional repaired output item. |
| `QualityRejectReason` | Provides the reason for rejection. |
| `Divisi` | Assigns the repair division and provides QC division lookup. |
| `ProductionRoutingStage` | Enables routing-aware repair where repaired output continues into the next stage. |
| `PemakaianMaterialItem` | Source of lot-level material consumption records used for allocation and balance calculation. |
| `InventoryMovement` | Append-only ledger updated by `postInventoryMovementInTransaction`. |
| `User` | Records who created, claimed, performed, and reviewed rejection actions. |

```mermaid
graph LR
WipReject["WipReject"] --> Item["Item"]
WipReject --> Reason["QualityRejectReason"]
WipReject --> Division["Divisi"]
WipReject --> Stage["ProductionRoutingStage"]
WipReject --> Lot["WipRejectLot"]
WipReject --> Attempt["WipRejectRepairAttempt"]
Lot --> Pemakaian["PemakaianMaterialItem"]
Attempt --> User["User"]
Attempt --> OutputItem["Item"]
Attempt --> RepairLot["WipRejectRepairLot"]
Lot --> RepairLot
```

**Diagram sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [wipReject.ts:306-412](file://backend/src/model/quality/wipReject.ts#L306-L412)
- [wipReject.ts:484-685](file://backend/src/model/quality/wipReject.ts#L484-L685)

## Performance Considerations
- **Row locking**: Critical paths use explicit row locks for `WipReject` and `PemakaianMaterialItem` to prevent race conditions during allocation and repair.
- **Batch balance computation**: Lot balances are computed by aggregating inventory movements rather than relying on stale summary fields.
- **Rounding helper**: A rounding helper ensures consistent decimal handling across allocations and balances.
- **Indexes**: The schema includes indexes on frequently filtered fields such as `repairDivisionId`, `status`, `createdAt`, `itemId`, `reasonId`, `recordedById`, `claimedById`, `repairStageId`, `outputItemId`, and lot foreign keys.
- **Limiting list queries**: The list endpoint defaults to a maximum limit to avoid unbounded result sets.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and their meanings:

| Error Code | When It Occurs | Resolution |
|---|---|---|
| `INVALID_INPUT` | Missing or invalid IDs, negative quantities, wrong output item, or invalid routing output. | Verify all numeric inputs, ensure the selected output item belongs to the correct division and routing stage. |
| `REJECT_NOT_FOUND` | Reject ID does not exist. | Confirm the reject ID and that it belongs to the expected division. |
| `REASON_NOT_FOUND` | Selected rejection reason is inactive or missing. | Use an active `QualityRejectReason`. |
| `DIVISION_NOT_FOUND` | Repair division or QC division is missing. | Ensure the repair division exists and QC division is configured when required. |
| `ITEM_NOT_FOUND` | Final item for rejection is missing or inactive. | Select an active final routing output item. |
| `TOPCOAT_ITEM_REQUIRED` | Rejection must reference a final routing output item of the correct type and division. | Use a valid final-stage item from an active routing. |
| `INSUFFICIENT_STOCK` | Not enough physical stock at the relevant division location. | Reduce requested quantity or verify inventory movements. |
| `SCOPE_DENIED` | User is trying to act on a rejection not assigned to their division. | Use the correct division or request admin/QC access. |
| `INVALID_STATUS` | Claiming or attempting repair while the reject is already waiting for QC or completed. | Wait for the correct status or reopen/recreate as appropriate. |
| `ATTEMPT_NOT_FOUND` | Repair attempt ID does not belong to the reject. | Verify attempt ID and reject association. |
| `ALREADY_REVIEWED` | Attempt is already reviewed or reject is not waiting for QC. | Only QC can review pending attempts. |
| `LOT_NOT_FOUND` | Output repair lot creation failed unexpectedly. | Retry the operation and check logs for inventory movement failures. |

The controller maps these codes to HTTP status codes:

- `NOT_FOUND` → 404
- `SCOPE_DENIED` → 403
- Short/finalized/conflict/already/insufficient/invalid status → 409
- Other validation errors → 400
- Unexpected server errors → 500

**Section sources**
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)

## Conclusion
The WIP rejection model provides a robust foundation for tracking rejected work-in-progress items, allocating them to material consumption lots, and managing repair execution with clear status transitions. It supports both simple repair flows and advanced routing-aware repair flows where repaired output can continue through production routing stages. The combination of lot-level tracking, inventory movement auditing, and explicit review workflows makes the system suitable for manufacturing environments requiring traceability, accountability, and controlled rework processes.

[No sources needed since this section summarizes without analyzing specific files]