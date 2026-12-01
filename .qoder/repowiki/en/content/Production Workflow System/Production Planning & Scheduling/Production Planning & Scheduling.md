# Production Planning & Scheduling

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [PRD.md](file://.agents/PRD.md)
- [migration 20261029110000_production_order_lifecycle](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql)
- [seed-production-order.ts](file://backend/prisma/seed-production-order.ts)
- [kapasitas-produksi-oktober-2026.ts](file://backend/prisma/data/kapasitas-produksi-oktober-2026.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)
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
This document explains the production planning and scheduling system for the RSV Helmet application. It covers the production order lifecycle, capacity planning, resource allocation, schedule optimization, BOM-to-material integration, dashboard interfaces, and conflict resolution when multiple orders compete for resources. The system is implemented as a backend API with Prisma data models, a pure scheduling algorithm, and frontend planning components.

## Project Structure
The production planning and scheduling capability spans:
- Data model layer: Prisma schema defines production orders, capacities, realizations, routing, BOMs, inventory movements, and related entities.
- Business logic layer: Production order model functions manage CRUD, capacity replacement, realization recording, and schedule overrides.
- Scheduling engine: A pure function builds daily schedules from demand, capacity, fixed days, and manual overrides.
- Controller layer: HTTP handlers validate inputs, call business logic, and return structured responses including schedule rows, stage details, and override metadata.
- Frontend layer: API types and PlanProduction UI components expose planning visibility, capacity editing, material requirements, and schedule interaction.

```mermaid
graph TB
subgraph "Frontend"
FE_API["frontend/src/api/productionOrders.ts"]
FE_PLAN["PlanProduction UI"]
end
subgraph "Backend API"
CTRL["controller/production-order/production-order.ts"]
end
subgraph "Business Logic"
MODEL["model/production-order/production-order.ts"]
SCHED["model/production-order/schedule.ts"]
end
subgraph "Data Layer"
PRISMA["prisma/schema.prisma"]
end
FE_API --> CTRL
FE_PLAN --> FE_API
CTRL --> MODEL
CTRL --> SCHED
MODEL --> PRISMA
SCHED --> PRISMA
```

**Diagram sources**
- [production-orders controller](file://backend/src/controller/production-order/production-order.ts)
- [production-order model](file://backend/src/model/production-order/production-order.ts)
- [schedule engine](file://backend/src/model/production-order/schedule.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)

**Section sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)

## Core Components
- ProductionOrder and ProductionOrderItem define the master production plan per period, with item-level variant quantities and priorities.
- ProductionCapacity stores per-stage capacity inputs such as weekday/Saturday capacity, start/end dates, working days, total capacity, notes, and sequence.
- ProductionRealization and ProductionRealizationStage store actual output per variant/date and per stage/date.
- ProductionScheduleTargetEdit and ProductionScheduleAllocEdit store manual overrides for daily stage targets and per-variant daily allocations.
- ProductionRouting and ProductionRoutingStage define global routing stages, divisions, input/output items, and work orders.
- BOM and Subassembly models support hierarchical material definitions for finished goods and semi-finished assemblies.
- Inventory movement and stock balance models provide material availability tracking across locations and lots.

Key responsibilities:
- Order lifecycle management and status enforcement.
- Capacity planning per stage per order.
- Automatic schedule generation with manual override support.
- Realization recording and comparison against planned schedule.
- Material requirement explosion through BOM and consumption via inventory movements.

**Section sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

## Architecture Overview
The production planning flow starts with creating a production order, defining its items and priorities, then entering capacity per stage. The scheduler computes daily targets and allocates variants to days based on working hours, fixed preparation/QC days, and manual overrides. Actual production is recorded as realizations, which can be compared against the generated schedule. Material requirements are derived from BOMs and checked against available inventory through inventory movements and stock balances.

```mermaid
sequenceDiagram
participant Planner as "Planner UI"
participant API as "Controller"
participant Model as "ProductionOrder Model"
participant Scheduler as "buildSchedule"
participant DB as "Prisma Schema"
Planner->>API : Create production order
API->>Model : createOrder(data)
Model->>DB : Insert ProductionOrder + items + default capacities
API-->>Planner : Order created
Planner->>API : Replace capacities
API->>Model : replaceCapacities(orderId, capacities)
Model->>DB : Upsert ProductionCapacity per stage
Planner->>API : GET /orders/ : id/schedule
API->>Model : getCapacities + getScheduleEdits
API->>Scheduler : buildSchedule(items, capacities, prepDays, qcDays, akhirBulan, mulaiProduksi, overrides)
Scheduler-->>API : rows, rincian, meta
API-->>Planner : Schedule + overrides + stage details
Planner->>API : Save realization
API->>Model : saveRealisasi/saveRealisasiStages
Model->>DB : Insert/update ProductionRealization / ProductionRealizationStage
```

**Diagram sources**
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [production-order model](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

## Detailed Component Analysis

### Production Order Lifecycle
The intended lifecycle is:
- DRAFT → RELEASED → IN_PROGRESS → COMPLETED → CLOSED
- BATAL is an alternative terminal state.

The migration normalizes legacy statuses to the current enum values. The controller validates allowed status transitions at the API boundary. The PRD documents the expected meaning of each transition and that CLOSED orders cannot be changed.

```mermaid
stateDiagram-v2
[*] --> DRAFT
DRAFT --> RELEASED : "route and inputs defined"
RELEASED --> IN_PROGRESS : "first consumption recorded"
IN_PROGRESS --> COMPLETED : "output recorded, yield calculated"
COMPLETED --> CLOSED : "QC completed"
DRAFT --> BATAL : "cancelled"
RELEASED --> BATAL : "cancelled"
IN_PROGRESS --> BATAL : "cancelled"
COMPLETED --> BATAL : "cancelled"
CLOSED --> [*]
BATAL --> [*]
```

**Diagram sources**
- [migration 20261029110000_production_order_lifecycle](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql)
- [PRD.md](file://.agents/PRD.md)

**Section sources**
- [PRD.md:211-221](file://.agents/PRD.md#L211-L221)
- [migration 20261029110000_production_order_lifecycle:1-8](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql#L1-L8)
- [production-order controller:34-123](file://backend/src/controller/production-order/production-order.ts#L34-L123)

### Capacity Planning and Resource Allocation
Capacity is entered per stage per order. Default capacity stages are seeded automatically when an order is created; users fill numeric fields like weekday/Saturday capacity, start/end dates, working days, total capacity, notes, and sequence. The controller enforces integer constraints and date validity.

```mermaid
flowchart TD
Start(["Create Order"]) --> SeedDefault["Seed default capacity stages"]
SeedDefault --> UserInput["User enters capacity per stage"]
UserInput --> Validate["Validate integers, dates, notes"]
Validate --> Persist["Persist ProductionCapacity"]
Persist --> ScheduleBuild["buildSchedule uses capacity rates"]
```

**Diagram sources**
- [production-order model](file://backend/src/model/production-order/production-order.ts)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)

**Section sources**
- [production-order model:38-46](file://backend/src/model/production-order/production-order.ts#L38-L46)
- [production-order model:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [production-order controller:153-193](file://backend/src/controller/production-order/production-order.ts#L153-L193)
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)
- [kapasitas-produksi-oktober-2026.ts:1-12](file://backend/prisma/data/kapasitas-produksi-oktober-2026.ts#L1-L12)

### Automated Scheduling Algorithm
The scheduling engine is a pure function that:
- Computes demand per stage from order items (decal solid/motif follow style grouping).
- Applies working hours: weekdays 7 hours, Saturday 3.5 hours, Sunday 0.
- Respects fixed preparation and QC days.
- Enforces sequential group anchors: Buffing/BaseCoat → Decal Solid/Motif → Top Coat/Perakitan/QC.
- Allocates daily Top Coat budget to variant queues ordered by priority and size sequence.
- Honors manual overrides for stage targets and per-variant daily allocations.
- Produces rows for display and rincian for stage-level detail.
- Adds month-end tail rows labeled Penyesuaian and final QC & Packing when requested.

```mermaid
flowchart TD
Input["Items + Capacities + Prep/QC Days + Overrides"] --> Demand["Compute stage demand"]
Demand --> Anchors["Apply group anchors and start dates"]
Anchors --> DailyLoop["Iterate days until done or stall guard"]
DailyLoop --> WorkingHours["Set working hours by day-of-week"]
WorkingHours --> FixedDays["Mark fixed prep/QC days"]
FixedDays --> Targets["Apply manual target overrides"]
Targets --> Allocate["Allocate Top Coat budget to variant queue"]
Allocate --> StageDetail["Populate stage rincian"]
StageDetail --> Tail["Add month-end tail if requested"]
Tail --> Output["Rows + Meta + Rincian"]
```

**Diagram sources**
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)

**Section sources**
- [schedule.ts:22-22](file://backend/src/model/production-order/schedule.ts#L22-L22)
- [schedule.ts:92-117](file://backend/src/model/production-order/schedule.ts#L92-L117)
- [schedule.ts:194-200](file://backend/src/model/production-order/schedule.ts#L194-L200)
- [schedule.ts:202-237](file://backend/src/model/production-order/schedule.ts#L202-L237)
- [schedule.ts:271-311](file://backend/src/model/production-order/schedule.ts#L271-L311)
- [schedule.ts:339-343](file://backend/src/model/production-order/schedule.ts#L339-L343)
- [schedule.ts:351-522](file://backend/src/model/production-order/schedule.ts#L351-L522)
- [schedule.ts:524-653](file://backend/src/model/production-order/schedule.ts#L524-L653)

### BOM Requirements and Material Availability Integration
BOMs define hierarchical materials for products and subassemblies. Production consumes materials through HasilProduksiHarian and PemakaianMaterialItem, while inventory movements and stock balances track availability across locations and lots. The seed script configures global routings and variant BOMs, linking items to routing stages and divisions.

```mermaid
erDiagram
PRODUCTION_ORDER ||--o{ PRODUCTION_ORDER_ITEM : contains
PRODUCTION_ORDER ||--o{ PRODUCTION_CAPACITY : has
PRODUCTION_ORDER ||--o{ PRODUCTION_REALIZATION : records
PRODUCTION_ORDER ||--o{ PRODUCTION_REALIZATION_STAGE : records_by_stage
PRODUCTION_ORDER ||--o{ PRODUCTION_SCHEDULE_TARGET_EDIT : overrides_targets
PRODUCTION_ORDER ||--o{ PRODUCTION_SCHEDULE_ALLOC_EDIT : overrides_allocs
PRODUCT_VARIANT ||--o{ BOM : produced_by
SUBASSEMBLY ||--o{ BOM : produced_by
BOM ||--o{ BOM_ITEM : composed_of
ITEM ||--o{ BOM_ITEM : consumed_by
PEMAKAIAN_MATERIAL_ITEM ||--o{ HASIL_PRODUKSI_PEMAKIAAN : consumed_in_production
HASIL_PRODUKSI_HARIAN ||--o{ HASIL_PRODUKSI_HARIAN_ITEM : produces
INVENTORY_MOVEMENT ||--o| STOCK_BALANCE : updates
```

**Diagram sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

### Dashboard Interfaces for Planning Visibility
Frontend API types define the production order status set used by the UI. The PlanProduction module includes tabs for capacity, master data, material requirements, schedule, summary charts, and production dashboard visibility. These components consume the same endpoints that drive the scheduling engine and capacity model.

```mermaid
graph LR
UI_Master["Master Tab"] --> API_Master["GET orders / POST orders"]
UI_Capacity["Capacity Tab"] --> API_Capacity["GET/PUT capacities"]
UI_Material["Material Requirements Tab"] --> API_BOM["GET BOMs / material views"]
UI_Schedule["Schedule Tab"] --> API_Schedule["GET schedule + overrides"]
UI_Dashboard["Production Dashboard Tab"] --> API_Realization["GET/POST realization"]
```

**Diagram sources**
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)

**Section sources**
- [productionOrders.ts:1-13](file://frontend/src/api/productionOrders.ts#L1-L13)
- [production-order controller:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)

### Conflict Resolution When Multiple Orders Compete for Resources
The current implementation resolves conflicts primarily at the order level:
- Manual allocation edits enforce that the total allocated quantity per variant does not exceed the master order quantity. Attempting to exceed this limit returns a conflict response.
- The scheduler blocks automatic allocation on dates where a variant has been manually pinned, preventing double-counting between auto and manual allocations.
- Stage-level rincian allows parallel processing across stages, reflecting realistic shop-floor behavior where stages overlap.

For multi-order contention across shared resources or time slots, the system currently relies on:
- Order priorities and variant priorities to shape allocation order within a single order.
- Manual overrides to explicitly assign scarce resources to specific dates.
- Capacity planning per order stage to reflect local resource limits.

A future enhancement could introduce a global optimizer that considers multiple orders, shared capacities, and due dates, but that is not present in the current codebase.

**Section sources**
- [production-order model:395-442](file://backend/src/model/production-order/production-order.ts#L395-L442)
- [production-order controller:400-421](file://backend/src/controller/production-order/production-order.ts#L400-L421)
- [schedule.ts:300-311](file://backend/src/model/production-order/schedule.ts#L300-L311)

### Concrete Examples

#### Creating a Production Order
- Provide nomor, periode, optional label/status/mulaiProduksi, and items array with variantId, qty, and optional priority.
- The model creates the order, sets totalQty, seeds default capacity stages, and persists items.
- The controller validates required fields, status enum, and item constraints.

Example path references:
- [createOrderHandler:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [createOrder:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)
- [DEFAULT_CAPACITY_STAGES:38-46](file://backend/src/model/production-order/production-order.ts#L38-L46)

#### Allocating Resources via Capacity Editing
- Replace all capacity rows for an order with validated weekday/Saturday capacities, start/end dates, working days, total capacity, notes, and sequence.
- The controller validates each row and persists them atomically.

Example path references:
- [replaceCapacitiesHandler:179-193](file://backend/src/controller/production-order/production-order.ts#L179-L193)
- [replaceCapacities:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)

#### Managing Production Schedules
- GET schedule returns rows, rincian, meta, and override keys.
- Save schedule target edit pins daily stage targets.
- Save schedule allocation edit pins per-variant daily quantities with set/add modes and enforces master quantity limits.

Example path references:
- [getScheduleHandler:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [saveScheduleTargetHandler:382-398](file://backend/src/controller/production-order/production-order.ts#L382-L398)
- [saveScheduleAllocHandler:400-421](file://backend/src/controller/production-order/production-order.ts#L400-L421)
- [buildSchedule:202-237](file://backend/src/model/production-order/schedule.ts#L202-L237)

#### Recording Realization
- Save realization per variant/date and/or per stage/date.
- The model deletes prior rows for the day and inserts new ones in a transaction.
- Finish-good counts can be suggested from produced barang records.

Example path references:
- [saveRealisasiHandler:341-380](file://backend/src/controller/production-order/production-order.ts#L341-L380)
- [saveRealisasi:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [getFinishgoodCounts:257-278](file://backend/src/model/production-order/production-order.ts#L257-L278)

## Dependency Analysis
The production planning subsystem depends on:
- Prisma schema for all persistent entities.
- Controller for request validation and orchestration.
- Model for domain operations and transactions.
- Scheduler for deterministic schedule computation.
- Frontend API types for consistent status handling.

```mermaid
graph TB
SCHEMA["schema.prisma"]
CTRL["controller/production-order/production-order.ts"]
MODEL["model/production-order/production-order.ts"]
SCHED["model/production-order/schedule.ts"]
FE["frontend/src/api/productionOrders.ts"]
FE --> CTRL
CTRL --> MODEL
CTRL --> SCHED
MODEL --> SCHEMA
SCHED --> SCHEMA
```

**Diagram sources**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [production-order model](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)

**Section sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [production-order model](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)

## Performance Considerations
- The scheduler is a pure function with bounded loops and guards to prevent infinite runs. It uses small queues per stage and per variant, making daily allocation O(n) per day with n being the number of variants.
- Working hours and fixed-day checks are constant-time operations per day.
- Month-end tail generation is linear in the number of buffer days.
- Database writes use transactions for atomicity during capacity replacement and realization saves.
- Indexes on orderId, tanggal, stage, and variantId improve query performance for schedule reads and realization queries.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate order number: The controller maps unique constraint errors to a conflict response indicating the order number already exists.
- Missing order or item: Not found errors are mapped to 404 responses with clear messages.
- Invalid status: The controller validates status against the allowed enum and rejects invalid values.
- Exceeding master allocation: Saving schedule allocation beyond the order item quantity returns a conflict error message.
- Invalid dates or non-integer fields: Controllers validate dates and integers before calling model functions.

Operational tips:
- Use GET schedule with ?sampai=YYYY-MM-DD to constrain the schedule to a month and add adjustment/QC tail rows.
- Use manual target and allocation edits to resolve bottlenecks without changing capacity inputs.
- Compare realisasi with schedule rows to identify under- or over-performance per variant and stage.

**Section sources**
- [production-order controller:77-123](file://backend/src/controller/production-order/production-order.ts#L77-L123)
- [production-order controller:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order controller:341-421](file://backend/src/controller/production-order/production-order.ts#L341-L421)
- [production-order model:395-442](file://backend/src/model/production-order/production-order.ts#L395-L442)

## Conclusion
The production planning and scheduling system combines robust data modeling, explicit capacity planning, and a deterministic scheduling algorithm with strong manual override capabilities. The lifecycle states are clearly defined and enforced at the API boundary. Material requirements integrate with BOMs and inventory movements, while the frontend provides comprehensive planning visibility. For multi-order resource contention, manual overrides and order priorities provide practical control, with room for future global optimization enhancements.

[No sources needed since this section summarizes without analyzing specific files]