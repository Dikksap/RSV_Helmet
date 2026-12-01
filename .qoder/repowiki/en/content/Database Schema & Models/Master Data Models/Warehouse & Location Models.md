# Warehouse & Location Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [gudang.ts (model)](file://backend/src/model/gudang/gudang.ts)
- [gudang.ts (controller)](file://backend/src/controller/gudang/gudang.ts)
- [gudang.ts (routes)](file://backend/src/routes/gudang.ts)
- [inventory.ts](file://backend/src/model/inventory/inventory.ts)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
- [AGENTS.md](file://backend/AGENTS.md)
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
This document explains the warehouse and location data model used to manage physical storage, item tracking, inventory movements, stocktaking, transfers, and adjustments. It focuses on:

- The Gudang (warehouse) master entity and its operational settings.
- The InventoryLocation hierarchy that represents warehouses and production divisions as inventory locations.
- How Item and Barang records are physically stored and tracked through StockBalance and InventoryMovement.
- The relationship between Gudang entities and Barang records for legacy location tracking.
- Examples of warehouse setup, location assignment, inventory movement patterns, and integration with stocktaking and adjustments.
- Role-based access control for warehouse operations and multi-warehouse support patterns.

The model supports both legacy warehouse tracking via `Barang.gudangId` and a modern ledger-driven approach using `InventoryLocation`, `StockBalance`, and `InventoryMovement`.

## Project Structure
Warehouse and location functionality is implemented across Prisma schema definitions, backend models, controllers, routes, and migrations:

- **Schema layer**: Defines `Gudang`, `GudangJenisItem`, `RiwayatMutasiGudang`, `InventoryLocation`, `InventoryMovement`, `StockBalance`, `StockAdjustment`, and related entities.
- **Model layer**: Implements business logic for creating/updating warehouses, mapping locations, transferring stock, consuming stock, and managing adjustments.
- **Controller layer**: Validates API inputs and returns standardized responses.
- **Route layer**: Applies authentication, authorization, and admin-only guards.
- **Migrations**: Create tables, indexes, and seed initial warehouse/location data.

```mermaid
graph TB
Client["Client App"] --> Routes["Express Routes"]
Routes --> Controller["Gudang Controller"]
Controller --> Model["Gudang Model"]
Model --> InventoryModel["Inventory Model"]
InventoryModel --> Schema["Prisma Schema"]
Schema --> DB["MySQL Database"]
```

**Diagram sources**
- [gudang.ts (routes):1-22](file://backend/src/routes/gudang.ts#L1-L22)
- [gudang.ts (controller):1-131](file://backend/src/controller/gudang/gudang.ts#L1-L131)
- [gudang.ts (model):1-133](file://backend/src/model/gudang/gudang.ts#L1-L133)
- [inventory.ts:1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)

**Section sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [gudang.ts (controller):1-131](file://backend/src/controller/gudang/gudang.ts#L1-L131)
- [gudang.ts (model):1-133](file://backend/src/model/gudang/gudang.ts#L1-L133)
- [gudang.ts (routes):1-22](file://backend/src/routes/gudang.ts#L1-L22)
- [inventory.ts:1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)

## Core Components
The core warehouse and location components are:

| Component | Purpose | Key Fields / Behavior |
|---|---|---|
| `Gudang` | Master warehouse definition | `id`, `kode`, `name`, `isActive`; linked to `Barang`, `RiwayatMutasiGudang`, `InventoryLocation`, `GudangJenisItem` |
| `GudangJenisItem` | Allowed item types per warehouse | `gudangId`, `jenis`; empty set means all types allowed |
| `RiwayatMutasiGudang` | Legacy append-only movement history | `barangId`, `gudangAsalId`, `gudangTujuanId`, `jumlah`, `tanggal`, `userId` |
| `InventoryLocation` | Physical or logical location | `code`, `name`, `type` (`WAREHOUSE` or `DIVISION`), `gudangId`, `divisiId`, `isActive` |
| `InventoryMovement` | Immutable ledger of inventory changes | `itemId`, `barangId`, `batchId`, `fromLocationId`, `toLocationId`, `type`, `quantity`, `idempotencyKey`, `sourceType`, `sourceId`, `reason`, `userId`, `occurredAt`, `reversalOfId`, `groupUuid` |
| `StockBalance` | Current quantity by location and dimension | `balanceKey`, `itemId`, `barangId`, `batchId`, `pemakaianMaterialItemId`, `locationId`, `quantity`, `updatedAt` |
| `StockAdjustment` | Approval workflow for physical vs system difference | `itemId`, `locationId`, `batchId`, `systemQuantity`, `physicalQuantity`, `difference`, `status`, `requestedById`, `approvedById`, `reviewedById`, `movementId` |
| `WipStocktakeSession` / `WipStocktakeLine` | Stocktaking session per location | `number`, `locationId`, `countedById`, lines with `systemQuantity`, `physicalQuantity`, `difference` |

These components together enable:

- Multi-warehouse support through `InventoryLocation.type = WAREHOUSE` and unique `gudangId`.
- Division-level storage through `InventoryLocation.type = DIVISION` and unique `divisiId`.
- Ledger-driven balance calculation from `InventoryMovement` into `StockBalance`.
- Approval-controlled adjustments via `StockAdjustment`.
- Stocktaking sessions tied to specific locations.

**Section sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)
- [schema.prisma:1526-1558](file://backend/prisma/schema.prisma#L1526-L1558)

## Architecture Overview
The warehouse architecture separates master definitions, physical locations, immutable movements, and computed balances.

```mermaid
classDiagram
class Gudang {
+Int id
+String kode
+String name
+Boolean isActive
}
class GudangJenisItem {
+Int id
+Int gudangId
+String jenis
}
class RiwayatMutasiGudang {
+Int id
+Int barangId
+Int? gudangAsalId
+Int? gudangTujuanId
+Int jumlah
+DateTime tanggal
+String? keterangan
+Int? userId
}
class InventoryLocation {
+Int id
+String code
+String name
+Enum type
+Int? gudangId
+Int? divisiId
+Boolean isActive
}
class InventoryMovement {
+BigInt id
+Int? itemId
+Int? barangId
+Int? batchId
+Int? fromLocationId
+Int? toLocationId
+Enum type
+Decimal quantity
+String idempotencyKey
+String sourceType
+String sourceId
+String? reason
+Int? userId
+DateTime occurredAt
+BigInt? reversalOfId
+String? groupUuid
}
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
class StockAdjustment {
+Int id
+Int itemId
+Int locationId
+Int? batchId
+Decimal systemQuantity
+Decimal physicalQuantity
+Decimal difference
+Enum status
+Int requestedById
+Int? approvedById
+Int? reviewedById
+BigInt? movementId
}
Gudang "1" --> "*" InventoryLocation : "has"
Gudang "1" --> "*" GudangJenisItem : "allows"
Gudang "1" --> "*" RiwayatMutasiGudang : "origin/destination"
InventoryLocation "1" --> "*" InventoryMovement : "source/destination"
InventoryLocation "1" --> "*" StockBalance : "balances"
InventoryLocation "1" --> "*" StockAdjustment : "adjustments"
InventoryMovement --> StockBalance : "updates"
```

**Diagram sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)

## Detailed Component Analysis

### Gudang (Warehouse) Model
The `Gudang` model is the master record for a warehouse. It includes:

- `kode`: Unique warehouse code.
- `name`: Human-readable warehouse name.
- `isActive`: Operational flag; deactivation preserves historical data.
- Relationships:
  - `Barang[]`: Legacy current warehouse reference.
  - `RiwayatMutasiGudang[]`: Movement history where the warehouse is origin or destination.
  - `InventoryLocation[]`: Modern physical location(s).
  - `GudangJenisItem[]`: Allowed item types.

Operational behavior:

- Creating a warehouse automatically creates a corresponding `InventoryLocation` with `type = WAREHOUSE` and code `WH-{gudang.id}`.
- Updating a warehouse updates the associated location’s name and active state.
- Deactivating a warehouse sets `isActive = false` without deleting historical records.
- Setting allowed item types replaces previous allowed types; an empty list means all types are allowed.

```mermaid
flowchart TD
Start(["Create Gudang"]) --> Validate["Validate kode and name"]
Validate --> CreateGudang["Insert Gudang"]
CreateGudang --> CreateLocation["Upsert InventoryLocation<br/>type=WAREHOUSE<br/>code=WH-{id}"]
CreateLocation --> ReturnWarehouse["Return warehouse metadata"]
ReturnWarehouse --> End(["Done"])
```

**Diagram sources**
- [gudang.ts (model):50-74](file://backend/src/model/gudang/gudang.ts#L50-L74)

**Section sources**
- [schema.prisma:337-350](file://backend/prisma/schema.prisma#L337-L350)
- [gudang.ts (model):50-112](file://backend/src/model/gudang/gudang.ts#L50-L112)
- [gudang.ts (controller):30-105](file://backend/src/controller/gudang/gudang.ts#L30-L105)

### InventoryLocation Hierarchy
`InventoryLocation` is the central physical/logical storage node. It supports two primary types:

- `WAREHOUSE`: Represents a warehouse. Each warehouse has one unique location row keyed by `gudangId`.
- `DIVISION`: Represents a production division’s work-in-progress or material holding area. Each division has one unique location row keyed by `divisiId`.

Key relationships:

- Linked to `Gudang` when `type = WAREHOUSE`.
- Linked to `Divisi` when `type = DIVISION`.
- Used as `fromLocationId` and `toLocationId` in `InventoryMovement`.
- Used as `locationId` in `StockBalance` and `StockAdjustment`.
- Used as default storage for items via `Item.defaultInventoryLocationId`.

```mermaid
flowchart TD
Owner["Owner: Gudang or Divisi"] --> TypeCheck{"Type?"}
TypeCheck --> |WAREHOUSE| WhLoc["InventoryLocation<br/>gudangId unique"]
TypeCheck --> |DIVISION| DivLoc["InventoryLocation<br/>divisiId unique"]
WhLoc --> Movements["InventoryMovement<br/>from/to"]
DivLoc --> Movements
Movements --> Balances["StockBalance<br/>by location"]
Balances --> Adjustments["StockAdjustment<br/>approval flow"]
```

**Diagram sources**
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [inventory.ts:32-68](file://backend/src/model/inventory/inventory.ts#L32-L68)
- [inventory.ts:243-266](file://backend/src/model/inventory/inventory.ts#L243-L266)

**Section sources**
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [inventory.ts:32-68](file://backend/src/model/inventory/inventory.ts#L32-L68)
- [inventory.ts:77-98](file://backend/src/model/inventory/inventory.ts#L77-L98)
- [inventory.ts:243-266](file://backend/src/model/inventory/inventory.ts#L243-L266)

### Item Default Location Assignment
Items can be assigned a default inventory location through `Item.defaultInventoryLocationId`. This enables:

- Mapping legacy item balances to a new location.
- Preventing default location changes while non-zero balance exists at the old location.
- Generating opening balance movements when migrating legacy stock.

Behavior highlights:

- Locks item and location rows during update.
- Rejects inactive locations.
- Requires reconciliation if legacy balance is negative.
- Creates an `OPENING` movement when legacy balance is positive.

```mermaid
flowchart TD
Start(["Set Item Default Location"]) --> LockRows["Lock Item and Location"]
LockRows --> ValidateLocation["Validate location active"]
ValidateLocation --> SameOrEmpty{"Same location or no existing default?"}
SameOrEmpty --> |Yes| UpdateDefault["Update defaultInventoryLocationId"]
SameOrEmpty --> |No| CheckBalance["Check StockBalance at old location"]
CheckBalance --> HasBalance{"Non-zero balance?"}
HasBalance --> |Yes| Error["Reject: move stock first"]
HasBalance --> |No| CheckLegacy["Compute legacy balance"]
CheckLegacy --> Negative{"Negative legacy balance?"}
Negative --> |Yes| Error2["Reject: reconcile before mapping"]
Negative --> |No| Opening{"Positive legacy balance?"}
Opening --> |Yes| PostOpening["Post OPENING movement"]
Opening --> |No| UpdateDefault
PostOpening --> UpdateDefault
UpdateDefault --> End(["Done"])
```

**Diagram sources**
- [inventory.ts:158-241](file://backend/src/model/inventory/inventory.ts#L158-L241)

**Section sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [inventory.ts:158-241](file://backend/src/model/inventory/inventory.ts#L158-L241)

### Barang and Gudang Relationship
Historically, `Barang.gudangId` tracks the current warehouse of a physical item. This remains useful for legacy reporting and UI context, but actual inventory quantities are now derived from `InventoryMovement` and `StockBalance`.

Key points:

- `Barang` references `Gudang` optionally.
- `RiwayatMutasiGudang` records append-only movement history between warehouses.
- The `_count.barang` count for a warehouse respects visibility scope based on user permissions.

```mermaid
erDiagram
BARANG {
int id PK
string kodeBarang
int variantId
int? batchId
int? groupId
int? gudangId FK
string status
}
GUDANG {
int id PK
string kode
string name
boolean isActive
}
RIWAYAT_MUTASI_GUDANG {
int id PK
int barangId FK
int? gudangAsalId FK
int? gudangTujuanId FK
int jumlah
datetime tanggal
}
BARANG ||--o{ RIWAYAT_MUTASI_GUDANG : "movement history"
GUDANG ||--o{ RIWAYAT_MUTASI_GUDANG : "origin/destination"
GUDANG ||--o{ BARANG : "current location"
```

**Diagram sources**
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [schema.prisma:337-350](file://backend/prisma/schema.prisma#L337-L350)

**Section sources**
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [gudang.ts (model):10-40](file://backend/src/model/gudang/gudang.ts#L10-L40)

### Inventory Movement Patterns
`InventoryMovement` is the immutable ledger for all inventory changes. It supports:

- Movement types: `OPENING`, `PRODUCTION`, `TRANSFER`, `QC`, `REPAIR`, `SHIPMENT`, `RETURN`, `ADJUSTMENT`, `REVERSAL`.
- Source tracking: `sourceType`, `sourceId`, `reason`, `userId`, `occurredAt`.
- Idempotency: `idempotencyKey` prevents duplicate processing.
- Reversals: `reversalOfId` links reversal movements to originals.
- Grouping: `groupUuid` groups related movements.
- Dimensions: `itemId`, `barangId`, `batchId`, `pemakaianMaterialItemId`.

Common patterns:

- **Transfer between warehouses**: Validates both locations are active warehouse locations, checks available balance, and posts multiple micro-lot movements to preserve lot fidelity.
- **Consumption at location**: Consumes across available lots at a single location, producing one movement per lot cut.
- **Receiving into division**: Debits source location and credits division location, linking to WIP lot or daily production output.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Inventory Controller"
participant Model as "Inventory Model"
participant DB as "Database"
Client->>Controller : "Transfer item between warehouses"
Controller->>Model : "transferItemBetweenWarehouses(input)"
Model->>DB : "Validate item, locations, idempotency"
Model->>DB : "Lock locations and check balances"
Model->>DB : "Post multiple TRANSFER movements"
DB-->>Model : "Movements created"
Model-->>Controller : "{ repeated, quantity }"
Controller-->>Client : "Transfer result"
```

**Diagram sources**
- [inventory.ts:366-497](file://backend/src/model/inventory/inventory.ts#L366-L497)

**Section sources**
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [inventory.ts:321-342](file://backend/src/model/inventory/inventory.ts#L321-L342)
- [inventory.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)
- [inventory.ts:567-617](file://backend/src/model/inventory/inventory.ts#L567-L617)
- [inventory.ts:366-497](file://backend/src/model/inventory/inventory.ts#L366-L497)

### Stock Balance and Inventory Totals
`StockBalance` stores the current quantity per location and dimension. It is updated by inventory movements rather than directly edited.

Key behaviors:

- Aggregated by `itemId`, `barangId`, `batchId`, `pemakaianMaterialItemId`, and `locationId`.
- Total projected stock for an item sums balances across active locations.
- Warehouse-specific balances filter by `InventoryLocation.type = WAREHOUSE` and `isActive = true`.
- Legacy migration populates `StockBalance` from existing `InventoryMovement` and legacy `StokItemMutasi`.

```mermaid
flowchart TD
Movements["InventoryMovement"] --> Aggregate["Aggregate deltas by key"]
Aggregate --> Balance["StockBalance row"]
Balance --> Query["Query by item/batch/location"]
Query --> Report["Warehouse totals and summaries"]
```

**Diagram sources**
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [inventory.ts:619-629](file://backend/src/model/inventory/inventory.ts#L619-L629)
- [inventory.ts:631-672](file://backend/src/model/inventory/inventory.ts#L631-L672)
- [inventory.ts:724-740](file://backend/src/model/inventory/inventory.ts#L724-L740)

**Section sources**
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [inventory.ts:619-672](file://backend/src/model/inventory/inventory.ts#L619-L672)
- [inventory.ts:724-759](file://backend/src/model/inventory/inventory.ts#L724-L759)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql:8-24](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L8-L24)

### Stock Adjustment Workflow
`StockAdjustment` provides an approval workflow for correcting differences between system and physical counts.

Workflow fields:

- `systemQuantity`: System-calculated quantity.
- `physicalQuantity`: Physically counted quantity.
- `difference`: Calculated difference.
- `status`: `PENDING`, `APPROVED`, `REJECTED`.
- `requestedById`, `approvedById`, `reviewedById`: Audit trail.
- `movementId`: Links approved adjustment to an `InventoryMovement` of type `ADJUSTMENT`.

Integration points:

- Filters support filtering by division or warehouse-only contexts.
- Includes requester, approver, reviewer, and movement details.

```mermaid
stateDiagram-v2
[*] --> PENDING
PENDING --> APPROVED : "Approved"
PENDING --> REJECTED : "Rejected"
APPROVED --> [*]
REJECTED --> [*]
```

**Diagram sources**
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)
- [inventory.ts:761-800](file://backend/src/model/inventory/inventory.ts#L761-L800)

**Section sources**
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)
- [inventory.ts:761-800](file://backend/src/model/inventory/inventory.ts#L761-L800)

### Stocktaking Integration
Two stocktaking mechanisms exist:

1. **Legacy `StokOpnameSesi` / `StokOpnameBaris`**: Mass stocktaking with system vs physical counts and automatic ledger balancing.
2. **Modern `WipStocktakeSession` / `WipStocktakeLine`**: Location-scoped stocktaking sessions tied to `InventoryLocation`.

Modern session characteristics:

- One session per location.
- Lines track `systemQuantity`, `physicalQuantity`, and `difference` per item.
- Counted by a user and timestamped.

```mermaid
flowchart TD
Session["WipStocktakeSession<br/>locationId, countedById"] --> Lines["WipStocktakeLine<br/>itemId, systemQuantity, physicalQuantity"]
Lines --> Difference["Difference calculation"]
Difference --> Review["Review against StockBalance"]
```

**Diagram sources**
- [schema.prisma:1526-1558](file://backend/prisma/schema.prisma#L1526-L1558)

**Section sources**
- [schema.prisma:855-885](file://backend/prisma/schema.prisma#L855-L885)
- [schema.prisma:1526-1558](file://backend/prisma/schema.prisma#L1526-L1558)

### Role-Based Access Control for Warehouse Operations
Warehouse operations are protected by authentication and authorization middleware:

- All `/api/gudang*` routes require authentication.
- Write operations (`POST`, `PUT`, `DELETE`) require `adminOnly`.
- Read operations use `authorize` and respect permission scopes.
- General backend policy enforces `authenticate` for most routers and `adminOnly` for write endpoints unless explicitly overridden.

Access matrix highlights:

- `GET /api/gudang`: authenticated, scoped by role permissions.
- `POST /api/gudang`: admin-only.
- `PUT /api/gudang/:id`: admin-only.
- `DELETE /api/gudang/:id`: admin-only; deactivates instead of deletes.
- `PUT /api/gudang/:id/jenis`: admin-only.

**Section sources**
- [gudang.ts (routes):1-22](file://backend/src/routes/gudang.ts#L1-L22)
- [AGENTS.md:94-99](file://backend/AGENTS.md#L94-L99)
- [AGENTS.md:345-350](file://backend/AGENTS.md#L345-L350)

### Multi-Warehouse Support Patterns
Multi-warehouse support is implemented through:

- `InventoryLocation.type = WAREHOUSE` with unique `gudangId`.
- `transferItemBetweenWarehouses` enforcing transfer only between active warehouse locations.
- Warehouse-specific balance queries filtering by `InventoryLocation.type = WAREHOUSE` and `isActive = true`.
- Legacy `Barang.gudangId` still supported for current location context.
- Seed data includes a default raw material warehouse and corresponding location.

Patterns:

- Use `listInventoryLocations(warehouseOnly=true)` to enumerate warehouse locations.
- Use `getItemWarehouseBalances(itemId)` to get per-warehouse balances.
- Use `getWarehouseItemBalances(itemIds)` to aggregate total warehouse balances per item.

**Section sources**
- [inventory.ts:77-98](file://backend/src/model/inventory/inventory.ts#L77-L98)
- [inventory.ts:344-364](file://backend/src/model/inventory/inventory.ts#L344-L364)
- [inventory.ts:366-497](file://backend/src/model/inventory/inventory.ts#L366-L497)
- [inventory.ts:724-740](file://backend/src/model/inventory/inventory.ts#L724-L740)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql:103-111](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L103-L111)

## Dependency Analysis
The warehouse and location subsystem depends on several layers:

- **Routes depend on controllers and middleware**.
- **Controllers depend on models for validation and business rules**.
- **Models depend on Prisma schema and database constraints**.
- **Migrations create tables, indexes, and seed data**.

```mermaid
graph TB
Routes["Routes"] --> Controllers["Controllers"]
Controllers --> Models["Models"]
Models --> Schema["Schema"]
Schema --> Migrations["Migrations"]
Migrations --> DB["Database"]
```

**Diagram sources**
- [gudang.ts (routes):1-22](file://backend/src/routes/gudang.ts#L1-L22)
- [gudang.ts (controller):1-131](file://backend/src/controller/gudang/gudang.ts#L1-L131)
- [gudang.ts (model):1-133](file://backend/src/model/gudang/gudang.ts#L1-L133)
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:8-24](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L8-L24)

**Section sources**
- [gudang.ts (routes):1-22](file://backend/src/routes/gudang.ts#L1-L22)
- [gudang.ts (controller):1-131](file://backend/src/controller/gudang/gudang.ts#L1-L131)
- [gudang.ts (model):1-133](file://backend/src/model/gudang/gudang.ts#L1-L133)
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:8-24](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L8-L24)

## Performance Considerations
- **Indexes**: `InventoryMovement` and `StockBalance` include composite indexes for frequent filters by location, item, batch, and time.
- **Micro-precision transfers**: Warehouse transfers use scaled integer math to avoid floating-point drift and ensure precise lot allocation.
- **Aggregation over active locations**: Queries often filter by `isActive` to exclude inactive warehouses/divisions.
- **Ledger-first design**: Avoids inconsistent balance columns; balances are derived from movements, improving auditability at the cost of aggregation overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

| Issue | Cause | Resolution |
|---|---|---|
| Duplicate warehouse code | Unique constraint violation | Ensure `Gudang.kode` is unique; controller returns conflict response. |
| Warehouse not found | Invalid ID or deactivated warehouse | Verify ID and active state; deletion deactivates instead of removing. |
| Transfer between invalid locations | Non-warehouse or inactive location | Ensure both locations are active `WAREHOUSE` type. |
| Insufficient stock | Source balance less than requested quantity | Move or adjust stock before transfer/consumption. |
| Cannot change default location | Non-zero balance at old location | Move stock out of old location first. |
| Negative legacy balance | Unreconciled legacy stock | Reconcile legacy balances before mapping to inventory. |
| Adjustment self-approval | Requester equals approver/reviewer | Enforce separation of duties in workflow. |

**Section sources**
- [gudang.ts (controller):30-105](file://backend/src/controller/gudang/gudang.ts#L30-L105)
- [inventory.ts:366-497](file://backend/src/model/inventory/inventory.ts#L366-L497)
- [inventory.ts:158-241](file://backend/src/model/inventory/inventory.ts#L158-L241)

## Conclusion
The warehouse and location model combines a legacy warehouse-reference approach with a modern ledger-driven inventory system. `Gudang` defines warehouses, `InventoryLocation` represents physical and logical storage nodes, `InventoryMovement` records immutable changes, and `StockBalance` provides current quantities. `StockAdjustment` and stocktaking sessions provide controlled correction and verification workflows. Role-based access control ensures secure operations, and multi-warehouse support is enforced through location typing and balance filtering.

[No sources needed since this section summarizes without analyzing specific files]