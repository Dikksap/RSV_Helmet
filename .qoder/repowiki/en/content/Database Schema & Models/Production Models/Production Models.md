# Production Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [seed-production-order.ts](file://backend/prisma/seed-production-order.ts)
- [kapasitas-produksi-oktober-2026.ts](file://backend/prisma/data/kapasitas-produksi-oktober-2026.ts)
- [20261029113000_production_stage_work_orders/migration.sql](file://backend/prisma/migrations/20261029113000_production_stage_work_orders/migration.sql)
- [20260925145305_add_schedule_override_edits/migration.sql](file://backend/prisma/migrations/20260925145305_add_schedule_override_edits/migration.sql)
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
This document describes the production data model and workflow for the production module. It focuses on:

- Production planning entities: `ProductionOrder`, `ProductionOrderItem`.
- Stage-level execution entities: `ProductionWorkOrder` linked to routing stages.
- Daily tracking entities: `ProductionRealization` (per item variant) and `ProductionRealizationStage` (per stage).
- Capacity planning entity: `ProductionCapacity`.
- Scheduling override models: `ProductionScheduleTargetEdit` and `ProductionScheduleAllocEdit`.
- The production order lifecycle from `DRAFT` to `CLOSED`, including work order breakdowns, capacity calculations, and real-time production tracking mechanisms.

The documentation is grounded in the Prisma schema, the production order service implementation, and the pure scheduling algorithm.

## Project Structure
The production domain lives primarily under:

- Database schema: `backend/prisma/schema.prisma`.
- Production order business logic: `backend/src/model/production-order/production-order.ts`.
- Pure scheduling engine: `backend/src/model/production-order/schedule.ts`.
- Seed data and migration files that introduce or evolve production tables.

```mermaid
graph TB
subgraph "Database Schema"
PO["ProductionOrder"]
POI["ProductionOrderItem"]
PC["ProductionCapacity"]
PR["ProductionRealization"]
PRS["ProductionRealizationStage"]
PW["ProductionWorkOrder"]
PSTE["ProductionScheduleTargetEdit"]
PSAE["ProductionScheduleAllocEdit"]
end
subgraph "Backend Logic"
POService["production-order.ts"]
Scheduler["schedule.ts"]
end
PO --> POI
PO --> PC
PO --> PR
PO --> PRS
PO --> PSTE
PO --> PSAE
PO --> PW
POService --> PO
POService --> PC
POService --> PR
POService --> PRS
POService --> PSTE
POService --> PSAE
Scheduler --> PO
Scheduler --> PC
```

**Diagram sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [production-order.ts:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)

**Section sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [production-order.ts:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)

## Core Components
This section summarizes the core production entities and their responsibilities.

| Entity | Purpose | Key Fields | Relationships |
|---|---|---|---|
| `ProductionOrder` | Master production plan per period | `nomor`, `periode`, `label`, `totalQty`, `status`, `mulaiProduksi` | Items, capacities, realizations, realization stages, schedule edits, work orders, daily results |
| `ProductionOrderItem` | Planned quantity per product variant | `orderId`, `variantId`, `qty`, `priority` | Parent order, product variant |
| `ProductionWorkOrder` | Stage-specific production task | `number`, `orderId`, `routingStageId`, `plannedQty`, `status`, timestamps | Order, routing stage, daily production runs |
| `ProductionRealization` | Actual daily production per item variant | `orderId`, `variantId`, `tanggal`, `qty`, `reject` | Order, product variant |
| `ProductionRealizationStage` | Actual daily production per stage | `orderId`, `tanggal`, `stage`, `qty`, `reject` | Order |
| `ProductionCapacity` | Manual capacity planning per stage per order | `orderId`, `stage`, `kapasitasWeekday`, `kapasitasSabtu`, `mulai`, `selesai`, `hariKerja`, `totalKapasitas`, `catatan`, `urutan` | Order |
| `ProductionScheduleTargetEdit` | Override daily target per stage | `orderId`, `tanggal`, `stage`, `qty` | Order |
| `ProductionScheduleAllocEdit` | Override daily allocation per variant | `orderId`, `variantId`, `tanggal`, `qty` | Order, product variant |

**Section sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)

## Architecture Overview
The production system separates three concerns:

1. **Planning**: `ProductionOrder` and `ProductionOrderItem` define what to produce and how much.
2. **Execution**: `ProductionWorkOrder` breaks the plan into stage-specific tasks tied to routing stages.
3. **Tracking**: `ProductionRealization` and `ProductionRealizationStage` record actual output at item and stage levels.
4. **Scheduling & Capacity**: `ProductionCapacity` defines stage capacity; the scheduler computes planned rows and applies manual overrides stored in `ProductionScheduleTargetEdit` and `ProductionScheduleAllocEdit`.

```mermaid
sequenceDiagram
participant Planner as "Planner"
participant OrderService as "ProductionOrder Service"
participant Scheduler as "buildSchedule"
participant DB as "Prisma Database"
Planner->>OrderService : Create or update ProductionOrder
OrderService->>DB : Persist ProductionOrder + items
Planner->>OrderService : Save ProductionCapacity per stage
OrderService->>DB : Upsert ProductionCapacity
Planner->>Scheduler : buildSchedule(items, capacities, overrides)
Scheduler-->>Planner : Schedule rows + meta + stage details
Planner->>OrderService : Save schedule overrides
OrderService->>DB : Upsert ProductionScheduleTargetEdit / ProductionScheduleAllocEdit
Planner->>OrderService : Save daily realizations
OrderService->>DB : Upsert ProductionRealization / ProductionRealizationStage
```

**Diagram sources**
- [production-order.ts:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)
- [production-order.ts:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [production-order.ts:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order.ts:322-340](file://backend/src/model/production-order/production-order.ts#L322-L340)
- [production-order.ts:372-442](file://backend/src/model/production-order/production-order.ts#L372-L442)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)

## Detailed Component Analysis

### ProductionOrder Lifecycle
`ProductionOrder` uses a status enum with states:

- `DRAFT`: Plan created but not released.
- `RELEASED`: Plan approved and ready for scheduling.
- `IN_PROGRESS`: Production has started.
- `COMPLETED`: All planned quantities are considered produced.
- `CLOSED`: Order finalized and closed.
- `BATAL`: Order cancelled.

The default status when creating an order is `DRAFT`. The order also tracks `mulaiProduksi`, which gates when allocation can begin in the scheduler.

```mermaid
stateDiagram-v2
[*] --> DRAFT
DRAFT --> RELEASED : "approve"
RELEASED --> IN_PROGRESS : "start production"
IN_PROGRESS --> COMPLETED : "all demand satisfied"
COMPLETED --> CLOSED : "finalize"
DRAFT --> BATAL : "cancel"
RELEASED --> BATAL : "cancel"
IN_PROGRESS --> BATAL : "cancel"
COMPLETED --> BATAL : "cancel"
```

**Diagram sources**
- [schema.prisma:598-629](file://backend/prisma/schema.prisma#L598-L629)
- [production-order.ts:22-29](file://backend/src/model/production-order/production-order.ts#L22-L29)

**Section sources**
- [schema.prisma:598-629](file://backend/prisma/schema.prisma#L598-L629)
- [production-order.ts:22-29](file://backend/src/model/production-order/production-order.ts#L22-L29)

### ProductionOrderItem
`ProductionOrderItem` represents one line in the master production plan:

- Links an order to a product variant.
- Stores planned quantity and priority.
- Enforces uniqueness per `(orderId, variantId)`.

The total planned quantity for the order is recalculated whenever items change.

```mermaid
classDiagram
class ProductionOrder {
+Int id
+String nomor
+String periode
+String label
+Int totalQty
+StatusProductionOrder status
+DateTime mulaiProduksi
}
class ProductionOrderItem {
+Int id
+Int orderId
+Int variantId
+Int qty
+Int priority
}
ProductionOrder "1" --> "many" ProductionOrderItem : "items"
```

**Diagram sources**
- [schema.prisma:607-646](file://backend/prisma/schema.prisma#L607-L646)
- [production-order.ts:131-162](file://backend/src/model/production-order/production-order.ts#L131-L162)

**Section sources**
- [schema.prisma:631-646](file://backend/prisma/schema.prisma#L631-L646)
- [production-order.ts:131-162](file://backend/src/model/production-order/production-order.ts#L131-L162)

### ProductionWorkOrder: Stage-Specific Work Breakdown
`ProductionWorkOrder` represents a production task for a specific routing stage within an order. It includes:

- A unique work order number.
- Link to the parent order and routing stage.
- Planned quantity for that stage.
- Execution timestamps: `releasedAt`, `startedAt`, `completedAt`, `closedAt`.
- Status lifecycle: `DRAFT`, `RELEASED`, `IN_PROGRESS`, `COMPLETED`, `CLOSED`, `CANCELLED`.

It connects daily production runs through `HasilProduksiHarian`, enabling traceability from stage-level work orders to daily outputs.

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
}
class ProductionOrder
class ProductionRoutingStage
class HasilProduksiHarian
ProductionOrder "1" --> "many" ProductionWorkOrder : "workOrders"
ProductionWorkOrder --> ProductionRoutingStage : "routingStage"
ProductionWorkOrder "1" --> "many" HasilProduksiHarian : "productionRuns"
```

**Diagram sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)
- [20261029113000_production_stage_work_orders/migration.sql:1-32](file://backend/prisma/migrations/20261029113000_production_stage_work_orders/migration.sql#L1-L32)

**Section sources**
- [schema.prisma:648-677](file://backend/prisma/schema.prisma#L648-L677)
- [20261029113000_production_stage_work_orders/migration.sql:1-32](file://backend/prisma/migrations/20261029113000_production_stage_work_orders/migration.sql#L1-L32)

### ProductionRealization and ProductionRealizationStage: Daily Tracking
Two complementary tracking models support daily production reporting:

- `ProductionRealization`: tracks actual output per item variant per day.
- `ProductionRealizationStage`: tracks actual output per stage per day.

Both models store `qty` and `reject`, normalized by local date start-of-day. The service layer provides functions to:

- Read realizations within a date range.
- Read stage realizations within a date range.
- Save daily realizations atomically.
- Compute suggested daily counts from finished goods movement.

```mermaid
flowchart TD
Start(["Save Realization"]) --> ValidateOrder["Validate order exists"]
ValidateOrder --> NormalizeDate["Normalize tanggal to start-of-day"]
NormalizeDate --> DeleteOld["Delete existing rows for orderId + tanggal"]
DeleteOld --> FilterData["Filter rows with qty > 0 or reject > 0"]
FilterData --> UpsertRows["CreateMany productionRealization / productionRealizationStage"]
UpsertRows --> ReturnRows["Return saved rows"]
```

**Diagram sources**
- [production-order.ts:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order.ts:322-340](file://backend/src/model/production-order/production-order.ts#L322-L340)

**Section sources**
- [schema.prisma:685-720](file://backend/prisma/schema.prisma#L685-L720)
- [production-order.ts:240-298](file://backend/src/model/production-order/production-order.ts#L240-L298)
- [production-order.ts:307-340](file://backend/src/model/production-order/production-order.ts#L307-L340)

### ProductionCapacity: Capacity Planning Per Stage and Order
`ProductionCapacity` stores manual capacity inputs per stage for each order. The fields include:

- `kapasitasWeekday`: weekday capacity.
- `kapasitasSabtu`: Saturday capacity.
- `mulai` and `selesai`: effective date window.
- `hariKerja`: working days (manual).
- `totalKapasitas`: total capacity (manual).
- `catatan`: notes.
- `urutan`: stage ordering.

Default capacity stages are created automatically when an order is created. The seed data shows typical values for October 2026, while the service replaces all capacity rows atomically.

```mermaid
classDiagram
class ProductionCapacity {
+Int id
+Int orderId
+String stage
+Int kapasitasWeekday
+Int kapasitasSabtu
+DateTime mulai
+DateTime selesai
+Int hariKerja
+Int totalKapasitas
+String catatan
+Int urutan
}
class ProductionOrder
ProductionOrder "1" --> "many" ProductionCapacity : "capacities"
```

**Diagram sources**
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)
- [production-order.ts:38-46](file://backend/src/model/production-order/production-order.ts#L38-L46)
- [production-order.ts:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [kapasitas-produksi-oktober-2026.ts:1-12](file://backend/prisma/data/kapasitas-produksi-oktober-2026.ts#L1-L12)

**Section sources**
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)
- [production-order.ts:38-46](file://backend/src/model/production-order/production-order.ts#L38-L46)
- [production-order.ts:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [kapasitas-produksi-oktober-2026.ts:1-12](file://backend/prisma/data/kapasitas-produksi-oktober-2026.ts#L1-L12)

### Scheduling Override Models
Manual adjustments are captured separately from the automatic scheduler:

- `ProductionScheduleTargetEdit`: overrides the daily target for a stage.
- `ProductionScheduleAllocEdit`: overrides the daily allocation for a variant.

The scheduler reads these overrides and merges them into computed rows. Target edits use a composite key `(orderId, tanggal, stage)`. Allocation edits use `(orderId, tanggal, variantId)` and enforce that total allocations per variant do not exceed the master quantity.

```mermaid
classDiagram
class ProductionScheduleTargetEdit {
+Int id
+Int orderId
+DateTime tanggal
+String stage
+Int qty
}
class ProductionScheduleAllocEdit {
+Int id
+Int orderId
+Int variantId
+DateTime tanggal
+Int qty
}
class ProductionOrder
class ProductVariant
ProductionOrder "1" --> "many" ProductionScheduleTargetEdit : "scheduleTargetEdits"
ProductionOrder "1" --> "many" ProductionScheduleAllocEdit : "scheduleAllocEdits"
ProductionScheduleAllocEdit --> ProductVariant : "variant"
```

**Diagram sources**
- [schema.prisma:756-786](file://backend/prisma/schema.prisma#L756-L786)
- [production-order.ts:355-442](file://backend/src/model/production-order/production-order.ts#L355-L442)
- [20260925145305_add_schedule_override_edits/migration.sql:1-39](file://backend/prisma/migrations/20260925145305_add_schedule_override_edits/migration.sql#L1-L39)

**Section sources**
- [schema.prisma:756-786](file://backend/prisma/schema.prisma#L756-L786)
- [production-order.ts:355-442](file://backend/src/model/production-order/production-order.ts#L355-L442)
- [20260925145305_add_schedule_override_edits/migration.sql:1-39](file://backend/prisma/migrations/20260925145305_add_schedule_override_edits/migration.sql#L1-L39)

### Production Workflow Patterns

#### Pattern 1: Create Order with Default Capacity Stages
When creating an order, the service creates default capacity stages so the capacity tab is pre-populated. Users then fill in weekday/Saturday capacity, working days, and notes.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Service as "createOrder"
participant DB as "Prisma"
Client->>Service : CreateOrderInput
Service->>DB : Create ProductionOrder
Service->>DB : Create ProductionOrderItem rows
Service->>DB : Create default ProductionCapacity rows
DB-->>Service : Order with items and capacities
Service-->>Client : Created order
```

**Diagram sources**
- [production-order.ts:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)

#### Pattern 2: Capacity Calculation and Replacement
Capacity replacement deletes previous rows and inserts new ones in a transaction. This ensures consistency between order and its capacity rows.

```mermaid
flowchart TD
Start(["Replace Capacities"]) --> FindOrder["Find order by id"]
FindOrder --> Exists{"Order exists?"}
Exists --> |No| ThrowError["Throw order not found"]
Exists --> |Yes| BeginTx["Begin transaction"]
BeginTx --> DeleteOld["Delete all capacities for order"]
DeleteOld --> InsertNew["CreateMany new capacities"]
InsertNew --> CommitTx["Commit transaction"]
CommitTx --> ReturnCapacities["Return updated capacities"]
```

**Diagram sources**
- [production-order.ts:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)

#### Pattern 3: Real-Time Production Tracking
Daily production is recorded at two granularities:

- Item level: `ProductionRealization`.
- Stage level: `ProductionRealizationStage`.

The service normalizes dates, deletes old daily rows, and inserts only non-zero entries.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Service as "saveRealisasi / saveRealisasiStages"
participant DB as "Prisma"
Operator->>Service : Save daily qty/reject
Service->>DB : Validate order
Service->>DB : Normalize tanggal
Service->>DB : Delete old daily rows
Service->>DB : CreateMany valid rows
DB-->>Service : Saved rows
Service-->>Operator : Updated daily records
```

**Diagram sources**
- [production-order.ts:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order.ts:322-340](file://backend/src/model/production-order/production-order.ts#L322-L340)

#### Pattern 4: Scheduling Overrides
Manual schedule adjustments are applied through:

- Target edits: set daily stage targets.
- Allocation edits: pin variant quantities per day.

Allocation edits validate that total allocations per variant do not exceed the master quantity.

```mermaid
sequenceDiagram
participant Planner as "Planner"
participant Service as "saveScheduleAllocEdit"
participant DB as "Prisma"
Planner->>Service : Set/add variant allocation
Service->>DB : Validate order and variant
Service->>DB : Check total allocation vs master qty
alt Total exceeds master
Service-->>Planner : Error E409
else Valid
Service->>DB : Upsert allocation edit
Service-->>Planner : Updated edits
end
```

**Diagram sources**
- [production-order.ts:395-442](file://backend/src/model/production-order/production-order.ts#L395-L442)

## Dependency Analysis
The production models depend on several foundational entities:

- `ProductVariant`: referenced by `ProductionOrderItem`, `ProductionRealization`, and `ProductionScheduleAllocEdit`.
- `ProductionRoutingStage`: referenced by `ProductionWorkOrder`.
- `HasilProduksiHarian`: linked to `ProductionWorkOrder` for stage-level daily production.

```mermaid
graph LR
ProductVariant["ProductVariant"]
ProductionOrder["ProductionOrder"]
ProductionOrderItem["ProductionOrderItem"]
ProductionRealization["ProductionRealization"]
ProductionScheduleAllocEdit["ProductionScheduleAllocEdit"]
ProductionRoutingStage["ProductionRoutingStage"]
ProductionWorkOrder["ProductionWorkOrder"]
HasilProduksiHarian["HasilProduksiHarian"]
ProductVariant --> ProductionOrderItem
ProductVariant --> ProductionRealization
ProductVariant --> ProductionScheduleAllocEdit
ProductionOrder --> ProductionOrderItem
ProductionOrder --> ProductionRealization
ProductionOrder --> ProductionWorkOrder
ProductionRoutingStage --> ProductionWorkOrder
ProductionWorkOrder --> HasilProduksiHarian
```

**Diagram sources**
- [schema.prisma:631-646](file://backend/prisma/schema.prisma#L631-L646)
- [schema.prisma:685-720](file://backend/prisma/schema.prisma#L685-L720)
- [schema.prisma:756-786](file://backend/prisma/schema.prisma#L756-L786)
- [schema.prisma:657-677](file://backend/prisma/schema.prisma#L657-L677)

**Section sources**
- [schema.prisma:631-786](file://backend/prisma/schema.prisma#L631-L786)

## Performance Considerations
- Atomic transactions are used for replacing capacities and saving daily realizations, reducing inconsistent intermediate states.
- Date normalization to start-of-day avoids timezone-related duplication.
- The scheduler uses pure functions without database I/O, improving predictability and testability.
- Unique constraints on `(orderId, tanggal, stage)` and `(orderId, tanggal, variantId)` prevent duplicate daily overrides.
- Indexes on `orderId`, `tanggal`, and foreign keys improve query performance for order-scoped reports.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their likely causes:

| Issue | Likely Cause | Resolution |
|---|---|---|
| Cannot save capacity | Order not found | Ensure the order exists before replacing capacities. |
| Cannot save realization | Order not found | Validate order existence before saving daily records. |
| Cannot save schedule allocation | Variant not in order | Only variants included in the order can be allocated. |
| Cannot save schedule allocation | Total allocation exceeds master quantity | Reduce pinned allocations so the sum does not exceed the item’s master qty. |
| Daily records duplicated | Date not normalized | Use start-of-day normalization for `tanggal`. |
| Schedule overrides disappear | Override row deleted or qty set to null | Deleting an override row restores auto calculation; setting qty to null removes the override. |

**Section sources**
- [production-order.ts:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [production-order.ts:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order.ts:395-442](file://backend/src/model/production-order/production-order.ts#L395-L442)

## Conclusion
The production data model cleanly separates planning, execution, tracking, and scheduling:

- `ProductionOrder` and `ProductionOrderItem` define the plan.
- `ProductionWorkOrder` breaks the plan into stage-specific tasks.
- `ProductionRealization` and `ProductionRealizationStage` capture actual output at item and stage levels.
- `ProductionCapacity` captures manual capacity planning.
- `ProductionScheduleTargetEdit` and `ProductionScheduleAllocEdit` allow safe manual overrides over the automatic scheduler.

This structure supports a clear lifecycle from `DRAFT` to `CLOSED`, robust capacity calculations, and reliable real-time production tracking.

[No sources needed since this section summarizes without analyzing specific files]