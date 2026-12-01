# Quality Routes Integration

<cite>
**Referenced Files in This Document**
- [quality.ts](file://backend/src/routes/quality.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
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
This document explains the quality routes integration system that enforces quality gates during production routing. It covers how global production routings define required inspection checkpoints, how item-specific routing outputs are validated, and how automatic enforcement prevents work-in-progress from advancing when required quality checks are not completed. It also documents the data model for quality inspections, defect handling, repair workflows, and the relationship between global routings and item-level routing stages.

The system uses:
- Global production routings with ordered stages and input/output item mappings.
- Quality inspection records with per-line pass, repair, and reject outcomes.
- Defect-driven repair assignments and multi-attempt repair review.
- Inventory movement tracking to ensure WIP only moves through allowed locations and stages.
- Versioned routing configuration so historical production transactions remain reproducible.

## Project Structure
The quality routes integration spans API routes, controller handlers, domain models, and database schema definitions:

- API route registration exposes endpoints for WIP reject management, routing administration, and quality inspection operations.
- Controller handlers validate requests, enforce permissions, and delegate business logic to domain models.
- Domain models implement validation, transactional state changes, inventory movements, and routing resolution.
- Prisma schema defines the core entities: ProductionRouting, ProductionRoutingStage, QualityInspection, QualityInspectionLine, defects, and related relationships.

```mermaid
graph TB
Client["Client Application"] --> Routes["Quality API Routes"]
Routes --> Controller["Quality Controller"]
Controller --> RoutingModel["Routing Model"]
Controller --> QualityModel["Quality Model"]
QualityModel --> Inventory["Inventory Movement"]
QualityModel --> Database["Prisma Database"]
RoutingModel --> Database
```

**Diagram sources**
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [quality.ts:1-992](file://backend/src/model/quality/quality.ts#L1-L992)

**Section sources**
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [quality.ts:1-992](file://backend/src/model/quality/quality.ts#L1-L992)
- [schema.prisma:1305-1620](file://backend/prisma/schema.prisma#L1305-L1620)

## Core Components
- Global Production Routing: Defines ordered stages, responsible divisions, and input/output item mappings. Only one version is active at a time; versions are incremented on replacement.
- Quality Inspection: Records inspection lines with inspected, passed, repaired, and rejected quantities, plus defect details and variant linkage.
- Repair Workflow: Defects create repair assignments; repair attempts are reviewed by QC, potentially triggering rework or final QC depending on routing stage.
- Enforcement Logic: Finalization validates that inspection lines correspond to the last stage of the active routing for the lot’s division and output item, ensuring WIP cannot progress without passing required gates.

Key responsibilities:
- Routing administration: list and replace active routing.
- Inspection lifecycle: create, update lines, reopen, finalize.
- Repair lifecycle: claim, attempt, review, and outcome-based routing.
- Inventory movements: move WIP into QC, convert passes to finished units, and route repairs back into routing stages.

**Section sources**
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [quality.ts:1-992](file://backend/src/model/quality/quality.ts#L1-L992)
- [schema.prisma:1305-1620](file://backend/prisma/schema.prisma#L1305-L1620)

## Architecture Overview
The quality routes integration enforces quality gates by tying inspection outcomes to the active production routing. The flow ensures:
- Inspections can only be created for lots whose division matches the last stage of the active routing for the lot’s output item.
- Finalization validates routing linkage, defect assignment, and inventory balances before moving WIP and generating finished units.
- Repairs either return items to earlier routing stages or send them to final QC if they originate from the last stage.

```mermaid
sequenceDiagram
participant Admin as "Admin"
participant API as "Quality API"
participant Controller as "Quality Controller"
participant Routing as "Routing Model"
participant Quality as "Quality Model"
participant DB as "Database"
Admin->>API : PUT /api/quality/routings
API->>Controller : replaceRoutingHandler()
Controller->>Routing : replaceActiveRouting(stages)
Routing->>DB : Create new version, deactivate previous
DB-->>Routing : New routing record
Routing-->>Controller : Active routing
Controller-->>Admin : 201 Created
Admin->>API : POST /api/quality/inspections
API->>Controller : createQualityInspectionHandler()
Controller->>Quality : createQualityInspection(lines, inspectorId)
Quality->>Routing : getActiveRoutingForOutput(lot.itemId)
Routing->>DB : Find active routing with matching output
DB-->>Routing : Routing + stages
Quality->>DB : Create inspection + lines
DB-->>Quality : Inspection record
Quality-->>Controller : Inspection
Controller-->>Admin : 201 Created
Admin->>API : POST /api/quality/inspections/ : id/finalize
API->>Controller : finalizeQualityInspectionHandler()
Controller->>Quality : finalizeQualityInspection(id, inspectorId)
Quality->>DB : Validate routing, defects, inventory
Quality->>DB : Move WIP to QC, generate finished units, assign repairs
DB-->>Quality : Updated inspection
Quality-->>Controller : Completed inspection
Controller-->>Admin : 200 OK
```

**Diagram sources**
- [quality.ts:32-42](file://backend/src/routes/quality.ts#L32-L42)
- [quality.ts:539-595](file://backend/src/controller/quality/quality.ts#L539-L595)
- [routing.ts:76-169](file://backend/src/model/quality/routing.ts#L76-L169)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [quality.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)

## Detailed Component Analysis

### Global Production Routing Data Model
Global production routing is modeled as a versioned entity with ordered stages. Each stage maps a division to input and output items. The active routing is determined by the latest version marked as active.

```mermaid
classDiagram
class ProductionRouting {
+int id
+int version
+bool isActive
+DateTime createdAt
+DateTime updatedAt
+stages : ProductionRoutingStage[]
+qualityLines : QualityInspectionLine[]
}
class ProductionRoutingStage {
+int id
+int routingId
+string stage
+int sequence
+int divisiId
+inputItems : ProductionRoutingStageInput[]
+outputItems : ProductionRoutingStageOutput[]
+workOrders : ProductionWorkOrder[]
+repairRejects : WipReject[]
+hasilProduksiRuns : HasilProduksiHarian[]
}
class ProductionRoutingStageInput {
+int id
+int routingStageId
+int itemId
}
class ProductionRoutingStageOutput {
+int id
+int routingStageId
+int itemId
}
ProductionRouting "1" --> "*" ProductionRoutingStage : "has stages"
ProductionRoutingStage "1" --> "*" ProductionRoutingStageInput : "defines inputs"
ProductionRoutingStage "1" --> "*" ProductionRoutingStageOutput : "defines outputs"
```

**Diagram sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

**Section sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [migration.sql:54-60](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql#L54-L60)

### Quality Inspection Data Model
Quality inspections capture inspection lines linked to WIP lots, product variants, and the active routing. Each line tracks inspected, passed, repaired, and rejected quantities, along with defects and optional repair attempt linkage.

```mermaid
classDiagram
class QualityInspection {
+int id
+string number
+QualityInspectionStatus status
+DateTime inspectedAt
+int inspectorId
+int? reopenedFromId
+string? reopenReason
+string? notes
+lines : QualityInspectionLine[]
}
class QualityInspectionLine {
+int id
+int inspectionId
+int? pemakaianMaterialItemId
+int? barangId
+int? reopenedFromLineId
+int? repairAttemptId
+int? productionRoutingId
+int? productVariantId
+Decimal inspectedQuantity
+Decimal passedQuantity
+Decimal repairQuantity
+Decimal rejectedQuantity
+defects : QualityDefect[]
+producedBarang : Barang[]
}
class QualityDefect {
+int id
+int inspectionLineId
+string description
+Decimal quantity
+int? foundAtDivisionId
+int? originDivisionId
+int? repairDivisionId
}
QualityInspection "1" --> "*" QualityInspectionLine : "contains lines"
QualityInspectionLine "1" --> "*" QualityDefect : "records defects"
```

**Diagram sources**
- [schema.prisma:1560-1620](file://backend/prisma/schema.prisma#L1560-L1620)

**Section sources**
- [schema.prisma:1560-1620](file://backend/prisma/schema.prisma#L1560-L1620)

### Automatic Enforcement Mechanism
Enforcement occurs primarily during inspection creation and finalization:
- Creation requires the lot’s division to match the last stage of the active routing for the lot’s output item.
- Finalization validates:
  - The inspection line is linked to the correct routing and variant.
  - The lot corresponds to the last stage output of the routing.
  - Defect repair origins are valid stages within the routing.
  - Inventory balances are sufficient and consistent.
  - Passed units are converted to finished goods and assigned to the inspection line.
  - Repair assignments are created for defects with repair divisions.

```mermaid
flowchart TD
Start(["Finalize Inspection"]) --> LoadInspection["Load inspection + lines"]
LoadInspection --> ValidateOutcome["Validate quantities and variant linkage"]
ValidateOutcome --> CheckRouting["Resolve active routing for lot output"]
CheckRouting --> LastStageCheck{"Lot matches last stage output<br/>and division?"}
LastStageCheck --> |No| ErrorRouting["Throw ROUTING_INVALID"]
LastStageCheck --> |Yes| ValidateDefects["Validate defect repair origins"]
ValidateDefects --> CheckRepairReinspection{"Repair reinspection or reopened?"}
CheckRepairReinspection --> |Repair reinspection| RequireApproved["Require approved repair attempt"]
CheckRepairReinspection --> |Reopened| CheckRemainingReject["Check remaining reject quantity"]
CheckRepairReinspection --> |Normal| CheckWipBalance["Check lot balance"]
RequireApproved --> MoveToQC["Move WIP to QC location"]
CheckRemainingReject --> MoveToQC
CheckWipBalance --> MoveToQC
MoveToQC --> UpdateLot["Decrement available WIP, increment consumed"]
UpdateLot --> PassFlow{"Passed quantity > 0?"}
PassFlow --> |Yes| GenerateUnits["Generate finished units and link to inspection line"]
PassFlow --> |No| RepairFlow["Create repair assignments for defects"]
GenerateUnits --> RepairFlow
RepairFlow --> CompleteInspection["Mark inspection COMPLETED"]
CompleteInspection --> End(["Done"])
ErrorRouting --> End
```

**Diagram sources**
- [quality.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)

**Section sources**
- [quality.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)

### Repair Workflow and Escalation
Defects recorded during inspection create repair assignments. Repair teams perform attempts; QC reviews results. Depending on the routing stage:
- If the defect originates from the last stage, approved repairs are sent to final QC for re-inspection.
- Otherwise, approved repairs produce intermediate items and continue to the next routing stage.

```mermaid
sequenceDiagram
participant QC as "QC Inspector"
participant System as "Quality Model"
participant Repair as "Repair Team"
participant Reviewer as "QC Reviewer"
participant Routing as "Routing Model"
QC->>System : Record defects with repair division
System->>System : Create repair assignments
Repair->>System : Submit repair attempt (attempted/repaired quantities)
System->>System : Mark assignment SUBMITTED
Reviewer->>System : Review attempt (approve/reject)
alt Approved and last-stage defect
System->>Routing : Resolve routing and QC location
System->>System : Move repaired quantity to QC
System->>System : Create re-inspection for final QC
else Approved and earlier-stage defect
System->>System : Consume final item, produce next-stage item
System->>System : Move repaired quantity to next stage
end
System->>System : Update assignment status (IN_PROGRESS/COMPLETED)
```

**Diagram sources**
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

**Section sources**
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

### API Surface for Quality Routes
The quality routes API provides:
- WIP reject options, reasons, listing, creation, claiming, repair attempts, and review.
- Routing administration endpoints for listing and replacing active routings.
- Quality inspection CRUD and lifecycle operations.

```mermaid
graph LR
A["GET /api/quality/wip-rejects/options"] --> C["List reject options"]
B["POST /api/quality/wip-rejects"] --> D["Create WIP reject"]
E["PUT /api/quality/routings"] --> F["Replace active routing"]
G["POST /api/quality/inspections"] --> H["Create inspection"]
I["POST /api/quality/inspections/:id/finalize"] --> J["Finalize inspection"]
```

**Diagram sources**
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)

**Section sources**
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)

## Dependency Analysis
The quality routes integration depends on:
- Routing model for resolving active routing and validating stage/division/output mappings.
- Inventory model for moving WIP between locations and converting passes to finished units.
- Database schema for enforcing referential integrity among routing stages, inspection lines, defects, and repair attempts.

```mermaid
graph TB
Routes["Quality Routes"] --> Controller["Quality Controller"]
Controller --> RoutingModel["Routing Model"]
Controller --> QualityModel["Quality Model"]
QualityModel --> Inventory["Inventory Movement"]
QualityModel --> Schema["Prisma Schema"]
RoutingModel --> Schema
```

**Diagram sources**
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [quality.ts:1-992](file://backend/src/model/quality/quality.ts#L1-L992)
- [schema.prisma:1305-1620](file://backend/prisma/schema.prisma#L1305-L1620)

**Section sources**
- [quality.ts:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [quality.ts:1-992](file://backend/src/model/quality/quality.ts#L1-L992)
- [schema.prisma:1305-1620](file://backend/prisma/schema.prisma#L1305-L1620)

## Performance Considerations
- Versioned routing updates avoid mutating existing records, enabling historical reproducibility but requiring careful indexing on active flags and version ordering.
- Transactional operations use row locking via raw queries to prevent race conditions during critical state transitions (e.g., repair reviews, inspection finalization).
- Batch generation of finished units and multiple inventory movements are performed within single transactions to maintain consistency and reduce round-trips.
- Filtering and pagination limits are enforced in controllers to prevent excessive data retrieval.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common error categories and their meanings:
- INPUT_INVALID: Invalid numeric values, missing required fields, or inconsistent defect/quantity data.
- VARIANT_REQUIRED: Passing units require a product variant; missing variant linkage causes failure.
- ROUTING_INVALID: Inspection line or lot does not match the active routing’s last stage or division; defect repair origin not part of routing.
- WIP_SHORT: Inspected quantity exceeds available lot balance or reopened quantity exceeds remaining reject quantity.
- REPAIR_NOT_READY: Attempt submitted too early, already reviewed, or scope denied; repair not approved when required.
- LOCATION_NOT_FOUND: Required division location (e.g., QC) not configured.

Operational tips:
- Ensure the active routing includes the lot’s division as the last stage and maps the lot’s item as an output.
- Verify defect repair divisions match origin divisions and are present in the routing stages.
- Confirm QC division exists and has an inventory location before finalizing inspections.
- Use the routing administration endpoint to replace active routings safely; specify routingId to target a specific lineage.

**Section sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:727-992](file://backend/src/model/quality/quality.ts#L727-L992)
- [quality.ts:95-108](file://backend/src/controller/quality/quality.ts#L95-L108)

## Conclusion
The quality routes integration enforces robust quality gates by linking inspection outcomes to global production routings. It ensures WIP progression only occurs after required inspections are completed, defects are properly assigned and repaired, and inventory movements reflect actual process flows. The versioned routing model supports safe evolution of production processes while maintaining historical accuracy. Administrators can configure routings, inspectors can manage inspections and defects, and repair teams collaborate with QC to resolve issues through structured escalation paths.

[No sources needed since this section summarizes without analyzing specific files]