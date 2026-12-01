# Capacity & Scheduling Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order.ts (model)](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [production-order.ts (controller)](file://backend/src/controller/production-order/production-order.ts)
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
This document explains the data models and scheduling logic used for production capacity planning, schedule generation, and manual override workflows. The focus is on three core concepts:

- **ProductionCapacity**: stores per-stage capacity inputs for a production order.
- **ProductionScheduleTargetEdit**: stores manual overrides for daily stage targets.
- **ProductionScheduleAllocEdit**: stores manual overrides for daily variant allocation.

Together, these models support:

- Capacity planning per stage and per order.
- Automated schedule generation based on working hours, stage sequencing, and demand.
- Manual intervention through target and allocation edits.
- Integration between capacity constraints and the scheduling algorithm.
- A read-time schedule that merges automated results with user overrides.

## Project Structure
The relevant implementation is split across database schema, model services, and controller endpoints:

| Layer | Responsibility | Key Files |
|---|---|---|
| Database schema | Defines `ProductionCapacity`, `ProductionScheduleTargetEdit`, `ProductionScheduleAllocEdit` and their relations to `ProductionOrder` and `ProductVariant`. | [schema.prisma](file://backend/prisma/schema.prisma), [migration.sql](file://backend/prisma/migrations/20260925145305_add_schedule_override_edits/migration.sql) |
| Model layer | Persists capacity and schedule edits; exposes pure scheduling function inputs and outputs. | [production-order.ts (model)](file://backend/src/model/production-order/production-order.ts), [schedule.ts](file://backend/src/model/production-order/schedule.ts) |
| Controller layer | Validates requests, loads order data, builds overrides, and returns computed schedules. | [production-order.ts (controller)](file://backend/src/controller/production-order/production-order.ts) |

```mermaid
graph TB
Client["Client or Production Planning Tool"] --> Controller["Production Order Controller"]
Controller --> Model["Production Order Model"]
Model --> Schedule["Pure Schedule Builder"]
Model --> DB["Database Schema"]
DB --> ProdCap["ProductionCapacity"]
DB --> TargetEdit["ProductionScheduleTargetEdit"]
DB --> AllocEdit["ProductionScheduleAllocEdit"]
DB --> ProdOrder["ProductionOrder"]
DB --> Variant["ProductVariant"]
```

**Diagram sources**
- [production-order.ts (controller):195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts (model):184-213](file://backend/src/model/production-order/production-order.ts#L184-L213)
- [schedule.ts:202-239](file://backend/src/model/production-order/schedule.ts#L202-L239)
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)
- [schema.prisma:756-786](file://backend/prisma/schema.prisma#L756-L786)

**Section sources**
- [schema.prisma:598-629](file://backend/prisma/schema.prisma#L598-L629)
- [schema.prisma:729-786](file://backend/prisma/schema.prisma#L729-L786)
- [production-order.ts (controller):195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts (model):184-213](file://backend/src/model/production-order/production-order.ts#L184-L213)
- [schedule.ts:202-239](file://backend/src/model/production-order/schedule.ts#L202-L239)

## Core Components

### ProductionCapacity
`ProductionCapacity` represents manual capacity planning per stage for a production order. It does not store backend-calculated totals by default; instead, it stores raw input fields aligned with the original capacity sheet.

Key attributes:

| Attribute | Meaning |
|---|---|
| `orderId` | Links the capacity record to one production order. |
| `stage` | Stage name such as buffing, base coat, decal solid, decal motif, top coat, perakitan, or qc. |
| `kapasitasWeekday` | Daily capacity on weekdays. |
| `kapasitasSabtu` | Daily capacity on Saturday. |
| `mulai` | Optional manual start date for the stage. |
| `selesai` | Optional manual end date for the stage. |
| `hariKerja` | Raw working-day count from the capacity sheet. |
| `totalKapasitas` | Raw total capacity from the capacity sheet. |
| `catatan` | Optional notes for the stage capacity. |
| `urutan` | Display or processing order for stages. |

Constraints and relationships:

- One row per `(orderId, stage)`.
- Cascade delete when the parent `ProductionOrder` is deleted.
- Indexed by `orderId` for efficient loading during schedule computation.

How it integrates with scheduling:

- The controller loads capacities for an order.
- The model converts them into `ScheduleCapacity` inputs.
- The scheduler uses weekday/Saturday capacity, manual start dates, and stage mapping to compute daily stage throughput.

```mermaid
erDiagram
PRODUCTION_ORDER ||--o{ PRODUCTION_CAPACITY : "has"
PRODUCTION_ORDER {
int id PK
string nomor
string periode
int totalQty
}
PRODUCTION_CAPACITY {
int id PK
int orderId FK
string stage
int kapasitasWeekday
int kapasitasSabtu
datetime mulai
datetime selesai
int hariKerja
int totalKapasitas
string catatan
int urutan
}
```

**Diagram sources**
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)

**Section sources**
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)
- [production-order.ts (model):184-213](file://backend/src/model/production-order/production-order.ts#L184-L213)
- [production-order.ts (controller):169-193](file://backend/src/controller/production-order/production-order.ts#L169-L193)

### ProductionScheduleTargetEdit
`ProductionScheduleTargetEdit` stores manual overrides for daily stage targets. Instead of changing the automated calculation engine, the system applies these overrides at schedule-read time.

Key attributes:

| Attribute | Meaning |
|---|---|
| `orderId` | Parent production order. |
| `tanggal` | Date key for the override. |
| `stage` | Stage whose daily target is overridden. |
| `qty` | Override quantity for that stage on that date. |

Constraints and relationships:

- Unique key: `(orderId, tanggal, stage)`.
- Index on `(orderId, tanggal)` for fast lookup.
- Cascade delete when the parent order is deleted.

Override semantics:

- If `qty` is set, the scheduler treats that stage’s daily target as pinned.
- If `qty` is removed, the schedule falls back to the automated value.
- Overrides are applied before final rows are emitted so that staging detail and meta remain consistent.

```mermaid
erDiagram
PRODUCTION_ORDER ||--o{ PRODUCTION_SCHEDULE_TARGET_EDIT : "has"
PRODUCTION_SCHEDULE_TARGET_EDIT {
int id PK
int orderId FK
datetime tanggal
string stage
int qty
}
```

**Diagram sources**
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:756-769](file://backend/prisma/schema.prisma#L756-L769)
- [migration.sql:1-14](file://backend/prisma/migrations/20260925145305_add_schedule_override_edits/migration.sql#L1-L14)

**Section sources**
- [schema.prisma:756-769](file://backend/prisma/schema.prisma#L756-L769)
- [migration.sql:1-14](file://backend/prisma/migrations/20260925145305_add_schedule_override_edits/migration.sql#L1-L14)
- [production-order.ts (model):355-393](file://backend/src/model/production-order/production-order.ts#L355-L393)
- [schedule.ts:289-412](file://backend/src/model/production-order/schedule.ts#L289-L412)

### ProductionScheduleAllocEdit
`ProductionScheduleAllocEdit` stores manual overrides for daily allocation per variant. This allows planners to pin how many units of a specific variant are produced on a given day.

Key attributes:

| Attribute | Meaning |
|---|---|
| `orderId` | Parent production order. |
| `variantId` | Product variant being allocated. |
| `tanggal` | Date key for the override. |
| `qty` | Override quantity for that variant on that date. |

Constraints and relationships:

- Unique key: `(orderId, tanggal, variantId)`.
- Index on `(orderId, tanggal)` and `variantId`.
- Foreign key to `ProductVariant`.
- Cascade delete when the parent order is deleted.

Override semantics:

- Pinned allocations reduce the remaining auto-allocation pool for that variant.
- The scheduler blocks automatic allocation on dates where a variant is pinned, preventing double-counting.
- Total pinned quantities per variant cannot exceed the master order item quantity.

```mermaid
erDiagram
PRODUCTION_ORDER ||--o{ PRODUCTION_SCHEDULE_ALLOC_EDIT : "has"
PRODUCT_VARIANT ||--o{ PRODUCTION_SCHEDULE_ALLOC_EDIT : "referenced_by"
PRODUCTION_SCHEDULE_ALLOC_EDIT {
int id PK
int orderId FK
int variantId FK
datetime tanggal
int qty
}
```

**Diagram sources**
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:771-786](file://backend/prisma/schema.prisma#L771-L786)
- [migration.sql:16-39](file://backend/prisma/migrations/20260925145305_add_schedule_override_edits/migration.sql#L16-L39)

**Section sources**
- [schema.prisma:771-786](file://backend/prisma/schema.prisma#L771-L786)
- [migration.sql:16-39](file://backend/prisma/migrations/20260925145305_add_schedule_override_edits/migration.sql#L16-L39)
- [production-order.ts (model):363-442](file://backend/src/model/production-order/production-order.ts#L363-L442)
- [schedule.ts:271-311](file://backend/src/model/production-order/schedule.ts#L271-L311)

## Architecture Overview
The scheduling architecture separates concerns between persistence, pure computation, and API orchestration.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Production Order Controller"
participant Model as "Production Order Model"
participant Scheduler as "buildSchedule"
participant DB as "Database"
Client->>Controller : GET /production-orders/ : id/schedule
Controller->>DB : Load ProductionOrder + items
Controller->>DB : Load ProductionCapacity
Controller->>DB : Load ProductionScheduleTargetEdit
Controller->>DB : Load ProductionScheduleAllocEdit
Controller->>Model : Convert edits to overrides
Controller->>Scheduler : buildSchedule(items, capacities, anchors, overrides)
Scheduler-->>Controller : rows, rincian, meta
Controller-->>Client : Schedule response with overrides metadata
```

**Diagram sources**
- [production-order.ts (controller):195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts (model):355-369](file://backend/src/model/production-order/production-order.ts#L355-L369)
- [schedule.ts:202-239](file://backend/src/model/production-order/schedule.ts#L202-L239)

## Detailed Component Analysis

### Capacity Planning Per Stage and Order
Capacity planning is modeled as one row per stage per order. The system intentionally stores raw capacity values rather than deriving them automatically. This keeps the model aligned with the original capacity sheet while allowing the scheduler to use weekday and Saturday rates.

Important behaviors:

- Default stage rows are created when a new production order is created.
- Capacity replacement is replace-all: the controller deletes existing capacity rows and inserts the submitted array.
- Validation ensures numeric fields are non-negative integers and optional date fields are valid.
- The scheduler maps stage names to internal keys such as `buffing`, `baseCoat`, `decalSolid`, `decalMotif`, `topCoat`, `perakitan`, and `qc`.

```mermaid
flowchart TD
Start(["Create or Update Capacity"]) --> Validate["Validate stage, numeric fields, dates, notes"]
Validate --> Exists{"Order exists?"}
Exists --> |No| NotFound["Return not found error"]
Exists --> |Yes| Replace["Delete existing capacities<br/>Insert submitted capacities"]
Replace --> Return["Return updated capacities"]
NotFound --> End(["Exit"])
Return --> End
```

**Diagram sources**
- [production-order.ts (model):188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [production-order.ts (controller):153-193](file://backend/src/controller/production-order/production-order.ts#L153-L193)

**Section sources**
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)
- [production-order.ts (model):38-46](file://backend/src/model/production-order/production-order.ts#L38-L46)
- [production-order.ts (model):188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [production-order.ts (controller):153-193](file://backend/src/controller/production-order/production-order.ts#L153-L193)

### Capacity Allocation and Utilization Tracking
Allocation tracking has two layers:

1. **Planned allocation**: generated by `buildSchedule` and returned as schedule rows and stage detail (`rincian`).
2. **Actual realization**: stored in `ProductionRealization` and `ProductionRealizationStage`.

The planned allocation is not persisted directly; it is computed from:

- Order items and variant details.
- Capacity per stage.
- Fixed preparation and QC/packing days.
- Manual overrides.

Utilization tracking compares actual realization against the computed plan. The controller endpoint returns both realized quantities and suggested finish-good counts derived from inventory state.

```mermaid
flowchart TD
Plan["Automated Schedule Rows"] --> Compare["Compare with Realization"]
Actual["ProductionRealization + ProductionRealizationStage"] --> Compare
Compare --> Variance["Variance Between Plan and Actual"]
Variance --> Review["Review bottlenecks and utilization"]
```

**Diagram sources**
- [production-order.ts (controller):318-339](file://backend/src/controller/production-order/production-order.ts#L318-L339)
- [production-order.ts (model):240-298](file://backend/src/model/production-order/production-order.ts#L240-L298)
- [production-order.ts (model):307-340](file://backend/src/model/production-order/production-order.ts#L307-L340)

**Section sources**
- [production-order.ts (controller):318-339](file://backend/src/controller/production-order/production-order.ts#L318-L339)
- [production-order.ts (model):240-298](file://backend/src/model/production-order/production-order.ts#L240-L298)
- [production-order.ts (model):307-340](file://backend/src/model/production-order/production-order.ts#L307-L340)

### Scheduling Override System
The override system supports two kinds of manual adjustments:

| Override Type | Purpose | Effect |
|---|---|---|
| Target edit | Force a daily target for a stage. | Pins stage throughput for that date. |
| Allocation edit | Pin variant-specific production quantity for a date. | Removes that quantity from the automatic allocation pool. |

Rules:

- Target edits are keyed by `tanggal|stage`.
- Allocation edits are keyed by `variantId → tanggal`.
- On a pinned date, automatic allocation is blocked for that variant.
- Removing an override restores automated behavior.
- Total allocation edits per variant cannot exceed the master item quantity.

```mermaid
flowchart TD
EditStart["User Saves Override"] --> Type{"Target or Allocation?"}
Type --> |Target| SaveTarget["Upsert ProductionScheduleTargetEdit"]
Type --> |Allocation| ValidateAlloc["Validate variant and total allocation"]
ValidateAlloc --> Valid{"Within master qty?"}
Valid --> |No| Reject["Reject with conflict error"]
Valid --> |Yes| SaveAlloc["Upsert ProductionScheduleAllocEdit"]
SaveTarget --> ReadSchedule["GET schedule applies override"]
SaveAlloc --> ReadSchedule
ReadSchedule --> Result["Computed schedule includes manual adjustment"]
```

**Diagram sources**
- [production-order.ts (model):372-442](file://backend/src/model/production-order/production-order.ts#L372-L442)
- [production-order.ts (controller):382-421](file://backend/src/controller/production-order/production-order.ts#L382-L421)
- [schedule.ts:271-311](file://backend/src/model/production-order/schedule.ts#L271-L311)

**Section sources**
- [schema.prisma:756-786](file://backend/prisma/schema.prisma#L756-L786)
- [production-order.ts (model):355-442](file://backend/src/model/production-order/production-order.ts#L355-L442)
- [production-order.ts (controller):382-421](file://backend/src/controller/production-order/production-order.ts#L382-L421)
- [schedule.ts:271-311](file://backend/src/model/production-order/schedule.ts#L271-L311)

### Relationship Between Capacity Constraints and Scheduling Algorithms
The scheduling algorithm is a pure function that consumes:

- Items with variant, quantity, priority, style, color, size, and size order.
- Capacities with stage, weekday rate, Saturday rate, and optional start/end dates.
- Fixed preparation and QC/packing days.
- Optional month-end boundary.
- Manual overrides for targets and allocations.

Algorithm highlights:

- Working hours: weekdays have more hours than Saturday; Sunday is off.
- Stage groups are sequenced: early stages must begin no earlier than the previous group’s anchor plus one working day.
- Demand per stage comes from order items and style rules.
- Automatic stage targets respect capacity rates and manual pins.
- Top coat allocation is the main driver of visible daily output rows.
- Stage detail tracks each variant through all stages independently.

```mermaid
flowchart TD
Inputs["Items + Capacities + Anchors + Overrides"] --> Normalize["Normalize dates and stage keys"]
Normalize --> Group["Group stages and compute anchors"]
Group --> LoopDays["Iterate calendar days"]
LoopDays --> DayType{"Sunday / Fixed / Production?"}
DayType --> |Sunday| Skip["Skip production"]
DayType --> |Fixed| FixedDay["Record preparation or QC without allocation"]
DayType --> |Production| Compute["Compute stage targets and allocate variants"]
Compute --> ApplyOverrides["Apply target and allocation overrides"]
ApplyOverrides --> Output["Emit rows, rincian, and meta"]
```

**Diagram sources**
- [schedule.ts:92-117](file://backend/src/model/production-order/schedule.ts#L92-L117)
- [schedule.ts:194-257](file://backend/src/model/production-order/schedule.ts#L194-L257)
- [schedule.ts:350-522](file://backend/src/model/production-order/schedule.ts#L350-L522)

**Section sources**
- [schedule.ts:202-239](file://backend/src/model/production-order/schedule.ts#L202-L239)
- [schedule.ts:271-311](file://backend/src/model/production-order/schedule.ts#L271-L311)
- [schedule.ts:350-522](file://backend/src/model/production-order/schedule.ts#L350-L522)

### Examples of Capacity Calculation Methods
Although calculated totals are not enforced by the model, the following methods can be derived from the stored data:

| Method | Input | Output | Notes |
|---|---|---|---|
| Weekly capacity estimate | `kapasitasWeekday`, `kapasitasSabtu`, `mulai`, `selesai` | Estimated weekly throughput | Use working-hour rules from the scheduler. |
| Stage utilization | Planned vs realized quantities per stage and date | Utilization percentage | Compare `rows` from schedule with `ProductionRealizationStage`. |
| Remaining capacity | Master demand minus cumulative scheduled quantity | Unscheduled demand | Useful for rescheduling or adding shifts. |
| Effective start date | Manual `mulai` and previous stage anchor | Adjusted start date | Scheduler enforces minimum spacing between stage groups. |

These calculations should be implemented as service-layer or reporting logic around the stored capacity model rather than hard-coded assumptions.

**Section sources**
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)
- [schedule.ts:92-117](file://backend/src/model/production-order/schedule.ts#L92-L117)
- [schedule.ts:194-257](file://backend/src/model/production-order/schedule.ts#L194-L257)

### Examples of Schedule Optimization
The scheduler already implements several optimization-related behaviors:

- Priority-based ordering of items.
- Size ordering within item groups.
- Blocking automatic allocation on pinned dates.
- Guard limits to prevent infinite loops.
- Stall detection to stop when no progress occurs.
- Month-end tail rows for adjustment and final QC/packing.

Recommended additional optimizations include:

- Exposing a “what-if” mode that computes schedules without persisting overrides.
- Adding capacity bottleneck alerts when demand exceeds capacity.
- Supporting multiple shift patterns beyond weekday/Saturday defaults.
- Allowing soft constraints such as preferred stage start windows.

**Section sources**
- [schedule.ts:94-99](file://backend/src/model/production-order/schedule.ts#L94-L99)
- [schedule.ts:279-311](file://backend/src/model/production-order/schedule.ts#L279-L311)
- [schedule.ts:350-522](file://backend/src/model/production-order/schedule.ts#L350-L522)

### Manual Intervention Workflows
A typical manual intervention workflow is:

1. Planner reviews the automated schedule.
2. Planner sets a target override for a stage on a specific date.
3. Planner pins variant allocation for a specific date.
4. Planner re-fetches the schedule to see merged results.
5. Planner adjusts until the plan matches operational reality.
6. Planner records actual realization separately.

```mermaid
sequenceDiagram
participant Planner as "Planner"
participant UI as "Planning UI"
participant API as "Production Order API"
participant DB as "Database"
Planner->>UI : Open production order schedule
UI->>API : GET schedule
API-->>UI : Automated schedule + override metadata
Planner->>UI : Set stage target override
UI->>API : Save target edit
Planner->>UI : Pin variant allocation
UI->>API : Save allocation edit
UI->>API : GET schedule again
API-->>UI : Merged schedule
Planner->>UI : Record actual realization
UI->>API : Save realization
```

**Diagram sources**
- [production-order.ts (controller):195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts (controller):382-421](file://backend/src/controller/production-order/production-order.ts#L382-L421)
- [production-order.ts (controller):318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)

**Section sources**
- [production-order.ts (controller):195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts (controller):382-421](file://backend/src/controller/production-order/production-order.ts#L382-L421)
- [production-order.ts (controller):318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)

### Integration with Production Planning Tools and Resource Allocation Systems
The models integrate with broader production planning and resource allocation systems through:

- **ProductionOrder**: central planning entity linking demand, items, and period.
- **ProductionCapacity**: interface for capacity planning tools to supply stage-level constraints.
- **ProductionScheduleTargetEdit / ProductionScheduleAllocEdit**: integration points for external planners to adjust automated plans without rewriting the algorithm.
- **ProductionRealization / ProductionRealizationStage**: feedback loop from execution systems to measure plan adherence.
- **ProductVariant**: links scheduling to product configuration such as style, color, and size.

Integration recommendations:

- Treat schedule rows as read-only computed views.
- Persist only master data, capacity inputs, and overrides.
- Use realization data for performance dashboards and capacity forecasting.
- Provide batch endpoints for planning tools to upload capacity and overrides.
- Add audit fields if manual overrides need approval workflows.

**Section sources**
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:729-786](file://backend/prisma/schema.prisma#L729-L786)
- [production-order.ts (controller):195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)

## Dependency Analysis
The main dependencies are:

- Controller depends on model functions for CRUD and schedule building.
- Model depends on Prisma client and database schema.
- Scheduler is a pure function and does not depend on I/O.
- Overrides connect persisted edits to runtime scheduling behavior.

```mermaid
graph LR
Controller["Controller"] --> Model["Model"]
Model --> Prisma["Prisma Client"]
Model --> Schema["Schema Models"]
Controller --> Scheduler["buildSchedule"]
Scheduler --> Types["Schedule Interfaces"]
Schema --> ProdOrder["ProductionOrder"]
Schema --> ProdCap["ProductionCapacity"]
Schema --> TargetEdit["ProductionScheduleTargetEdit"]
Schema --> AllocEdit["ProductionScheduleAllocEdit"]
Schema --> Variant["ProductVariant"]
```

**Diagram sources**
- [production-order.ts (controller):1-32](file://backend/src/controller/production-order/production-order.ts#L1-L32)
- [production-order.ts (model):1-14](file://backend/src/model/production-order/production-order.ts#L1-L14)
- [schedule.ts:24-72](file://backend/src/model/production-order/schedule.ts#L24-L72)
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:729-786](file://backend/prisma/schema.prisma#L729-L786)

**Section sources**
- [production-order.ts (controller):1-32](file://backend/src/controller/production-order/production-order.ts#L1-L32)
- [production-order.ts (model):1-14](file://backend/src/model/production-order/production-order.ts#L1-L14)
- [schedule.ts:24-72](file://backend/src/model/production-order/schedule.ts#L24-L72)
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:729-786](file://backend/prisma/schema.prisma#L729-L786)

## Performance Considerations
- Capacity replacement is a transactional delete-and-insert operation, which is safe but replaces all stage rows at once.
- Schedule computation iterates calendar days with guard limits to avoid long-running loops.
- Override lookups use maps keyed by date and stage or variant, keeping merge operations efficient.
- Large orders with many variants and long planning horizons may produce substantial schedule rows; consider pagination or filtering by date range in future extensions.
- Realization queries aggregate by date and variant or stage; indexes on `orderId` and `tanggal` help performance.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

| Issue | Likely Cause | Resolution |
|---|---|---|
| Schedule shows zero production | Missing capacity, invalid start dates, or closed allocation window | Verify `ProductionCapacity` rows, `mulai`, and `mulaiProduksi`. |
| Manual override disappears | Override was deleted or set to null | Re-save target or allocation edit. |
| Allocation edit rejected | Total allocation exceeds master item quantity | Reduce pinned quantities or increase master item quantity. |
| Stage sequence looks wrong | Manual start dates conflict with stage-group anchoring | Align manual starts with previous stage anchors. |
| No adjustment tail after month end | Month-end parameter missing or invalid | Pass a valid `sampai` date to enable month-end tail rows. |

Error handling examples:

- Not found errors for missing production orders.
- Conflict errors when allocation totals exceed master quantities.
- Validation errors for invalid dates, negative numbers, or unsupported stages.

**Section sources**
- [production-order.ts (controller):195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts (controller):382-421](file://backend/src/controller/production-order/production-order.ts#L382-L421)
- [production-order.ts (model):372-442](file://backend/src/model/production-order/production-order.ts#L372-L442)
- [schedule.ts:94-99](file://backend/src/model/production-order/schedule.ts#L94-L99)
- [schedule.ts:524-565](file://backend/src/model/production-order/schedule.ts#L524-L565)

## Conclusion
`ProductionCapacity`, `ProductionScheduleTargetEdit`, and `ProductionScheduleAllocEdit` form a practical capacity and scheduling foundation:

- Capacity is stored as manual inputs per stage per order.
- Automated scheduling respects working hours, stage sequencing, and demand.
- Manual overrides allow planners to adjust stage targets and variant allocations without changing the scheduling engine.
- The system separates persisted master data from computed schedule results.
- Realization data closes the loop between planning and execution.

For production planning tools and resource allocation systems, the recommended approach is to treat schedule rows as computed views, persist only authoritative inputs and overrides, and use realization data for monitoring and continuous improvement.

[No sources needed since this section summarizes without analyzing specific files]