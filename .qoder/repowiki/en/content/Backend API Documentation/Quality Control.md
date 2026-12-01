# Quality Control

<cite>
**Referenced Files in This Document**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality-model.ts](file://backend/src/model/quality/quality.ts)
- [wipReject-model.ts](file://backend/src/model/quality/wipReject.ts)
- [routing-model.ts](file://backend/src/model/quality/routing.ts)
- [quality-routes.ts](file://backend/src/routes/quality.ts)
- [wipTransfer-controller.ts](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts)
- [wipTransfer-model.ts](file://backend/src/model/wipTransfer/wipTransfer.ts)
- [wip-transfer-routes.ts](file://backend/src/routes/wip-transfer.ts)
- [app.ts](file://backend/src/app.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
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
This document describes the quality control API surface for inspection, rejection, repair, and WIP transfer workflows. It explains how quality inspections are created and finalized, how defects are recorded and routed to repair work, how WIP rejects are managed with approval chains, and how routing defines inspection points and acceptance criteria. It also documents integration with production routing and inventory systems so that quality-gated operations move items between production stages and checkpoints safely.

## Project Structure
The quality control system is implemented as a set of Express routes under `/api/quality` and `/api/wip-transfer`, backed by Prisma models and domain services:

- Routes define HTTP endpoints and enforce authentication and permissions.
- Controllers validate request payloads, resolve user context, and delegate to model functions.
- Model functions implement business rules, transactions, inventory movements, and data persistence.
- The schema defines core entities such as `QualityInspection`, `WipReject`, `RepairAssignment`, `ProductionRouting`, and related tables.

```mermaid
graph TB
Client["Client App"] --> Router["Express Router"]
Router --> Auth["Auth Middleware"]
Auth --> QCController["Quality Controller"]
Auth --> WipController["WIP Transfer Controller"]
QCController --> QCModel["Quality Model"]
QCController --> RejectModel["WIP Reject Model"]
QCController --> RoutingModel["Routing Model"]
WipController --> WipModel["WIP Transfer Model"]
QCModel --> DB["Database"]
RejectModel --> DB
RoutingModel --> DB
WipModel --> DB
```

**Diagram sources**
- [quality-routes.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [wip-transfer-routes.ts:1-19](file://backend/src/routes/wip-transfer.ts#L1-L19)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [wipTransfer-controller.ts:1-239](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L239)

**Section sources**
- [app.ts:59-89](file://backend/src/app.ts#L59-L89)
- [quality-routes.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [wip-transfer-routes.ts:1-19](file://backend/src/routes/wip-transfer.ts#L1-L19)

## Core Components
- Quality Inspection: Create, list, get, update line outcomes, finalize, reopen, and generate reinspection after approved repair.
- Defect Management: Record defects per inspection line, assign repair divisions, create repair assignments, submit attempts, review results, and route repaired units forward or back to QC.
- WIP Rejects: Record reject reasons, allocate lots, claim work, record repair attempts, review repair results, and manage status transitions.
- Production Routing: Define active routing stages, input/output item mappings, and validation for inspection and transfer boundaries.
- WIP Transfer: Move WIP between divisions with direction, approval, stock checks, routing validation, FIFO lot allocation, and inventory movement posting.

**Section sources**
- [quality-model.ts:1-992](file://backend/src/model/quality/quality.ts#L1-L992)
- [wipReject-model.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [routing-model.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [wipTransfer-model.ts:1-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L800)

## Architecture Overview
The quality control architecture separates concerns across layers:

- Route layer: Defines REST endpoints and permission requirements.
- Controller layer: Validates inputs, enforces role-based access, and maps requests to model calls.
- Model layer: Encapsulates domain logic, database transactions, inventory integration, and error handling.
- Data layer: Prisma schema and migrations define entities and relationships.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Quality Routes"
participant Controller as "Quality Controller"
participant Model as "Quality Model"
participant Inventory as "Inventory Service"
participant DB as "Database"
Client->>Routes : POST /api/quality/inspections
Routes->>Controller : authenticate + authorize
Controller->>Model : createQualityInspection(lines, inspectorId)
Model->>DB : validate lot, routing, variant
Model->>Inventory : post inventory movement (QC)
Model->>DB : create inspection + lines + defects
Model-->>Controller : inspection payload
Controller-->>Client : 201 Created
```

**Diagram sources**
- [quality-routes.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality-model.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)

## Detailed Component Analysis

### Quality Inspection Endpoints
Endpoints:
- List inspections: GET `/api/quality/inspections`
- Get inspection: GET `/api/quality/inspections/:id`
- Update inspection line: PUT `/api/quality/inspections/:id/lines/:lineId`
- Create inspection: POST `/api/quality/inspections`
- Finalize inspection: POST `/api/quality/inspections/:id/finalize`
- Reopen inspection: POST `/api/quality/inspections/:id/reopen`

Key behaviors:
- Input validation ensures integer quantities, non-negative values, and sum consistency.
- Passing units require a product variant; passing triggers barcode generation and inventory movement to QC location.
- Repair quantity must be assigned via defect records to a valid origin division and repair division.
- Finalization moves inspected WIP into QC, generates finished goods for passed units, creates repair assignments, and updates statuses.
- Reopening requires a reason and links new lines to source rejected lines while enforcing remaining reject capacity.

```mermaid
flowchart TD
Start(["Create Inspection"]) --> ValidateLines["Validate Lines<br/>quantities + defects"]
ValidateLines --> CheckLot["Check Lot Balance & Routing"]
CheckLot --> CreateTx["Start Transaction"]
CreateTx --> PersistInspection["Persist Inspection + Lines + Defects"]
PersistInspection --> FinalizeFlow{"Finalize?"}
FinalizeFlow --> |Yes| MoveToQC["Move WIP to QC Location"]
MoveToQC --> PassUnits["Generate Barang for Passed Units"]
PassUnits --> AssignRepair["Create Repair Assignments"]
AssignRepair --> Complete["Set Status COMPLETED"]
FinalizeFlow --> |No| ReturnDraft["Return DRAFT Inspection"]
```

**Diagram sources**
- [quality-model.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality-model.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)

**Section sources**
- [quality.ts:423-525](file://backend/src/controller/quality/quality.ts#L423-L525)
- [quality-model.ts:146-156](file://backend/src/model/quality/quality.ts#L146-L156)
- [quality-model.ts:468-554](file://backend/src/model/quality/quality.ts#L468-L554)
- [quality-model.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality-model.ts:632-725](file://backend/src/model/quality/quality.ts#L632-L725)
- [quality-model.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)

### WIP Reject and Repair Workflows
Endpoints:
- Options: GET `/api/quality/wip-rejects/options`
- Reasons: GET `/api/quality/wip-rejects/reasons`, POST `/api/quality/wip-rejects/reasons`
- List rejects: GET `/api/quality/wip-rejects`
- Create reject: POST `/api/quality/wip-rejects`
- Claim reject: POST `/api/quality/wip-rejects/:id/claim`
- Submit attempt: POST `/api/quality/wip-rejects/:id/attempts`
- Review repair: POST `/api/quality/wip-rejects/:id/attempts/:attemptId/review`

Key behaviors:
- Reject creation validates final routing output items, active reasons, and repair divisions.
- Lots are allocated from production division locations and moved to repair division locations.
- Claims restrict work to the assigned division and prevent concurrent claims.
- Attempts can produce routed repair outputs or send units to QC for re-inspection.
- Reviews approve or return units to repair, updating status and inventory accordingly.

```mermaid
stateDiagram-v2
[*] --> OPEN
OPEN --> IN_PROGRESS : "Claimed by repair division"
IN_PROGRESS --> WAITING_QC : "Attempt with repaired quantity"
IN_PROGRESS --> OPEN : "Attempt failed or partial"
WAITING_QC --> OPEN : "QC rejects repair"
WAITING_QC --> COMPLETED : "QC approves repair"
COMPLETED --> [*]
```

**Diagram sources**
- [wipReject-model.ts:448-468](file://backend/src/model/quality/wipReject.ts#L448-L468)
- [wipReject-model.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject-model.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)

**Section sources**
- [quality.ts:118-272](file://backend/src/controller/quality/quality.ts#L118-L272)
- [wipReject-model.ts:86-250](file://backend/src/model/quality/wipReject.ts#L86-L250)
- [wipReject-model.ts:252-412](file://backend/src/model/quality/wipReject.ts#L252-L412)
- [wipReject-model.ts:414-468](file://backend/src/model/quality/wipReject.ts#L414-L468)
- [wipReject-model.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject-model.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)

### Repair Assignment Workflow
Endpoints:
- List assignments: GET `/api/quality/repair-assignments`
- Submit attempt: POST `/api/quality/repair-assignments/:id/attempts`
- Review attempt: POST `/api/quality/repair-assignments/:id/attempts/:attemptId/review`

Key behaviors:
- Assignments are created automatically when inspection lines include defects with repair divisions.
- Attempts track attempted and repaired quantities, outcome classification, and notes.
- Approvals may route repaired units to next routing stage or back to QC for final inspection.
- Inventory movements reflect consumption at repair location and output creation.

```mermaid
sequenceDiagram
participant QC as "QC Inspector"
participant Controller as "Quality Controller"
participant Model as "Quality Model"
participant Inventory as "Inventory Service"
participant DB as "Database"
QC->>Controller : PUT inspection line with defects
Controller->>Model : updateQualityInspectionLine(...)
Model->>DB : persist defects
Model->>Inventory : move WIP to repair division
Model->>DB : create repair assignment
QC->>Controller : POST repair attempt
Controller->>Model : createRepairAttempt(...)
Model->>DB : persist attempt + assignment status
QC->>Controller : POST review attempt
Controller->>Model : reviewRepairAttempt(...)
Model->>Inventory : move repaired units to next stage or QC
Model->>DB : update attempt + assignment completion
```

**Diagram sources**
- [quality-model.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality-model.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

**Section sources**
- [quality.ts:274-340](file://backend/src/controller/quality/quality.ts#L274-L340)
- [quality-model.ts:158-206](file://backend/src/model/quality/quality.ts#L158-L206)
- [quality-model.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality-model.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

### Production Routing System
Endpoints:
- List routings: GET `/api/quality/routings`
- Replace active routing: PUT `/api/quality/routings`

Key behaviors:
- Active routing defines ordered stages with input/output item mappings and division ownership.
- Validation enforces unique stage names, required input/output items, and valid divisi/item references.
- Replacement creates a new version and deactivates previous active routing(s), optionally scoped to a specific lineage.
- Inspection and transfer flows use routing to determine final stages, allowed transfers, and defect routing constraints.

```mermaid
classDiagram
class ProductionRouting {
+number id
+number version
+boolean isActive
+stages[]
}
class ProductionRoutingStage {
+number id
+string stage
+number sequence
+number divisiId
+inputItems[]
+outputItems[]
}
class Item {
+number id
+string kode
+string nama
+string unit
+string jenis
+number divisiId
+boolean isActive
}
class Divisi {
+number id
+string nama
}
ProductionRouting "1" --> "*" ProductionRoutingStage : "has"
ProductionRoutingStage "*" --> "1" Divisi : "belongs to"
ProductionRoutingStage "*" --> "*" Item : "inputs"
ProductionRoutingStage "*" --> "*" Item : "outputs"
```

**Diagram sources**
- [routing-model.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [schema.prisma:1572-1616](file://backend/prisma/schema.prisma#L1572-L1616)

**Section sources**
- [quality.ts:531-596](file://backend/src/controller/quality/quality.ts#L531-L596)
- [routing-model.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)

### WIP Transfer APIs
Endpoints:
- Source stock query: GET `/api/wip-transfer/stok-sumber?itemId=...`
- Create transfer: POST `/api/wip-transfer`
- Direct add WIP: POST `/api/wip-transfer/adjust`

Key behaviors:
- Source stock query aggregates available WIP per division for an item.
- Creation supports automatic approval for admin users and validates direction, divisions, items, and amounts.
- Approval enforces routing constraints, ensuring transfers only go to the next allowed stage.
- FIFO allocation locks WIP rows and posts inventory movements upon approval.

```mermaid
sequenceDiagram
participant Client as "Client"
participant WipRoutes as "WIP Transfer Routes"
participant WipController as "WIP Controller"
participant WipModel as "WIP Model"
participant Inventory as "Inventory Service"
participant DB as "Database"
Client->>WipRoutes : POST /api/wip-transfer
WipRoutes->>WipController : authenticate + authorize
WipController->>WipModel : createWipTransfer(input, access)
WipModel->>DB : validate divisions + items
WipModel->>DB : check WIP availability
WipModel->>DB : create transfer header + items
Note over WipModel : Optional auto-approve for admin
Client->>WipRoutes : POST /api/wip-transfer/ : id/approve
WipRoutes->>WipController : authenticate + authorize
WipController->>WipModel : approveWipTransfer(id, input, access)
WipModel->>DB : lock items + FIFO allocation
WipModel->>Inventory : post inventory movements
WipModel->>DB : update transfer status
WipModel-->>Client : approved transfer detail
```

**Diagram sources**
- [wipTransfer-controller.ts:87-148](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L87-L148)
- [wipTransfer-model.ts:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [wipTransfer-model.ts:653-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L800)

**Section sources**
- [wipTransfer-controller.ts:1-239](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L239)
- [wipTransfer-model.ts:1-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L800)
- [wip-transfer-routes.ts:1-19](file://backend/src/routes/wip-transfer.ts#L1-L19)

## Dependency Analysis
Quality control depends on several subsystems:

- Inventory service: Ensures division locations exist and posts movements for QC, repair, and reject flows.
- Production routing: Validates final stages, defect routing, and allowed transfers.
- Barcode generation: Converts passed inspection units into traceable barang records.
- RBAC middleware: Enforces permissions like `QUALITY_INSPECT`, `QUALITY_VIEW`, `REPAIR_WORK`, `QUALITY_FINALIZE`, and `QUALITY_ROUTING_MANAGE`.

```mermaid
graph LR
QC["Quality Controller"] --> Inv["Inventory Service"]
QC --> Rout["Routing Model"]
QC --> Gen["Barcode Generator"]
QC --> DB["Database"]
WIP["WIP Transfer Controller"] --> Inv
WIP --> Rout
WIP --> DB
```

**Diagram sources**
- [quality-model.ts:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wipTransfer-model.ts:1-14](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L14)

**Section sources**
- [quality-model.ts:1-10](file://backend/src/model/quality/quality.ts#L1-L10)
- [wipTransfer-model.ts:1-14](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L14)
- [quality-routes.ts:14-42](file://backend/src/routes/quality.ts#L14-L42)

## Performance Considerations
- Use pagination parameters (`take`, `limit`) to avoid large result sets.
- Prefer batch operations where possible; inspection finalization performs multiple inventory movements but is wrapped in a transaction.
- Avoid redundant queries by leveraging includes defined in models.
- Locking strategies (row-level locks and FIFO allocation) protect against race conditions during approvals and repairs.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- Invalid inspection lines: Ensure quantities sum correctly and defects have valid division assignments.
- Variant required: Passing units must specify a product variant.
- Routing invalid: Inspect lot must match final stage of active routing; defect origin must be part of routing.
- Insufficient stock: Verify WIP balances at division locations before creating rejects or submitting repair attempts.
- Permission denied: Confirm user roles and permissions align with endpoint requirements.

**Section sources**
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)
- [quality-model.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [wipReject-model.ts:283-340](file://backend/src/model/quality/wipReject.ts#L283-L340)

## Conclusion
The quality control system provides robust APIs for inspection, defect management, repair workflows, and WIP transfers. It integrates tightly with production routing and inventory systems to ensure quality-gated operations are consistent, auditable, and aligned with manufacturing processes. Proper use of permissions, validation, and transactional integrity ensures reliable execution across complex workflows.

[No sources needed since this section summarizes without analyzing specific files]