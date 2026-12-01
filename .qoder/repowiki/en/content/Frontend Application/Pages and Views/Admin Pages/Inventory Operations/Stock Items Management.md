# Stock Items Management

<cite>
**Referenced Files in This Document**
- [stokItem.ts](file://backend/src/controller/stokItem/stokItem.ts)
- [stokItem-model.ts](file://backend/src/model/stokItem/stokItem.ts)
- [inventory-model.ts](file://backend/src/model/inventory/inventory.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [migration.sql](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
- [frontend stokItem API client](file://frontend/src/api/stokItem.ts)
- [KelolaItem page](file://frontend/src/pages/admin/KelolaItem.tsx)
- [seed.ts](file://backend/prisma/seed.ts)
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
This document explains the Stock Items (StokItem) management interface and its backend support. It covers:
- The stock level monitoring dashboard for items.
- Real-time inventory tracking through combined legacy and location-based ledgers.
- Location-based stock visualization across warehouses.
- Viewing current stock levels, tracking item availability, and understanding low-stock behavior.
- Integration with production systems that reserve or consume stock via inventory movements.
- Filtering, search, and bulk operations available from the Kelola Item page.
- Role-based permissions related to item and inventory management.
- How stock changes are synchronized through transactions, idempotency keys, and balance tables.

The system uses two historical layers:
- Legacy ledger (`StokItemMutasi`) for older item-level movements.
- New location-based ledger (`InventoryMovement` and `StockBalance`) for warehouse-aware stock tracking.

## Project Structure
The Stock Items feature spans frontend pages, API clients, backend controllers, domain models, and database schema:

```mermaid
graph TB
UI["Frontend<br/>KelolaItem.tsx"] --> Client["API Client<br/>frontend/src/api/stokItem.ts"]
Client --> Controller["Controller<br/>backend/src/controller/stokItem/stokItem.ts"]
Controller --> InventoryModel["Inventory Model<br/>backend/src/model/inventory/inventory.ts"]
Controller --> StokItemModel["StokItem Model<br/>backend/src/model/stokItem/stokItem.ts"]
InventoryModel --> DB["Database<br/>schema.prisma + migrations"]
StokItemModel --> DB
```

**Diagram sources**
- [KelolaItem page:1-679](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L679)
- [frontend stokItem API client:1-156](file://frontend/src/api/stokItem.ts#L1-L156)
- [stokItem controller:1-459](file://backend/src/controller/stokItem/stokItem.ts#L1-L459)
- [inventory model:1-250](file://backend/src/model/inventory/inventory.ts#L1-L250)
- [stokItem model:1-174](file://backend/src/model/stokItem/stokItem.ts#L1-L174)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)

**Section sources**
- [KelolaItem page:46-119](file://frontend/src/pages/admin/KelolaItem.tsx#L46-L119)
- [frontend stokItem API client:42-78](file://frontend/src/api/stokItem.ts#L42-L78)
- [stokItem controller:101-153](file://backend/src/controller/stokItem/stokItem.ts#L101-L153)

## Core Components
The Stock Items management experience is built around these components:

| Layer | Responsibility | Key Artifacts |
|---|---|---|
| Frontend page | Master item list, filtering, period-based summaries, bulk editing, navigation to stock detail | [KelolaItem page](file://frontend/src/pages/admin/KelolaItem.tsx) |
| Frontend API client | Calls stock totals, warehouse balances, history, and transfer endpoints | [frontend stokItem API client](file://frontend/src/api/stokItem.ts) |
| Backend controller | Validates requests, enforces business rules, returns merged history and balances | [stokItem controller](file://backend/src/controller/stokItem/stokItem.ts) |
| Domain models | Locks rows, computes legacy balances, posts inventory movements, calculates balances | [stokItem model](file://backend/src/model/stokItem/stokItem.ts), [inventory model](file://backend/src/model/inventory/inventory.ts) |
| Database schema | Defines Item, InventoryMovement, StockBalance, and related indexes | [schema.prisma](file://backend/prisma/schema.prisma), [migration.sql](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql) |

**Section sources**
- [KelolaItem page:161-170](file://frontend/src/pages/admin/KelolaItem.tsx#L161-L170)
- [frontend stokItem API client:90-156](file://frontend/src/api/stokItem.ts#L90-L156)
- [stokItem controller:214-324](file://backend/src/controller/stokItem/stokItem.ts#L214-L324)
- [stokItem model:17-61](file://backend/src/model/stokItem/stokItem.ts#L17-L61)
- [inventory model:124-241](file://backend/src/model/inventory/inventory.ts#L124-L241)

## Architecture Overview
The Stock Items flow combines master data, movement ledgers, and balance calculations:

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "KelolaItem.tsx"
participant Client as "stokItem.ts"
participant Controller as "stokItem.ts"
participant Inventory as "inventory.ts"
participant DB as "Prisma / Database"
User->>Page : Open Master Item & Material
Page->>Client : getSaldoGudangBulk(ids)
Client->>Controller : POST /items/stok-saldo-gudang
Controller->>Inventory : getWarehouseItemBalances(ids)
Inventory->>DB : Read InventoryMovement / StockBalance
DB-->>Inventory : Balances
Inventory-->>Controller : Warehouse balances
Controller-->>Client : { saldo }
Client-->>Page : Display total stock per item
User->>Page : Click Stok for an item
Page->>Client : getStokItem(id, page, limit, filter)
Client->>Controller : GET /items/ : id/stok
Controller->>DB : Read Item, legacy mutasi, inventory movements
DB-->>Controller : Merged riwayat + saldo
Controller-->>Client : { item, saldo, riwayat }
Client-->>Page : Show history and projected stock
```

**Diagram sources**
- [KelolaItem page:77-121](file://frontend/src/pages/admin/KelolaItem.tsx#L77-L121)
- [frontend stokItem API client:69-88](file://frontend/src/api/stokItem.ts#L69-L88)
- [stokItem controller:231-259](file://backend/src/controller/stokItem/stokItem.ts#L231-L259)
- [stokItem controller:361-458](file://backend/src/controller/stokItem/stokItem.ts#L361-L458)

## Detailed Component Analysis

### Stock Level Monitoring Dashboard
The Kelola Item page acts as the primary dashboard for stock visibility:
- Loads all items and divisions.
- Fetches active warehouse stock totals and period-based movement summaries.
- Displays Masuk, Keluar, Net, and Stok Gudang columns.
- Supports search by code/name, division filter, jenis filter, active-only toggle, and date range filters.

Key behaviors:
- Period filters update both ringkasan (movement summary) and saldo (stock totals).
- Export includes legacy movement totals, net per period, and active warehouse stock.
- Mobile view shows card-style summaries with stock totals and unit labels.

**Section sources**
- [KelolaItem page:77-119](file://frontend/src/pages/admin/KelolaItem.tsx#L77-L119)
- [KelolaItem page:161-170](file://frontend/src/pages/admin/KelolaItem.tsx#L161-L170)
- [KelolaItem page:323-334](file://frontend/src/pages/admin/KelolaItem.tsx#L323-L334)
- [KelolaItem page:455-531](file://frontend/src/pages/admin/KelolaItem.tsx#L455-L531)

### Real-Time Inventory Tracking
The item stock detail endpoint merges two histories:
- Legacy ledger (`StokItemMutasi`).
- New location-based ledger (`InventoryMovement`).

The controller:
- Accepts pagination, date range, and source filter.
- Returns projected stock plus a merged, sorted history.
- Caps each source at 1000 rows and signals truncation when needed.

```mermaid
flowchart TD
Start(["GET /items/:id/stok"]) --> ValidateId["Validate item ID"]
ValidateId --> LoadItem["Load Item"]
LoadItem --> ParseFilters["Parse page, limit, dari, sampai, sumber"]
ParseFilters --> QueryLedgers["Query legacy + inventory movements"]
QueryLedgers --> MergeHistory["Merge and sort riwayat"]
MergeHistory --> Paginate["Apply pagination"]
Paginate --> Respond["Return item, saldo, riwayat, meta"]
```

**Diagram sources**
- [stokItem controller:361-458](file://backend/src/controller/stokItem/stokItem.ts#L361-L458)

**Section sources**
- [stokItem controller:361-458](file://backend/src/controller/stokItem/stokItem.ts#L361-L458)
- [frontend stokItem API client:62-88](file://frontend/src/api/stokItem.ts#L62-L88)

### Location-Based Stock Visualization
Location-based stock is computed from `InventoryMovement` and materialized in `StockBalance`:
- Outbound movements subtract from `fromLocationId`.
- Inbound movements add to `toLocationId`.
- Balance keys include item, batch, lot, and location dimensions.
- Active warehouse balances are aggregated for dashboard display.

```mermaid
classDiagram
class Item {
+int id
+string kode
+string nama
+string unit
+decimal stok
+boolean isActive
+int defaultInventoryLocationId
}
class InventoryMovement {
+bigint id
+int itemId
+int? barangId
+int? batchId
+int? pemakaianMaterialItemId
+int? fromLocationId
+int? toLocationId
+decimal quantity
+string type
+string sourceType
+string sourceId
+date occurredAt
}
class StockBalance {
+bigint id
+string balanceKey
+int? itemId
+int? barangId
+int? batchId
+int? pemakaianMaterialItemId
+int locationId
+decimal quantity
+date updatedAt
}
Item "1" --> "many" InventoryMovement : "has"
Item "1" --> "many" StockBalance : "has"
InventoryMovement --> StockBalance : "updates"
```

**Diagram sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:1446-1476](file://backend/prisma/schema.prisma#L1446-L1476)
- [migration.sql:8-24](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L8-L24)

**Section sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:1446-1476](file://backend/prisma/schema.prisma#L1446-L1476)
- [migration.sql:173-199](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L173-L199)

### Stock Adjustments and Manual Movements
Manual stock entry and exit use the new location-based ledger:
- Manual inbound creates an `OPENING` movement into the item’s default inventory location.
- Manual outbound validates available stock at the default location before posting an `ADJUSTMENT` movement.
- Both operations lock the item row to prevent concurrent negative balances.

```mermaid
sequenceDiagram
participant UI as "UI"
participant Ctrl as "stokItem controller"
participant Model as "stokItem model"
participant Inv as "inventory model"
participant DB as "Database"
UI->>Ctrl : POST /items/ : id/stok/keluar
Ctrl->>Model : lockItem(itemId)
Ctrl->>Inv : getItemStockAtLocation(itemId, locationId)
Inv->>DB : Read StockBalance
DB-->>Inv : Available quantity
Inv-->>Ctrl : Available quantity
Ctrl->>Inv : postInventoryMovementInTransaction(ADJUSTMENT)
Inv->>DB : Write InventoryMovement
DB-->>Inv : Movement record
Inv-->>Ctrl : Updated balance
Ctrl-->>UI : Mutasi + saldo
```

**Diagram sources**
- [stokItem controller:155-212](file://backend/src/controller/stokItem/stokItem.ts#L155-L212)
- [stokItem model:57-61](file://backend/src/model/stokItem/stokItem.ts#L57-L61)
- [inventory model:1-28](file://backend/src/model/inventory/inventory.ts#L1-L28)

**Section sources**
- [stokItem controller:101-153](file://backend/src/controller/stokItem/stokItem.ts#L101-L153)
- [stokItem controller:155-212](file://backend/src/controller/stokItem/stokItem.ts#L155-L212)
- [stokItem model:17-41](file://backend/src/model/stokItem/stokItem.ts#L17-L41)

### Production System Integration
Production-related stock changes flow through `InventoryMovement`:
- Consumption can be linked to `pemakaianMaterialItemId`, tying stock usage to production material consumption.
- Batch linkage uses `batchId`, enabling traceability across production batches.
- Daily production results and other production modules write movements that update `StockBalance`.

The controller exposes:
- Bulk projection totals for selected items.
- Per-warehouse balances for dashboards.
- Movement summaries filtered by date ranges.

**Section sources**
- [stokItem controller:214-259](file://backend/src/controller/stokItem/stokItem.ts#L214-L259)
- [stokItem controller:326-359](file://backend/src/controller/stokItem/stokItem.ts#L326-L359)
- [schema.prisma:1446-1459](file://backend/prisma/schema.prisma#L1446-L1459)

### Stock Filtering, Search, and Bulk Operations
The Kelola Item page provides:
- Text search on item code and name.
- Division filter.
- Jenis filter including “without jenis”.
- Active-only toggle.
- Date range filter for movement summaries.
- Bulk selection and mass update of jenis and divisi.
- CSV export of filtered data including stock and movement columns.

```mermaid
flowchart TD
Input["Search, Divisi, Jenis, Aktif, Periode"] --> Filter["Client-side filter rows"]
Filter --> Refresh["Refresh saldo + ringkasan"]
Refresh --> Display["Render table/cards"]
Display --> Export["Export CSV"]
```

**Diagram sources**
- [KelolaItem page:161-170](file://frontend/src/pages/admin/KelolaItem.tsx#L161-L170)
- [KelolaItem page:237-276](file://frontend/src/pages/admin/KelolaItem.tsx#L237-L276)
- [KelolaItem page:323-334](file://frontend/src/pages/admin/KelolaItem.tsx#L323-L334)

**Section sources**
- [KelolaItem page:161-170](file://frontend/src/pages/admin/KelolaItem.tsx#L161-L170)
- [KelolaItem page:237-276](file://frontend/src/pages/admin/KelolaItem.tsx#L237-L276)
- [KelolaItem page:323-334](file://frontend/src/pages/admin/KelolaItem.tsx#L323-L334)

### Low Stock Alerts and Availability
Low stock behavior is enforced at the backend:
- Manual outbound checks available stock at the default location.
- If insufficient, it returns a conflict response with available quantity.
- Legacy balance computation also throws a dedicated error when delta would make stock negative.

There is no explicit low-stock threshold alerting endpoint; consumers should treat zero or negative projected stock as unavailable.

**Section sources**
- [stokItem controller:183-211](file://backend/src/controller/stokItem/stokItem.ts#L183-L211)
- [stokItem model:17-41](file://backend/src/model/stokItem/stokItem.ts#L17-L41)

### Role-Based Permissions
Permissions relevant to item and inventory management include:
- `KELOLA_ITEM`: Manage items (add/edit/delete).
- `INVENTORY_VIEW`: View inventory data.
- `INVENTORY_MOVE`: Move inventory.
- `INVENTORY_ADJUST`: Adjust inventory.
- `INVENTORY_ADJUST_APPROVE`: Approve inventory adjustments (supervisor role).

The seed assigns these permissions to roles such as `gudang` and `supervisor`.

**Section sources**
- [seed.ts:103-113](file://backend/prisma/seed.ts#L103-L113)
- [seed.ts:125-129](file://backend/prisma/seed.ts#L125-L129)
- [seed.ts:160-169](file://backend/prisma/seed.ts#L160-L169)

### Synchronization Across the System
Stock synchronization relies on:
- Transactions wrapping item locks and movement postings.
- Idempotency keys preventing duplicate movements.
- Balance key aggregation ensuring consistent `StockBalance` values.
- Source separation between legacy and inventory ledgers for backward compatibility.

```mermaid
flowchart TD
Request["Stock change request"] --> Idempotency["Check idempotency key"]
Idempotency --> Transaction["Start transaction"]
Transaction --> Lock["Lock Item row"]
Lock --> Validate["Validate available stock / location"]
Validate --> Post["Post InventoryMovement"]
Post --> UpdateBalance["Update StockBalance"]
UpdateBalance --> Commit["Commit transaction"]
Commit --> Response["Return movement + balance"]
```

**Diagram sources**
- [stokItem controller:129-145](file://backend/src/controller/stokItem/stokItem.ts#L129-L145)
- [stokItem controller:183-201](file://backend/src/controller/stokItem/stokItem.ts#L183-L201)
- [inventory model:1-28](file://backend/src/model/inventory/inventory.ts#L1-L28)

**Section sources**
- [stokItem controller:129-145](file://backend/src/controller/stokItem/stokItem.ts#L129-L145)
- [stokItem controller:183-201](file://backend/src/controller/stokItem/stokItem.ts#L183-L201)
- [migration.sql:173-199](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L173-L199)

## Dependency Analysis
The Stock Items module has clear layering:
- Frontend depends on API client functions.
- API client depends on authentication headers and base URL configuration.
- Controller depends on Prisma, business date helpers, and inventory/stokItem models.
- Models depend on Prisma and database constraints.

```mermaid
graph LR
KelolaItem["KelolaItem.tsx"] --> ApiStok["api/stokItem.ts"]
ApiStok --> Controller["controller/stokItem/stokItem.ts"]
Controller --> ModelStok["model/stokItem/stokItem.ts"]
Controller --> ModelInv["model/inventory/inventory.ts"]
ModelInv --> Schema["prisma/schema.prisma"]
ModelStok --> Schema
```

**Diagram sources**
- [KelolaItem page:1-15](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L15)
- [frontend stokItem API client:1-10](file://frontend/src/api/stokItem.ts#L1-L10)
- [stokItem controller:1-18](file://backend/src/controller/stokItem/stokItem.ts#L1-L18)
- [stokItem model:1-3](file://backend/src/model/stokItem/stokItem.ts#L1-L3)
- [inventory model:1-3](file://backend/src/model/inventory/inventory.ts#L1-L3)

**Section sources**
- [KelolaItem page:1-15](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L15)
- [frontend stokItem API client:1-10](file://frontend/src/api/stokItem.ts#L1-L10)
- [stokItem controller:1-18](file://backend/src/controller/stokItem/stokItem.ts#L1-L18)

## Performance Considerations
- Bulk endpoints accept up to 200 IDs per request to avoid oversized payloads.
- History queries cap legacy and inventory rows at 1000 each and expose truncation metadata.
- Pagination is enforced with safe limits for page and limit parameters.
- Warehouse balance queries aggregate by active locations, reducing unnecessary dimension noise.
- Indexes on `InventoryMovement` and `StockBalance` improve lookups by item, location, batch, and time.

Recommendations:
- Use period filters to limit movement summaries.
- Prefer bulk endpoints for dashboard refreshes instead of per-item calls.
- Avoid requesting full history unless necessary; rely on paginated views.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their meanings:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Error indicating missing default inventory location | Item has no `defaultInventoryLocationId` | Set a default inventory location for the item before manual stock entries. |
| Conflict response when issuing manual outbound | Requested quantity exceeds available stock at the default location | Reduce quantity or move stock into the correct location first. |
| Conflict response for transfer due to idempotency | Duplicate idempotency key used for the same operation | Generate a unique idempotency key per intended operation. |
| Empty or truncated history | Server caps legacy and inventory rows at 1000 each | Use pagination and date filters; check `meta.truncated`. |
| Negative legacy balance during migration | Legacy ledger has more keluar than masuk | Reconcile legacy data before mapping default inventory location. |

**Section sources**
- [stokItem controller:94-99](file://backend/src/controller/stokItem/stokItem.ts#L94-L99)
- [stokItem controller:183-211](file://backend/src/controller/stokItem/stokItem.ts#L183-L211)
- [stokItem controller:300-323](file://backend/src/controller/stokItem/stokItem.ts#L300-L323)
- [stokItem controller:404-453](file://backend/src/controller/stokItem/stokItem.ts#L404-L453)
- [inventory model:206-233](file://backend/src/model/inventory/inventory.ts#L206-L233)

## Conclusion
The Stock Items management interface provides a comprehensive view of item stock levels, combining legacy records with modern location-based inventory tracking. Users can monitor stock across warehouses, track item availability, and understand movement summaries within selected periods. The backend ensures consistency through transactions, idempotency keys, and robust balance calculations. Role-based permissions control access to item management and inventory operations. For reliable operations, users should set default inventory locations, use period filters, and respect validation rules for quantities and reasons.

[No sources needed since this section summarizes without analyzing specific files]