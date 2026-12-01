# Production Order Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [statusTransition model](file://backend/src/model/statusTransition/statusTransition.ts)
- [BOM resolver](file://backend/src/model/bom/resolver.ts)
- [PRD section 13.1–13.2](file://.agents/PRD.md)
- [production order lifecycle migration](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql)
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
This document describes the production order data model and its operational behavior for multi-item production orders. It focuses on:
- The `ProductionOrder` and `ProductionOrderItem` entities.
- The production order lifecycle states and transitions.
- The relationship between a production order and its items.
- Order creation, item breakdown, scheduling, and completion flows.
- Integration with Bill of Materials (BOM) for material requirements.
- Relationship with production routing stages through work orders.

The goal is to make the model understandable for both technical and non-technical readers while preserving precise code-level references.

## Project Structure
The production order domain spans three main layers:
- Database schema: defines entities, enums, relations, and constraints.
- Model layer: implements business logic for order creation, updates, scheduling, capacity, realization, and schedule overrides.
- Controller layer: validates API inputs, enforces status rules, and exposes endpoints for order management, scheduling, and daily realization.

```mermaid
graph TB
Client["Client or Admin UI"] --> Controller["Production Order Controller"]
Controller --> Model["Production Order Model"]
Model --> Schema["Prisma Schema"]
Model --> BomResolver["BOM Resolver"]
Model --> Routing["Production Routing & Work Orders"]
```

**Diagram sources**
- [production-order controller:1-422](file://backend/src/controller/production-order/production-order.ts#L1-L422)
- [production-order.ts:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [schema.prisma:598-789](file://backend/prisma/schema.prisma#L598-L789)
- [BOM resolver:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)

**Section sources**
- [schema.prisma:598-789](file://backend/prisma/schema.prisma#L598-L789)
- [production-order.ts:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [production-order controller:1-422](file://backend/src/controller/production-order/production-order.ts#L1-L422)

## Core Components
The core production order components are:
- `ProductionOrder`: represents a master production plan for a period, including order number, label, total quantity, status, and start date.
- `ProductionOrderItem`: represents one variant line in an order, including quantity and priority.
- Related models used by the production order workflow:
  - `ProductionCapacity`: per-stage capacity configuration for an order.
  - `ProductionRealization`: daily actual output per variant.
  - `ProductionRealizationStage`: daily aggregated output per stage.
  - `ProductionScheduleTargetEdit` and `ProductionScheduleAllocEdit`: manual schedule overrides.
  - `ProductionWorkOrder`: execution unit linked to a routing stage.

Key relationships:
- One `ProductionOrder` has many `ProductionOrderItem`s.
- Each `ProductionOrderItem` links to a `ProductVariant`.
- `ProductionOrder` connects to capacities, realizations, schedule edits, daily results, and work orders.

**Section sources**
- [schema.prisma:598-789](file://backend/prisma/schema.prisma#L598-L789)

## Architecture Overview
The production order system follows a layered architecture:
- Controller handles HTTP requests, input validation, and error mapping.
- Model encapsulates business operations such as creating orders, updating totals, managing capacities, computing schedules, and recording realizations.
- Schema defines persistent state and integrity constraints.
- BOM resolver computes theoretical material requirements based on effective BOMs.
- Routing and work orders connect planned production to execution stages.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Controller"
participant Model as "Model"
participant DB as "Database"
participant BOM as "BOM Resolver"
Client->>Controller : Create production order
Controller->>Controller : Validate nomor, periode, status, items
Controller->>Model : createOrder(data)
Model->>DB : Insert ProductionOrder + items
Model->>DB : Initialize default capacities
Model-->>Controller : Order with items
Controller-->>Client : 201 Created
Client->>Controller : GET schedule
Controller->>Model : buildSchedule(items, capacities, overrides)
Model->>DB : Read order, items, capacities, edits
Model-->>Controller : Schedule rows + meta
Controller-->>Client : 200 OK
Client->>Controller : Save daily realization
Controller->>Model : saveRealisasi(orderId, tanggal, items)
Model->>DB : Upsert daily realization rows
Model-->>Controller : Saved rows
Controller-->>Client : 200 OK
```

**Diagram sources**
- [production-order controller:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order controller:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order controller:341-379](file://backend/src/controller/production-order/saveRealisasiHandler implementation:341-379](file://backend/src/controller/production-order/production-order.ts#L341-L379)
- [production-order.ts:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)
- [production-order.ts:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)

## Detailed Component Analysis

### ProductionOrder Entity
`ProductionOrder` is the central planning entity. It stores:
- Unique order number (`nomor`).
- Planning period (`periode`).
- Optional label.
- Total quantity (`totalQty`) derived from items.
- Lifecycle status.
- Planned production start date (`mulaiProduksi`).
- Timestamps.

It relates to:
- Items: one-to-many.
- Capacities: per-stage capacity entries.
- Realizations: daily actual outputs.
- Stage realizations: daily aggregated outputs per stage.
- Schedule target and allocation edits: manual overrides.
- Daily production results.
- Work orders: execution units per routing stage.

Complexity considerations:
- `totalQty` is maintained by summing item quantities.
- Status is constrained by an enum and validated at the controller layer.

**Section sources**
- [schema.prisma:598-629](file://backend/prisma/schema.prisma#L598-L629)
- [production-order.ts:48-60](file://backend/src/model/production-order/production-order.ts#L48-L60)

### ProductionOrderItem Entity
`ProductionOrderItem` represents a single variant line within a production order. It includes:
- Foreign key to `ProductionOrder`.
- Foreign key to `ProductVariant`.
- Quantity and priority.
- Timestamps.

Constraints:
- Unique combination of `orderId` and `variantId`, preventing duplicate variant lines.
- Indexes optimize queries by order and variant.

Relationship implications:
- Multi-item orders are modeled naturally by multiple rows.
- Priority influences scheduling and processing order.

**Section sources**
- [schema.prisma:631-646](file://backend/prisma/schema.prisma#L631-L646)
- [production-order.ts:131-157](file://backend/src/model/production-order/production-order.ts#L131-L157)

### Production Order Lifecycle States and Transitions
The lifecycle states defined in the schema are:
- DRAFT
- RELEASED
- IN_PROGRESS
- COMPLETED
- CLOSED
- BATAL

The PRD documents the intended transition flow:
- Draft to Released: route and inputs are determined.
- Released to In Progress: first consumption is recorded.
- In Progress to Completed: output is recorded and yield is calculated.
- Completed to Closed: related QC stage is completed.
- Closed orders cannot be changed.

The controller enforces allowed statuses via a validation list. A migration also standardized the enum values.

```mermaid
stateDiagram-v2
[*] --> DRAFT
DRAFT --> RELEASED : "Route and inputs determined"
RELEASED --> IN_PROGRESS : "First consumption recorded"
IN_PROGRESS --> COMPLETED : "Output recorded and yield calculated"
COMPLETED --> CLOSED : "QC stage completed"
DRAFT --> BATAL : "Cancelled"
RELEASED --> BATAL : "Cancelled"
IN_PROGRESS --> BATAL : "Cancelled"
COMPLETED --> BATAL : "Cancelled"
```

**Diagram sources**
- [schema.prisma:598-605](file://backend/prisma/schema.prisma#L598-L605)
- [PRD section 13.1–13.2:205-221](file://.agents/PRD.md#L205-L221)
- [production-order controller:34-34](file://backend/src/controller/production-order/production-order.ts#L34-L34)
- [production order lifecycle migration:1-8](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql#L1-L8)

**Section sources**
- [schema.prisma:598-605](file://backend/prisma/schema.prisma#L598-L605)
- [PRD section 13.1–13.2:205-221](file://.agents/PRD.md#L205-L221)
- [production-order controller:34-34](file://backend/src/controller/production-order/production-order.ts#L34-L34)
- [production order lifecycle migration:1-8](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql#L1-L8)

### Order Creation Process
Order creation involves:
- Validating required fields: order number, period, optional status, optional start date.
- Validating items array: each item must have a valid variant ID, non-negative quantity, and optional non-negative priority.
- Creating the order with computed total quantity.
- Initializing default capacity stages for immediate capacity planning.
- Returning the created order with expanded item details.

```mermaid
flowchart TD
Start(["Create Order Request"]) --> ValidateFields["Validate nomor, periode, status, mulaiProduksi"]
ValidateFields --> ValidateItems{"Items provided?"}
ValidateItems --> |No| CreateOrder["Create ProductionOrder<br/>totalQty = 0"]
ValidateItems --> |Yes| ValidateEachItem["Validate variantId, qty, priority"]
ValidateEachItem --> CreateOrderWithItems["Create ProductionOrder + items"]
CreateOrder --> InitCapacities["Initialize default capacity stages"]
CreateOrderWithItems --> InitCapacities
InitCapacities --> ReturnOrder["Return order with items"]
```

**Diagram sources**
- [production-order controller:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order.ts:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)

**Section sources**
- [production-order controller:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order.ts:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)

### Item Breakdown Calculations and Scheduling
The model supports:
- Per-variant item breakdown with quantity and priority.
- Automatic total quantity synchronization when items change.
- Capacity configuration per stage.
- Schedule generation using capacities, preparation days, QC days, and manual overrides.
- Manual target edits per stage and per day.
- Manual allocation edits per variant and per day, with validation that total allocations do not exceed master item quantities.

```mermaid
flowchart TD
Start(["Get Schedule"]) --> LoadOrder["Load order, items, capacities"]
LoadOrder --> LoadEdits["Load target and allocation edits"]
LoadEdits --> BuildSchedule["buildSchedule(items, capacities, prepDays, qcDays, akhirBulan, mulaiProduksi, overrides)"]
BuildSchedule --> ApplyOverrides["Apply manual overrides"]
ApplyOverrides --> ReturnSchedule["Return schedule rows, rincian, meta, overrides"]
```

**Diagram sources**
- [production-order controller:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts:355-442](file://backend/src/model/production-order/production-order.ts#L355-L442)

**Section sources**
- [production-order controller:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts:159-162](file://backend/src/model/production-order/production-order.ts#L159-L162)
- [production-order.ts:355-442](file://backend/src/model/production-order/production-order.ts#L355-L442)

### Material Requirements and BOM Integration
Material requirements are computed through the BOM resolver:
- Effective BOM selection considers active version and validity dates.
- Hierarchy expansion supports subassemblies and nested components.
- Scrap percentage is applied to component quantities.
- Ambiguity detection prevents selecting multiple effective BOMs.
- Cycle detection prevents infinite recursion in BOM graphs.
- Incomplete expansions are flagged when child BOMs are missing or not effective.

```mermaid
flowchart TD
Start(["Explode BOM"]) --> PickEffective["Pick effective BOM by date and activity"]
PickEffective --> CheckAmbiguity{"Multiple effective BOMs?"}
CheckAmbiguity --> |Yes| ErrorAmbiguous["Throw ambiguous BOM error"]
CheckAmbiguity --> |No| WalkHierarchy["Walk BOM hierarchy"]
WalkHierarchy --> ExpandSubassembly{"Component is subassembly?"}
ExpandSubassembly --> |Yes| Recurse["Recurse into child BOM"]
ExpandSubassembly --> |No| AggregateLeaf["Aggregate leaf item quantities"]
Recurse --> DetectCycle{"Cycle detected?"}
DetectCycle --> |Yes| ErrorCycle["Throw cycle error"]
DetectCycle --> |No| Continue["Continue expansion"]
AggregateLeaf --> Continue
Continue --> ReturnExplosion["Return explosion lines and completeness flag"]
```

**Diagram sources**
- [BOM resolver:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [BOM resolver:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [BOM resolver:224-275](file://backend/src/model/bom/resolver.ts#L224-L275)

**Section sources**
- [BOM resolver:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [BOM resolver:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [BOM resolver:224-275](file://backend/src/model/bom/resolver.ts#L224-L275)

### Relationship with Production Routing Stages
Production routing stages define the sequence of production steps and associated departments. Work orders link a production order to a specific routing stage and track execution status and timestamps.

Key points:
- `ProductionRoutingStage` belongs to a routing and has a sequence.
- Input and output items can be defined per stage.
- `ProductionWorkOrder` ties a production order to a routing stage and tracks lifecycle events like release, start, completion, and closure.

```mermaid
classDiagram
class ProductionOrder {
+id
+nomor
+periode
+label
+totalQty
+status
+mulaiProduksi
}
class ProductionWorkOrder {
+id
+number
+orderId
+routingStageId
+plannedQty
+status
+releasedAt
+startedAt
+completedAt
+closedAt
}
class ProductionRoutingStage {
+id
+routingId
+stage
+sequence
+divisiId
}
ProductionOrder "1" --> "*" ProductionWorkOrder : "has many"
ProductionWorkOrder "*" --> "1" ProductionRoutingStage : "belongs to"
```

**Diagram sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)
- [schema.prisma:1318-1337](file://backend/prisma/schema.prisma#L1318-L1337)

**Section sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)
- [schema.prisma:1318-1337](file://backend/prisma/schema.prisma#L1318-L1337)

### Status Update Workflow
Status updates are handled by the controller with strict validation:
- Allowed statuses are enforced.
- Errors map to appropriate HTTP responses.
- Business rules from the PRD guide expected transitions.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Controller"
participant Model as "Model"
Client->>Controller : Update order status
Controller->>Controller : Validate status value
Controller->>Model : updateOrder(id, data)
Model-->>Controller : Updated order
Controller-->>Client : 200 OK or error response
```

**Diagram sources**
- [production-order controller:103-123](file://backend/src/controller/production-order/production-order.ts#L103-L123)
- [production-order.ts:104-125](file://backend/src/model/production-order/production-order.ts#L104-L125)

**Section sources**
- [production-order controller:103-123](file://backend/src/controller/production-order/production-order.ts#L103-L123)
- [production-order.ts:104-125](file://backend/src/model/production-order/production-order.ts#L104-L125)

### Order Completion Process
Order completion involves recording daily realizations:
- Daily actual output per variant.
- Daily aggregated output per stage.
- Validation ensures only valid variants and non-negative quantities.
- Transactions ensure consistency when saving multiple rows.

```mermaid
flowchart TD
Start(["Save Realization"]) --> ValidateDate["Validate tanggal"]
ValidateDate --> ValidateItems["Validate items array"]
ValidateItems --> ValidateStages{"Stages provided?"}
ValidateStages --> |Yes| ValidateStageRows["Validate stage rows"]
ValidateStages --> |No| SkipStages["Skip stage save"]
ValidateStageRows --> SaveItems["saveRealisasi(orderId, tanggal, items)"]
SkipStages --> SaveItems
SaveItems --> SaveStages["saveRealisasiStages(orderId, tanggal, tahapan)"]
SaveStages --> ReturnSaved["Return saved items and stages"]
```

**Diagram sources**
- [production-order controller:341-379](file://backend/src/controller/production-order/production-order.ts#L341-L379)
- [production-order.ts:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order.ts:322-340](file://backend/src/model/production-order/production-order.ts#L322-L340)

**Section sources**
- [production-order controller:341-379](file://backend/src/controller/production-order/production-order.ts#L341-L379)
- [production-order.ts:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order.ts:322-340](file://backend/src/model/production-order/production-order.ts#L322-L340)

## Dependency Analysis
The production order module depends on:
- Prisma client for database access.
- BOM resolver for material requirement calculations.
- Status transition utilities for configurable transitions.
- Routing and work order models for execution tracking.

```mermaid
graph LR
Controller["Production Order Controller"] --> Model["Production Order Model"]
Model --> Prisma["Prisma Client"]
Model --> BOM["BOM Resolver"]
Model --> Routing["Routing & Work Orders"]
Model --> StatusTrans["Status Transition Model"]
```

**Diagram sources**
- [production-order controller:1-33](file://backend/src/controller/production-order/production-order.ts#L1-L33)
- [production-order.ts:1-3](file://backend/src/model/production-order/production-order.ts#L1-L3)
- [statusTransition model:1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)
- [BOM resolver:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)

**Section sources**
- [production-order controller:1-33](file://backend/src/controller/production-order/production-order.ts#L1-L33)
- [production-order.ts:1-3](file://backend/src/model/production-order/production-order.ts#L1-L3)
- [statusTransition model:1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)
- [BOM resolver:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)

## Performance Considerations
- Total quantity recalculation: When adding, updating, or deleting items, the model recalculates `totalQty` by scanning all items for the order. For large item sets, consider batching updates or caching totals.
- Schedule computation: `buildSchedule` reads order, items, capacities, and edits; it may be expensive if called frequently. Cache schedule results where appropriate and invalidate on relevant changes.
- BOM explosion: Recursive expansion with depth limits and cycle detection protects against performance issues, but deep hierarchies still incur cost. Limit explosion scope to needed variants and use effective BOM filtering.
- Realization saves: Transactions delete and recreate daily rows; batch writes reduce round-trips.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate order number: The controller maps unique constraint errors to a conflict response. Ensure order numbers are unique before creation.
- Invalid status: The controller rejects unsupported status values. Use only allowed statuses.
- Missing production order: Many model functions throw a not-found error when the order does not exist. Verify the order ID.
- Variant not in order: Schedule allocation edits validate that the variant exists in the order’s items. Add the variant to the order first.
- Allocation exceeds master quantity: The model prevents allocating more than the master item quantity across days. Adjust allocations accordingly.
- BOM ambiguity: Multiple effective BOMs for the same product or subassembly cause errors. Deactivate or adjust validity dates to resolve ambiguity.
- BOM cycle: Nested subassembly references create cycles. Restructure BOM hierarchy to remove cycles.

**Section sources**
- [production-order controller:97-100](file://backend/src/controller/production-order/production-order.ts#L97-L100)
- [production-order controller:108-110](file://backend/src/controller/production-order/production-order.ts#L108-L110)
- [production-order.ts:189-192](file://backend/src/model/production-order/production-order.ts#L189-L192)
- [production-order.ts:409-412](file://backend/src/model/production-order/production-order.ts#L409-L412)
- [production-order.ts:433-435](file://backend/src/model/production-order/production-order.ts#L433-L435)
- [BOM resolver:86-92](file://backend/src/model/bom/resolver.ts#L86-L92)
- [BOM resolver:148-151](file://backend/src/model/bom/resolver.ts#L148-L151)

## Conclusion
The production order model centers on `ProductionOrder` and `ProductionOrderItem`, providing a robust foundation for multi-item manufacturing plans. The lifecycle states and transitions align with operational expectations documented in the PRD. The model integrates scheduling, capacity planning, daily realization, and BOM-driven material requirements. Routing and work orders connect planning to execution. By following the validation rules, transactional safeguards, and BOM resolution logic, teams can reliably manage production orders from draft through completion.

[No sources needed since this section summarizes without analyzing specific files]