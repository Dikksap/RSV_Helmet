# Quality Control System

<cite>
**Referenced Files in This Document**
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [quality controller](file://backend/src/controller/quality/quality.ts)
- [Prisma schema](file://backend/prisma/schema.prisma)
- [application router](file://backend/src/app.ts)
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
This document explains the quality control system implemented in the backend. It covers the complete inspection workflow from incoming production lots through final inspection, defect recording, repair routing, rejection processing, and finished goods release. It also documents how production routing defines quality checkpoints, how rejections are tracked and repaired, and how statistical data is captured for continuous improvement.

The system supports:
- Final-stage inspection with pass, repair, and reject outcomes.
- Defect categorization by description and division ownership.
- Repair assignments and repair attempts with approval workflows.
- WIP rejection with stock movement, repair loops, and QC review.
- Production routing validation to ensure inspections only apply to valid final-stage outputs.
- Reopening completed inspections for rework or corrective action.

## Project Structure
The quality control functionality is organized into three main layers:
- Controller layer: HTTP request handling, input parsing, authorization checks, and error mapping.
- Model layer: Business logic for inspections, defects, repairs, WIP rejections, and routing.
- Data layer: Prisma schema defining entities such as inspections, lines, defects, assignments, attempts, WIP rejects, and routing.

```mermaid
graph TB
Client["Client App"] --> Router["Express Router<br/>/api/quality"]
Router --> Controller["Quality Controller"]
Controller --> InspectionModel["Inspection & Repair Model"]
Controller --> RejectModel["WIP Reject Model"]
Controller --> RoutingModel["Routing Model"]
InspectionModel --> Schema["Prisma Schema"]
RejectModel --> Schema
RoutingModel --> Schema
```

**Diagram sources**
- [application router:37-86](file://backend/src/app.ts#L37-L86)
- [quality controller:1-33](file://backend/src/controller/quality/quality.ts#L1-L33)
- [quality model:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wip reject model:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [routing model:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

**Section sources**
- [application router:37-86](file://backend/src/app.ts#L37-L86)
- [quality controller:1-33](file://backend/src/controller/quality/quality.ts#L1-L33)

## Core Components
The core components are:
- Quality inspection model: creates, updates, finalizes, and reopens inspections; manages repair assignments and repair attempt reviews.
- WIP reject model: manages reject reasons, WIP rejections, claim flows, repair attempts, and QC review of repaired items.
- Routing model: lists active routings, finds routing by output item, and replaces active routing versions.
- Quality controller: exposes endpoints for inspection management, reject management, repair assignment management, and routing administration.

Key responsibilities:
- Inspections validate that inspected quantities equal pass + repair + reject, enforce variant requirements, and link to production routing.
- Defects capture description, quantity, found-at division, origin division, and repair division.
- Repair assignments track status transitions and attempt history.
- WIP rejections move stock to repair locations, support staged routing repair, and require QC approval before completion.
- Routing ensures inspections and repairs operate on valid final-stage outputs.

**Section sources**
- [quality model:13-144](file://backend/src/model/quality/quality.ts#L13-L144)
- [quality model:146-206](file://backend/src/model/quality/quality.ts#L146-L206)
- [wip reject model:86-250](file://backend/src/model/quality/wipReject.ts#L86-L250)
- [routing model:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [routing model:52-169](file://backend/src/model/quality/routing.ts#L52-L169)

## Architecture Overview
The quality control system integrates with production routing and inventory movements. Inspections are tied to final-stage outputs defined by active routings. Defects can trigger repair assignments or WIP rejections. Repairs may be routed through production stages or sent directly to QC for final review. Completed inspections can be reopened to create new inspection records linked to the original reject line.

```mermaid
sequenceDiagram
participant QC as "QC User"
participant API as "Quality Controller"
participant Model as "Quality/WIP Reject/Routing Models"
participant DB as "Database"
QC->>API : Create inspection with lines
API->>Model : Validate lines and routing
Model->>DB : Create inspection and lines
QC->>API : Record defects per line
Model->>DB : Create defects and optional assignments
QC->>API : Finalize inspection
Model->>DB : Move passed items to QC location
QC->>API : Create WIP reject for rejected items
Model->>DB : Move rejected items to repair location
Repair->>API : Claim and record repair attempt
Model->>DB : Update reject status and inventory
QC->>API : Review repair attempt
Model->>DB : Approve/reject repair and update status
```

**Diagram sources**
- [quality controller:482-525](file://backend/src/controller/quality/quality.ts#L482-L525)
- [quality model:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality model:727-800](file://backend/src/model/quality/quality.ts#L727-L800)
- [wip reject model:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wip reject model:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

## Detailed Component Analysis

### Inspection Workflow
The inspection workflow handles creation, outcome recording, finalization, and reopening.

- Creation:
  - Requires at least one inspection line.
  - Each line validates inspected, passed, repair, and rejected quantities.
  - Passed results require a product variant.
  - The lot must belong to the final stage of an active routing.
  - Defects can be recorded with division ownership.

- Outcome update:
  - Only allowed when the inspection is in draft.
  - Validates defect assignment rules: repair quantity must match defects where origin division equals repair division.
  - Links the line to the active routing and final-stage output.

- Finalization:
  - Moves passed quantities to the QC inventory location.
  - Enforces routing and variant linkage.
  - Prevents modification after completion.

- Reopening:
  - Allows reopening completed inspections for previously rejected lines.
  - Tracks reopen reason and links new lines to source lines.
  - Ensures total reopened quantity does not exceed remaining reject quantity.

```mermaid
flowchart TD
Start(["Create Inspection"]) --> ValidateLines["Validate Quantities and Variants"]
ValidateLines --> CheckRouting["Check Active Routing Final Stage"]
CheckRouting --> CreateRecord["Create Inspection and Lines"]
CreateRecord --> RecordDefects["Record Defects and Assignments"]
RecordDefects --> UpdateOutcome["Update Draft Outcome"]
UpdateOutcome --> Finalize["Finalize Inspection"]
Finalize --> MovePassed["Move Passed Items to QC Location"]
MovePassed --> End(["Completed"])
Finalize --> Reopen["Reopen for Rework"]
Reopen --> NewInspection["Create Linked Inspection"]
```

**Diagram sources**
- [quality model:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality model:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [quality model:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality model:632-725](file://backend/src/model/quality/quality.ts#L632-L725)
- [quality model:727-800](file://backend/src/model/quality/quality.ts#L727-L800)

**Section sources**
- [quality model:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality model:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [quality model:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality model:632-725](file://backend/src/model/quality/quality.ts#L632-L725)
- [quality model:727-800](file://backend/src/model/quality/quality.ts#L727-L800)

### Defect Management and Corrective Action Tracking
Defects are attached to inspection lines and include:
- Description and quantity.
- Found-at division: where the defect was discovered.
- Origin division: responsible production division.
- Repair division: division assigned to perform repair.

Corrective actions are tracked via:
- Repair assignments linked to defects and inspection lines.
- Repair attempts with performed-by, reviewed-by, approved status, and notes.
- Status transitions: ASSIGNED, IN_PROGRESS, SUBMITTED, COMPLETED, CANCELLED.

Validation ensures:
- Repair quantity matches defects where origin division equals repair division.
- Attempted and repaired quantities are valid integers.
- Only the assigned division can submit attempts.
- Review requires the defect’s origin division to match the repair division.

```mermaid
classDiagram
class QualityInspectionLine {
+id
+inspectionId
+pemakaianMaterialItemId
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
QualityInspectionLine "1" --> "many" QualityDefect : "has"
QualityDefect "1" --> "many" RepairAssignment : "creates"
RepairAssignment "1" --> "many" RepairAttempt : "tracks"
```

**Diagram sources**
- [Prisma schema:1582-1616](file://backend/prisma/schema.prisma#L1582-L1616)
- [Prisma schema:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)

**Section sources**
- [quality model:13-37](file://backend/src/model/quality/quality.ts#L13-L37)
- [quality model:158-206](file://backend/src/model/quality/quality.ts#L158-L206)
- [quality model:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality model:279-466](file://backend/src/model/quality/quality.ts#L279-L466)
- [Prisma schema:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)

### Rejection Processing Workflow
WIP rejection supports two repair paths:
- Simple repair loop: repair at the production division, then send to QC for review.
- Staged routing repair: repair through configured routing stages, producing intermediate items that continue to the next stage or final QC.

Key steps:
- Create reject:
  - Validates item is a final-stage output of an active routing.
  - Validates reject reason and repair division.
  - Allocates WIP lots and moves stock to the repair division location.

- Claim and repair:
  - Worker claims the reject within their division scope.
  - Records attempted and repaired quantities.
  - If routed repair produces output, consumes input lots and creates output lots for the next stage.
  - If non-routed repair, moves repaired items to QC location and sets status to waiting QC.

- QC review:
  - Approves or rejects the repair attempt.
  - On rejection, moves items back to repair division.
  - On approval, marks reject completed if total accepted quantity meets the reject quantity.

```mermaid
flowchart TD
Start(["Create WIP Reject"]) --> ValidateItem["Validate Final-Stage Output and Reason"]
ValidateItem --> AllocateLots["Allocate WIP Lots"]
AllocateLots --> MoveToRepair["Move Stock to Repair Division"]
MoveToRepair --> Claim["Claim by Repair Worker"]
Claim --> RecordAttempt["Record Attempted and Repaired Quantities"]
RecordAttempt --> IsRouted{"Routed Repair?"}
IsRouted --> |Yes| ProduceOutput["Produce Next-Stage Output Lot"]
ProduceOutput --> ContinueRouting["Continue to Next Stage or QC"]
IsRouted --> |No| SendToQC["Move Repaired Items to QC"]
SendToQC --> WaitingQC["Status WAITING_QC"]
WaitingQC --> QCCheck["QC Review"]
QCCheck --> Approved{"Approved?"}
Approved --> |Yes| CompleteReject["Mark Reject Completed"]
Approved --> |No| ReturnToRepair["Return to Repair Division"]
ReturnToRepair --> Claim
ContinueRouting --> CompleteReject
```

**Diagram sources**
- [wip reject model:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wip reject model:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wip reject model:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wip reject model:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

**Section sources**
- [wip reject model:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wip reject model:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wip reject model:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wip reject model:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

### Integration with Production Routing
Production routing defines the sequence of production stages, input/output items, and division ownership. Quality control uses routing to:
- Ensure inspections only accept final-stage outputs.
- Link inspection lines to the active routing version.
- Determine whether repair should produce intermediate items or go directly to QC.
- Validate that repair divisions exist in the routing for defect origin.

Routing administration allows replacing the active routing with a new version while preserving historical references.

```mermaid
graph LR
Routing["Active Production Routing"] --> FinalStage["Final Stage Output Items"]
FinalStage --> Inspection["Final Inspection Allowed"]
Routing --> RepairStages["Repair Stages"]
RepairStages --> IntermediateItems["Intermediate Output Items"]
IntermediateItems --> NextStage["Next Routing Stage"]
```

**Diagram sources**
- [routing model:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [routing model:76-169](file://backend/src/model/quality/routing.ts#L76-L169)
- [quality model:591-595](file://backend/src/model/quality/quality.ts#L591-L595)
- [wip reject model:312-331](file://backend/src/model/quality/wipReject.ts#L312-L331)

**Section sources**
- [routing model:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [routing model:76-169](file://backend/src/model/quality/routing.ts#L76-L169)
- [quality model:591-595](file://backend/src/model/quality/quality.ts#L591-L595)
- [wip reject model:312-331](file://backend/src/model/quality/wipReject.ts#L312-L331)

### Concrete Operational Examples
Below are practical examples describing how users interact with the system. These are process descriptions rather than code snippets.

- Conducting an inspection:
  - Open a new inspection and select one or more WIP lots from the final production stage.
  - Enter inspected quantity, then split it into passed, repair, and rejected quantities.
  - For passed units, select the product variant.
  - Record defects for any units requiring repair or rejection, specifying found-at, origin, and repair divisions.
  - Save the inspection as draft, then finalize to move passed units to QC inventory.

- Recording defects:
  - Add a defect row with a clear description and quantity.
  - Set origin division to the production area responsible for the defect.
  - Set repair division to the area performing the correction.
  - The system enforces that repair quantity matches defects where origin and repair divisions are identical.

- Managing rejections:
  - Select a final-stage item, reject reason, repair division, and quantity.
  - The system allocates available WIP lots and moves them to the repair division.
  - A worker claims the reject, records attempted and repaired quantities, and either continues routing or sends items to QC.

- Approving repaired items:
  - QC reviews repair attempts and approves or rejects them.
  - Approval moves repaired items forward (to next routing stage or final QC).
  - Rejection returns items to the repair division for further work.
  - Once total accepted quantity meets the reject quantity, the reject is marked completed.

**Section sources**
- [quality controller:482-525](file://backend/src/controller/quality/quality.ts#L482-L525)
- [quality model:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [wip reject model:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wip reject model:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wip reject model:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

## Dependency Analysis
The quality control system depends on:
- Inventory model for ensuring division locations and posting inventory movements.
- Production routing for validating final-stage outputs and repair flow.
- User and division master data for role-based access and assignment scoping.
- Prisma schema for relational integrity between inspections, defects, assignments, attempts, WIP rejects, and routing.

```mermaid
graph TB
QCController["Quality Controller"] --> Inventory["Inventory Model"]
QCController --> Routing["Routing Model"]
QCController --> Schema["Prisma Schema"]
InspectionModel["Inspection Model"] --> Inventory
InspectionModel --> Routing
RejectModel["WIP Reject Model"] --> Inventory
RejectModel --> Routing
```

**Diagram sources**
- [quality controller:1-33](file://backend/src/controller/quality/quality.ts#L1-L33)
- [quality model:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wip reject model:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [routing model:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

**Section sources**
- [quality controller:1-33](file://backend/src/controller/quality/quality.ts#L1-L33)
- [quality model:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wip reject model:1-7](file://backend/src/model/quality/wipReject.ts#L1-L7)
- [routing model:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

## Performance Considerations
- Transactional operations:
  - Inspections, defects, assignments, attempts, WIP rejections, and inventory movements are wrapped in database transactions to maintain consistency.
  - Row-level locking is used for critical records during concurrent updates.

- Batch processing:
  - Multiple inspection lines are processed in parallel within a transaction.
  - WIP reject allocation iterates candidate lots and computes balances efficiently.

- Query optimization:
  - Includes are scoped to reduce payload size.
  - Indexes exist on frequently filtered fields such as status, division, and timestamps.

- Idempotency:
  - Inventory movements use idempotency keys to prevent duplicate postings during retries.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid inspection quantities:
  - Ensure inspected quantity equals the sum of passed, repair, and rejected quantities.
  - Passed units require a product variant.

- Routing mismatch:
  - Inspections must target final-stage outputs of an active routing.
  - Verify the active routing includes the item as a final output.

- Defect assignment errors:
  - Repair quantity must match defects where origin division equals repair division.
  - Ensure defect rows have consistent division ownership.

- WIP reject stock shortage:
  - Confirm sufficient balance at the production division location.
  - Check that WIP lots are allocated and not already consumed.

- Repair scope denial:
  - Workers can only claim and repair rejects assigned to their division.
  - Admins can override division context but must specify a valid division.

- QC review conflicts:
  - Attempts can only be reviewed once.
  - Reject status must be waiting QC for review.

Error codes and messages are mapped to HTTP status codes by the controller:
- Not found: 404
- Scope denied: 403
- Conflict or invalid state: 409
- Input validation errors: 400
- Unexpected server errors: 500

**Section sources**
- [quality controller:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)
- [quality model:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [wip reject model:283-340](file://backend/src/model/quality/wipReject.ts#L283-L340)
- [wip reject model:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wip reject model:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

## Conclusion
The quality control system provides a robust framework for inspecting final-stage production outputs, recording defects, managing repair workflows, and processing WIP rejections. It integrates tightly with production routing to enforce quality checkpoints and ensure that only valid items proceed through the pipeline. Statistical data is captured through inspection lines, defects, repair assignments, and WIP reject attempts, enabling trend analysis and continuous improvement. The transactional design, validation rules, and idempotent inventory movements help maintain data integrity across complex repair and re-inspection loops.

[No sources needed since this section summarizes without analyzing specific files]