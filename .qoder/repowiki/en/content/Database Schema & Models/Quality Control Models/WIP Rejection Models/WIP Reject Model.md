# WIP Reject Model

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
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
This document explains the data model and business logic for Work-In-Process (WIP) rejects in the system. It focuses on the `WipReject` model, its status lifecycle, quantity tracking, repair division assignments, routing-based repair stages, and approval workflows. It also documents relationships with `WipRejectLot` and `WipRejectRepairAttempt`, including how inventory movements are recorded during rejection creation, repair attempts, and QC review.

The goal is to help developers and domain users understand:
- What a rejection record represents
- How quantities are tracked across lots and repair attempts
- Which roles can create, claim, repair, or approve rejections
- How statuses transition through OPEN, IN_PROGRESS, WAITING_QC, and COMPLETED
- What validation rules and constraints protect data integrity

## Project Structure
The WIP reject feature spans three main layers:
- Data model definition in Prisma schema
- Business logic implementation in the quality module
- HTTP controller endpoints that expose the workflow to clients
- Unit tests validating core behavior

```mermaid
graph TB
Client["Client Application"] --> Controller["Quality Controller<br/>quality.ts"]
Controller --> Service["WIP Reject Service<br/>wipReject.ts"]
Service --> Schema["Prisma Schema<br/>schema.prisma"]
Service --> Inventory["Inventory Movement Logic"]
Service --> Routing["Production Routing & Stages"]
```

