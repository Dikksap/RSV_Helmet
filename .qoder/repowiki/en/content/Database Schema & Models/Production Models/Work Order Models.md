# Work Order Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [controller production-order.ts](file://backend/src/controller/production-order/production-order.ts)
- [20261029113000_production_stage_work_orders/migration.sql](file://backend/prisma/migrations/20261029113000_production_stage_work_orders/migration.sql)
- [seed-production-flow.ts](file://backend/prisma/seed-production-flow.ts)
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
This document explains the data model and operational flow for ProductionWorkOrder and related scheduling entities. It shows how a ProductionOrder is decomposed into stage-specific tasks through ProductionRoutingStage, how work orders are created and progressed, and how daily production results tie back to both routing stages and work orders. It also documents the integration with division-based production flow and worker assignment mechanisms as represented by the underlying models.

## Project Structure
The relevant implementation spans:
- Data model definitions in Prisma schema
- Production order business logic and scheduling helpers
- HTTP controller that exposes schedule and realization endpoints
- Migration that introduces ProductionWorkOrder and its link to daily production runs
- Seed script that configures routing stages per division

```mermaid
graph TB
PO["ProductionOrder"] --> PWO["ProductionWorkOrder"]
PRS["ProductionRoutingStage"] --> PWO
PWO --> HPH["HasilProduksiHarian"]
PRS --> DIV["Divisi"]
PRS --> INI["ProductionRoutingStageInput"]
PRS --> OUT["ProductionRoutingStageOutput"]
HPH --> DIV
```

**Diagram sources**
- [schema.prisma:607-677](file://backend/prisma/schema.prisma#L607-L677)
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

**Section sources**
- [schema.prisma:607-677](file://backend/prisma/schema.prisma#L607-L677)
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

## Core Components
- ProductionOrder: Master production plan with items (variant + qty), capacity planning, and lifecycle status.
- ProductionWorkOrder: Stage-level task derived from a ProductionOrder and bound to a ProductionRoutingStage. Tracks planned quantity and lifecycle timestamps.
- ProductionRoutingStage: Defines a step in the production route, including assigned division and input/output item mappings.
- HasilProduksiHarian: Daily production run record; can be linked to a ProductionWorkOrder and/or a ProductionRoutingStage.
- Divisi: Division entity used to assign routing stages and ownership of daily production runs.

Key relationships:
- One ProductionOrder has many ProductionWorkOrders.
- Each ProductionWorkOrder references one ProductionRoutingStage.
- HasilProduksiHarian may reference a ProductionWorkOrder and/or a ProductionRoutingStage.
- ProductionRoutingStage belongs to a Divisi and defines input/output Item relations.

**Section sources**
- [schema.prisma:607-677](file://backend/prisma/schema.prisma#L607-L677)
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

## Architecture Overview
The system separates planning, scheduling, execution, and reporting:
- Planning: ProductionOrder and its items define what to produce.
- Scheduling: Capacity and automatic schedule builder compute daily targets across stages.
- Execution: ProductionWorkOrder captures stage-level tasks; daily runs (HasilProduksiHarian) record actuals.
- Reporting: Realization tables aggregate daily output by variant and by stage.

```mermaid
sequenceDiagram
participant Admin as "Admin"
participant API as "Controller"
participant Model as "Model Layer"
participant DB as "Database"
Admin->>API : Create ProductionOrder
API->>Model : createOrder()
Model->>DB : Insert ProductionOrder + items + capacities
DB-->>Model : Created order
Model-->>API : Order with items
API-->>Admin : 201 Created
Admin->>API : GET /orders/ : id/schedule
API->>Model : getCapacities(), getOrderById()
Model->>DB : Read capacities, items
DB-->>Model : Capacities, items
Model->>Model : buildSchedule(...)
Model-->>API : rows, rincian, meta
API-->>Admin : Schedule JSON
```

**Diagram sources**
- [controller production-order.ts:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [controller production-order.ts:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)

## Detailed Component Analysis

### ProductionWorkOrder Data Model
ProductionWorkOrder represents a concrete task for a specific routing stage within a production order. It tracks planned quantity and lifecycle state transitions via dedicated timestamp fields.

- Identifier and linkage:
  - number: unique work order identifier
  - orderId: parent ProductionOrder
  - routingStageId: target ProductionRoutingStage
- Quantities and state:
  - plannedQty: expected units for this stage
  - status: DRAFT | RELEASED | IN_PROGRESS | COMPLETED | CLOSED | CANCELLED
  - releasedAt, startedAt, completedAt, closedAt: lifecycle timestamps
- Relationships:
  - order: ProductionOrder
  - routingStage: ProductionRoutingStage
  - productionRuns: HasilProduksiHarian[]

Indexes optimize queries by order+status and routingStage+status.

```mermaid
classDiagram
class ProductionWorkOrder {
+Int id
+String number
+Int orderId
+Int routingStageId
+Int plannedQty
+ProductionWorkOrderStatus status
+DateTime releasedAt
+DateTime startedAt
+DateTime completedAt
+DateTime closedAt
+DateTime createdAt
+DateTime updatedAt
}
class ProductionOrder {
+Int id
+String nomor
+String periode
+Int totalQty
+StatusProductionOrder status
}
class ProductionRoutingStage {
+Int id
+Int routingId
+String stage
+Int sequence
+Int divisiId
}
class HasilProduksiHarian {
+Int id
+Int divisiId
+Int? orderId
+Int? productionWorkOrderId
+Int? routingStageId
}
ProductionWorkOrder --> ProductionOrder : "orderId"
ProductionWorkOrder --> ProductionRoutingStage : "routingStageId"
HasilProduksiHarian --> ProductionWorkOrder : "productionWorkOrderId"
```

**Diagram sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

**Section sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [20261029113000_production_stage_work_orders/migration.sql:1-32](file://backend/prisma/migrations/20261029113000_production_stage_work_orders/migration.sql#L1-L32)

### Routing Stages and Division Assignment
ProductionRoutingStage defines each step of the production process. It is assigned to a Divisi and declares which Items are consumed (inputItems) and produced (outputItems). This ties work orders to the correct division responsible for the stage.

- Key fields:
  - stage: human-readable stage name
  - sequence: ordering within a routing
  - divisiId: division responsible for the stage
- Relations:
  - routing: ProductionRouting
  - divisi: Divisi
  - inputItems/outputItems: mapping to Item

Seed configuration demonstrates typical stages such as Buffing/Base Coat, Decal Solid/Motif, Top Coat, Perakitan, and QC, each mapped to a division and item flows.

```mermaid
flowchart TD
A["ProductionRouting"] --> B["ProductionRoutingStage"]
B --> C["Divisi"]
B --> D["ProductionRoutingStageInput -> Item"]
B --> E["ProductionRoutingStageOutput -> Item"]
```

**Diagram sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [seed-production-flow.ts:96-127](file://backend/prisma/seed-production-flow.ts#L96-L127)

**Section sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [seed-production-flow.ts:96-127](file://backend/prisma/seed-production-flow.ts#L96-L127)

### Work Order Lifecycle
A ProductionWorkOrder progresses through states with explicit timestamps:
- DRAFT: created but not yet actionable
- RELEASED: authorized for execution
- IN_PROGRESS: actively being worked on
- COMPLETED: finished work
- CLOSED: administratively closed
- CANCELLED: cancelled at any point

State transitions are reflected by setting the corresponding timestamp fields (releasedAt, startedAt, completedAt, closedAt). The status enum enforces valid values.

```mermaid
stateDiagram-v2
[*] --> DRAFT
DRAFT --> RELEASED : "release"
RELEASED --> IN_PROGRESS : "start"
IN_PROGRESS --> COMPLETED : "finish"
COMPLETED --> CLOSED : "close"
DRAFT --> CANCELLED : "cancel"
RELEASED --> CANCELLED : "cancel"
IN_PROGRESS --> CANCELLED : "cancel"
```

**Diagram sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)

**Section sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)

### From ProductionOrder to Work Orders
While the current codebase provides robust creation and management of ProductionOrder and its items, the direct automated generation of ProductionWorkOrder records from ProductionOrder is not implemented in the referenced files. In practice, work orders should be created when:
- A routing stage becomes available for an order
- Capacity and schedule indicate demand for that stage
- The stage’s division is ready to execute

Recommended creation inputs:
- orderId: links to the master order
- routingStageId: selects the target stage
- plannedQty: derived from schedule or manual allocation
- status: start as DRAFT, then progress through lifecycle

Example creation flow (conceptual):
1. Compute schedule for the order using buildSchedule.
2. For each stage where demand exists, create a ProductionWorkOrder with plannedQty.
3. Assign the work order to the stage’s division implicitly via routingStage.divisiId.
4. Progress status as work begins and completes, recording timestamps.

Note: Actual work order creation endpoints are not present in the provided controller; the above describes the intended integration with existing scheduling and routing models.

**Section sources**
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)
- [schema.prisma:607-677](file://backend/prisma/schema.prisma#L607-L677)

### Stage Progression Tracking
Daily production results are recorded in HasilProduksiHarian, which can be linked to:
- productionWorkOrderId: attributes the run to a specific work order
- routingStageId: attributes the run to a routing stage
- orderId: associates the run with the master order

This enables tracking of:
- Planned vs actual per stage
- Division performance per stage
- Traceability from daily runs back to work orders and routing steps

```mermaid
flowchart TD
Start(["Start Day"]) --> RecordRun["Record HasilProduksiHarian<br/>with productionWorkOrderId and/or routingStageId"]
RecordRun --> UpdateWO{"Work Order Status?"}
UpdateWO --> |Planned reached| MarkCompleted["Set status=COMPLETED<br/>completedAt=now()"]
UpdateWO --> |Not complete| KeepInProgress["Keep IN_PROGRESS"]
MarkCompleted --> End(["End Day"])
KeepInProgress --> End
```

**Diagram sources**
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)

**Section sources**
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)

### Completion Workflow
Completion of a ProductionWorkOrder should occur when:
- All plannedQty for the stage have been realized in HasilProduksiHarian
- Quality checks (if applicable) pass
- The stage’s division confirms completion

Operational steps:
1. Aggregate realized quantities for the work order’s routing stage.
2. Compare against plannedQty.
3. If satisfied, set status to COMPLETED and completedAt to now.
4. Optionally close later with closedAt set.

Cancellation:
- Any non-terminal state can transition to CANCELLED, typically due to order cancellation or resource constraints.

**Section sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)

### Integration with Division-Based Flow and Worker Assignment
- Routing stages are assigned to divisions via divisiId, ensuring work orders inherit responsibility.
- HasilProduksiHarian includes divisiId, enabling division-level reporting and accountability.
- Worker assignment is modeled at the user/karyawan level elsewhere; while not directly part of ProductionWorkOrder, workers operate under their division context. The combination of routingStage.divisiId and hasil_produksi_harian.divisiId provides the necessary boundary for assigning and tracking worker output.

```mermaid
graph LR
WOO["ProductionWorkOrder"] --> RS["ProductionRoutingStage"]
RS --> DIV["Divisi"]
HPH["HasilProduksiHarian"] --> DIV
HPH --> WOO
```

**Diagram sources**
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

**Section sources**
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

## Dependency Analysis
High-level dependencies among core entities:
- ProductionOrder depends on items and capacities; it does not directly depend on work orders except via reverse relation.
- ProductionWorkOrder depends on ProductionOrder and ProductionRoutingStage.
- HasilProduksiHarian optionally depends on ProductionWorkOrder and ProductionRoutingStage, and always on Divisi.
- ProductionRoutingStage depends on ProductionRouting and Divisi, and maps Items via input/output relations.

```mermaid
graph TB
PO["ProductionOrder"] --> PWO["ProductionWorkOrder"]
PWO --> PRS["ProductionRoutingStage"]
PRS --> DIV["Divisi"]
HPH["HasilProduksiHarian"] --> PWO
HPH --> PRS
HPH --> DIV
```

**Diagram sources**
- [schema.prisma:607-677](file://backend/prisma/schema.prisma#L607-L677)
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

**Section sources**
- [schema.prisma:607-677](file://backend/prisma/schema.prisma#L607-L677)
- [schema.prisma:1154-1184](file://backend/prisma/schema.prisma#L1154-L1184)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

## Performance Considerations
- Indexes on ProductionWorkOrder (orderId+status, routingStageId+status) support efficient filtering by order and stage.
- Indexes on HasilProduksiHarian (productionWorkOrderId+tanggalProduksi, routingStageId) enable fast aggregation of daily outputs per work order or stage.
- Scheduling computation is pure and bounded by guard days and stall thresholds to avoid infinite loops.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Cannot find ProductionOrder when creating or updating schedules: ensure the order exists before calling schedule endpoints.
- Variant not found in order: verify that the variant is included in ProductionOrderItem list before saving allocations.
- Allocation exceeds master quantity: the scheduler enforces that scheduled allocations per variant cannot exceed the master order quantity; adjust manual overrides accordingly.
- Work order not progressing: check if daily realized quantities meet plannedQty; update HasilProduksiHarian entries and re-evaluate status.

**Section sources**
- [controller production-order.ts:395-420](file://backend/src/controller/production-order/production-order.ts#L395-L420)
- [production-order.ts:400-442](file://backend/src/model/production-order/production-order.ts#L400-L442)

## Conclusion
ProductionWorkOrder provides the bridge between high-level production plans and stage-level execution. By linking to ProductionRoutingStage and tying daily production runs to both work orders and routing stages, the system supports clear accountability per division and granular tracking of progress. While work order creation from production orders is conceptualized here, the underlying models and scheduling engine provide a solid foundation for implementing end-to-end production workflows.