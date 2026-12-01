# Inventory Operations

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [stokItem.ts](file://backend/src/controller/stokItem/stokItem.ts)
- [stokOpname.ts](file://backend/src/controller/stokOpname/stokOpname.ts)
- [mutasiGudang.ts](file://backend/src/controller/mutasiGudang/mutasiGudang.ts)
- [pemakaianMaterial.ts](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts)
- [InventoryLedger.tsx](file://frontend/src/pages/admin/InventoryLedger.tsx)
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
This document explains the inventory operations pages and backend flows used by the RSV Helmet admin interface. It covers:

- Stock Items (StokItem): stock level monitoring, location tracking, manual stock entry, transfers, and movement history.
- Stocktaking (StokOpname): session-based physical counting, discrepancy calculation, and automatic ledger balancing.
- Inventory Ledger: audit trail, movement history, balance calculations, adjustment requests, approvals, reversals, and ERP location mapping.
- Mutation History (Riwayat Mutasi Gudang): append-only warehouse movement records for individual items or warehouses.
- Material Consumption (Pemakaian Material): recording material usage from approved requests, linking to production and WIP transfers, and posting inventory movements.

The system uses an append-only ledger model for inventory accuracy, with balances derived from movements rather than mutable stock columns.

## Project Structure
The inventory features span frontend admin pages and backend controllers backed by a Prisma schema:

- Frontend admin page: `frontend/src/pages/admin/InventoryLedger.tsx` provides the main inventory dashboard, including summaries, movement history, transaction forms, approval workflows, and location mapping.
- Backend controllers:
  - `backend/src/controller/stokItem/stokItem.ts` handles item-level stock operations, bulk summaries, and transfer endpoints.
  - `backend/src/controller/stokOpname/stokOpname.ts` creates and lists stocktaking sessions.
  - `backend/src/controller/mutasiGudang/mutasiGudang.ts` manages warehouse mutation history.
  - `backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts` manages material consumption records and related queries.
- Data model: `backend/prisma/schema.prisma` defines core entities such as Item, InventoryLocation, InventoryMovement, StockBalance, StokOpnameSesi, StokOpnameBaris, RiwayatMutasiGudang, PemakaianMaterial, and StockAdjustment.

```mermaid
graph TB
subgraph "Frontend"
IL["InventoryLedger.tsx"]
end
subgraph "Backend Controllers"
SI["stokItem.ts"]
SO["stokOpname.ts"]
MG["mutasiGudang.ts"]
PM["pemakaianMaterial.ts"]
end
subgraph "Data Model"
PRISMA["schema.prisma"]
end
IL --> SI
IL --> SO
IL --> MG
IL --> PM
SI --> PRISMA
SO --> PRISMA
MG --> PRISMA
PM --> PRISMA
```

**Diagram sources**
- [InventoryLedger.tsx:110-190](file://frontend/src/pages/admin/InventoryLedger.tsx#L110-L190)
- [stokItem.ts:101-324](file://backend/src/controller/stokItem/stokItem.ts#L101-L324)
- [stokOpname.ts:14-82](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L82)
- [mutasiGudang.ts:23-170](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L170)
- [pemakaianMaterial.ts:179-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L179-L270)
- [schema.prisma:1275-1524](file://backend/prisma/schema.prisma#L1275-L1524)

**Section sources**
- [InventoryLedger.tsx:110-190](file://frontend/src/pages/admin/InventoryLedger.tsx#L110-L190)
- [stokItem.ts:101-324](file://backend/src/controller/stokItem/stokItem.ts#L101-L324)
- [stokOpname.ts:14-82](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L82)
- [mutasiGudang.ts:23-170](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L170)
- [pemakaianMaterial.ts:179-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L179-L270)
- [schema.prisma:1275-1524](file://backend/prisma/schema.prisma#L1275-L1524)

## Core Components
- Stock Items (StokItem):
  - Manual stock-in and stock-out per item, using default inventory locations.
  - Transfer between locations with idempotency keys and reason validation.
  - Bulk summary and per-warehouse balance queries.
  - Combined legacy and inventory movement history with pagination and truncation warnings.
- Stocktaking (StokOpname):
  - Session creation with validated item counts.
  - Listing and retrieving sessions.
  - Discrepancy handling through linked ledger entries.
- Warehouse Mutation History (Riwayat Mutasi Gudang):
  - Single and bulk mutation recording.
  - Filtering by item code, warehouse, and date range.
  - Per-item and per-warehouse history endpoints.
- Material Consumption (Pemakaian Material):
  - Creation, update, deletion, and listing of consumption records.
  - Division stock query for planning.
  - Validation against requests, divisions, internal sources, transfers, and production usage.
  - Integration with inventory ledger for insufficient stock and missing location errors.

**Section sources**
- [stokItem.ts:101-459](file://backend/src/controller/stokItem/stokItem.ts#L101-L459)
- [stokOpname.ts:14-82](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L82)
- [mutasiGudang.ts:23-170](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L170)
- [pemakaianMaterial.ts:179-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L179-L270)

## Architecture Overview
The inventory architecture centers on immutable movements and computed balances:

- InventoryMovement records every change with type, source, quantity, and timestamps.
- StockBalance stores current quantities per location and entity key.
- StockAdjustment captures requested adjustments with approval workflow and posted movement linkage.
- StokOpnameSesi and StokOpnameBaris capture physical counts and differences.
- RiwayatMutasiGudang is append-only for historical traceability.
- PemakaianMaterial links material usage to requests, production, and WIP transfers.

```mermaid
classDiagram
class Item {
+id
+kode
+nama
+defaultInventoryLocationId
+unit
+isActive
}
class InventoryLocation {
+id
+code
+name
+type
+gudangId
+divisiId
+isActive
}
class InventoryMovement {
+id
+itemId
+barangId
+batchId
+fromLocationId
+toLocationId
+pemakaianMaterialItemId
+hasilProduksiHarianId
+hasilProduksiHarianItemId
+produksiHarianId
+type
+quantity
+idempotencyKey
+sourceType
+sourceId
+reason
+userId
+occurredAt
+reversalOfId
+groupUuid
}
class StockBalance {
+id
+balanceKey
+itemId
+barangId
+batchId
+pemakaianMaterialItemId
+locationId
+quantity
+updatedAt
}
class StockAdjustment {
+id
+itemId
+locationId
+batchId
+systemQuantity
+physicalQuantity
+difference
+snapshotMovementId
+reason
+status
+requestedById
+approvedById
+reviewedById
+movementId
+reviewNotes
+requestedAt
+reviewedAt
}
class StokOpnameSesi {
+id
+tanggal
+keterangan
+userId
+createdAt
}
class StokOpnameBaris {
+id
+sesiId
+itemId
+stokSistem
+stokFisik
+selisih
}
class RiwayatMutasiGudang {
+id
+barangId
+gudangAsalId
+gudangTujuanId
+jumlah
+tanggal
+keterangan
+userId
+createdAt
}
class PemakaianMaterial {
+id
+nomor
+permintaanId
+divisiId
+tanggal
+userId
+sumber
+hasilProduksiHarianId
+wipTransferId
+keterangan
+createdAt
+updatedAt
}
Item --> InventoryMovement : "produces"
InventoryLocation --> InventoryMovement : "source/destination"
StockBalance --> InventoryMovement : "computed from"
StockAdjustment --> InventoryMovement : "posted movement"
StokOpnameSesi --> StokOpnameBaris : "contains"
PemakaianMaterial --> InventoryMovement : "consumption link"
```

**Diagram sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)
- [schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)

## Detailed Component Analysis

### StokItem (Stock Items)
StokItem operations provide direct control over item stock levels and movements:

- Manual stock-in:
  - Validates positive integer quantity and optional business date.
  - Resolves default inventory location; throws error if missing.
  - Posts opening movement with idempotency key and returns merged movement plus projected total stock.
- Manual stock-out:
  - Validates inputs and checks available stock at the default location.
  - Posts adjustment movement and returns movement plus projected total stock.
- Transfers:
  - Requires distinct source and destination locations.
  - Validates quantity precision and idempotency key length.
  - Uses transfer service with scoped error mapping.
- Bulk summaries:
  - Supports up to 200 IDs per request.
  - Returns totals and per-warehouse balances.
- Movement history:
  - Merges legacy and inventory movements.
  - Paginates results and warns when truncated due to large legacy data.

```mermaid
sequenceDiagram
participant Client as "Admin UI"
participant Controller as "stokItem.ts"
participant Service as "inventory model"
participant DB as "Prisma"
Client->>Controller : POST /items/ : id/stok
Controller->>Controller : validate jumlah, tanggal, keterangan
Controller->>DB : getItemById(id)
Controller->>Controller : resolveDefaultLocation(item)
Controller->>Service : postInventoryMovementInTransaction(...)
Service->>DB : insert InventoryMovement
Service->>DB : compute StockBalance
Controller-->>Client : { mutasi, saldo }
Client->>Controller : POST /items/ : id/stok/keluar
Controller->>Service : check available stock at location
Service->>DB : insert Adjustment movement
Controller-->>Client : { mutasi, saldo }
Client->>Controller : POST /items/ : id/stok/transfer
Controller->>Controller : validate locations, quantity, idempotencyKey
Controller->>Service : transferItemBetweenWarehouses(...)
Service->>DB : debit source, credit destination
Controller-->>Client : { success, result }
```

**Diagram sources**
- [stokItem.ts:101-212](file://backend/src/controller/stokItem/stokItem.ts#L101-L212)
- [stokItem.ts:261-324](file://backend/src/controller/stokItem/stokItem.ts#L261-L324)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

**Section sources**
- [stokItem.ts:101-459](file://backend/src/controller/stokItem/stokItem.ts#L101-L459)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

### StokOpname (Stocktaking)
Stocktaking supports structured physical counting sessions:

- Session creation:
  - Accepts array of items with physical stock values.
  - Enforces maximum row count and uniqueness per session.
  - Creates session and rows with system vs physical stock and calculated difference.
- Session listing and retrieval:
  - Paginated list endpoint.
  - Detail endpoint by session ID.

Discrepancies are recorded via linked ledger entries, ensuring auditability without mutating historical records.

```mermaid
flowchart TD
Start(["Create Stocktaking Session"]) --> ValidateItems["Validate items array<br/>itemId positive integer<br/>stokFisik >= 0"]
ValidateItems --> CheckDuplicates{"Duplicate itemId?"}
CheckDuplicates --> |Yes| ErrorDup["Return duplicate error"]
CheckDuplicates --> |No| CreateSession["Create StokOpnameSesi + rows"]
CreateSession --> ComputeDiff["Compute selisih = stokFisik - stokSistem"]
ComputeDiff --> LinkLedger["Link ledger adjustment rows"]
LinkLedger --> Success(["Session saved"])
```

**Diagram sources**
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)

**Section sources**
- [stokOpname.ts:14-82](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L82)
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)

### InventoryLedger (Audit Trail, Movements, Balances, Adjustments)
The InventoryLedger page integrates multiple capabilities:

- Summary tab:
  - Active locations count, balance rows, recent movements, pending approvals.
  - Balance table filtered by item/location search and location dropdown.
- Movement history tab:
  - Searchable and filterable movement list by location and type.
  - Reversal controls with permission checks and blocking reasons.
- Transaction tab:
  - Transfer form requiring item, quantity, source and destination locations, and reason.
  - Adjustment request form requiring item, location, physical quantity, and reason.
- Approval tab:
  - Lists adjustments with status filters.
  - Approve/reject actions with review notes for rejections.
- Location mapping tab:
  - Maps warehouses and divisions to inventory locations.
  - Maps legacy items to default locations and posts opening balances.

Permissions:
- INVENTORY_LOCATION_MANAGE: map locations and legacy items.
- INVENTORY_MOVE: create transfers.
- INVENTORY_ADJUST: create adjustments and reversals.
- INVENTORY_ADJUST_APPROVE: approve/reject adjustments.

```mermaid
sequenceDiagram
participant Admin as "Admin User"
participant Page as "InventoryLedger.tsx"
participant API as "ERP/Inventory APIs"
participant Controller as "stokItem.ts"
participant DB as "Prisma"
Admin->>Page : Open Ledger
Page->>API : load locations, balances, movements, adjustments
API-->>Page : data arrays
Admin->>Page : Submit Transfer
Page->>API : postErpMovement({ itemId, fromLocationId, toLocationId, quantity, reason })
API->>Controller : transferItemWarehouseHandler
Controller->>DB : debit source, credit destination
Controller-->>API : success
API-->>Page : notice updated
Admin->>Page : Request Adjustment
Page->>API : requestErpStockAdjustment({ itemId, locationId, physicalQuantity, reason })
API-->>Page : pending approval
Admin->>Page : Review Adjustment
Page->>API : reviewErpStockAdjustment(id, decision, notes)
API-->>Page : approved/rejected notice
```

**Diagram sources**
- [InventoryLedger.tsx:244-344](file://frontend/src/pages/admin/InventoryLedger.tsx#L244-L344)
- [stokItem.ts:261-324](file://backend/src/controller/stokItem/stokItem.ts#L261-L324)
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)

**Section sources**
- [InventoryLedger.tsx:110-510](file://frontend/src/pages/admin/InventoryLedger.tsx#L110-L510)
- [InventoryLedger.tsx:599-800](file://frontend/src/pages/admin/InventoryLedger.tsx#L599-L800)
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)

### RiwayatMutasi Gudang (Mutation History)
Warehouse mutation history provides append-only records of item movements between warehouses:

- Single mutation:
  - Accepts either barangId or kodeBarang.
  - Requires at least one of gudangAsalId or gudangTujuanId.
  - Records user from token and optional note.
- Bulk mutation:
  - Accepts up to 500 barangIds with single destination.
  - All-or-nothing behavior with validation.
- Querying:
  - Paginated list with filters for item, warehouse, and date range.
  - Per-item and per-warehouse history endpoints.

```mermaid
flowchart TD
Start(["Record Warehouse Mutation"]) --> ResolveItem["Resolve barangId from barangId or kodeBarang"]
ResolveItem --> ValidateLocations{"At least one location provided?"}
ValidateLocations --> |No| ErrorLoc["Return validation error"]
ValidateLocations --> |Yes| Record["Insert RiwayatMutasiGudang"]
Record --> Success(["Mutation recorded"])
```

**Diagram sources**
- [mutasiGudang.ts:23-61](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L61)
- [schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)

**Section sources**
- [mutasiGudang.ts:23-170](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L170)
- [schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)

### PemakaianMaterial (Material Consumption)
Material consumption tracks usage tied to approved requests, production outputs, and WIP transfers:

- Creation/update/delete/list:
  - Validates permintaanId, divisiId, optional tanggal, and items array.
  - Each item requires permintaanBarangItemId and jumlahSisa.
  - Handles business rule conflicts (used in production, internal source, already transferred).
- Division stock query:
  - Supports date range filtering for planning.
- Error handling:
  - Maps domain errors to appropriate HTTP statuses.
  - Treats insufficient stock and missing location as conflict responses.

```mermaid
sequenceDiagram
participant Operator as "Production Operator"
participant Page as "PemakaianMaterial UI"
participant Controller as "pemakaianMaterial.ts"
participant Model as "pemakaianMaterial model"
participant DB as "Prisma"
Operator->>Page : Submit consumption record
Page->>Controller : POST /pemakaian-material
Controller->>Controller : parseBody validation
Controller->>Model : createPemakaian(input, userId)
Model->>DB : persist PemakaianMaterial + items
Model->>DB : post inventory movements for consumption
Controller-->>Page : created record
Operator->>Page : Query division stock
Page->>Controller : GET /pemakaian-material/stok-divisi?dari&sampai
Controller->>Model : getStokPerDivisi(rentang)
Model-->>Controller : stock data
Controller-->>Page : { data }
```

**Diagram sources**
- [pemakaianMaterial.ts:120-177](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L120-L177)
- [pemakaianMaterial.ts:179-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L179-L270)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)

**Section sources**
- [pemakaianMaterial.ts:179-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L179-L270)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)

## Dependency Analysis
Key dependencies and relationships:

- InventoryLedger depends on:
  - Locations, balances, movements, adjustments, items, warehouses, divisions.
  - Permissions for mapping, moving, adjusting, and approving.
- Controllers depend on:
  - Prisma models for persistence.
  - Business services for inventory transactions and validations.
- Schema dependencies:
  - Item references defaultInventoryLocationId.
  - InventoryMovement references Item, Barang, Batch, InventoryLocation, PemakaianMaterialItem, HasilProduksiHarian, ProduksiHarian, User.
  - StockBalance keyed by entity and location.
  - StockAdjustment links to Item, InventoryLocation, ProductionBatch, User, and posted InventoryMovement.
  - StokOpnameSesi contains StokOpnameBaris.
  - RiwayatMutasiGudang references Barang, Gudang, User.
  - PemakaianMaterial references PermintaanBarang, Divisi, User, HasilProduksiHarian, WipTransfer.

```mermaid
graph LR
IL["InventoryLedger.tsx"] --> LOC["Locations"]
IL --> BAL["Balances"]
IL --> MOV["Movements"]
IL --> ADJ["Adjustments"]
IL --> ITM["Items"]
IL --> WH["Warehouses"]
IL --> DIV["Divisions"]
SI["stokItem.ts"] --> INV["InventoryMovement"]
SO["stokOpname.ts"] --> OPS["StokOpnameSesi/Baris"]
MG["mutasiGudang.ts"] --> RMG["RiwayatMutasiGudang"]
PM["pemakaianMaterial.ts"] --> PMT["PemakaianMaterial"]
INV --> SB["StockBalance"]
ADJ --> INV
OPS --> INV
PMT --> INV
```

**Diagram sources**
- [InventoryLedger.tsx:110-190](file://frontend/src/pages/admin/InventoryLedger.tsx#L110-L190)
- [stokItem.ts:101-324](file://backend/src/controller/stokItem/stokItem.ts#L101-L324)
- [stokOpname.ts:14-82](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L82)
- [mutasiGudang.ts:23-170](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L170)
- [pemakaianMaterial.ts:179-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L179-L270)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)

**Section sources**
- [InventoryLedger.tsx:110-190](file://frontend/src/pages/admin/InventoryLedger.tsx#L110-L190)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)

## Performance Considerations
- Pagination and limits:
  - Movement history and mutation history use page and limit parameters.
  - Bulk item queries cap at 200 IDs to prevent overload.
  - Legacy movement history caps at 1000 rows with truncation warning.
- Idempotency:
  - Inventory movements require unique idempotency keys to prevent duplicates.
- Aggregation:
  - Balances are computed from movements; avoid recomputing unnecessarily by caching or batching where possible.
- Filtering:
  - Client-side filtering improves UX but should be combined with server-side filters for large datasets.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- Missing default inventory location:
  - When creating manual stock-in/out, ensure Item.defaultInventoryLocationId is set.
  - Use location mapping tab to assign default locations.
- Insufficient stock:
  - Stock-out or consumption may fail if available stock is less than requested.
  - Review movement history and adjust stock via approved adjustments.
- Duplicate session items:
  - Stocktaking sessions reject duplicate itemId entries; ensure each item appears once per session.
- Invalid date ranges:
  - Date filters must be valid and not reversed; verify dari and sampai formats.
- Permission denied:
  - Certain tabs and actions require specific permissions (INVENTORY_LOCATION_MANAGE, INVENTORY_MOVE, INVENTORY_ADJUST, INVENTORY_ADJUST_APPROVE).
  - Verify user role and assigned permissions.

**Section sources**
- [stokItem.ts:89-99](file://backend/src/controller/stokItem/stokItem.ts#L89-L99)
- [stokItem.ts:155-212](file://backend/src/controller/stokItem/stokItem.ts#L155-L212)
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)
- [InventoryLedger.tsx:110-118](file://frontend/src/pages/admin/InventoryLedger.tsx#L110-L118)

## Conclusion
The RSV Helmet inventory operations combine robust backend validation, append-only ledgers, and permission-aware frontend interfaces. Stock Items enable precise manual control and transfers; Stocktaking ensures accurate physical counts with automated discrepancies; InventoryLedger centralizes audit trails, balances, adjustments, and approvals; Mutation History preserves immutable warehouse movements; and Material Consumption ties usage to production and WIP workflows. Together, these components provide a reliable foundation for inventory management and integration with production systems.

[No sources needed since this section summarizes without analyzing specific files]