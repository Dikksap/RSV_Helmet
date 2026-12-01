# Repair Workflow Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [20261025090000_add_repair_review_and_inspection_link/migration.sql](file://backend/prisma/migrations/20261025090000_add_repair_review_and_inspection_link/migration.sql)
- [quality.ts (model)](file://backend/src/model/quality/quality.ts)
- [quality.ts (controller)](file://backend/src/controller/quality/quality.ts)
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
This document explains the repair workflow data model centered on two core entities: `RepairAssignment` and `RepairAttempt`. It describes how repair tasks are assigned to divisions or users, how repair execution is recorded with quantities and outcomes, and how repair progress is tracked through assignment status and attempt review. It also shows how these models integrate with quality inspection, production routing, WIP inventory, and finished goods inspection flows.

## Project Structure
The repair workflow is defined at the database schema layer and implemented through backend model and controller logic:

- Data model and relationships: Prisma schema.
- Database evolution: migration files that create and evolve the repair tables.
- Business logic: model functions for listing assignments, creating attempts, and reviewing attempts.
- API surface: controller handlers that validate input, enforce permissions, and call model functions.

```mermaid
graph TB
Schema["Prisma Schema<br/>RepairAssignment, RepairAttempt"]
MigrationCreate["Migration Create Tables<br/>RepairAssignment, RepairAttempt"]
MigrationReview["Migration Add Review & Link<br/>QualityInspectionLine.repairAttemptId"]
Model["Model Layer<br/>listRepairAssignments,<br/>createRepairAttempt,<br/>reviewRepairAttempt"]
Controller["Controller Layer<br/>listRepairAssignmentsHandler,<br/>createRepairAttemptHandler,<br/>reviewRepairAttemptHandler"]
Schema --> MigrationCreate
Schema --> MigrationReview
Controller --> Model
Model --> Schema
```

**Diagram sources**
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:121-161](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L121-L161)
- [20261025090000_add_repair_review_and_inspection_link/migration.sql:1-20](file://backend/prisma/migrations/20261025090000_add_repair_review_and_inspection_link/migration.sql#L1-L20)
- [quality.ts (model):199-389](file://backend/src/model/quality/quality.ts#L199-L389)
- [quality.ts (controller):274-340](file://backend/src/controller/quality/quality.ts#L274-L340)

**Section sources**
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:121-161](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L121-L161)
- [20261025090000_add_repair_review_and_inspection_link/migration.sql:1-20](file://backend/prisma/migrations/20261025090000_add_repair_review_and_inspection_link/migration.sql#L1-L20)
- [quality.ts (model):199-389](file://backend/src/model/quality/quality.ts#L199-L389)
- [quality.ts (controller):274-340](file://backend/src/controller/quality/quality.ts#L274-L340)

## Core Components
This section documents the two primary repair workflow models and their supporting enums.

### RepairAssignment
Purpose:
- Represents a repair task created from a quality defect.
- Assigns repair work to a specific division.
- Tracks who assigned it, when, and whether it has been reviewed.
- Holds the total quantity to be repaired and its lifecycle status.

Key attributes:
- Identifier and foreign keys:
  - `id`: unique identifier.
  - `inspectionLineId`: links to the quality inspection line where the defect was found.
  - `defectId`: links to the specific defect record.
  - `repairDivisionId`: target division responsible for repair.
- Quantities and status:
  - `quantity`: total quantity to be repaired.
  - `status`: lifecycle state such as ASSIGNED, IN_PROGRESS, SUBMITTED, COMPLETED, CANCELLED.
- Audit and review:
  - `assignedById`, `assignedAt`: assignment originator and timestamp.
  - `completedAt`: optional completion timestamp.
  - `reviewedById`, `reviewedAt`, `reviewNotes`: optional reviewer identity, time, and notes.

Relationships:
- One-to-many with `RepairAttempt`: an assignment can have multiple repair attempts.
- Belongs to `QualityInspectionLine` and `QualityDefect`.
- Belongs to `Divisi` as the repair destination.
- Links to `User` as both assigner and optional reviewer.

Indexes:
- Optimized queries by repair division and status, inspection line, defect, assigner, and reviewer.

**Section sources**
- [schema.prisma:1640-1668](file://backend/prisma/schema.prisma#L1640-L1668)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:121-143](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L121-L143)

### RepairAttempt
Purpose:
- Records each repair execution against a repair assignment.
- Captures performed quantities, outcome, and optional review approval.
- Optionally links back to the original inspection line for traceability.

Key attributes:
- Identifier and foreign keys:
  - `id`: unique identifier.
  - `assignmentId`: parent repair assignment.
  - `performedById`: user who performed the repair.
- Execution details:
  - `outcome`: REPAIRED, PARTIAL, or FAILED.
  - `quantityAttempted`: quantity attempted to repair.
  - `quantityRepaired`: quantity successfully repaired.
  - `quantityRemaining`: remaining quantity after this attempt.
  - `notes`: free-text explanation.
  - `performedAt`: timestamp of execution.
- Review fields:
  - `reviewedById`, `reviewedAt`, `reviewApproved`, `reviewNotes`: optional QC review metadata.
- Optional link:
  - `inspectionLine`: optional direct link to the inspection line for traceability.

Relationships:
- Many-to-one with `RepairAssignment`.
- Links to `User` as performer and optional reviewer.
- Optional one-to-one link to `QualityInspectionLine` via `repairAttemptId`.

Indexes:
- Optimized queries by assignment and performance time, performer, and reviewer.

**Section sources**
- [schema.prisma:1670-1694](file://backend/prisma/schema.prisma#L1670-L1694)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:146-161](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L146-L161)
- [20261025090000_add_repair_review_and_inspection_link/migration.sql:1-20](file://backend/prisma/migrations/20261025090000_add_repair_review_and_inspection_link/migration.sql#L1-L20)

### Supporting Enums
- `RepairAssignmentStatus`: ASSIGNED, IN_PROGRESS, SUBMITTED, COMPLETED, CANCELLED.
- `RepairAttemptOutcome`: REPAIRED, PARTIAL, FAILED.

These enums define the allowed states for assignments and outcomes for attempts.

**Section sources**
- [schema.prisma:1297-1303](file://backend/prisma/schema.prisma#L1297-L1303)
- [schema.prisma:1363-1367](file://backend/prisma/schema.prisma#L1363-L1367)

## Architecture Overview
The repair workflow integrates quality inspection, defect tracking, repair assignments, repair attempts, production routing, and inventory movements.

```mermaid
classDiagram
class QualityInspectionLine {
+id
+inspectionId
+pemakaianMaterialItemId
+barangId
+productionRoutingId
+productVariantId
+inspectedQuantity
+passedQuantity
+repairQuantity
+rejectedQuantity
+repairAttemptId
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
class Divisi {
+id
+nama
}
class User {
+id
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
+inspectionLine
}
class ProductionRouting {
+id
+version
+isActive
}
class PemakaianMaterialItem {
+id
+itemId
}
QualityInspectionLine "1" --> "*" QualityDefect : "has defects"
QualityInspectionLine "1" --> "0..1" RepairAttempt : "optional link"
RepairAssignment "1" --> "*" RepairAttempt : "has attempts"
RepairAssignment --> QualityInspectionLine : "links to"
RepairAssignment --> QualityDefect : "links to"
RepairAssignment --> Divisi : "repair division"
RepairAssignment --> User : "assignedBy / reviewedBy"
RepairAttempt --> User : "performedBy / reviewedBy"
RepairAttempt --> QualityInspectionLine : "optional traceability"
QualityInspectionLine --> PemakaianMaterialItem : "WIP lot"
QualityInspectionLine --> ProductionRouting : "routing context"
```

**Diagram sources**
- [schema.prisma:1582-1694](file://backend/prisma/schema.prisma#L1582-L1694)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

## Detailed Component Analysis

### Repair Assignment Lifecycle
A repair assignment starts when a defect is identified during quality inspection. The system creates a `RepairAssignment` tied to the inspection line and defect, assigns it to a repair division, and tracks the total quantity to repair.

Lifecycle states:
- ASSIGNED: initial state when created.
- IN_PROGRESS: work started by the assigned division.
- SUBMITTED: attempt(s) submitted for review.
- COMPLETED: all required repair quantity approved.
- CANCELLED: assignment canceled before completion.

Progress tracking:
- The assignment’s `status` reflects overall progress.
- Attempt records accumulate approved repair quantities.
- When all required quantity is approved, the assignment can move toward COMPLETED.

Example workflow:
1. Quality inspection identifies a defect and creates a defect record linked to an inspection line.
2. A repair assignment is created for the defect, targeting a repair division.
3. Division workers perform repairs and submit attempts.
4. QC reviews attempts; approved quantities contribute to completing the assignment.
5. Final routing logic may trigger additional QC or inventory movement depending on routing stage.

**Section sources**
- [schema.prisma:1640-1668](file://backend/prisma/schema.prisma#L1640-L1668)
- [quality.ts (model):199-276](file://backend/src/model/quality/quality.ts#L199-L276)

### Repair Attempt Recording Pattern
Each repair attempt captures what was attempted, what was repaired, and the resulting outcome.

Recording pattern:
- Input validation ensures integer-safe quantities and logical constraints (attempted must be positive; repaired cannot exceed attempted).
- Transactional processing locks the assignment row to prevent concurrent updates.
- Outstanding quantity is calculated from previously approved attempts.
- Outcome is derived automatically:
  - REPAIRED if all attempted quantity is repaired.
  - PARTIAL if some but not all is repaired.
  - FAILED if none is repaired.
- After creating the attempt, the assignment status moves to SUBMITTED for review.

```mermaid
flowchart TD
Start(["Create Repair Attempt"]) --> Validate["Validate inputs:<br/>attempted > 0, repaired >= 0, repaired <= attempted"]
Validate --> Valid{"Valid?"}
Valid --> |No| Error["Return INPUT_INVALID error"]
Valid --> |Yes| Lock["Lock assignment row"]
Lock --> Load["Load assignment with existing attempts"]
Load --> CheckScope["Check division scope"]
CheckScope --> CheckStatus{"Assignment ready for attempt?"}
CheckStatus --> |No| StatusError["Return REPAIR_NOT_READY error"]
CheckStatus --> |Yes| CalcOutstanding["Calculate outstanding quantity"]
CalcOutstanding --> CheckExceeded{"Attempt exceeds outstanding?"}
CheckExceeded --> |Yes| ExceededError["Return REPAIR_QUANTITY_EXCEEDED error"]
CheckExceeded --> |Yes| ComputeOutcome["Compute outcome:<br/>REPAIRED/PARTIAL/FAILED"]
ComputeOutcome --> CreateAttempt["Create RepairAttempt"]
CreateAttempt --> UpdateAssignment["Update assignment status to SUBMITTED"]
UpdateAssignment --> ReturnUpdated["Return updated assignment"]
```

**Diagram sources**
- [quality.ts (model):208-276](file://backend/src/model/quality/quality.ts#L208-L276)

**Section sources**
- [quality.ts (model):208-276](file://backend/src/model/quality/quality.ts#L208-L276)

### Repair Attempt Review and Output Item Associations
Reviewing a repair attempt validates ownership and routing context, then performs business actions based on approval.

Review flow:
- Lock both assignment and attempt rows.
- Verify the attempt belongs to the assignment and is pending review.
- Ensure the inspection line has a WIP lot and that the defect’s origin division matches the repair division.
- If approved and repaired quantity is greater than zero:
  - For final routing stage: move repaired quantity to QC location and create a new quality inspection for re-inspection.
  - For intermediate stages: create a new WIP item (rework) using the routing’s output item mapping, linking the attempt to the new WIP record.
- Record review metadata on the attempt.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Controller.reviewRepairAttemptHandler"
participant Model as "Model.reviewRepairAttempt"
participant DB as "Database"
Client->>Controller : POST review attempt
Controller->>Model : reviewRepairAttempt(assignmentId, attemptId, approved, notes, userId)
Model->>DB : Lock assignment and attempt rows
Model->>DB : Load attempt with assignment, inspection line, defects, attempts
Model->>Model : Validate ownership, status, lot, routing
alt Approved and repaired quantity > 0
Model->>DB : Determine routing stage
alt Final stage
Model->>DB : Move inventory to QC
Model->>DB : Create new QualityInspection for re-inspection
else Intermediate stage
Model->>DB : Create rework WIP using routing output item
end
Model->>DB : Mark attempt reviewed with approval and notes
else Not approved or invalid
Model->>DB : Reject attempt with notes
end
Model-->>Controller : Updated attempt and assignment
Controller-->>Client : JSON response
```

**Diagram sources**
- [quality.ts (controller):320-340](file://backend/src/controller/quality/quality.ts#L320-L340)
- [quality.ts (model):279-389](file://backend/src/model/quality/quality.ts#L279-L389)

**Section sources**
- [quality.ts (controller):320-340](file://backend/src/controller/quality/quality.ts#L320-L340)
- [quality.ts (model):279-389](file://backend/src/model/quality/quality.ts#L279-L389)

### Relationship Between Repair Assignments and Attempts
- One `RepairAssignment` can have many `RepairAttempt` records.
- Each attempt contributes to the assignment’s progress only if approved.
- The assignment’s `status` transitions to SUBMITTED upon attempt submission.
- The optional `inspectionLine` link on `RepairAttempt` provides direct traceability back to the original inspection context.

```mermaid
erDiagram
REPAIR_ASSIGNMENT {
int id PK
int inspection_line_id FK
int defect_id FK
int repair_division_id FK
decimal quantity
enum status
int assigned_by_id FK
datetime assigned_at
datetime completed_at
int reviewed_by_id FK
datetime reviewed_at
text review_notes
}
REPAIR_ATTEMPT {
int id PK
int assignment_id FK
int performed_by_id FK
enum outcome
decimal quantity_attempted
decimal quantity_repaired
decimal quantity_remaining
text notes
datetime performed_at
int reviewed_by_id FK
datetime reviewed_at
boolean review_approved
text review_notes
int inspection_line_id FK
}
REPAIR_ASSIGNMENT ||--o{ REPAIR_ATTEMPT : "has many attempts"
```

**Diagram sources**
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)

**Section sources**
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)

## Dependency Analysis
Repair workflows depend on several related models and services:

- Quality Inspection:
  - `QualityInspectionLine` holds inspection results and optionally links to a `RepairAttempt`.
  - `QualityDefect` defines defect details and division roles (found, origin, repair).
- Production Routing:
  - `ProductionRouting` and `ProductionRoutingStage` determine where repaired items should go next.
- Inventory Management:
  - `PemakaianMaterialItem` represents WIP lots.
  - `InventoryMovement` records stock changes triggered by repair approvals.
- Users and Divisions:
  - `User` and `Divisi` provide actor and organizational context.

```mermaid
graph LR
QA["QualityInspectionLine"] --> Defect["QualityDefect"]
QA --> Attempt["RepairAttempt"]
Assignment["RepairAssignment"] --> QA
Assignment --> Defect
Assignment --> Division["Divisi"]
Attempt --> User["User"]
Attempt --> QA
Routing["ProductionRouting"] --> Stage["ProductionRoutingStage"]
WIP["PemakaianMaterialItem"] --> Movement["InventoryMovement"]
Attempt --> Movement
```

**Diagram sources**
- [schema.prisma:1582-1694](file://backend/prisma/schema.prisma#L1582-L1694)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

**Section sources**
- [schema.prisma:1582-1694](file://backend/prisma/schema.prisma#L1582-L1694)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

## Performance Considerations
- Indexes:
  - Repair assignment indexes optimize queries by division/status, inspection line, defect, assigner, and reviewer.
  - Repair attempt indexes optimize queries by assignment/time, performer, and reviewer.
- Transactions:
  - Creation and review operations use transactions with explicit row locking (`FOR UPDATE`) to prevent race conditions.
- Query limits:
  - Listing repair assignments caps results to avoid large payloads.

Recommendations:
- Keep attempt submissions atomic and validated early.
- Use division-scoped filters to reduce query size.
- Monitor transaction contention on high-volume repair workflows.

**Section sources**
- [schema.prisma:1663-1667](file://backend/prisma/schema.prisma#L1663-L1667)
- [schema.prisma:1691-1693](file://backend/prisma/schema.prisma#L1691-L1693)
- [quality.ts (model):225-227](file://backend/src/model/quality/quality.ts#L225-L227)
- [quality.ts (model):285-287](file://backend/src/model/quality/quality.ts#L285-L287)
- [quality.ts (model):199-205](file://backend/src/model/quality/quality.ts#L199-L205)

## Troubleshooting Guide
Common errors and resolutions:

- Invalid input:
  - Cause: Non-integer or out-of-range quantities.
  - Resolution: Ensure `quantityAttempted` and `quantityRepaired` are valid integers and satisfy constraints.
- Assignment not found:
  - Cause: Incorrect assignment ID or deleted record.
  - Resolution: Verify assignment exists and is active.
- Scope denied:
  - Cause: Attempt submitted by wrong division.
  - Resolution: Confirm user’s division matches assignment’s repair division.
- Assignment not ready:
  - Cause: Assignment already submitted, completed, or canceled.
  - Resolution: Wait until assignment is in a state accepting attempts.
- Quantity exceeded:
  - Cause: Attempt quantity exceeds outstanding quantity.
  - Resolution: Reduce attempt quantity to fit remaining balance.
- Lot not found:
  - Cause: Missing WIP lot on inspection line.
  - Resolution: Ensure inspection line references a valid WIP lot.
- Routing invalid:
  - Cause: Missing or misconfigured production routing.
  - Resolution: Configure routing and ensure repair division is included.
- Location not found:
  - Cause: QC division inventory location missing.
  - Resolution: Set up QC division inventory location.

**Section sources**
- [quality.ts (model):214-223](file://backend/src/model/quality/quality.ts#L214-L223)
- [quality.ts (model):235-249](file://backend/src/model/quality/quality.ts#L235-L249)
- [quality.ts (model):305-320](file://backend/src/model/quality/quality.ts#L305-L320)
- [quality.ts (model):322-343](file://backend/src/model/quality/quality.ts#L322-L343)

## Conclusion
The repair workflow is modeled around `RepairAssignment` and `RepairAttempt`, providing clear separation between planning (assignment) and execution (attempt). Assignment status and attempt outcomes enable granular progress tracking. Review logic ties repair outcomes to production routing and inventory movements, ensuring repaired items flow correctly into QC or downstream stages. Together, these models support robust quality control and inventory management integration.