**Diagram sources**
- [quality.ts:148-272](file://backend/src/controller/quality/quality.ts#L148-L272)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

**Section sources**
- [quality.ts:148-272](file://backend/src/controller/quality/quality.ts#L148-L272)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Core Components
The WIP reject domain centers on these models and behaviors:

| Concept | Description |
|---|---|
| Rejection Record | A `WipReject` represents a batch of items rejected at final QC, assigned to a repair division, and linked to a reason and item. |
| Status Lifecycle | Rejections move through OPEN, IN_PROGRESS, WAITING_QC, and COMPLETED based on repair and QC actions. |
| Quantity Management | Quantities are tracked at the rejection level and allocated to specific production lots (`WipRejectLot`). Repair attempts allocate consumed and output quantities back to those lots. |
| Repair Division Assignment | Each rejection is assigned to a production division responsible for repair; QC cannot be selected as the repair division. |
| Routing-Based Repair | When a routing stage is configured, repair outputs can flow into subsequent routing stages instead of going directly to QC. |
| Approval Workflow | QC reviews repair results, approves or rejects them, and updates the rejection status accordingly. |

Key responsibilities by layer:
- **Schema**: Defines entities, enums, relations, indexes, and constraints.
- **Service**: Implements validation, transactional operations, lot allocation, inventory movement posting, and status transitions.
- **Controller**: Validates request inputs, enforces role-based access, and maps errors to HTTP responses.
- **Tests**: Assert input validation, state checks, and error codes.

**Section sources**
- [schema.prisma:9-14](file://backend/prisma/schema.prisma#L9-L14)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)
- [wipReject.ts:283-304](file://backend/src/model/quality/wipReject.ts#L283-L304)
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)

## Architecture Overview
The WIP reject workflow integrates production routing, inventory management, and quality control.

```mermaid
sequenceDiagram
participant QC as "QC User"
participant Controller as "Quality Controller"
participant Service as "WIP Reject Service"
participant DB as "Database"
participant Inv as "Inventory Movement"
QC->>Controller : Create rejection
Controller->>Service : createWipReject(...)
Service->>DB : Validate item, reason, division
Service->>DB : Allocate lots from production division
Service->>Inv : Move rejected quantity to repair division
Inv-->>Service : Movement recorded
Service-->>Controller : Rejection created
Controller-->>QC : 201 Created
QC->>Controller : List rejections
Controller->>Service : listWipRejects(...)
Service->>DB : Query rejections with attempts
DB-->>Service : Rows
Service-->>Controller : Rejections with remaining quantity
Controller-->>QC : 200 OK
```

**Diagram sources**
- [quality.ts:148-168](file://backend/src/controller/quality/quality.ts#L148-L168)
- [quality.ts:170-211](file://backend/src/controller/quality/quality.ts#L170-L211)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:414-446](file://backend/src/model/quality/wipReject.ts#L414-L446)

## Detailed Component Analysis

### WipReject Data Model
`WipReject` is the central entity for tracking a rejection.

| Field | Meaning |
|---|---|
| `id` | Auto-increment primary key. |
| `number` | Unique rejection identifier generated when created. |
| `itemId` | Final-stage item being rejected. |
| `quantity` | Total quantity rejected. |
| `reasonId` | Active quality reject reason. |
| `repairDivisionId` | Production division responsible for repair. |
| `repairStageId` | Optional routing stage used for routed repair flows. |
| `recordedById` | User who recorded the rejection. |
| `claimedById` | User currently working on the rejection. |
| `status` | Lifecycle status: OPEN, IN_PROGRESS, WAITING_QC, COMPLETED. |
| `createdAt` | Creation timestamp. |
| `claimedAt` | Timestamp when claimed. |
| `completedAt` | Timestamp when fully completed. |

Indexes include combinations for repair division, status, timestamps, item, reason, recorder, and claimer to support efficient filtering and reporting.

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
class Item {
+int id
+string nama
+string kode
+string unit
+int divisiId
+boolean isActive
}
class QualityRejectReason {
+int id
+string name
+boolean isActive
}
class Divisi {
+int id
+string nama
}
class ProductionRoutingStage {
+int id
+string stage
+int sequence
}
class User {
+int id
+string name
}
class WipRejectLot
class WipRejectRepairAttempt
WipReject --> Item : "rejects"
WipReject --> QualityRejectReason : "uses reason"
WipReject --> Divisi : "assigned to repair division"
WipReject --> ProductionRoutingStage : "optional routing stage"
WipReject --> User : "recorded by"
WipReject --> User : "claimed by"
WipReject --> WipRejectLot : "has many"
WipReject --> WipRejectRepairAttempt : "has many"
```

**Diagram sources**
- [schema.prisma:32-62](file://backend/prisma/schema.prisma#L32-L62)

**Section sources**
- [schema.prisma:32-62](file://backend/prisma/schema.prisma#L32-L62)

### WipRejectLot and WipRejectRepairAttempt Relationships
- `WipRejectLot` links a rejection to a specific production lot (`PemakaianMaterialItem`) and records the rejected quantity per lot.
- `WipRejectRepairAttempt` records each repair action, including attempted and repaired quantities, optional output item, and QC review metadata.
- `WipRejectRepairLot` connects a repair attempt to the original rejection lot and tracks how much of that lot was consumed or produced by the attempt.

```mermaid
erDiagram
WIP_REJECT ||--o{ WIP_REJECT_LOT : "has many"
WIP_REJECT ||--o{ WIP_REJECT_REPAIR_ATTEMPT : "has many"
WIP_REJECT_LOT ||--o{ WIP_REJECT_REPAIR_LOT : "consumed by"
WIP_REJECT_REPAIR_ATTEMPT ||--o{ WIP_REJECT_REPAIR_LOT : "allocates"
```

**Diagram sources**
- [schema.prisma:64-115](file://backend/prisma/schema.prisma#L64-L115)

**Section sources**
- [schema.prisma:64-115](file://backend/prisma/schema.prisma#L64-L115)

### Rejection Creation Flow
Creating a rejection validates inputs, ensures the item is a valid final-stage routing output, verifies an active reason, confirms the repair division exists and is not QC, allocates available lots from the production division, moves inventory to the repair division, and creates the rejection with associated lots.

```mermaid
flowchart TD
Start(["Create Rejection"]) --> ValidateInput["Validate item, quantity, reason, repair division"]
ValidateInput --> CheckItem["Check item is active final routing output"]
CheckItem --> CheckReason["Check active reject reason"]
CheckReason --> CheckDivision["Check repair division exists and is not QC"]
CheckDivision --> AllocateLots["Allocate lots from production division location"]
AllocateLots --> StockCheck{"Enough stock?"}
StockCheck --> |No| Insufficient["Throw insufficient stock error"]
StockCheck --> |Yes| CreateReject["Create WipReject with lots"]
CreateReject --> PostMovements["Post inventory movements to repair division"]
PostMovements --> ReturnReject["Return rejection with details"]
Insufficient --> End(["End"])
ReturnReject --> End
```

**Diagram sources**
- [wipReject.ts:283-304](file://backend/src/model/quality/wipReject.ts#L283-L304)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)

**Section sources**
- [wipReject.ts:283-304](file://backend/src/model/quality/wipReject.ts#L283-L304)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)

### Claiming and Repair Attempt Workflow
A repair worker claims a rejection, then records repair attempts. If routing is configured, successful repairs produce output items that continue through routing; otherwise, repaired items go to QC for review.

```mermaid
sequenceDiagram
participant Worker as "Repair Worker"
participant Controller as "Quality Controller"
participant Service as "WIP Reject Service"
participant DB as "Database"
Worker->>Controller : Claim rejection
Controller->>Service : claimWipReject(id, userId, divisionId)
Service->>DB : Lock and validate scope/status
DB-->>Service : Updated rejection IN_PROGRESS
Service-->>Controller : Claimed rejection
Worker->>Controller : Create repair attempt
Controller->>Service : createWipRejectRepairAttempt(...)
Service->>DB : Validate attempt vs available stock
alt Routed repair with output
Service->>DB : Create output lot and post movements
Service->>DB : Update status to COMPLETED if full quantity reached
else Non-routed repair
Service->>DB : Move repaired quantity to QC location
Service->>DB : Update status to WAITING_QC
end
Service-->>Controller : Attempt result
Controller-->>Worker : 201 Created
```

**Diagram sources**
- [quality.ts:213-249](file://backend/src/controller/quality/quality.ts#L213-L249)
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

**Section sources**
- [quality.ts:213-249](file://backend/src/controller/quality/quality.ts#L213-L249)
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

### QC Review and Completion
QC reviews repair attempts. If approved, accepted quantities accumulate toward completion; if rejected, items return to the repair division. The rejection becomes COMPLETED when total accepted quantities meet or exceed the original rejected quantity.

```mermaid
flowchart TD
Start(["QC Review Attempt"]) --> ValidateAttempt["Validate attempt belongs to rejection and is waiting QC"]
ValidateAttempt --> Decision{"Approved?"}
Decision --> |No| ReturnToRepair["Move rejected repair lots back to repair division"]
Decision --> |Yes| KeepInQC["Keep repaired lots in QC location"]
ReturnToRepair --> MarkReviewed["Mark attempt reviewed and not approved"]
KeepInQC --> MarkReviewed
MarkReviewed --> Accumulate["Accumulate accepted quantities"]
Accumulate --> CompleteCheck{"Total >= rejected quantity?"}
CompleteCheck --> |Yes| SetCompleted["Set rejection COMPLETED and clear claim"]
CompleteCheck --> |No| SetOpen["Set rejection OPEN and clear claim"]
SetCompleted --> End(["End"])
SetOpen --> End
```

**Diagram sources**
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

**Section sources**
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

### Status Transitions and Business Rules
The supported statuses are:
- OPEN: Initial state after creation; awaiting claim or pending QC approval.
- IN_PROGRESS: Claimed by a repair worker actively performing repair.
- WAITING_QC: Repaired items moved to QC for review.
- COMPLETED: All required quantities have been accepted.

Rules:
- Only the assigned repair division can claim and work on a rejection.
- Repair attempts require sufficient physical stock at the repair division location.
- For routed repairs, the output item must match the configured routing stage and next stage inputs.
- QC can only review attempts in WAITING_QC; already reviewed attempts cannot be reviewed again.
- Completed rejections clear the current claim and set completion timestamp.

```mermaid
stateDiagram-v2
[*] --> OPEN : "Created"
OPEN --> IN_PROGRESS : "Claimed by repair worker"
IN_PROGRESS --> WAITING_QC : "Repaired items sent to QC"
IN_PROGRESS --> OPEN : "Routed repair continues or partial repair"
WAITING_QC --> OPEN : "QC rejects repair"
WAITING_QC --> COMPLETED : "QC approves and total accepted reaches quantity"
COMPLETED --> [*]
```

**Diagram sources**
- [schema.prisma:9-14](file://backend/prisma/schema.prisma#L9-L14)
- [wipReject.ts:414-446](file://backend/src/model/quality/wipReject.ts#L414-L446)
- [wipReject.ts:665-676](file://backend/src/model/quality/wipReject.ts#L665-L676)
- [wipReject.ts:755-764](file://backend/src/model/quality/wipReject.ts#L755-L764)

**Section sources**
- [schema.prisma:9-14](file://backend/prisma/schema.prisma#L9-L14)
- [wipReject.ts:414-446](file://backend/src/model/quality/wipReject.ts#L414-L446)
- [wipReject.ts:665-676](file://backend/src/model/quality/wipReject.ts#L665-L676)
- [wipReject.ts:755-764](file://backend/src/model/quality/wipReject.ts#L755-L764)

### Validation Rules, Constraints, and Data Integrity
Validation occurs at multiple layers:

- Input validation before database transactions:
  - Reject creation requires valid positive integers for item, reason, repair division, and finite positive quantity.
  - Repair attempt requires non-negative repaired quantity not exceeding attempted quantity.
- Domain validation:
  - Item must be active and a final routing output belonging to the correct division.
  - Reason must be active.
  - Repair division must exist and cannot be QC.
  - Output item for routed repair must belong to the routing stage and be accepted by the next stage.
- Inventory integrity:
  - Lot balances are computed from inventory movements.
  - Rejection creation consumes production division stock and posts movements to repair division.
  - Repair attempts consume repair division stock; approved routed repairs produce output lots; non-routed repairs move stock to QC.
  - QC rejection returns stock to repair division.
- Concurrency protection:
  - Row-level locking is used for rejection and lot records during critical updates.
- Error mapping:
  - Controller maps service errors to appropriate HTTP status codes and structured messages.

Examples of enforced rules:
- Invalid numeric IDs or negative quantities are rejected before opening a transaction.
- Repair quantity exceeding inspected quantity is rejected.
- Selecting an output item not configured for the routing stage is rejected.
- Claiming another division’s rejection is denied.

**Section sources**
- [wipReject.ts:283-304](file://backend/src/model/quality/wipReject.ts#L283-L304)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)
- [wip-reject.test.ts:14-48](file://backend/tests/wip-reject.test.ts#L14-L48)
- [wip-reject.test.ts:50-80](file://backend/tests/wip-reject.test.ts#L50-L80)
- [wip-reject.test.ts:82-105](file://backend/tests/wip-reject.test.ts#L82-L105)

### API Usage Examples

#### Create a Rejection
- Role: QC user.
- Inputs: item ID, quantity, reason ID, repair division ID.
- Behavior: Validates inputs, checks routing and reasons, allocates lots, moves inventory, creates rejection.

**Section sources**
- [quality.ts:148-168](file://backend/src/controller/quality/quality.ts#L148-L168)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)

#### List Rejections
- Roles: QC user, admin, or repair worker with division context.
- Filters: status (ACTIVE or comma-separated statuses), division filter, limit.
- Behavior: Returns rejections with calculated remaining quantity based on approved or output-linked attempts.

**Section sources**
- [quality.ts:170-211](file://backend/src/controller/quality/quality.ts#L170-L211)
- [wipReject.ts:414-446](file://backend/src/model/quality/wipReject.ts#L414-L446)

#### Claim a Rejection
- Role: Repair worker in the assigned division.
- Behavior: Validates ownership and status, sets status to IN_PROGRESS, records claimer and timestamp.

**Section sources**
- [quality.ts:213-223](file://backend/src/controller/quality/quality.ts#L213-L223)
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)

#### Create Repair Attempt
- Role: Repair worker in the assigned division.
- Behavior: Validates quantities and routing output, allocates lots, posts inventory movements, updates status to WAITING_QC or COMPLETED depending on routing and totals.

**Section sources**
- [quality.ts:225-249](file://backend/src/controller/quality/quality.ts#L225-L249)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

#### Review Repair Attempt
- Role: QC user.
- Behavior: Validates attempt state, moves inventory based on approval, marks attempt reviewed, updates rejection status to COMPLETED or OPEN.

**Section sources**
- [quality.ts:251-272](file://backend/src/controller/quality/quality.ts#L251-L272)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

## Dependency Analysis
The WIP reject module depends on:
- Prisma schema for data structure and relations.
- Inventory movement utilities for recording stock changes.
- Production routing definitions for determining valid final-stage items and routed repair outputs.
- User and division master data for ownership and scope enforcement.

```mermaid
graph LR
WipRejectModel["WipReject Model<br/>wipReject.ts"] --> PrismaSchema["Prisma Schema<br/>schema.prisma"]
WipRejectModel --> InventoryUtils["Inventory Utilities"]
WipRejectModel --> RoutingData["Production Routing Data"]
WipRejectModel --> MasterData["User / Division / Item"]
QualityController["Quality Controller<br/>quality.ts"] --> WipRejectModel
```

**Diagram sources**
- [wipReject.ts:1-6](file://backend/src/model/quality/wipReject.ts#L1-L6)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [quality.ts:17-27](file://backend/src/controller/quality/quality.ts#L17-L27)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

**Section sources**
- [wipReject.ts:1-6](file://backend/src/model/quality/wipReject.ts#L1-L6)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [quality.ts:17-27](file://backend/src/controller/quality/quality.ts#L17-L27)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Performance Considerations
- Batch queries: Options for listing reasons, divisions, and routings are fetched together to reduce round trips.
- Indexes: Composite indexes on rejection fields improve filtering by division, status, and timestamps.
- Transaction boundaries: Critical operations are wrapped in transactions to ensure consistency and avoid partial updates.
- Row locking: Explicit row locks prevent race conditions when updating lots and rejection records concurrently.
- Pagination limits: Listing endpoints enforce maximum limits to avoid large response payloads.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their causes:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| 400 Bad Request on rejection creation | Missing or invalid item, reason, repair division, or quantity | Ensure all required fields are present and valid; verify item is active and final routing output. |
| 404 Not Found | Reason, item, or rejection not found | Confirm IDs exist and are active where applicable. |
| 403 Forbidden | Wrong division scope or unauthorized role | Use the correct repair division; ensure user has QC or repair permissions. |
| 409 Conflict | Invalid status transition, insufficient stock, or already reviewed | Check current status, available stock, and whether the attempt has already been reviewed. |
| Rejection remains OPEN after repair | Partial repair or routed repair not yet complete | Continue repair until total accepted quantities reach the original quantity. |
| QC cannot review attempt | Attempt not in WAITING_QC or already reviewed | Verify attempt state and ensure it is pending QC review. |

Error codes exposed by the service:
- INVALID_INPUT
- REJECT_NOT_FOUND
- REASON_NOT_FOUND
- DIVISION_NOT_FOUND
- ITEM_NOT_FOUND
- TOPCOAT_ITEM_REQUIRED
- INSUFFICIENT_STOCK
- SCOPE_DENIED
- INVALID_STATUS
- ATTEMPT_NOT_FOUND
- ALREADY_REVIEWED
- LOT_NOT_FOUND

**Section sources**
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)
- [wip-reject.test.ts:14-48](file://backend/tests/wip-reject.test.ts#L14-L48)
- [wip-reject.test.ts:50-80](file://backend/tests/wip-reject.test.ts#L50-L80)
- [wip-reject.test.ts:82-105](file://backend/tests/wip-reject.test.ts#L82-L105)

## Conclusion
The WIP reject model provides a robust framework for tracking, repairing, and approving rejected production items. It enforces strong validation, maintains accurate inventory movements, supports both simple and routing-driven repair flows, and offers clear status transitions. By understanding the relationships among `WipReject`, `WipRejectLot`, and `WipRejectRepairAttempt`, teams can reliably manage rejection processing, ensure data integrity, and integrate seamlessly with production routing and quality control processes.

[No sources needed since this section summarizes without analyzing specific files]