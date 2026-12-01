# Stock Balance Management

<cite>
**Referenced Files in This Document**
- [inventory.ts](file://backend/src/model/inventory/inventory.ts)
- [stokItem.ts](file://backend/src/model/stokItem/stokItem.ts)
- [stokItem controller](file://backend/src/controller/stokItem/stokItem.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [inventory balance migration](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
- [PRD inventory rules](file://.agents/PRD.md)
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
This document explains the stock balance management system used to track inventory across items, batches, lots, and warehouse/division locations. The system uses an append-only ledger for all inventory movements and maintains a real-time `StockBalance` table that reflects current stock levels. It also documents how legacy item movements are reconciled, how physical inventory counts relate to system balances, and how negative stock is prevented.

The design separates:
- **Append-only ledger**: `InventoryMovement` records every change without editing or deleting historical rows.
- **Real-time balances**: `StockBalance` is updated atomically with each movement.
- **Legacy compatibility**: Old `StokItemMutasi` records remain readable but are not the operational source of truth.
- **Reconciliation**: Physical counts flow through `StockAdjustment`, which must be approved before posting a balancing movement.

## Project Structure
The stock balance logic lives primarily in the backend model layer, with controllers exposing REST endpoints for manual stock operations, transfers, summaries, and history views. Database schema definitions and migrations define the core tables and indexes.

```mermaid
graph TB
Client["Client App"] --> Controller["Stock Item Controller<br/>manual stock, transfer, summary, history"]
Controller --> InventoryModel["Inventory Model<br/>movement posting, balance queries, adjustments"]
InventoryModel --> Ledger["InventoryMovement<br/>append-only ledger"]
InventoryModel --> Balances["StockBalance<br/>real-time balances"]
InventoryModel --> Locations["InventoryLocation<br/>warehouse / division"]
InventoryModel --> Legacy["StokItemMutasi<br/>legacy ledger (read-only)"]
InventoryModel --> ItemMaster["Item<br/>total stok projection"]
```

**Diagram sources**
- [stokItem controller:101-459](file://backend/src/controller/stokItem/stokItem.ts#L101-L459)
- [inventory.ts:309-759](file://backend/src/model/inventory/inventory.ts#L309-L759)
- [inventory.ts:1091-1383](file://backend/src/model/inventory/inventory.ts#L1091-L1383)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

**Section sources**
- [stokItem controller:101-459](file://backend/src/controller/stokItem/stokItem.ts#L101-L459)
- [inventory.ts:309-759](file://backend/src/model/inventory/inventory.ts#L309-L759)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

## Core Components
- **InventoryMovement**: Append-only record of every stock change, including type, quantity, source location, destination location, batch, lot, user, timestamp, idempotency key, and optional reversal/group references.
- **StockBalance**: Real-time aggregated balance per item/barang, batch, lot, and location. Updated atomically with movements.
- **InventoryLocation**: Logical storage locations, including warehouses and divisions.
- **StockAdjustment**: Approval workflow for correcting differences between system balance and physical count.
- **Legacy StokItemMutasi**: Historical ledger used for backward compatibility and opening balance migration; no longer the operational source of truth.

Key responsibilities:
- All stock changes go through centralized movement posting functions.
- Balances are computed by aggregating movements and stored in `StockBalance`.
- Negative stock is rejected at the source of truth.
- Adjustments require approval before posting a correction movement.

**Section sources**
- [schema.prisma:1409-1524](file://backend/prisma/schema.prisma#L1409-L1524)
- [PRD inventory rules:174-199](file://.agents/PRD.md#L174-L199)

## Architecture Overview
The system enforces a strict invariant: `InventoryMovement` is the single source of truth for inventory changes, and `StockBalance` must always reflect the aggregate of those movements. Controllers delegate to the inventory model, which validates inputs, checks availability, posts movements, and updates balances within database transactions.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Stock Item Controller"
participant Inventory as "Inventory Model"
participant DB as "Database"
Client->>Controller : POST manual stock in/out
Controller->>Controller : Validate input and business date
Controller->>Inventory : postInventoryMovementInTransaction(...)
Inventory->>DB : Lock locations and validate item/batch/lot
Inventory->>DB : Create InventoryMovement
Inventory->>DB : Update StockBalance atomically
Inventory-->>Controller : Movement result
Controller-->>Client : Response with movement and projected total
```

**Diagram sources**
- [stokItem controller:101-153](file://backend/src/controller/stokItem/stokItem.ts#L101-L153)
- [inventory.ts:1091-1383](file://backend/src/model/inventory/inventory.ts#L1091-L1383)

## Detailed Component Analysis

### StockBalance Model Structure
`StockBalance` stores the current stock level for a specific combination of:
- Item or barang
- Batch
- Lot (`pemakaianMaterialItemId`)
- Location (`locationId`)
- Quantity (decimal precision)
- Timestamp (`updatedAt`)

It also includes:
- `balanceKey`: Unique composite key derived from item/barang, batch, lot, and location.
- Relations to `Item`, `Barang`, `ProductionBatch`, `PemakaianMaterialItem`, and `InventoryLocation`.

Important notes:
- The model does not use `gudang_id` directly; it uses `locationId`, where a location can represent a warehouse or a division.
- Warehouse grouping is performed by querying active warehouse-type locations and aggregating their balances.
- Timestamp tracking is provided by `updatedAt`; audit timestamps for movements are in `InventoryMovement.occurredAt`.

```mermaid
classDiagram
class StockBalance {
+BigInt id
+String balanceKey
+Int? itemId
+Int? barangId
+Int? batchId
+Int? pemakaianMaterialItemId
+Int locationId
+Decimal quantity
+DateTime updatedAt
}
class Item {
+Int id
+String kode
+Decimal stok
}
class Barang {
+Int id
+String kodeBarang
}
class ProductionBatch {
+Int id
+Int nomorBatch
}
class PemakaianMaterialItem {
+Int id
}
class InventoryLocation {
+Int id
+String code
+String name
+String type
+Boolean isActive
}
StockBalance --> Item : "optional"
StockBalance --> Barang : "optional"
StockBalance --> ProductionBatch : "optional"
StockBalance --> PemakaianMaterialItem : "optional"
StockBalance --> InventoryLocation : "required"
```

**Diagram sources**
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)

**Section sources**
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)

### Append-Only Ledger and Real-Time Balance Updates
All stock changes are posted through centralized functions:
- `postInventoryMovement`: Wraps transactional posting and handles unique-key conflicts for idempotency.
- `postInventoryMovementInTransaction`: Validates input, checks existence and activity of locations, resolves batch/lot context, creates `InventoryMovement`, then updates `StockBalance` atomically.
- `createMovement`: Performs locking, validation, movement creation, and balance delta application.

Key behaviors:
- Movements are append-only; corrections use reversals or approved adjustments rather than edits.
- Idempotency keys prevent duplicate postings.
- Transfer movements update both source and destination balances without changing the overall item total.
- One-way movements (opening or adjustment) update the projected `Item.stok`.

```mermaid
flowchart TD
Start(["Post Movement"]) --> Validate["Validate input<br/>itemId/barangId, quantity, locations"]
Validate --> ResolveContext["Resolve batch/lot/item/barang context"]
ResolveContext --> LockLocations["Lock affected locations"]
LockLocations --> EnsureBalanceRow["Ensure StockBalance row exists"]
EnsureBalanceRow --> CheckAvailability{"Source has enough stock?"}
CheckAvailability --> |No| Reject["Reject INSUFFICIENT_STOCK"]
CheckAvailability --> |Yes| CreateLedger["Create InventoryMovement"]
CreateLedger --> UpdateBalances["Update StockBalance deltas"]
UpdateBalances --> UpdateProjection{"One-way movement?"}
UpdateProjection --> |Yes| SyncItemStok["Update Item.stok projection"]
UpdateProjection --> |No| Return["Return movement"]
SyncItemStok --> Return
```

**Diagram sources**
- [inventory.ts:1091-1383](file://backend/src/model/inventory/inventory.ts#L1091-L1383)
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)

**Section sources**
- [inventory.ts:1091-1383](file://backend/src/model/inventory/inventory.ts#L1091-L1383)
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)

### Balance Calculation Algorithms
Current stock levels are calculated by aggregating `InventoryMovement` into `StockBalance`. The migration demonstrates the aggregation logic:
- Outbound movements subtract quantity from the source location balance.
- Inbound movements add quantity to the destination location balance.
- Aggregation groups by a composite key combining item/barang, batch, lot, and location.
- Only non-zero aggregated balances are persisted.

For read paths:
- `getItemStockTotal`: Sums active-location balances for an item.
- `getWarehouseItemBalances`: Sums balances across active warehouse locations.
- `getItemWarehouseBalances`: Returns per-warehouse breakdown for an item.
- `getInventoryItemTotals`: Bulk totals for multiple items.

```mermaid
flowchart TD
Start(["Aggregate Movements"]) --> SourceDelta["Subtract quantity from source location"]
Start --> DestinationDelta["Add quantity to destination location"]
SourceDelta --> GroupBy["Group by balanceKey:<br/>item/barang, batch, lot, location"]
DestinationDelta --> GroupBy
GroupBy --> SumDelta["Sum deltas per group"]
SumDelta --> PersistNonZero{"Sum != 0?"}
PersistNonZero --> |Yes| SaveBalance["Persist StockBalance"]
PersistNonZero --> |No| Skip["Skip zero balance"]
SaveBalance --> End(["Balance Ready"])
Skip --> End
```

**Diagram sources**
- [inventory balance migration:153-199](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L153-L199)
- [inventory.ts:619-759](file://backend/src/model/inventory/inventory.ts#L619-L759)

**Section sources**
- [inventory balance migration:153-199](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L153-L199)
- [inventory.ts:619-759](file://backend/src/model/inventory/inventory.ts#L619-L759)

### Handling Negative Stock Scenarios
Negative stock is explicitly rejected:
- `syncItemStok` throws `StokKurangError` when the resulting item stock would be negative.
- Movement posting checks source balance before applying debits.
- Consumption functions compute available stock across lots and reject insufficient quantities.
- PRD rules state that negative stock is not allowed at the source of truth.

```mermaid
flowchart TD
Start(["Debit Stock"]) --> ReadBalance["Read current balance"]
ReadBalance --> Compare{"Available >= requested?"}
Compare --> |No| Reject["Throw INSUFFICIENT_STOCK or STOK_KURANG"]
Compare --> |Yes| ApplyDelta["Apply negative delta"]
ApplyDelta --> End(["Success"])
Reject --> End
```

**Diagram sources**
- [stokItem.ts:17-33](file://backend/src/model/stokItem/stokItem.ts#L17-L33)
- [inventory.ts:1315-1328](file://backend/src/model/inventory/inventory.ts#L1315-L1328)
- [inventory.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)

**Section sources**
- [stokItem.ts:17-33](file://backend/src/model/stokItem/stokItem.ts#L17-L33)
- [inventory.ts:1315-1328](file://backend/src/model/inventory/inventory.ts#L1315-L1328)
- [inventory.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)

### Relationship Between Stock Balances and Physical Inventory Counts
Physical inventory counts are reconciled through `StockAdjustment`:
- A request captures system quantity, physical quantity, difference, reason, and requester.
- Approval validates scope, prevents self-approval, detects stale balances, and posts a balancing movement.
- Rejection records reviewer notes and status without changing balances.
- Approved adjustments link to the created movement for auditability.

```mermaid
sequenceDiagram
participant Clerk as "Clerk"
participant Supervisor as "Supervisor"
participant Adjustment as "StockAdjustment"
participant Inventory as "Inventory Model"
participant Ledger as "InventoryMovement"
Clerk->>Adjustment : Request adjustment (physical vs system)
Adjustment->>Inventory : Compute system quantity and difference
Supervisor->>Adjustment : Approve or reject
Adjustment->>Inventory : On approve, post balancing movement
Inventory->>Ledger : Create ADJUSTMENT movement
Ledger-->>Adjustment : Link movementId
Adjustment-->>Supervisor : Return approved adjustment with movement
```

**Diagram sources**
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)

**Section sources**
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)

### Example Queries and Filtering
While this section describes usage patterns rather than quoting code, the following query approaches are supported by the implementation:

- **Total balance for one item**: Use `getItemStockTotal` to sum active-location balances.
- **Balance per warehouse**: Use `getItemWarehouseBalances` to get per-warehouse breakdown.
- **Bulk totals for many items**: Use `getInventoryItemTotals`.
- **Warehouse-level totals for many items**: Use `getWarehouseItemBalances`.
- **Movement history for an item**: Use the controller’s combined legacy and inventory movement list, filtered by date range and source.
- **Incoming/outgoing summary**: Use `getInventoryItemSummary` with date ranges and warehouse location filters.

Filtering by warehouse and item categories:
- Warehouse filtering is done via `InventoryLocation.type = WAREHOUSE` and `isActive`.
- Item category filtering can be applied using `Item.jenis` (e.g., RAW MATERIAL) during migration or reporting queries.

**Section sources**
- [inventory.ts:344-364](file://backend/src/model/inventory/inventory.ts#L344-L364)
- [inventory.ts:674-759](file://backend/src/model/inventory/inventory.ts#L674-L759)
- [stokItem controller:326-459](file://backend/src/controller/stokItem/stokItem.ts#L326-L459)

## Dependency Analysis
The stock balance system has clear dependencies:
- Controllers depend on inventory model functions for all stock operations.
- Inventory model depends on Prisma client for database access.
- Legacy compatibility depends on `StokItemMutasi` for historical reads and opening balance migration.
- Projection dependency: `Item.stok` is updated only for one-way movements.

```mermaid
graph LR
Controller["Stock Item Controller"] --> InventoryModel["Inventory Model"]
InventoryModel --> Prisma["Prisma Client"]
InventoryModel --> Ledger["InventoryMovement"]
InventoryModel --> Balances["StockBalance"]
InventoryModel --> Locations["InventoryLocation"]
InventoryModel --> Legacy["StokItemMutasi"]
InventoryModel --> ItemProjection["Item.stok"]
```

**Diagram sources**
- [stokItem controller:1-15](file://backend/src/controller/stokItem/stokItem.ts#L1-L15)
- [inventory.ts:1-4](file://backend/src/model/inventory/inventory.ts#L1-L4)

**Section sources**
- [stokItem controller:1-15](file://backend/src/controller/stokItem/stokItem.ts#L1-L15)
- [inventory.ts:1-4](file://backend/src/model/inventory/inventory.ts#L1-L4)

## Performance Considerations
- **Indexed queries**: `StockBalance` and `InventoryMovement` include indexes on item/barang, batch, lot, location, and occurrence time to support efficient aggregation and filtering.
- **Atomic updates**: Balances are updated within transactions alongside ledger writes, reducing inconsistent reads.
- **Bulk operations**: Functions like `getInventoryItemTotals` and `getWarehouseItemBalances` aggregate across multiple items efficiently.
- **Idempotency**: Unique constraints on `idempotencyKey` prevent duplicate postings and reduce reprocessing overhead.
- **Caching strategy recommendations**:
  - Cache frequently accessed balances keyed by `itemId` and `locationId` (or warehouse group).
  - Invalidate cache entries on successful movement posting or adjustment approval.
  - Use short TTLs for real-time dashboards and longer TTLs for reports.
  - Consider Redis-based caching for high-throughput read paths while keeping the database as the source of truth.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- **Insufficient stock**: Occurs when attempting to debit more than available. Verify source balance and ensure movements are posted through the centralized service.
- **Idempotency conflict**: Happens when the same key is used for different movement parameters. Review caller-generated keys and ensure deterministic generation.
- **Location not found or inactive**: Occurs when referencing invalid or disabled locations. Confirm `InventoryLocation` exists and is active.
- **Stale adjustment**: Occurs when balance changes after adjustment request. Recalculate based on latest system quantity and resubmit.
- **Self-approval violation**: Occurs when the requester approves their own adjustment. Require a different reviewer or admin override where appropriate.
- **Legacy negative balance**: Migration and mapping logic rejects negative legacy balances; reconcile before setting default inventory location.

**Section sources**
- [inventory.ts:394-497](file://backend/src/model/inventory/inventory.ts#L394-L497)
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [inventory.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)

## Conclusion
The stock balance management system enforces a robust, auditable inventory model:
- All changes are recorded in an append-only ledger.
- Real-time balances are maintained in `StockBalance` and updated atomically.
- Negative stock is prevented at the source of truth.
- Physical inventory reconciliation flows through an approval process that posts corrective movements.
- The architecture supports warehouse and division locations, batch and lot tracking, and bulk queries for performance.

For large-scale operations, rely on indexed queries, atomic transactions, idempotency, and carefully designed caching strategies to keep read paths fast while preserving data integrity.

[No sources needed since this section summarizes without analyzing specific files]