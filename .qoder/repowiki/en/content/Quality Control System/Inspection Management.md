# Inspection Management

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [app.ts](file://backend/src/app.ts)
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
This document explains the inspection management system implemented in the backend. The system centers on quality inspections, defect tracking, repair assignments, and WIP reject workflows. It integrates with production routing, WIP lots, inventory locations, and finished goods receipt flows.

The repository implements:
- Quality inspection creation, line updates, finalization, reopening, and listing.
- Defect recording with division-based origin and repair assignment.
- Repair attempt submission, QC review, and multi-attempt completion.
- WIP reject creation, claim, repair attempt, and QC review.
- Active production routing configuration used to validate inspection and repair flows.

The current implementation focuses on **final-stage quality inspection** tied to active production routing outputs. There is no separate incoming or in-process inspection model; instead, defects can be recorded at any stage through the defect model, while inspection lines are explicitly validated against the last routing stage.

## Project Structure
The inspection domain lives under the backend quality module:
- Data model: Prisma schema defines inspection, inspection line, defect, repair assignment, repair attempt, routing, and related WIP/inventory entities.
- Business logic: `src/model/quality` contains validation, transactional workflows, and integration with inventory and routing.
- API layer: `src/controller/quality/quality.ts` parses requests, enforces roles, and delegates to business logic.
- Routing administration: `src/model/quality/routing.ts` manages active routing versions and lookup helpers.
- Entry point: `src/app.ts` mounts the `/api/quality` router.

```mermaid
graph TB
Client["Client App"] --> Router["Express Router<br/>/api/quality"]
Router --> Controller["Quality Controller<br/>controller/quality/quality.ts"]
Controller --> Model["Quality Model<br/>model/quality/quality.ts"]
Controller --> RejectModel["WIP Reject Model<br/>model/quality/wipReject.ts"]
Controller --> RoutingModel["Routing Model<br/>model/quality/routing.ts"]
Model --> Schema["Prisma Schema<br/>prisma/schema.prisma"]
RejectModel --> Schema
RoutingModel --> Schema
```

**Diagram sources**
- [app.ts:37-86](file://backend/src/app.ts#L37-L86)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

**Section sources**
- [app.ts:37-86](file://backend/src/app.ts#L37-L86)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

## Core Components
The inspection system has these core components:

| Component | Responsibility | Key Fields / Behavior |
|---|---|---|
| `QualityInspection` | Header for a QC decision event | number, status (DRAFT, COMPLETED), inspectorId, reopenedFromId, reopenReason, notes, inspectedAt |
| `QualityInspectionLine` | Per-lot or per-target inspection result | inspectionId, pemakaianMaterialItemId, barangId, productVariantId, productionRoutingId, inspectedQuantity, passedQuantity, repairQuantity, rejectedQuantity |
| `QualityDefect` | Defect record linked to an inspection line | description, quantity, foundAtDivisionId, originDivisionId, repairDivisionId |
| `RepairAssignment` | Work order to fix a defect | inspectionLineId, defectId, repairDivisionId, quantity, status (ASSIGNED, IN_PROGRESS, SUBMITTED, COMPLETED, CANCELLED), assignedById, reviewedById |
| `RepairAttempt` | Attempted repair work | assignmentId, performedById, outcome, quantityAttempted, quantityRepaired, quantityRemaining, reviewedById, reviewApproved |
| `ProductionRouting` + `ProductionRoutingStage` | Active routing that validates final-stage inspection and repair flow | stages ordered by sequence, input/output items, divisiId |
| `PemakaianMaterialItem` | WIP lot balance used as inspection source | jumlahSisa, itemId, divisiId via PemakaianMaterial |
| `InventoryLocation` + `InventoryMovement` | Division/Warehouse location and audit trail for QC/repair movements | type DIVISION/WAREHOUSE, movement types QC/REPAIR |

Validation rules enforced by the model include:
- Inspected quantity must be positive.
- Passed + repair + rejected must equal inspected.
- Product variant is required when passed quantity is greater than zero.
- Defect quantities must be positive integers.
- Repair quantity must be supported by defect records where origin division equals repair division.
- Finalization requires active routing linkage and valid final-stage alignment.

**Section sources**
- [schema.prisma:1292-1694](file://backend/prisma/schema.prisma#L1292-L1694)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:556-625](file://backend/src/model/quality/quality.ts#L556-L625)
- [quality.ts:632-725](file://backend/src/model/quality/quality.ts#L632-L725)
- [quality.ts:727-800](file://backend/src/model/quality/quality.ts#L727-L800)

## Architecture Overview
The inspection workflow is request-driven rather than event-triggered. Production routing provides the structural context for what constitutes a valid final-stage output. Inspections are created by authorized users, updated while in DRAFT, finalized into COMPLETED, and optionally reopened to re-inspect previously rejected units.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Quality Controller"
participant Model as "Quality Model"
participant Routing as "Routing Model"
participant DB as "Database"
Client->>Controller : Create inspection with lines
Controller->>Controller : Parse and validate lines
Controller->>Model : createQualityInspection(lines, inspectorId)
Model->>Routing : getActiveRoutingForOutput(outputItemId)
Routing-->>Model : Active routing or null
Model->>DB : Validate lot, routing, variant, quantities
Model->>DB : Create inspection header and lines
Model-->>Controller : Inspection with lines
Controller-->>Client : 201 Created
```

**Diagram sources**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

## Detailed Component Analysis

### Inspection Lifecycle
The inspection lifecycle supports:
- Creation with multiple inspection lines.
- Updating inspection line outcomes while the inspection remains DRAFT.
- Finalizing an inspection after all validations pass.
- Reopening a completed inspection to re-inspect previously rejected lines.
- Listing inspections filtered by status.

```mermaid
flowchart TD
Start(["Create Inspection"]) --> ValidateLines["Validate lines:<br/>quantities, variant, defects"]
ValidateLines --> ResolveRouting["Resolve active routing for output item"]
ResolveRouting --> CheckFinalStage{"Is lot from final routing stage?"}
CheckFinalStage --> |No| ErrorRouting["ROUTING_INVALID"]
CheckFinalStage --> |Yes| CreateInspection["Create QualityInspection + lines"]
CreateInspection --> Draft["Status = DRAFT"]
Draft --> UpdateOutcome["Update line outcome"]
UpdateOutcome --> Finalize["Finalize inspection"]
Finalize --> Completed["Status = COMPLETED"]
Completed --> Reopen["Reopen rejected lines"]
Reopen --> NewInspection["Create new inspection referencing source"]
```

**Diagram sources**
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)

#### Creation
Creation validates:
- At least one line.
- Each line’s inspected, passed, repair, and rejected quantities.
- Variant requirement when passing units.
- Defect constraints.
- Lot existence and available quantity.
- Active routing linkage and final-stage alignment.

The controller parses request lines, enforces basic shape, and delegates to the model. The model performs database transactions and returns the created inspection with included relations.

**Section sources**
- [quality.ts:342-406](file://backend/src/controller/quality/quality.ts#L342-L406)
- [quality.ts:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-625](file://backend/src/model/quality/quality.ts#L556-L625)

#### Line Outcome Update
Updating an inspection line is allowed only when:
- The inspection status is DRAFT.
- The line exists under the given inspection.
- Quantities are non-negative and consistent.
- Defects satisfy origin/repair division rules.
- The lot belongs to the final routing stage.

The update deletes previous defects for the line and recreates them with the new values.

**Section sources**
- [quality.ts:450-479](file://backend/src/controller/quality/quality.ts#L450-L479)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)

#### Finalization
Finalization:
- Locks the inspection row.
- Validates each line’s outcome.
- Requires routing and variant linkage.
- Verifies the lot matches the active routing’s final stage.
- Ensures a QC division location exists.
- Returns the finalized inspection.

The current implementation does not automatically move inventory or change WIP status during finalization; it primarily validates and transitions the inspection state.

**Section sources**
- [quality.ts:727-800](file://backend/src/model/quality/quality.ts#L727-L800)
- [quality.ts:500-509](file://backend/src/controller/quality/quality.ts#L500-L509)

#### Reopening
Reopening creates a new inspection based on a completed inspection’s rejected lines:
- Source inspection must be COMPLETED.
- Reason must be at least five characters.
- Each reopened line references a source line with rejected quantity.
- Previous reopened quantities are subtracted so total reopened cannot exceed original rejected quantity.
- Variant and routing information are inherited from the source line.

**Section sources**
- [quality.ts:628-725](file://backend/src/model/quality/quality.ts#L628-L725)
- [quality.ts:511-525](file://backend/src/controller/quality/quality.ts#L511-L525)

### Inspector Assignment and Roles
Inspector assignment is implicit:
- The logged-in user becomes the inspector when creating or finalizing an inspection.
- Controllers require a valid user token.
- QC-specific endpoints check for admin or qc role.

There is no explicit inspector scheduling queue. Assignment is driven by who submits the inspection request.

**Section sources**
- [quality.ts:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:500-509](file://backend/src/controller/quality/quality.ts#L500-L509)
- [quality.ts:114-116](file://backend/src/controller/quality/quality.ts#L114-L116)

### Defects and Repair Assignments
Defects are attached to inspection lines and can specify:
- Where the defect was found.
- Origin division.
- Repair division.

Repair assignments link a defect to a repair division and track:
- Assigned by user.
- Status progression: ASSIGNED → IN_PROGRESS → SUBMITTED → COMPLETED/CANCELLED.
- Attempts with performed/reviewed metadata.

The model enforces:
- Repair attempts can only be submitted by the assigned division.
- Attempted quantity cannot exceed outstanding quantity.
- Review can only occur when the assignment is SUBMITTED.
- Approved repair may trigger inventory movement or a new final QC inspection depending on routing context.

```mermaid
classDiagram
class QualityInspection {
+number
+status
+inspectorId
+reopenedFromId
+reopenReason
+notes
}
class QualityInspectionLine {
+pemakaianMaterialItemId
+barangId
+productVariantId
+productionRoutingId
+inspectedQuantity
+passedQuantity
+repairQuantity
+rejectedQuantity
}
class QualityDefect {
+description
+quantity
+foundAtDivisionId
+originDivisionId
+repairDivisionId
}
class RepairAssignment {
+defectId
+repairDivisionId
+quantity
+status
+assignedById
}
class RepairAttempt {
+assignmentId
+performedById
+outcome
+quantityAttempted
+quantityRepaired
+reviewApproved
}
QualityInspection "1" --> "*" QualityInspectionLine
QualityInspectionLine "1" --> "*" QualityDefect
QualityDefect "1" --> "1" RepairAssignment
RepairAssignment "1" --> "*" RepairAttempt
```

**Diagram sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [quality.ts:158-277](file://backend/src/model/quality/quality.ts#L158-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

**Section sources**
- [schema.prisma:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)
- [quality.ts:158-277](file://backend/src/model/quality/quality.ts#L158-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

### WIP Reject Workflow
WIP rejects provide a parallel path for handling defective output:
- QC records a reject for a final-stage item.
- A repair division claims the reject.
- The division submits repair attempts.
- QC reviews the attempt and approves or rejects it.
- Inventory movements reflect QC and repair flows.

```mermaid
stateDiagram-v2
[*] --> OPEN
OPEN --> IN_PROGRESS : "claim"
IN_PROGRESS --> WAITING_QC : "submit repair attempt with repaired quantity"
WAITING_QC --> OPEN : "QC rejects attempt"
WAITING_QC --> COMPLETED : "QC approves and completes"
IN_PROGRESS --> OPEN : "submit failed attempt"
COMPLETED --> [*]
```

**Diagram sources**
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

**Section sources**
- [wipReject.ts:283-412](file://backend/src/model/quality/wipReject.ts#L283-L412)
- [wipReject.ts:414-468](file://backend/src/model/quality/wipReject.ts#L414-L468)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

### Production Routing Integration
Active routing is central to inspection validation:
- Inspections must reference an active routing whose final stage produces the lot’s item.
- The lot’s division must match the final stage’s division.
- Repair review may create a new final QC inspection if the approved repair reaches the final routing stage.
- Routing replacement creates a new version and deactivates the previous active routing.

```mermaid
flowchart TD
Input["Lot itemId"] --> FindRouting["Find active routing with output item"]
FindRouting --> LastStage["Get last routing stage"]
LastStage --> Match{"Final stage output matches lot item<br/>and division matches?"}
Match --> |No| Invalid["ROUTING_INVALID"]
Match --> |Yes| Valid["Valid final-stage inspection"]
```

**Diagram sources**
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [quality.ts:591-595](file://backend/src/model/quality/quality.ts#L591-L595)
- [quality.ts:786-800](file://backend/src/model/quality/quality.ts#L786-L800)

**Section sources**
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [routing.ts:76-169](file://backend/src/model/quality/routing.ts#L76-L169)
- [quality.ts:591-595](file://backend/src/model/quality/quality.ts#L591-L595)
- [quality.ts:786-800](file://backend/src/model/quality/quality.ts#L786-L800)

### WIP Tracking and Stage Progression
The inspection model links to WIP through `PemakaianMaterialItem`:
- Inspection lines consume or reference WIP lots.
- WIP lot balance (`jumlahSisa`) is validated before inspection creation.
- WIP reject workflow moves stock between division locations and QC location.
- Repair attempts may create new WIP lots representing repaired output.

However, there is no explicit inspection-status gate that blocks or allows a production stage transition in the inspected code. The primary blocking mechanism visible in the inspection domain is:
- Inspection lines can only be updated while the inspection is DRAFT.
- Only COMPLETED inspections can be reopened.
- Finalization validates routing and variant linkage but does not show automatic WIP status changes in the inspected functions.

If stage progression gating is required, it should be implemented around production stage transitions using the inspection state and WIP lot linkage.

**Section sources**
- [quality.ts:574-595](file://backend/src/model/quality/quality.ts#L574-L595)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [wipReject.ts:344-406](file://backend/src/model/quality/wipReject.ts#L344-L406)
- [wipReject.ts:579-641](file://backend/src/model/quality/wipReject.ts#L579-L641)

### Notification Mechanisms
The inspected quality controllers and models do not implement notification logic. Notifications are handled elsewhere in the application through dedicated routes and services. The inspection domain focuses on data integrity, routing validation, and repair workflows.

**Section sources**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)

## Dependency Analysis
The inspection system depends on:
- Prisma schema for entity definitions and relationships.
- Routing model for active routing resolution.
- Inventory model for division location creation and movement posting.
- User and Divisi master data for inspectors, divisions, and roles.
- WIP lots through `PemakaianMaterialItem`.

```mermaid
graph LR
QualityController["Quality Controller"] --> QualityModel["Quality Model"]
QualityModel --> RoutingModel["Routing Model"]
QualityModel --> InventoryModel["Inventory Model"]
QualityModel --> Prisma["Prisma Schema"]
WipRejectModel["WIP Reject Model"] --> Prisma
WipRejectModel --> InventoryModel
RoutingModel --> Prisma
```

**Diagram sources**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

**Section sources**
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

## Performance Considerations
- All major inspection operations use database transactions to ensure consistency across inspection headers, lines, defects, assignments, and attempts.
- Row-level locking is applied using raw SQL `FOR UPDATE` before critical reads and writes.
- Routing lookups filter by active routing and final-stage output to avoid scanning inactive configurations.
- List endpoints include pagination limits to prevent unbounded queries.
- Defect and assignment queries use indexed fields such as inspection line ID, division ID, and status.

Recommendations:
- Keep inspection line payloads small and batch updates where possible.
- Avoid repeatedly reopening large numbers of rejected lines without aggregation.
- Monitor routing replacement frequency since it affects active routing resolution.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Creating inspection fails with routing error | Lot does not belong to active routing final stage or division mismatch | Verify active routing includes the lot’s item as final output and matches the lot’s division |
| Cannot update inspection line | Inspection is not DRAFT or lot/routing validation fails | Ensure inspection status is DRAFT and line’s lot aligns with final routing stage |
| Finalization fails because QC location missing | QC division inventory location not configured | Create QC division location before finalizing |
| Reopening inspection fails | Source inspection not COMPLETED or exceeded remaining rejected quantity | Confirm source inspection status and reopened quantity limits |
| Repair attempt rejected | Wrong division scope, insufficient stock, or invalid status | Use the assigned division, verify lot balances, and claim the reject first |
| QC review fails | Attempt already reviewed or reject not waiting QC | Ensure attempt status is SUBMITTED and reject status is WAITING_QC |

**Section sources**
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [quality.ts:556-625](file://backend/src/model/quality/quality.ts#L556-L625)
- [quality.ts:632-725](file://backend/src/model/quality/quality.ts#L632-L725)
- [quality.ts:727-800](file://backend/src/model/quality/quality.ts#L727-L800)
- [wipReject.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

## Conclusion
The inspection management system provides a robust foundation for final-stage quality inspection, defect tracking, and repair workflows integrated with production routing and WIP lots. Its strengths include strong validation, transactional safety, and clear separation between inspection, repair, and routing concerns.

Limitations visible in the current codebase include:
- No explicit incoming or in-process inspection model; inspection lines are validated against final routing stages.
- No built-in inspector scheduling queue; inspector assignment is request-driven.
- No automatic WIP status blocking based on inspection state in the inspected functions.
- No notification logic inside the quality domain.

Future enhancements could add:
- Explicit inspection types for incoming, in-process, and final inspection.
- Scheduling and assignment queues for inspectors.
- Stage progression gates that block WIP movement until required inspections are completed.
- Notification triggers for pending inspections, rejected repairs, and reopened inspections.

[No sources needed since this section summarizes without analyzing specific files]