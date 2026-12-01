# Rejection & Repair Workflow

<cite>
**Referenced Files in This Document**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [quality-model.ts](file://backend/src/model/quality/quality.ts)
- [quality-routes.ts](file://backend/src/routes/quality.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [migration-wip-reject-flow.sql](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql)
- [migration-route-repaired-wip-forward.sql](file://backend/prisma/migrations/20261026200000_route_repaired_wip_forward/migration.sql)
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
This document explains the rejection and repair workflow system for work-in-progress items. It covers the complete lifecycle from initial QC rejection through repair execution, routing integration, re-inspection approval, and final completion. It also documents the state machine for rejection statuses, allowed transitions, audit trail behavior, and the roles required to perform each action.

The system supports two related flows:
- WIP reject flow: direct rejection of a final-stage item into a repair division, with optional routing-driven repair stages.
- Inspection-linked repair flow: defect-driven repair assignments created from quality inspection lines, with attempt submission and review.

## Project Structure
The rejection and repair functionality is implemented as an Express API layer backed by Prisma models and inventory tracking.

```mermaid
graph TB
Client["Client Application"]
Routes["Quality Routes<br/>/api/quality/*"]
Controller["Quality Controller<br/>quality.ts"]
WipRejectModel["WIP Reject Model<br/>wipReject.ts"]
QualityModel["Quality Model<br/>quality.ts"]
Database["Prisma Schema<br/>schema.prisma"]
Inventory["Inventory Movement<br/>inventory module"]
Client --> Routes
Routes --> Controller
Controller --> WipRejectModel
Controller --> QualityModel
WipRejectModel --> Database
QualityModel --> Database
WipRejectModel --> Inventory
QualityModel --> Inventory
```

**Diagram sources**
- [quality-routes.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [wipReject.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [quality-model.ts:1-520](file://backend/src/model/quality/quality.ts#L1-L520)
- [schema.prisma:1-800](file://backend/prisma/schema.prisma#L1-L800)

**Section sources**
- [quality-routes.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)

## Core Components
- WIP reject model: handles creation of rejects, lot allocation, claim, repair attempts, and QC review.
- Quality model: handles inspection-linked repair assignments, attempt submission, and review.
- Quality controller: validates requests, enforces permissions, and maps errors to HTTP responses.
- Routes: expose endpoints for options, reasons, create/list/claim/attempts/review, and production routing management.
- Prisma schema: defines WIP reject entities, repair assignment entities, routing stages, and inventory movement linkage.

Key responsibilities:
- WIP reject lifecycle: OPEN → IN_PROGRESS → WAITING_QC → COMPLETED.
- Routing-aware repair: when a repair stage is configured, repaired output can continue to the next routing stage instead of going directly to QC.
- Audit trail: every operation records user, timestamps, notes, and inventory movements with idempotency keys.

**Section sources**
- [wipReject.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [quality-model.ts:1-520](file://backend/src/model/quality/quality.ts#L1-L520)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [schema.prisma:1-800](file://backend/prisma/schema.prisma#L1-L800)

## Architecture Overview
The end-to-end flow connects QC, production divisions, repair workers, and QC reviewers.

```mermaid
sequenceDiagram
participant QC as "QC User"
participant API as "Quality Controller"
participant Model as "WIP Reject Model"
participant DB as "Database"
participant Inv as "Inventory Module"
QC->>API : POST /wip-rejects (reject item)
API->>Model : createWipReject(...)
Model->>DB : validate item/routing/reason/division
Model->>Inv : post inventory movement to repair location
Model-->>API : reject record with lots
API-->>QC : 201 Created
Note over QC,Model : Repair worker claims and performs repair
QC->>API : POST /wip-rejects/ : id/claim
API->>Model : claimWipReject(...)
Model->>DB : lock reject row and update status
Model-->>API : reject with claimedBy
QC->>API : POST /wip-rejects/ : id/attempts
API->>Model : createWipRejectRepairAttempt(...)
Model->>DB : validate stock and routing output
Model->>Inv : consume input lots and produce output or move to QC
Model-->>API : attempt record
API-->>QC : 201 Created
QC->>API : POST /wip-rejects/ : id/attempts/ : attemptId/review
API->>Model : reviewWipRejectRepair(...)
Model->>DB : approve or return to repair
Model->>Inv : reverse movement if rejected
Model-->>API : updated attempt and reject status
API-->>QC : decision result
```

**Diagram sources**
- [quality.ts:148-272](file://backend/src/controller/quality/quality.ts#L148-L272)
- [wipReject.ts:298-768](file://backend/src/model/quality/wipReject.ts#L298-L768)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Detailed Component Analysis

### WIP Reject State Machine
States:
- OPEN: newly created reject awaiting claim.
- IN_PROGRESS: claimed by a repair worker who will perform repair.
- WAITING_QC: repair submitted and awaiting QC review.
- COMPLETED: all required quantity approved or routed repair completed.

Allowed transitions:
- OPEN → IN_PROGRESS via claim.
- IN_PROGRESS → WAITING_QC when repair attempt has quantityRepaired > 0 and routing is not used.
- IN_PROGRESS → OPEN when routed repair continues to next stage; claim is cleared.
- WAITING_QC → OPEN when QC rejects repair; items move back to repair location.
- WAITING_QC → COMPLETED when QC approves and cumulative accepted quantity meets reject quantity.
- COMPLETED is terminal.

```mermaid
stateDiagram-v2
[*] --> OPEN
OPEN --> IN_PROGRESS : "Claimed by repair worker"
IN_PROGRESS --> WAITING_QC : "Repair attempt with quantityRepaired > 0 and no routing"
IN_PROGRESS --> OPEN : "Routed repair continues to next stage"
WAITING_QC --> OPEN : "QC rejects repair"
WAITING_QC --> COMPLETED : "QC approves and total accepted >= reject quantity"
COMPLETED --> [*]
```

**Diagram sources**
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:665-676](file://backend/src/model/quality/wipReject.ts#L665-L676)
- [wipReject.ts:755-764](file://backend/src/model/quality/wipReject.ts#L755-L764)
- [schema.prisma:9-14](file://backend/prisma/schema.prisma#L9-L14)

**Section sources**
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:665-676](file://backend/src/model/quality/wipReject.ts#L665-L676)
- [wipReject.ts:755-764](file://backend/src/model/quality/wipReject.ts#L755-L764)
- [schema.prisma:9-14](file://backend/prisma/schema.prisma#L9-L14)

### Creating a Rejection
Purpose:
- Record a QC rejection for a final-stage item.
- Allocate source lots from the producing division’s inventory.
- Move rejected quantity to the repair division’s inventory.
- Create a WIP reject record with lots and attempts history.

Validation and checks:
- Item must be active, of type SM, and belong to the final stage of an active production routing.
- Reason must be active.
- Repair division must exist and cannot be QC.
- Source inventory balance must cover the requested quantity.

Data changes:
- Decrease remaining quantity on selected lots.
- Post inventory movements from production division location to repair division location.
- Generate unique reject number and link lots and recorded user.

```mermaid
flowchart TD
Start(["Create Reject"]) --> ValidateInput["Validate item, reason, division, quantity"]
ValidateInput --> CheckRouting["Check final routing output and item type"]
CheckRouting --> CheckReason["Check active reject reason"]
CheckReason --> CheckDivision["Check repair division exists and is not QC"]
CheckDivision --> AllocateLots["Allocate source lots and compute balances"]
AllocateLots --> SufficientStock{"Sufficient stock?"}
SufficientStock --> |No| ErrorInsufficient["Throw insufficient stock error"]
SufficientStock --> |Yes| CreateReject["Create WipReject and WipRejectLot rows"]
CreateReject --> UpdateLots["Decrease lot sisa and post inventory movements"]
UpdateLots --> ReturnReject["Return reject with included relations"]
ErrorInsufficient --> End(["End"])
ReturnReject --> End
```

**Diagram sources**
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [schema.prisma:32-62](file://backend/prisma/schema.prisma#L32-L62)

**Section sources**
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [schema.prisma:32-62](file://backend/prisma/schema.prisma#L32-L62)

### Claiming a Rejection
Purpose:
- Assign responsibility for repair to a specific user within the correct division.

Rules:
- Only users with repair access can claim.
- The reject must belong to the user’s division.
- Cannot claim if already waiting for QC or completed.
- If already claimed by another user, claim is denied.

State change:
- Status becomes IN_PROGRESS.
- claimedById and claimedAt are set.

**Section sources**
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [quality.ts:213-223](file://backend/src/controller/quality/quality.ts#L213-L223)

### Repair Attempt Creation
Purpose:
- Record how many units were attempted and how many were successfully repaired.
- Optionally specify an output item when routing repair is enabled.
- Track lot consumption and inventory movements.

Key validations:
- Attempted and repaired quantities must be valid integers and non-negative.
- Repaired quantity cannot exceed attempted quantity.
- If routing repair is enabled and repaired quantity > 0, output item must match configured routing outputs.
- Available stock at repair location must cover attempted quantity.
- If repaired quantity > 0 and routing repair is enabled, verify next routing stage accepts the output item.

Inventory behavior:
- Consume input lots from repair location.
- If routed repair: create a new PemakaianMaterial lot for the output item and post movements accordingly.
- If not routed: move consumed lots to QC location and mark reject as WAITING_QC.

State change:
- If routed repair and full quantity reached: status becomes COMPLETED.
- If routed repair and partial: status remains OPEN and claim is cleared.
- If not routed and repaired quantity > 0: status becomes WAITING_QC.

```mermaid
flowchart TD
Start(["Create Repair Attempt"]) --> ValidateQuantities["Validate attempted and repaired quantities"]
ValidateQuantities --> LoadReject["Load reject, lots, routing, previous attempts"]
LoadReject --> CheckScope["Check division scope and status"]
CheckScope --> CheckRoutingOutput{"Routing repair enabled?"}
CheckRoutingOutput --> |Yes| ValidateOutputItem["Validate output item against routing"]
CheckRoutingOutput --> |No| CheckQcDivision["Ensure QC division exists"]
ValidateOutputItem --> ComputeBalances["Compute available lot balances"]
CheckQcDivision --> ComputeBalances
ComputeBalances --> EnoughStock{"Enough stock?"}
EnoughStock --> |No| ErrorInsufficient["Throw insufficient stock error"]
EnoughStock --> |Yes| CreateAttempt["Create WipRejectRepairAttempt and lot allocations"]
CreateAttempt --> RoutedPath{"Quantity repaired > 0 and routed?"}
RoutedPath --> |Yes| CreateOutputLot["Create output lot and post movements"]
RoutedPath --> |No| MoveToQC["Move lots to QC location"]
CreateOutputLot --> UpdateStatus["Update reject status based on cumulative accepted"]
MoveToQC --> UpdateStatus
UpdateStatus --> ReturnAttempt["Return attempt with reject context"]
ErrorInsufficient --> End(["End"])
ReturnAttempt --> End
```

**Diagram sources**
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [schema.prisma:78-115](file://backend/prisma/schema.prisma#L78-L115)

**Section sources**
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [schema.prisma:78-115](file://backend/prisma/schema.prisma#L78-L115)

### QC Review of Repair
Purpose:
- Approve or reject repair attempts that are waiting for QC.
- Reverse inventory movement when rejected.
- Update reject status based on cumulative accepted quantity.

Rules:
- Only QC users can review.
- Attempt must be in WAITING_QC and not yet reviewed.
- If approved and cumulative accepted reaches reject quantity, reject becomes COMPLETED.
- If rejected, lots move back from QC location to repair location.

Audit trail:
- reviewerId, reviewedAt, reviewApproved, reviewNotes are recorded.
- Inventory movement reversal uses idempotency keys and source metadata.

**Section sources**
- [wipReject.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)
- [quality.ts:251-272](file://backend/src/controller/quality/quality.ts#L251-L272)

### Inspection-Linked Repair Assignments
Purpose:
- When defects are identified during quality inspection, create repair assignments linked to inspection lines.
- Allow repair workers to submit attempts and QC to review them.

Key entities:
- RepairAssignment: tracks defect, repair division, assigned quantity, and status.
- RepairAttempt: tracks performed user, outcome, quantities, and review.

Lifecycle:
- ASSIGNED → IN_PROGRESS/SUBMITTED when attempts are made.
- SUBMITTED → COMPLETED when cumulative approved quantity meets assignment quantity.
- CANCELLED is supported but not triggered by the shown code paths.

Routing integration:
- On approval, if the defect origin division is the final routing stage, move repaired items to QC and create a new inspection.
- Otherwise, convert to the next stage’s output item and post inventory movements.

**Section sources**
- [quality-model.ts:199-466](file://backend/src/model/quality/quality.ts#L199-L466)
- [schema.prisma:1297-1367](file://backend/prisma/schema.prisma#L1297-L1367)
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)

### Production Routing Integration
Purpose:
- Define which items enter and leave each production stage.
- Enable routing-aware repair where repaired output can continue to the next stage rather than going directly to QC.

Behavior:
- WIP reject creation requires the item to be a final-stage output of an active routing.
- Repair attempt creation validates that the chosen output item is configured for the current repair stage and accepted by the next stage.
- If routing repair completes the full reject quantity, the reject becomes COMPLETED immediately.

Configuration endpoints:
- List routings.
- Replace active routing with validated stage definitions.

**Section sources**
- [wipReject.ts:86-250](file://backend/src/model/quality/wipReject.ts#L86-L250)
- [wipReject.ts:312-331](file://backend/src/model/quality/wipReject.ts#L312-L331)
- [wipReject.ts:520-527](file://backend/src/model/quality/wipReject.ts#L520-L527)
- [quality.ts:531-596](file://backend/src/controller/quality/quality.ts#L531-L596)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

### Approval Workflow and Permissions
Roles and permissions:
- QC users can manage reject options, reasons, create rejects, list rejects, and review repair attempts.
- Production or admin users with REPAIR_WORK permission can claim and submit repair attempts.
- Users with QUALITY_FINALIZE permission can review repair attempts.

Controller enforcement:
- Endpoint handlers check role and permission before delegating to models.
- Division scoping ensures users only operate on their own division unless they are admin.

**Section sources**
- [quality.ts:41-87](file://backend/src/controller/quality/quality.ts#L41-L87)
- [quality.ts:118-272](file://backend/src/controller/quality/quality.ts#L118-L272)
- [quality-routes.ts:18-42](file://backend/src/routes/quality.ts#L18-L42)

### Audit Trail
Every significant action records:
- User performing the action.
- Timestamps for creation, claim, completion, review.
- Notes for repair attempts and QC reviews.
- Inventory movements with:
  - Type (QC, REPAIR).
  - From/to locations.
  - Idempotency keys to prevent duplicate postings.
  - Source type and source ID linking back to reject or attempt.
  - Reason describing the business event.

This provides full traceability from rejection through repair and re-inspection.

**Section sources**
- [wipReject.ts:374-406](file://backend/src/model/quality/wipReject.ts#L374-L406)
- [wipReject.ts:559-658](file://backend/src/model/quality/wipReject.ts#L559-L658)
- [wipReject.ts:725-740](file://backend/src/model/quality/wipReject.ts#L725-L740)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

## Dependency Analysis
The following diagram shows how controllers, models, routes, and database schemas interact.

```mermaid
graph LR
Routes["Routes<br/>quality.ts"] --> Controller["Controller<br/>quality.ts"]
Controller --> WipRejectModel["Model<br/>wipReject.ts"]
Controller --> QualityModel["Model<br/>quality.ts"]
WipRejectModel --> Schema["Schema<br/>schema.prisma"]
QualityModel --> Schema
WipRejectModel --> Inventory["Inventory Movement"]
QualityModel --> Inventory
```

**Diagram sources**
- [quality-routes.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [wipReject.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [quality-model.ts:1-520](file://backend/src/model/quality/quality.ts#L1-L520)
- [schema.prisma:1-800](file://backend/prisma/schema.prisma#L1-L800)

**Section sources**
- [quality-routes.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [wipReject.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [quality-model.ts:1-520](file://backend/src/model/quality/quality.ts#L1-L520)
- [schema.prisma:1-800](file://backend/prisma/schema.prisma#L1-L800)

## Performance Considerations
- Use of database row locks (`FOR UPDATE`) prevents concurrent modifications to rejects, attempts, and assignments.
- Lot balancing queries aggregate inventory movements per lot and location; large datasets may benefit from indexed queries and careful filtering.
- Transactional operations ensure consistency across multiple writes (reject creation, lot updates, inventory movements).
- Pagination limits are enforced on list endpoints to avoid excessive data transfer.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and resolutions:
- Insufficient stock:
  - Cause: Requested quantity exceeds available balance at the relevant location.
  - Resolution: Verify lot sisa and inventory movements; ensure correct division location is used.
- Invalid routing output:
  - Cause: Output item does not match configured routing stage outputs or is not accepted by the next stage.
  - Resolution: Configure routing correctly and select a valid output item.
- Scope denied:
  - Cause: User attempted to operate on a reject or assignment not belonging to their division.
  - Resolution: Ensure the user’s division matches the target entity.
- Already reviewed:
  - Cause: Attempt was already reviewed or reject is not in WAITING_QC.
  - Resolution: Check attempt status and QC review timestamp.
- Not found:
  - Cause: Entity ID does not exist or is invalid.
  - Resolution: Verify IDs and request parameters.

Permission-related issues:
- Missing QUALITY_INSPECT: cannot access reject options, reasons, or create rejects.
- Missing REPAIR_WORK: cannot claim or submit repair attempts.
- Missing QUALITY_FINALIZE: cannot review repair attempts.

**Section sources**
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)
- [quality.ts:118-272](file://backend/src/controller/quality/quality.ts#L118-L272)

## Conclusion
The rejection and repair workflow provides a robust, auditable process for handling defective work-in-progress items. It integrates tightly with production routing to support both direct QC-to-repair flows and multi-stage routing repairs. The state machine ensures clear transitions, while inventory movements and user-audited records provide full traceability. Roles and permissions enforce proper segregation between QC and production repair activities.

[No sources needed since this section summarizes without analyzing specific files]