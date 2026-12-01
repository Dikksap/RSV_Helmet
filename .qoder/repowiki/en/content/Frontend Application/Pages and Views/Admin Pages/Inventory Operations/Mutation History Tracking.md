# Mutation History Tracking

<cite>
**Referenced Files in This Document**
- [mutasiGudang.ts](file://backend/src/controller/mutasiGudang/mutasiGudang.ts)
- [mutasiGudang-model.ts](file://backend/src/model/mutasiGudang/mutasiGudang.ts)
- [mutasiGudang-routes.ts](file://backend/src/routes/mutasiGudang.ts)
- [inventory-controller.ts](file://backend/src/controller/inventory/inventory.ts)
- [inventory-model.ts](file://backend/src/model/inventory/inventory.ts)
- [frontend-mutasi-api.ts](file://frontend/src/api/mutasi.ts)
- [prisma-schema.prisma](file://backend/prisma/schema.prisma)
- [legacy-opening-migration.sql](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
- [legacy-stockitem-migration.sql](file://backend/prisma/migrations/20261013120000_add_item_gudang_mutasi/migration.sql)
- [erp-qc-inventory-shipment-migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [production-harian-migration.sql](file://backend/prisma/migrations/20261101090000_add_produksi_harian/migration.sql)
- [seed-item.ts](file://backend/prisma/seed-item.ts)
- [todolist.md](file://todolist.md)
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
This document explains the Mutation History tracking system, called RiwayatMutasi in the codebase. It covers how inventory mutations are recorded, validated, and displayed across two complementary layers:

- **Item-level legacy ledger:** `StokItemMutasi` records historical item stock movements as MASUK (in) and KELUAR (out). The balance is computed as the sum of MASUK minus the sum of KELUAR.
- **Modern inventory ledger:** `InventoryMovement` records all material and finished-goods movements with location, batch, source, user, idempotency key, reason, and reversal support. Balances are maintained by `StockBalance`.

The system also tracks individual helmet movement through `RiwayatMutasiGudang`, which records physical transfers of a single `Barang` between warehouses while keeping an append-only history.

Mutation types include:
- Transfers between locations or warehouses
- Adjustments via approved stock adjustments
- Corrections through reversals
- Operational movements from production consumption, receipt into divisions, opening balances, and legacy migration

Filtering supports mutation categories, date ranges, responsible parties, items, barcodes, and warehouse locations. Common use cases include investigating discrepancies, tracing material flow, and auditing operational changes.

## Project Structure
The mutation tracking implementation spans backend controllers, models, routes, Prisma schema definitions, migrations, seed data, and a frontend API client.

```mermaid
graph TB
FE["Frontend<br/>frontend/src/api/mutasi.ts"] --> API["Backend Routes<br/>backend/src/routes/mutasiGudang.ts"]
API --> CTRL["Warehouse Mutasi Controller<br/>backend/src/controller/mutasiGudang/mutasiGudang.ts"]
CTRL --> MODEL["Warehouse Mutasi Model<br/>backend/src/model/mutasiGudang/mutasiGudang.ts"]
MODEL --> DB1["RiwayatMutasiGudang<br/>Prisma Schema"]
API2["Inventory Controller<br/>backend/src/controller/inventory/inventory.ts"] --> MODEL2["Inventory Model<br/>backend/src/model/inventory/inventory.ts"]
MODEL2 --> DB2["InventoryMovement / StockBalance<br/>Prisma Schema"]
MODEL2 --> DB3["StokItemMutasi / StokOpname<br/>Prisma Schema"]
```

**Diagram sources**
- [frontend-mutasi-api.ts:1-94](file://frontend/src/api/mutasi.ts#L1-L94)
- [mutasiGudang-routes.ts:1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [mutasiGudang.ts:1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)
- [mutasiGudang-model.ts:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [inventory-controller.ts:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory-model.ts:1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [prisma-schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)
- [prisma-schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [prisma-schema.prisma:830-853](file://backend/prisma/schema.prisma#L830-L853)

**Section sources**
- [mutasiGudang.ts:1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)
- [mutasiGudang-model.ts:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [inventory-controller.ts:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory-model.ts:1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [prisma-schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)
- [prisma-schema.prisma:830-853](file://backend/prisma/schema.prisma#L830-L853)
- [prisma-schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

## Core Components
- **Warehouse mutation history (`RiwayatMutasiGudang`):** Append-only record of individual helmet moves between warehouses. Each row represents one unit moved; corrections are done by additional rows rather than edits.
- **Legacy item ledger (`StokItemMutasi`):** Historical MASUK/KELUAR entries for items. Balance equals total MASUK minus total KELUAR.
- **Modern inventory ledger (`InventoryMovement`):** Centralized append-only ledger for all inventory changes, including OPENING, PRODUCTION, TRANSFER, QC, REPAIR, SHIPMENT, RETURN, ADJUSTMENT, and REVERSAL.
- **Balances (`StockBalance`):** Current aggregated stock per item/barang, batch, WIP lot, and location.
- **Adjustments (`StockAdjustment`):** Request/approve/reject workflow that creates a corresponding movement when approved.
- **Frontend API client:** Provides list, detail, create, and bulk mutation endpoints for warehouse movements.

Key responsibilities:
- Validate inputs and permissions at the controller layer.
- Enforce business rules and atomicity in the model layer.
- Persist immutable audit trails in the database.
- Expose filtered, paginated views to the frontend.

**Section sources**
- [prisma-schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)
- [prisma-schema.prisma:830-853](file://backend/prisma/schema.prisma#L830-L853)
- [prisma-schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [prisma-schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [prisma-schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)
- [frontend-mutasi-api.ts:1-94](file://frontend/src/api/mutasi.ts#L1-L94)

## Architecture Overview
The mutation tracking architecture separates concerns between presentation, routing, validation, business logic, and persistence.

```mermaid
sequenceDiagram
participant UI as "Frontend"
participant Router as "Express Router"
participant Ctrl as "Warehouse Mutasi Controller"
participant Model as "Warehouse Mutasi Model"
participant DB as "Database"
UI->>Router : POST /api/mutasi-gudang
Router->>Ctrl : catatMutasiHandler()
Ctrl->>Ctrl : parseId(), parseTanggal(), validate body
Ctrl->>Model : catatMutasi({ barangId, gudangAsalId, gudangTujuanId, keterangan, userId })
Model->>DB : Transaction : update Barang.gudangId + insert RiwayatMutasiGudang
DB-->>Model : Success
Model-->>Ctrl : Row with relations
Ctrl-->>UI : 201 Created
```

**Diagram sources**
- [mutasiGudang-routes.ts:15-18](file://backend/src/routes/mutasiGudang.ts#L15-L18)
- [mutasiGudang.ts:23-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L60)
- [mutasiGudang-model.ts:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)
- [prisma-schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)

## Detailed Component Analysis

### Warehouse Mutation History (`RiwayatMutasiGudang`)
This component tracks physical movement of individual helmets (`Barang`) between warehouses. It is append-only: there is no edit or delete endpoint. Corrections are performed by creating additional movement rows.

- **Controller responsibilities:**
  - Accept either `barangId` or `kodeBarang`.
  - Require at least one of `gudangAsalId` or `gudangTujuanId`.
  - Derive `userId` from the authenticated token.
  - Return 400/404 for invalid input or missing resources.
- **Model responsibilities:**
  - Validate current warehouse location against `gudangAsalId`.
  - Prevent same-source-and-destination.
  - Validate referenced warehouses exist.
  - Update `Barang.gudangId` atomically with the history row.
  - Clear cached barang data after mutation.
- **Listing and filtering:**
  - Filter by item ID, barcode substring, warehouse ID, and date range.
  - Paginate results and return metadata.
  - Provide per-item and per-warehouse history endpoints.

```mermaid
flowchart TD
Start(["POST /api/mutasi-gudang"]) --> Parse["Parse barangId/kodeBarang<br/>and warehouse IDs"]
Parse --> Validate{"Valid input?"}
Validate --> |No| Error400["Return 400 error"]
Validate --> |Yes| CallModel["Call catatMutasi()"]
CallModel --> CheckCurrent["Check current Barang.gudangId"]
CheckCurrent --> SameDest{"Same source and destination?"}
SameDest --> |Yes| Error400
SameDest --> |No| UpdateBarang["Update Barang.gudangId"]
UpdateBarang --> InsertHistory["Insert RiwayatMutasiGudang"]
InsertHistory --> ClearCache["Clear barang cache"]
ClearCache --> Done(["Return created row"])
```

**Diagram sources**
- [mutasiGudang.ts:23-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L60)
- [mutasiGudang-model.ts:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

**Section sources**
- [mutasiGudang.ts:23-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L60)
- [mutasiGudang-model.ts:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)
- [prisma-schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)

### Legacy Item Ledger (`StokItemMutasi`)
The legacy ledger stores MASUK and KELUAR entries for items. Its balance is calculated as the sum of MASUK minus the sum of KELUAR. It is linked to requests, stocktake lines, daily production outputs, and users.

- **Business meaning:**
  - MASUK increases item stock.
  - KELUAR decreases item stock.
  - Balance is derived, not stored directly.
- **Operational links:**
  - Stock adjustment sessions generate balancing entries when differences are found.
  - Seed data uses this ledger to initialize historical balances and create approval workflows.

```mermaid
erDiagram
STOK_ITEM_MUTASI {
int id PK
int itemId FK
enum tipe
int jumlah
int sumberPermintaanItemId FK
int sumberOpnameBarisId FK
int sumberHasilProduksiItemId FK
string keterangan
int userId FK
datetime tanggal
datetime createdAt
}
ITEM {
int id PK
string kode
string nama
string unit
string jenis
}
PERMINTAAN_BARANG_ITEM {
int id PK
int permintaanId FK
int itemId FK
int jumlah
}
STOK_OPNAME_BARIS {
int id PK
int sesiId FK
int itemId FK
int stokSistem
int stokFisik
int selisih
}
HASIL_PRODUKSI_HARIAN_ITEM {
int id PK
int itemId FK
}
USER {
int id PK
string name
string email
}
STOK_ITEM_MUTASI ||--|| ITEM : "itemId"
STOK_ITEM_MUTASI ||--o| PERMINTAAN_BARANG_ITEM : "sumberPermintaanItemId"
STOK_ITEM_MUTASI ||--o| STOK_OPNAME_BARIS : "sumberOpnameBarisId"
STOK_ITEM_MUTASI ||--o| HASIL_PRODUKSI_HARIAN_ITEM : "sumberHasilProduksiItemId"
STOK_ITEM_MUTASI ||--|| USER : "userId"
```

**Diagram sources**
- [prisma-schema.prisma:823-853](file://backend/prisma/schema.prisma#L823-L853)

**Section sources**
- [prisma-schema.prisma:823-853](file://backend/prisma/schema.prisma#L823-L853)
- [seed-item.ts:113-192](file://backend/prisma/seed-item.ts#L113-L192)

### Modern Inventory Ledger (`InventoryMovement`, `StockBalance`, `StockAdjustment`)
The modern inventory system centralizes all inventory changes through `InventoryMovement`. Balances are tracked in `StockBalance`, and adjustments go through an approval workflow in `StockAdjustment`.

- **Movement types:**
  - OPENING: initial stock entry.
  - PRODUCTION: consumption or output tied to production.
  - TRANSFER: movement between locations or warehouses.
  - QC, REPAIR, SHIPMENT, RETURN: operational events.
  - ADJUSTMENT: correction after approved stock adjustment.
  - REVERSAL: correction that references the original movement.
- **Idempotency and auditability:**
  - Every movement has a unique idempotency key.
  - Reversals link to the original movement via `reversalOfId`.
  - Source type and source ID identify the originating business process.
- **Adjustment workflow:**
  - Users request adjustments with system quantity, physical quantity, difference, and reason.
  - Approvers approve or reject; approved adjustments create a movement.
  - Controllers enforce scope, permissions, and validation.

```mermaid
classDiagram
class InventoryMovement {
+BigInt id
+Int? itemId
+Int? barangId
+Int? batchId
+Int? fromLocationId
+Int? toLocationId
+Decimal quantity
+String idempotencyKey
+String sourceType
+String sourceId
+String? reason
+DateTime occurredAt
+BigInt? reversalOfId
}
class StockBalance {
+BigInt id
+String balanceKey
+Int? itemId
+Int? barangId
+Int? batchId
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
+String reason
+enum status
+BigInt? movementId
}
InventoryMovement --> StockBalance : "updates"
StockAdjustment --> InventoryMovement : "creates on approval"
```

**Diagram sources**
- [prisma-schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [prisma-schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [prisma-schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)

**Section sources**
- [inventory-controller.ts:233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)
- [inventory-controller.ts:304-458](file://backend/src/controller/inventory/inventory.ts#L304-L458)
- [inventory-model.ts:268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)
- [inventory-model.ts:321-617](file://backend/src/model/inventory/inventory.ts#L321-L617)
- [inventory-model.ts:631-759](file://backend/src/model/inventory/inventory.ts#L631-L759)
- [inventory-model.ts:761-800](file://backend/src/model/inventory/inventory.ts#L761-L800)

### Filtering Capabilities
The system provides multiple filtering dimensions:

- **Warehouse mutation history:**
  - By item ID or barcode substring.
  - By warehouse ID (source or destination).
  - By date range using `dari` and `sampai`.
  - Pagination with page and limit.
- **Inventory movements:**
  - By item ID, barang ID, or location ID.
  - Limited result set via `take`.
- **Stock adjustments:**
  - By status: PENDING, APPROVED, REJECTED.
  - Scoped by division or warehouse depending on role and permissions.

```mermaid
flowchart TD
Query["Client query parameters"] --> Filters["Apply filters"]
Filters --> ItemFilter{"Item or barcode?"}
ItemFilter --> |Yes| WhereItem["Where barangId or barang.kodeBarang contains"]
ItemFilter --> |No| LocationFilter{"Warehouse filter?"}
LocationFilter --> |Yes| WhereLocation["Where gudangAsalId or gudangTujuanId = gudangId"]
LocationFilter --> |No| DateFilter{"Date range?"}
DateFilter --> |Yes| WhereDate["Where tanggal >= dari and tanggal < sampai+1 day"]
DateFilter --> |No| All["No extra where clause"]
WhereItem --> Page["Paginate"]
WhereLocation --> Page
WhereDate --> Page
All --> Page
Page --> Result["Return data + meta"]
```

**Diagram sources**
- [mutasiGudang-model.ts:146-186](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L146-L186)
- [inventory-controller.ts:208-231](file://backend/src/controller/inventory/inventory.ts#L208-L231)

**Section sources**
- [mutasiGudang-model.ts:146-186](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L146-L186)
- [inventory-controller.ts:208-231](file://backend/src/controller/inventory/inventory.ts#L208-L231)

### Relationship Between Mutations and Inventory Ledger Entries
- **Individual helmet movement:** `RiwayatMutasiGudang` updates `Barang.gudangId` and appends a history row. It does not directly write to `InventoryMovement`; it is a separate audit trail for unit-level warehouse movement.
- **Material and finished goods movement:** `InventoryMovement` is the canonical ledger for quantities, batches, locations, and operational context. `StockBalance` reflects current stock after applying movements.
- **Legacy reconciliation:** Legacy `StokItemMutasi` balances can be migrated into `InventoryMovement` as OPENING entries when mapping default inventory locations for raw materials.
- **Adjustments:** Approved stock adjustments create an `InventoryMovement` and link back through `StockAdjustment.movementId`.

```mermaid
graph LR
RIWAYAT["RiwayatMutasiGudang"] --> BARANG["Barang.gudangId"]
INVENTORY_MOVEMENT["InventoryMovement"] --> STOCK_BALANCE["StockBalance"]
STOCK_ADJUSTMENT["StockAdjustment"] --> INVENTORY_MOVEMENT
LEGACY_LEDGER["StokItemMutasi"] --> MIGRATION["Legacy OPENING InventoryMovement"]
```

**Diagram sources**
- [prisma-schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)
- [prisma-schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [prisma-schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [prisma-schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)
- [legacy-opening-migration.sql:125-151](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L125-L151)

**Section sources**
- [prisma-schema.prisma:367-387](file://backend/prisma/schema.prisma#L367-L387)
- [prisma-schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [prisma-schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [prisma-schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)
- [legacy-opening-migration.sql:125-151](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L125-L151)

## Dependency Analysis
The mutation tracking system depends on authentication, authorization, caching, and domain models.

```mermaid
graph TB
AUTH["Auth Middleware<br/>authenticate, authorize, requirePermission"] --> ROUTER["Routes"]
ROUTER --> CTRL_WAREHOUSE["Warehouse Mutasi Controller"]
CTRL_WAREHOUSE --> MODEL_WAREHOUSE["Warehouse Mutasi Model"]
MODEL_WAREHOUSE --> CACHE["Barang Cache"]
ROUTER --> CTRL_INVENTORY["Inventory Controller"]
CTRL_INVENTORY --> MODEL_INVENTORY["Inventory Model"]
MODEL_INVENTORY --> DB["Prisma Database"]
```

**Diagram sources**
- [mutasiGudang-routes.ts:1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [mutasiGudang-model.ts:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [inventory-controller.ts:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory-model.ts:1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)

**Section sources**
- [mutasiGudang-routes.ts:1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [mutasiGudang-model.ts:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [inventory-controller.ts:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory-model.ts:1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)

## Performance Considerations
- **Append-only design:** Both `RiwayatMutasiGudang` and `InventoryMovement` avoid destructive updates, improving auditability but requiring careful indexing and pagination.
- **Pagination limits:** Warehouse mutation listing caps limit at 100; inventory movement queries cap take at 500. Frontend enforces similar bounds.
- **Bulk operations:** Bulk warehouse mutation supports up to 500 items per request and runs in a single transaction to ensure consistency.
- **Indexes:** The schema includes indexes on frequently filtered columns such as item IDs, dates, locations, and source identifiers.
- **Caching:** Warehouse mutation clears the barang cache after updates to keep downstream queries consistent.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their likely causes:

- **Invalid input errors:**
  - Missing or malformed `barangId`/`kodeBarang`.
  - Invalid warehouse IDs.
  - Invalid date formats for `dari`/`sampai`.
- **Conflict errors:**
  - Source warehouse does not match current `Barang.gudangId`.
  - Source and destination warehouse are identical.
  - Idempotency key conflicts for inventory movements.
- **Authorization errors:**
  - Missing required permissions such as `BARANG_LIHAT`, `MUTASI_GUDANG`, `INVENTORY_MOVE`, or `INVENTORY_ADJUST`.
- **Insufficient stock:**
  - Transfer or consumption exceeds available balance at the source location.
- **Adjustment scope errors:**
  - Adjustment requested outside the user’s division or warehouse scope.
  - Self-approval attempts blocked by policy.

Recommended steps:
- Verify request payload structure and value types.
- Confirm the authenticated user has the required permission.
- Check current warehouse location before moving a barang.
- Use the per-item and per-warehouse history endpoints to trace prior movements.
- For inventory discrepancies, inspect `StockAdjustment` status and linked `InventoryMovement`.

**Section sources**
- [mutasiGudang.ts:23-100](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L100)
- [mutasiGudang-model.ts:34-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L144)
- [inventory-controller.ts:57-79](file://backend/src/controller/inventory/inventory.ts#L57-L79)
- [inventory-controller.ts:233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)
- [inventory-controller.ts:334-458](file://backend/src/controller/inventory/inventory.ts#L334-L458)

## Conclusion
The Mutation History tracking system provides a robust, auditable view of inventory changes across legacy and modern ledgers. Warehouse mutation history captures individual helmet movements, while the modern inventory ledger captures all quantity-based changes with strong controls for idempotency, approvals, and reversals. Together with filtering by category, date range, responsible party, item, barcode, and location, the system supports practical workflows such as discrepancy investigation, supply chain tracing, and operational auditing.

[No sources needed since this section summarizes without analyzing specific files]