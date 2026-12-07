# Inventory Management System

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [remove production inventory modules migration](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql)
- [mutasiGudang route](file://backend/src/routes/mutasiGudang.ts)
- [mutasiGudang controller](file://backend/src/controller/mutasiGudang/mutasiGudang.ts)
- [mutasiGudang model](file://backend/src/model/mutasiGudang/mutasiGudang.ts)
- [RiwayatMutasiGudang schema comment:202-224](file://backend/prisma/schema.prisma#L202-L224)
</cite>

## Update Summary
**Changes Made**
- Removed documentation for the dropped `InventoryMovement`, `StockBalance`, `StockAdjustment`, `InventoryLocation`, finished goods receipt, stock adjustment approval, and production integration features.
- Replaced advanced inventory ledger content with the current warehouse mutation system built on `Barang.gudangId` and `RiwayatMutasiGudang`.
- Updated examples, diagrams, and troubleshooting guidance to reflect per-item location tracking instead of item-level stock balances.
- Clarified that the remaining functionality is a simplified append-only warehouse movement log without complex stock tracking or production posting.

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
This document describes the current inventory management behavior after the removal of advanced inventory modules. The system no longer maintains an `InventoryMovement` ledger, `StockBalance` table, `StockAdjustment` workflow, `InventoryLocation` abstraction, or automatic production consumption posting. Instead, it tracks individual helmet units through `Barang` records and records their physical location changes using the append-only `RiwayatMutasiGudang` history table.

The active design treats each `Barang` as one unit with a single `gudangId`. Warehouse operations update that location and create a corresponding history row inside a database transaction. There is no aggregate stock balance, no approved stock adjustment request flow, no paired transfer ledger entries, and no automatic material deduction from production. Reporting focuses on where specific items are located and how they moved between warehouses.

**Section sources**
- [remove production inventory modules migration:448-602](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L448-L602)
- [schema.prisma:202-224](file://backend/prisma/schema.prisma#L202-L224)

## Project Structure
The surviving inventory-related code is organized around warehouse mutations rather than a general-purpose inventory ledger:

- Route layer: exposes mutation listing, per-item mutation history, per-warehouse mutation history, single-item mutation recording, and bulk mutation recording.
- Controller layer: validates input, resolves `barangId` from optional `kodeBarang`, enforces permissions, and returns serialized mutation rows.
- Model layer: performs atomic updates to `Barang.gudangId` and inserts `RiwayatMutasiGudang` rows within transactions.
- Database schema: keeps master data such as `Item`, `Barang`, `Gudang`, and `Divisi`, but removes inventory locations, movements, balances, adjustments, and related production tables.

```mermaid
graph TB
Client["Client Application"]
Routes["Express Routes"]
Controller["Warehouse Mutation Controller"]
Model["Warehouse Mutation Model"]
Prisma["Prisma Client"]
DB["MySQL Database"]
Client --> Routes
Routes --> Controller
Controller --> Model
Model --> Prisma
Prisma --> DB
```

**Diagram sources**
- [mutasiGudang route:1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [mutasiGudang controller:23-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L101)
- [mutasiGudang model:34-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L144)

**Section sources**
- [mutasiGudang route:1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [mutasiGudang controller:1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)
- [mutasiGudang model:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [schema.prisma:175-224](file://backend/prisma/schema.prisma#L175-L224)

## Core Components
- Per-item location tracking: `Barang.gudangId` stores the current warehouse for each physical item.
- Append-only movement history: `RiwayatMutasiGudang` records source warehouse, destination warehouse, quantity, timestamp, user, and optional notes.
- Single-unit semantics: each `Barang` represents one helmet, so mutation quantity is always one.
- Transactional consistency: location updates and history insertion happen together; partial failures do not leave inconsistent state.
- Bulk operations: multiple items can be moved atomically to one destination while validating all inputs first.
- Read endpoints: list filtered history, view history by item, and view history by warehouse.

Removed capabilities include:
- Centralized `InventoryMovement` ledger.
- Composite `StockBalance` rows keyed by item, barang, batch, WIP lot, and location.
- `StockAdjustment` requests, approvals, and audit-linked adjustments.
- `InventoryLocation` mapping between warehouses and divisions.
- Automatic production material consumption and finished goods receipt posting.
- Complex FIFO allocation across multiple balance rows.

**Section sources**
- [schema.prisma:175-224](file://backend/prisma/schema.prisma#L175-L224)
- [mutasiGudang model:29-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L29-L76)
- [mutasiGudang model:85-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L85-L144)
- [remove production inventory modules migration:455-602](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L455-L602)

## Architecture Overview
The current architecture is intentionally narrow. Controllers accept warehouse mutation requests, validate them, and delegate to the model. The model checks the current `Barang.gudangId`, validates both warehouses when present, updates the item’s location, and appends a history row. Listing and lookup queries filter by item, warehouse, date range, or barcode.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Warehouse Mutation Route"
participant Controller as "Mutation Controller"
participant Model as "Mutation Model"
participant DB as "Database"
Client->>Route : POST /api/mutasi-gudang
Route->>Controller : Authenticate and authorize
Controller->>Model : catatMutasi(...)
Model->>DB : Start transaction
Model->>DB : Read Barang.gudangId
Model->>DB : Validate Gudang references
Model->>DB : Update Barang.gudangId
Model->>DB : Insert RiwayatMutasiGudang
Model-->>Controller : History row
Controller-->>Client : 201 Mutation JSON
```

**Diagram sources**
- [mutasiGudang route:15-19](file://backend/src/routes/mutasiGudang.ts#L15-L19)
- [mutasiGudang controller:23-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L60)
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

## Detailed Component Analysis

### Current Append-Only Warehouse Movement Log
The only surviving append-only record is `RiwayatMutasiGudang`. It captures:
- `barangId`: the tracked item.
- `gudangAsalId`: optional source warehouse.
- `gudangTujuanId`: optional destination warehouse.
- `jumlah`: always one because each `Barang` is one unit.
- `tanggal`: movement timestamp.
- `keterangan`: optional note.
- `userId`: optional user who caused the change.

There is no endpoint to edit or delete historical rows. Corrections must be expressed as additional moves or external reconciliation.

**Section sources**
- [schema.prisma:202-224](file://backend/prisma/schema.prisma#L202-L224)
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

### Per-Item Location Tracking
Each `Barang` has a nullable `gudangId`. A null value means the item currently has no assigned warehouse. Movement validation requires the recorded source warehouse to match the item’s current location before allowing a move. This prevents accidental transfers from a warehouse the item does not occupy.

```mermaid
flowchart TD
Start(["Record Warehouse Mutation"]) --> Resolve["Resolve barangId from ID or kodeBarang"]
Resolve --> Load["Load Barang.gudangId"]
Load --> SourceCheck{"Source warehouse matches current location?"}
SourceCheck --> |No| Error["Throw source mismatch error"]
SourceCheck --> |Yes| DestinationCheck{"Destination warehouse exists?"}
DestinationCheck --> |No| NotFound["Throw warehouse not found error"]
DestinationCheck --> |Yes| SameCheck{"Source equals destination?"}
SameCheck --> |Yes| Conflict["Throw same warehouse conflict"]
SameCheck --> |No| Update["Update Barang.gudangId"]
Update --> Record["Insert RiwayatMutasiGudang"]
Record --> Cache["Clear barang cache"]
Cache --> End(["Return history row"])
```

**Diagram sources**
- [mutasiGudang controller:23-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L60)
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

**Section sources**
- [schema.prisma:342-374](file://backend/prisma/schema.prisma#L342-L374)
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

### Warehouse Operations

#### Item Receipts and Opening Balances
Opening receipts are now represented by assigning a `Barang` to a warehouse. Because there is no legacy `Item.stok` projection or opening movement ledger, the authoritative state is the `Barang.gudangId` value plus its history row. Historical raw material opening logic previously handled by removed inventory migrations no longer applies.

**Section sources**
- [remove production inventory modules migration:448-454](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L448-L454)
- [schema.prisma:342-374](file://backend/prisma/schema.prisma#L342-L374)

#### Transfers
Transfers move one or more `Barang` records from their current warehouse to another. The single-item operation validates the exact source warehouse. The bulk operation derives the source warehouse from each item’s current location and fails atomically if any item is already at the destination or if any referenced item is missing.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Bulk Mutation Controller"
participant Model as "Bulk Mutation Model"
participant DB as "Database"
Client->>Controller : Bulk transfer request
Controller->>Model : catatMutasiBulk(...)
Model->>DB : Start transaction
Model->>DB : Validate destination warehouse
Model->>DB : Load all barangs
Model->>DB : Check destination conflicts
Model->>DB : UpdateMany Barang.gudangId
Model->>DB : CreateMany RiwayatMutasiGudang
Model-->>Controller : Success rows and summary
Controller-->>Client : 201 Result
```

**Diagram sources**
- [mutasiGudang controller:63-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L63-L101)
- [mutasiGudang model:90-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L90-L144)

**Section sources**
- [mutasiGudang model:90-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L90-L144)

### Stock Adjustment Requests and Approval Workflow
The previous `StockAdjustment` table, approval states, stale-balance detection, and audit linkage have been removed. There is no longer a supervised adjustment workflow. Physical discrepancies must be reconciled by moving items into the correct warehouse or by external reconciliation processes.

**Section sources**
- [remove production inventory modules migration:275-294](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L275-L294)
- [remove production inventory modules migration:555-558](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L555-L558)

### Stocktaking Processes
WIP stocktaking sessions, lines, discrepancy capture, and linked adjustment flows were removed along with the broader inventory module. The remaining capability is to query `RiwayatMutasiGudang` for known movements and reconcile physical counts against item locations and history.

**Section sources**
- [remove production inventory modules migration:325-386](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L325-L386)
- [remove production inventory modules migration:563-585](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L563-L585)

### Integration Between Inventory and Production
Automatic material consumption, daily production output posting, finished goods receipt linking, ERP shipment tables, and related production routing tables were removed. The current system does not automatically deduct materials or post finished goods into inventory. Production and inventory are no longer coupled through the removed `HasilProduksiHarian`, `PemakaianMaterial`, `QualityInspectionLine`, `FinishedGoodsReceipt`, and shipment models.

**Section sources**
- [remove production inventory modules migration:1-454](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L1-L454)
- [remove production inventory modules migration:455-602](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L455-L602)

### Concrete Examples

#### Example 1: Single Item Warehouse Move
A client posts a mutation with `barangId` and a destination warehouse. The controller accepts either `barangId` or `kodeBarang`. The model loads the current `Barang.gudangId`, validates the source warehouse, validates the destination warehouse, updates the location, and inserts one history row.

Expected outcome:
- `Barang.gudangId` points to the destination warehouse.
- One `RiwayatMutasiGudang` row records the move.
- The barang cache is cleared.

**Section sources**
- [mutasiGudang controller:23-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L60)
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

#### Example 2: Bulk Transfer to One Warehouse
A client sends up to 500 `barangIds` and one destination warehouse. The model validates the destination, loads all items, rejects the request if any item is already at the destination, then updates all locations and creates one history row per item.

Expected outcome:
- All affected `Barang.gudangId` values point to the destination.
- One history row per item.
- Either all changes succeed or none do.

**Section sources**
- [mutasiGudang controller:63-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L63-L101)
- [mutasiGudang model:90-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L90-L144)

#### Example 3: Querying Movement History
A client lists mutations filtered by item, warehouse, barcode, or date range. The model builds a `where` clause, counts total rows, and returns paginated results with included barang, warehouse, and user details.

Expected outcome:
- Paginated response with `data` and `meta`.
- Results ordered by newest first.
- Optional filtering by item, warehouse, barcode, or date range.

**Section sources**
- [mutasiGudang controller:103-148](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L103-L148)
- [mutasiGudang model:156-185](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L156-L185)

## Dependency Analysis
The current warehouse mutation subsystem depends on:

- Master data: `Barang`, `Gudang`, `User`.
- Movement history: `RiwayatMutasiGudang`.
- Caching: `clearBarangCache` invalidates cached barang data after mutations.

Removed dependencies include:
- `InventoryLocation`, `InventoryMovement`, `StockBalance`, `StockAdjustment`.
- `HasilProduksiHarian`, `ProduksiHarian`, `PemakaianMaterial`, `PemakaianMaterialItem`.
- `QualityInspectionLine`, `FinishedGoodsReceipt`, `CustomerShipment`.
- Production routing, work orders, realization, schedule edits, and WIP transfer tables.

```mermaid
graph LR
Barang["Barang"]
Gudang["Gudang"]
User["User"]
History["RiwayatMutasiGudang"]
Cache["Barang Cache"]
Barang --> History
Gudang --> History
User --> History
Barang --> Cache
```

**Diagram sources**
- [schema.prisma:175-224](file://backend/prisma/schema.prisma#L175-L224)
- [schema.prisma:342-374](file://backend/prisma/schema.prisma#L342-L374)
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

**Section sources**
- [schema.prisma:175-224](file://backend/prisma/schema.prisma#L175-L224)
- [schema.prisma:342-374](file://backend/prisma/schema.prisma#L342-L374)
- [mutasiGudang model:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)

## Performance Considerations
- Indexes exist on `RiwayatMutasiGudang.barangId`, `tanggal`, `gudangAsalId`, `gudangTujuanId`, and `userId`, supporting common filters.
- Pagination limits movement listing to avoid large scans.
- Bulk mutation uses `updateMany` and `createMany` inside a single transaction.
- Clearing the barang cache after mutations keeps downstream reads consistent.
- Avoid bypassing the mutation controller; direct writes to `Barang.gudangId` would break the append-only history invariant.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and their meanings:
- `BARANG_TIDAK_DITEMUKAN`: Item not found during single mutation.
- `GUDANG_TIDAK_DITEMUKAN`: Referenced warehouse not found.
- `GUDANG_ASL_TIDAK_SSESUAI_LOKASI_BARANG_Saat_INI`: Recorded source warehouse does not match the item’s current location.
- `GUDANG_ASL_DAN_TUJUAN_TIDAK_BOLEH_SAMA`: Source and destination are identical.
- `BARANG_SUDAH_DI_GUDANG_TUJUAN`: Bulk item is already at the destination.
- `BARANG_TIDAK_DITEMUKAN_BULK`: One or more bulk item IDs are missing.
- `FIELD_BARANG_ID_ATAU_KODE_BARANG_WAJIB_ISI_VALID`: Neither valid `barangId` nor `kodeBarang` was provided.
- `MINIMAL_SATU_DARI_GUDANG_ASL_ID_ATAU_GUDANG_TUJUAN_ID_WAJIB_ISI`: No source or destination warehouse was supplied.
- Invalid numeric or date query parameters return explicit validation messages.

Recommended steps:
- Confirm the item exists and its current `Barang.gudangId`.
- Use the correct source warehouse for single-item moves.
- For bulk moves, ensure no item is already at the destination.
- Filter movement history by item, warehouse, or date range when investigating discrepancies.
- Do not assume aggregate stock totals exist; inspect per-item locations and history.

**Section sources**
- [mutasiGudang controller:23-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L101)
- [mutasiGudang model:34-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L144)

## Conclusion
After removing the advanced inventory modules, the system retains a focused warehouse mutation capability. Each `Barang` carries a single warehouse location, and every change is recorded in `RiwayatMutasiGudang`. The implementation emphasizes transactional safety, append-only history, and clear per-item visibility rather than aggregate stock balances, approval workflows, or production integration. When extending the system, preserve the invariant that location changes must update `Barang.gudangId` and create a corresponding history row through the existing mutation functions.

[No sources needed since this section summarizes without analyzing specific files]