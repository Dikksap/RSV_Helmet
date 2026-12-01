# Realization Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [production-orders routes](file://backend/src/routes/production-orders.ts)
- [20260921013232_add_production_realization migration.sql](file://backend/prisma/migrations/20260921013232_add_production_realization/migration.sql)
- [20260921014935_add_production_realization_stage migration.sql](file://backend/prisma/migrations/20260921014935_add_production_realization_stage/migration.sql)
- [20260921031628_add_production_realization_reject migration.sql](file://backend/prisma/migrations/20260921031628_add_production_realization_reject/migration.sql)
- [20261004100536_add_stage_reject migration.sql](file://backend/prisma/migrations/20261004100536_add_stage_reject/migration.sql)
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
This document explains the data model and workflow for daily production recording using the `ProductionRealization` and `ProductionRealizationStage` models. It covers:
- Daily production at item level (variant-level realization).
- Daily production at stage level (line-stage aggregation).
- Relationship to production orders, including quantity tracking and completion validation.
- The end-to-end production realization workflow from initial recording through approval and finalization.
- Examples of daily entry, stage-specific output tracking, and integration with production reporting.
- Connection to inventory adjustments and quality control processes triggered by production completions.

The goal is to help both technical and non-technical readers understand how realizations are modeled, saved, validated, and consumed by downstream systems such as scheduling, reporting, inventory, and quality control.

## Project Structure
The realization models live in the Prisma schema and are accessed through a dedicated production-order model layer, HTTP controller, and routes. Scheduling logic provides planned targets that contrast with recorded actuals.

```mermaid
graph TB
subgraph "Data Layer"
PRISMA["Prisma Schema<br/>ProductionRealization<br/>ProductionRealizationStage"]
MIGRATIONS["Database Migrations"]
end
subgraph "Business Logic"
MODEL["Production Order Model<br/>get/save Realisasi<br/>get/save Stages"]
SCHEDULE["Schedule Builder<br/>Planned Targets"]
end
subgraph "API Layer"
ROUTES["Production Orders Routes"]
CONTROLLER["Production Order Controller"]
end
PRISMA --> MODEL
MIGRATIONS --> PRISMA
MODEL --> CONTROLLER
SCHEDULE --> MODEL
ROUTES --> CONTROLLER
```

**Diagram sources**
- [schema.prisma:685-720](file://backend/prisma/schema.prisma#L685-L720)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)
- [production-orders routes:35-39](file://backend/src/routes/production-orders.ts#L35-L39)
- [production-order controller:318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)

**Section sources**
- [schema.prisma:685-720](file://backend/prisma/schema.prisma#L685-L720)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)
- [production-orders routes:35-39](file://backend/src/routes/production-orders.ts#L35-L39)
- [production-order controller:318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)

## Core Components
- ProductionRealization: records daily actual output per variant within a production order.
- ProductionRealizationStage: records daily actual output per production line stage within a production order.
- ProductionOrder: parent entity referenced by both realization tables.
- ProductVariant: referenced by ProductionRealization to identify the produced item variant.
- Schedule builder: produces planned daily targets used for comparison and planning; not stored as realized quantities.

Key responsibilities:
- Enforce one row per day per variant per order for item-level realization.
- Enforce one row per day per stage per order for stage-level realization.
- Normalize dates to local day boundaries when saving or querying.
- Provide read endpoints that return both actuals and suggested finish-good counts derived from finished goods.

**Section sources**
- [schema.prisma:685-720](file://backend/prisma/schema.prisma#L685-L720)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)

## Architecture Overview
The API exposes two primary operations for realization:
- GET /api/production-orders/:id/realisasi: returns item-level realizations, suggested finish-good counts, and stage-level realizations for a date range.
- PUT /api/production-orders/:id/realisasi: saves item-level and/or stage-level realizations for a given date.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Production Orders Routes"
participant Controller as "Production Order Controller"
participant Model as "Production Order Model"
participant DB as "Database"
Client->>Routes : GET / : id/realisasi?awal&akhir
Routes->>Controller : getRealisasiHandler()
Controller->>Model : getRealisasi(orderId, awal, akhir)
Controller->>Model : getFinishgoodCounts(orderId, awal, akhir)
Controller->>Model : getRealisasiStages(orderId, awal, akhir)
Model->>DB : Query ProductionRealization
Model->>DB : Query Finished Goods Counts
Model->>DB : Query ProductionRealizationStage
DB-->>Model : Rows
Model-->>Controller : Results
Controller-->>Client : {orderId, realisasi, finishgood, tahapan}
Client->>Routes : PUT / : id/realisasi {tanggal, items?, tahapan?}
Routes->>Controller : saveRealisasiHandler()
Controller->>Controller : Validate input
alt Items provided
Controller->>Model : saveRealisasi(orderId, tanggal, items)
Model->>DB : Upsert ProductionRealization
end
alt Tahapan provided
Controller->>Model : saveRealisasiStages(orderId, tanggal, tahapan)
Model->>DB : Upsert ProductionRealizationStage
end
Controller-->>Client : {items, tahapan}
```

**Diagram sources**
- [production-orders routes:35-39](file://backend/src/routes/production-orders.ts#L35-L39)
- [production-order controller:318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)

## Detailed Component Analysis

### Data Model: ProductionRealization
Purpose:
- Store daily actual production per variant within a production order.
- Track accepted quantity and rejected quantity per day.

Attributes:
- id: auto-increment primary key.
- orderId: foreign key to ProductionOrder.
- variantId: foreign key to ProductVariant.
- tanggal: normalized date boundary for the day.
- qty: accepted quantity for the day.
- reject: rejected quantity for the day.
- createdAt, updatedAt: audit timestamps.

Constraints and indexes:
- Unique constraint on (orderId, variantId, tanggal) ensures one record per variant per day per order.
- Index on (orderId, tanggal) supports daily queries.
- Index on variantId supports variant-scoped queries.

Relationships:
- Belongs to ProductionOrder (cascade delete).
- Belongs to ProductVariant (restrict delete to protect referential integrity).

Complexity:
- Insert/update/delete is O(1) per operation.
- Range queries over dates use indexes for efficient filtering.

Validation rules:
- Dates are normalized to start-of-day before persistence.
- Only rows with qty > 0 or reject > 0 are persisted.

Example usage patterns:
- Daily entry: submit an array of variant entries with qty and optional reject for a specific tanggal.
- Readback: retrieve all variants’ daily totals for a date range.

**Section sources**
- [schema.prisma:685-701](file://backend/prisma/schema.prisma#L685-L701)
- [20260921013232_add_production_realization migration.sql:1-20](file://backend/prisma/migrations/20260921013232_add_production_realization/migration.sql#L1-L20)
- [20260921031628_add_production_realization_reject migration.sql:1-2](file://backend/prisma/migrations/20260921031628_add_production_realization_reject/migration.sql#L1-L2)
- [production-order.ts:240-298](file://backend/src/model/production-order/production-order.ts#L240-L298)

### Data Model: ProductionRealizationStage
Purpose:
- Store daily actual production per production line stage within a production order.
- Track accepted quantity and rejected quantity per stage per day.

Attributes:
- id: auto-increment primary key.
- orderId: foreign key to ProductionOrder.
- tanggal: normalized date boundary for the day.
- stage: stage identifier (e.g., buffing, baseCoat, decalSolid, decalMotif, topCoat, perakitan, qc).
- qty: accepted quantity for the day.
- reject: rejected quantity for the day.
- createdAt, updatedAt: audit timestamps.

Constraints and indexes:
- Unique constraint on (orderId, tanggal, stage) ensures one record per stage per day per order.
- Index on (orderId, tanggal) supports daily queries.

Relationships:
- Belongs to ProductionOrder (cascade delete).

Complexity:
- Insert/update/delete is O(1) per operation.
- Range queries over dates use indexes for efficient filtering.

Validation rules:
- Dates are normalized to start-of-day before persistence.
- Only rows with qty > 0 or reject > 0 are persisted.
- Stage values must match allowed stages defined in the model layer.

Example usage patterns:
- Stage-specific output tracking: submit an array of stage entries with qty and optional reject for a specific tanggal.
- Readback: retrieve all stages’ daily totals for a date range.

**Section sources**
- [schema.prisma:706-720](file://backend/prisma/schema.prisma#L706-L720)
- [20260921014935_add_production_realization_stage migration.sql:1-17](file://backend/prisma/migrations/20260921014935_add_production_realization_stage/migration.sql#L1-L17)
- [20261004100536_add_stage_reject migration.sql:1-2](file://backend/prisma/migrations/20261004100536_add_stage_reject/migration.sql#L1-L2)
- [production-order.ts:300-340](file://backend/src/model/production-order/production-order.ts#L300-L340)

### Business Logic: Saving and Reading Realizations
Item-level realization:
- getRealisasi: reads all item-level realizations for an order within a date range, returning normalized day keys.
- saveRealisasi: deletes existing rows for the same order and day, then inserts only rows with positive qty or reject. Returns updated rows.

Stage-level realization:
- getRealisasiStages: reads all stage-level realizations for an order within a date range.
- saveRealisasiStages: deletes existing rows for the same order and day, then inserts only rows with positive qty or reject. Returns updated rows.

Suggested finish-good counts:
- getFinishgoodCounts: derives counts from finished goods records for the same order and date range, providing a suggestion for manual entry.

Date normalization:
- All dates are normalized to the start of the local day before storage and query filters.

```mermaid
flowchart TD
Start(["Save Realization"]) --> Validate["Validate orderId, tanggal, items/tahapan"]
Validate --> DayNorm["Normalize tanggal to start-of-day"]
DayNorm --> HasItems{"Items provided?"}
HasItems --> |Yes| DeleteOldItems["Delete existing item rows for orderId+day"]
HasItems --> |No| SkipItems["Skip item persistence"]
DeleteOldItems --> FilterItems["Filter rows with qty>0 or reject>0"]
FilterItems --> SaveItems["Insert item rows"]
HasItems --> |No| CheckStages{"Tahapan provided?"}
CheckStages --> |Yes| DeleteOldStages["Delete existing stage rows for orderId+day"]
CheckStages --> |No| ReturnResult["Return results"]
DeleteOldStages --> FilterStages["Filter rows with qty>0 or reject>0"]
FilterStages --> SaveStages["Insert stage rows"]
SaveItems --> ReturnResult
SaveStages --> ReturnResult
```

**Diagram sources**
- [production-order controller:341-379](file://backend/src/controller/production-order/production-order.ts#L341-L379)
- [production-order.ts:280-340](file://backend/src/model/production-order/production-order.ts#L280-L340)

**Section sources**
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)
- [production-order controller:318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)

### Relationship to Production Orders and Completion Validation
- Both realization models reference ProductionOrder via orderId.
- Item-level realization uses variantId to tie actuals to specific product variants.
- Stage-level realization aggregates throughput across variants for each stage.
- Planned vs actual:
  - Planned daily targets are computed by the schedule builder and can be overridden manually.
  - Actuals are recorded independently in realization tables.
- Completion validation:
  - The schedule builder tracks cumulative demand per stage and remaining allocation per variant.
  - Realization does not automatically update order status; however, it provides the factual basis for supervisors to validate whether planned quantities have been achieved.
  - Finish-good counts provide an independent signal of completed units that can be compared against planned allocations.

```mermaid
classDiagram
class ProductionOrder {
+Int id
+String nomor
+String periode
+Int totalQty
+DateTime mulaiProduksi
}
class ProductVariant {
+Int id
+String style
+String color
+String size
}
class ProductionRealization {
+Int id
+Int orderId
+Int variantId
+DateTime tanggal
+Int qty
+Int reject
}
class ProductionRealizationStage {
+Int id
+Int orderId
+DateTime tanggal
+String stage
+Int qty
+Int reject
}
ProductionOrder "1" --> "*" ProductionRealization : "has many"
ProductionOrder "1" --> "*" ProductionRealizationStage : "has many"
ProductVariant "1" --> "*" ProductionRealization : "produced by"
```

**Diagram sources**
- [schema.prisma:685-720](file://backend/prisma/schema.prisma#L685-L720)

**Section sources**
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)

### Production Realization Workflow
End-to-end flow:
1. Create or open a production order with items and capacities.
2. Generate schedule to obtain planned daily targets and allocations.
3. Record daily actuals:
   - Item-level: enter qty and reject per variant per day.
   - Stage-level: enter qty and reject per stage per day.
4. Review suggested finish-good counts to reconcile actuals.
5. Compare planned vs actual to assess completion and bottlenecks.
6. Use stage-level data to monitor throughput and quality (reject rates).
7. Finalize reporting and trigger downstream processes (inventory, quality).

```mermaid
flowchart TD
Plan["Plan: Build Schedule"] --> RecordItem["Record Item-Level Realization"]
Plan --> RecordStage["Record Stage-Level Realization"]
RecordItem --> Review["Review Finish-Good Counts"]
RecordStage --> Review
Review --> Compare["Compare Planned vs Actual"]
Compare --> Approve["Approve / Adjust"]
Approve --> Report["Generate Reports"]
Report --> Inventory["Inventory Adjustments"]
Report --> Quality["Quality Control Processes"]
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Examples

Daily production entry (item level):
- Submit a date and an array of variant entries with qty and optional reject.
- Example payload shape:
  - tanggal: "YYYY-MM-DD"
  - items: [{ variantId: number, qty: number, reject?: number }, ...]

Stage-specific output tracking:
- Submit a date and an array of stage entries with qty and optional reject.
- Example payload shape:
  - tanggal: "YYYY-MM-DD"
  - tahapan: [{ stage: "buffing"|"baseCoat"|"decalSolid"|"decalMotif"|"topCoat"|"perakitan"|"qc", qty: number, reject?: number }, ...]

Production reporting integration:
- GET /api/production-orders/:id/realisasi returns:
  - realisasi: item-level daily records
  - finishgood: suggested counts from finished goods
  - tahapan: stage-level daily records
- Consumers can aggregate by date, variant, or stage to produce dashboards and reports.

**Section sources**
- [production-order controller:318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)

### Connection to Inventory Adjustments and Quality Control
- Inventory adjustments:
  - Finished goods and production outputs feed into inventory ledger entries.
  - Ledger entries include references to production-related sources, enabling traceability from stock movements back to production records.
- Quality control:
  - Reject fields in both item-level and stage-level realizations capture defect volumes.
  - Stage-level rejects help identify quality issues at specific process steps.
  - Quality workflows can consume these signals to initiate inspections, rework, or corrective actions.

Note: The exact triggers for inventory adjustments and QC are implemented in other modules; the realization models provide the foundational data points (qty, reject, stage, date, order, variant) required by those processes.

**Section sources**
- [schema.prisma:828-853](file://backend/prisma/schema.prisma#L828-L853)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)

## Dependency Analysis
- API routes depend on controller handlers for validation and orchestration.
- Controllers depend on model functions for database operations.
- Models depend on Prisma client and schema definitions.
- Schedule builder is independent but conceptually linked to realization for planning vs actual comparisons.

```mermaid
graph LR
ROUTES["routes/production-orders.ts"] --> CTRL["controller/production-order/production-order.ts"]
CTRL --> MODEL["model/production-order/production-order.ts"]
MODEL --> SCHEMA["prisma/schema.prisma"]
MODEL --> MIGR["migrations/*_add_production_realization*"]
CTRL --> SCHED["model/production-order/schedule.ts"]
```

**Diagram sources**
- [production-orders routes:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [production-order controller:318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)
- [schema.prisma:685-720](file://backend/prisma/schema.prisma#L685-L720)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)

**Section sources**
- [production-orders routes:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [production-order controller:318-379](file://backend/src/controller/production-order/production-order.ts#L318-L379)
- [production-order.ts:240-340](file://backend/src/model/production-order/production-order.ts#L240-L340)
- [schema.prisma:685-720](file://backend/prisma/schema.prisma#L685-L720)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)

## Performance Considerations
- Unique constraints prevent duplicate rows per day per variant/stage, avoiding redundant writes and ensuring consistent aggregations.
- Indexes on (orderId, tanggal) optimize common date-range queries.
- Date normalization reduces fragmentation and improves index utilization.
- Bulk insert after deleting old rows simplifies upsert semantics and keeps daily snapshots compact.
- Filtering out zero-value rows reduces storage and query load.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid date format:
  - Ensure tanggal is in YYYY-MM-DD format.
  - The controller validates and rejects malformed dates.
- Missing or invalid variantId:
  - Variant must exist in the order’s items; otherwise, the request fails.
- Negative or non-integer quantities:
  - qty and reject must be integers >= 0.
- Empty payload:
  - At least one of items or tahapan must be provided.
- Order not found:
  - orderId must correspond to an existing production order.

Error mapping:
- P2025: Related entity not found (order or variant).
- P2003: Referential integrity violation (variant not found).
- E409: Conflict (e.g., schedule allocation exceeds master quantity).

**Section sources**
- [production-order controller:341-379](file://backend/src/controller/production-order/production-order.ts#L341-L379)
- [production-order.ts:280-340](file://backend/src/model/production-order/production-order.ts#L280-L340)

## Conclusion
The `ProductionRealization` and `ProductionRealizationStage` models provide a robust foundation for capturing daily production actuals at both item and stage levels. They integrate tightly with production orders and product variants, support clear validation and date normalization, and enable meaningful comparisons against planned schedules. Their design facilitates downstream reporting, inventory adjustments, and quality control processes by providing structured, indexed, and auditable records of production performance and defects.

[No sources needed since this section summarizes without analyzing specific files]