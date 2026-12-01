# Inspection Workflow & Triggers

<cite>
**Referenced Files in This Document**
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [migration.sql](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql)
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
This document explains the quality inspection workflow and trigger mechanisms in the production system. Inspections are created for WIP lots that have reached the final stage of an active production routing. The system validates lot availability, routing alignment, variant assignment, and quantity balance before allowing QC outcomes. Finalizing an inspection moves inventory into the QC location, generates finished items for passed quantities, creates repair assignments when needed, and transitions the inspection status from DRAFT to COMPLETED.

## Project Structure
The inspection feature is implemented as a layered backend module:
- Controller layer parses HTTP requests, enforces basic input shape, and delegates business logic.
- Model layer implements validation, routing checks, inventory movements, barcode generation, and state transitions.
- Prisma schema defines the data model for inspections, lines, defects, routing, and related entities.

```mermaid
graph TB
Client["Client App"]
Controller["Quality Controller<br/>HTTP handlers"]
Model["Quality Model<br/>Business logic"]
RoutingModel["Routing Model<br/>Active routing lookup"]
Database["Prisma / Database"]
Client --> Controller
Controller --> Model
Model --> RoutingModel
Model --> Database
RoutingModel --> Database
```

**Diagram sources**
- [quality.ts:482-525](file://backend/src/controller/quality/quality.ts#L482-L525)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [schema.prisma:1560-1616](file://backend/prisma/schema.prisma#L1560-L1616)

**Section sources**
- [quality.ts:1-120](file://backend/src/controller/quality/quality.ts#L1-L120)
- [quality.ts:1-112](file://backend/src/model/quality/quality.ts#L1-L112)
- [schema.prisma:1292-1316](file://backend/prisma/schema.prisma#L1292-L1316)

## Core Components
- QualityInspection: represents a QC decision with status DRAFT or COMPLETED.
- QualityInspectionLine: one line per WIP lot, linking to a production routing, product variant, and optional defect records.
- ProductionRouting and ProductionRoutingStage: define the production flow; the last stage determines where final QC applies.
- RepairAssignment and RepairAttempt: support rework flows triggered by inspection defects.
- InventoryMovement and StockBalance: track movement of WIP and generated items through QC and repair locations.

Key responsibilities:
- Create inspection with validated lines.
- Update inspection lines while DRAFT.
- Reopen completed inspections for rejected lines.
- Finalize inspection to move inventory, generate finished goods, assign repairs, and set COMPLETED.

**Section sources**
- [schema.prisma:1560-1616](file://backend/prisma/schema.prisma#L1560-L1616)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [quality.ts:146-156](file://backend/src/model/quality/quality.ts#L146-L156)
- [quality.ts:468-475](file://backend/src/model/quality/quality.ts#L468-L475)

## Architecture Overview
The inspection workflow integrates production routing, WIP lots, variants, and inventory.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Quality Controller"
participant Model as "Quality Model"
participant Routing as "Routing Model"
participant DB as "Database"
Client->>Controller : POST create inspection (lines)
Controller->>Model : createQualityInspection(lines, inspectorId)
Model->>DB : validate WIP lots
Model->>Routing : getActiveRoutingForOutput(outputItemId)
Routing-->>Model : active routing + stages
Model->>DB : create QualityInspection + lines
Model-->>Controller : inspection with lines
Controller-->>Client : 201 Created
Client->>Controller : PUT update inspection line
Controller->>Model : updateQualityInspectionLine(inspectionId, lineId, outcome)
Model->>DB : validate DRAFT, routing, variant, defects
Model->>DB : update line + defects
Model-->>Controller : updated inspection
Controller-->>Client : 200 OK
Client->>Controller : POST finalize inspection
Controller->>Model : finalizeQualityInspection(id, inspectorId)
Model->>DB : validate all lines, routing, variant, defects
Model->>DB : move WIP to QC location
Model->>DB : consume remaining WIP
Model->>DB : generate barang for passed quantity
Model->>DB : assign repair if defects exist
Model->>DB : set inspection.status = COMPLETED
Model-->>Controller : finalized inspection
Controller-->>Client : 200 OK
```

**Diagram sources**
- [quality.ts:482-525](file://backend/src/controller/quality/quality.ts#L482-L525)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [quality.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)

## Detailed Component Analysis

### Trigger Mechanism: Final Stage of Production Routing
Inspections are not automatically created by a background job; they are triggered by QC users when WIP lots reach the final stage of an active routing. The controller exposes endpoints to create, update, reopen, and finalize inspections. The model enforces that only output items from the last routing stage can be inspected.

Validation rules during creation:
- Each line must include a valid WIP lot (`pemakaianMaterialItemId`).
- The lot’s `itemId` must match an output item of the last stage of an active routing.
- The lot’s division must match the last stage’s division.
- A product variant must be assigned for each line.
- Inspected quantity must not exceed available WIP balance.

```mermaid
flowchart TD
Start(["Create Inspection"]) --> ParseLines["Parse and validate request lines"]
ParseLines --> ValidateLot["Load WIP lot and check itemId exists"]
ValidateLot --> CheckBalance{"inspectedQuantity <= lot.jumlahSisa?"}
CheckBalance --> |No| ErrorShort["Throw WIP_SHORT"]
CheckBalance --> |Yes| GetRouting["getActiveRoutingForOutput(itemId)"]
GetRouting --> LastStage{"Last stage exists and matches lot.divisi?"}
LastStage --> |No| ErrorRouting["Throw ROUTING_INVALID"]
LastStage --> |Yes| VariantCheck{"productVariantId present?"}
VariantCheck --> |No| ErrorVariant["Throw VARIANT_REQUIRED"]
VariantCheck --> |Yes| Persist["Persist inspection + lines + defects"]
Persist --> End(["Return inspection"])
ErrorShort --> End
ErrorRouting --> End
ErrorVariant --> End
```

**Diagram sources**
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)

**Section sources**
- [quality.ts:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)

### Inspection Creation Process
The creation process performs:
- Input parsing and structural validation.
- Per-line validation of quantities and defects.
- WIP lot existence and balance checks.
- Active routing lookup and final-stage alignment.
- Defect normalization and persistence.
- Transactional creation of the inspection header and lines.

Important constraints:
- At least one line is required.
- All numeric quantities must be safe integers and non-negative.
- Passed quantity requires a product variant.
- Repair quantity must be fully covered by defect assignments.

**Section sources**
- [quality.ts:342-406](file://backend/src/controller/quality/quality.ts#L342-L406)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)

### Validation Rules for WIP Lots, Routing Requirements, and Variant Assignments
WIP lot validation:
- Lot must exist and have a valid `itemId`.
- Remaining balance must cover the inspected quantity.

Routing requirements:
- An active routing must include the lot’s `itemId` as an output of its last stage.
- The lot’s division must equal the last stage’s division.

Variant assignment:
- If any units pass QC, a product variant must be provided.
- Variant is stored on the inspection line and used to generate finished items.

Defect validation:
- Description must be non-empty.
- Defect quantity must be positive.
- Repair quantity must be fully allocated to defects whose origin division equals the repair division.

**Section sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:574-614](file://backend/src/model/quality/quality.ts#L574-L614)
- [quality.ts:803-825](file://backend/src/model/quality/quality.ts#L803-L825)

### Inspection Line Structure and Quantity Validation
Each inspection line tracks:
- Source WIP lot (`pemakaianMaterialItemId`).
- Linked production routing (`productionRoutingId`).
- Product variant (`productVariantId`) for passed units.
- Quantities: `inspectedQuantity`, `passedQuantity`, `repairQuantity`, `rejectedQuantity`.
- Defects with optional found-at, origin, and repair divisions.

Quantity validation rule:
- `passedQuantity + repairQuantity + rejectedQuantity == inspectedQuantity`.
- All quantities must be non-negative integers.
- Passing units require a variant.

Repair allocation rule:
- Every unit marked for repair must be assigned to a defect whose origin division equals the repair division.

**Section sources**
- [schema.prisma:1582-1616](file://backend/prisma/schema.prisma#L1582-L1616)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)

### Relationship Between Inspections and Production Orders
Inspections are linked to production routing rather than directly to production orders. The routing defines the sequence of production stages and their input/output items. When an inspection is finalized:
- The system verifies that the line’s lot corresponds to the last stage of the selected routing.
- Passed units are converted into finished items using the associated product variant.
- Defects create repair assignments tied to the inspection line.

This design ensures that QC gates apply at the correct production stage and that finished goods trace back to both the routing and the inspection decision.

**Section sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [quality.ts:786-825](file://backend/src/model/quality/quality.ts#L786-L825)
- [quality.ts:915-941](file://backend/src/model/quality/quality.ts#L915-L941)

### Concrete Examples

#### Example 1: Creating a Quality Inspection
Scenario:
- Two WIP lots at the final routing stage.
- One lot passes entirely; another has defects requiring repair.

Steps:
1. Prepare inspection lines:
   - Line 1: lot A, variant X, inspected 10, passed 10, repair 0, rejected 0.
   - Line 2: lot B, variant Y, inspected 5, passed 2, repair 3, rejected 0, with defect “scratch” quantity 3, origin division = repair division.
2. Call the create endpoint with these lines.
3. System validates:
   - Both lots exist and belong to the last routing stage.
   - Variants are provided.
   - Quantities balance.
   - Repair quantity is fully assigned to defects.
4. Response includes the new inspection with lines and defects.

Expected errors:
- Missing variant for passed units.
- Inspected quantity exceeds lot balance.
- Routing mismatch or wrong division.
- Repair quantity not fully assigned.

**Section sources**
- [quality.ts:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)

#### Example 2: Handling Inspection Lines
Scenario:
- An inspection is in DRAFT; the QC user updates one line’s outcome.

Steps:
1. Retrieve the inspection and target line.
2. Update the line with new passed/repair/rejected values and defects.
3. System validates:
   - Inspection status is DRAFT.
   - New quantities balance.
   - Variant is present if passing units exist.
   - Routing and division still align with the lot.
4. Defects are replaced atomically within the transaction.

**Section sources**
- [quality.ts:450-480](file://backend/src/controller/quality/quality.ts#L450-L480)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)

#### Example 3: Managing Status Transitions from DRAFT to COMPLETED
Scenario:
- An inspection has multiple lines, some passed, some repaired, some rejected.

Steps:
1. Ensure all lines are complete and valid.
2. Call finalize endpoint.
3. System performs:
   - Validates all lines, routing, variant, and defects.
   - Moves WIP inventory to the QC location.
   - Decrements lot remaining balance and increments usage.
   - Generates finished items for passed quantity and assigns them to the inspection line.
   - Creates repair assignments for defects and moves those units to repair locations.
   - Sets inspection status to COMPLETED.

Status behavior:
- DRAFT allows line updates.
- COMPLETED is final; reopening requires a separate reopen flow.

**Section sources**
- [quality.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)
- [schema.prisma:1292-1295](file://backend/prisma/schema.prisma#L1292-L1295)

### Integration with Production Routing Stages
The routing model provides:
- Active routing lookup by output item.
- Stage ordering and division mapping.
- Versioned routing replacement to preserve historical production transactions.

During inspection:
- The system finds the active routing containing the lot’s item as a final-stage output.
- It confirms the lot’s division matches the final stage’s division.
- On finalize, it ensures the lot is indeed the final routing output before generating finished goods.

```mermaid
classDiagram
class ProductionRouting {
+int id
+int version
+bool isActive
+stages[]
+qualityLines[]
}
class ProductionRoutingStage {
+int id
+int routingId
+string stage
+int sequence
+int divisiId
+inputItems[]
+outputItems[]
}
class QualityInspectionLine {
+int id
+int inspectionId
+int pemakaianMaterialItemId
+int productionRoutingId
+int productVariantId
+decimal inspectedQuantity
+decimal passedQuantity
+decimal repairQuantity
+decimal rejectedQuantity
}
ProductionRouting "1" --> "*" ProductionRoutingStage : "has stages"
ProductionRouting "1" --> "*" QualityInspectionLine : "linked via routing"
ProductionRoutingStage "1" --> "*" ProductionRoutingStageInput : "inputs"
ProductionRoutingStage "1" --> "*" ProductionRoutingStageOutput : "outputs"
```

**Diagram sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1582-1616](file://backend/prisma/schema.prisma#L1582-L1616)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)

**Section sources**
- [routing.ts:52-170](file://backend/src/model/quality/routing.ts#L52-L170)
- [quality.ts:786-825](file://backend/src/model/quality/quality.ts#L786-L825)

### Ensuring Quality Compliance Before Finished Goods Inventory
Finalization enforces compliance:
- Only final routing outputs are eligible for conversion to finished items.
- Passed units must have a product variant.
- Defects must be properly assigned to repair divisions.
- Inventory movements record QC entry, pass conversion, and repair dispatch.
- Generated finished items are linked to the inspection line for traceability.

This prevents items from moving into finished goods inventory without passing QC validation and proper defect handling.

**Section sources**
- [quality.ts:897-941](file://backend/src/model/quality/quality.ts#L897-L941)
- [quality.ts:944-979](file://backend/src/model/quality/quality.ts#L944-L979)
- [schema.prisma:1560-1616](file://backend/prisma/schema.prisma#L1560-L1616)

## Dependency Analysis
The inspection workflow depends on:
- Routing model for active routing and stage validation.
- Inventory model for location management and movement posting.
- Barcode generation for producing finished items from variants.
- Repair assignment and attempt models for defect-driven rework.

```mermaid
graph LR
QCModel["Quality Model"]
RoutingModel["Routing Model"]
InventoryModel["Inventory Model"]
BarcodeGen["Barcode Generation"]
RepairModel["Repair Assignment/Attempt"]
DB["Database"]
QCModel --> RoutingModel
QCModel --> InventoryModel
QCModel --> BarcodeGen
QCModel --> RepairModel
QCModel --> DB
RoutingModel --> DB
InventoryModel --> DB
BarcodeGen --> DB
RepairModel --> DB
```

**Diagram sources**
- [quality.ts:1-11](file://backend/src/model/quality/quality.ts#L1-L11)
- [routing.ts:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

**Section sources**
- [quality.ts:1-11](file://backend/src/model/quality/quality.ts#L1-L11)
- [routing.ts:1-18](file://backend/src/model/quality/routing.ts#L1-L18)

## Performance Considerations
- Use transactions for all inspection operations to ensure consistency across inspection headers, lines, defects, inventory movements, and barcode generation.
- Avoid unnecessary queries by including only required relations in responses.
- Batch barcode generation for passed quantities to reduce database round-trips.
- Indexing on inspection status, inspector, and reopened-from fields improves query performance for listing and reopening workflows.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and resolutions:
- INPUT_INVALID: Numeric inputs are not safe integers or negative; ensure all quantities are valid.
- VARIANT_REQUIRED: Passed units require a product variant; select a variant for any passing quantity.
- WIP_SHORT: Inspected quantity exceeds lot balance; verify lot availability and avoid double-inspecting.
- ROUTING_INVALID: Lot does not match the final stage of the active routing or division mismatch; confirm routing configuration and lot source.
- DEFECT_ASSIGNMENT_REQUIRED: Repair quantity is not fully assigned to defects with matching origin and repair divisions; allocate defects correctly.
- INSPECTION_NOT_FOUND: Inspection or line ID is invalid; verify IDs and permissions.
- INSPECTION_FINALIZED: Cannot update a finalized inspection; reopen instead.
- LOCATION_NOT_FOUND: QC division location missing; configure QC location in the system.

**Section sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:477-554](file://backend/src/model/quality/quality.ts#L477-L554)
- [quality.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)

## Conclusion
The inspection workflow ensures that quality compliance is enforced at the final production stage. By validating WIP lots, routing alignment, variant assignments, and quantity balances, the system guarantees that only approved items become finished goods. Defects are systematically handled through repair assignments, and inventory movements provide full traceability from WIP to QC to finished goods. The integration with production routing ensures that inspections are context-aware and aligned with the actual production flow.