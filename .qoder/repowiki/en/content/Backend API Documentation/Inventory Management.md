# Inventory Management

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [inventory.ts (controller)](file://backend/src/controller/inventory/inventory.ts)
- [inventory.ts (model)](file://backend/src/model/inventory/inventory.ts)
- [mutasiGudang.ts (controller)](file://backend/src/controller/mutasiGudang/mutasiGudang.ts)
- [mutasiGudang.ts (model)](file://backend/src/model/mutasiGudang/mutasiGudang.ts)
- [stokOpname.ts (controller)](file://backend/src/controller/stokOpname/stokOpname.ts)
- [stokOpname.ts (model)](file://backend/src/model/stokOpname/stokOpname.ts)
- [gudang.ts (controller)](file://backend/src/controller/gudang/gudang.ts)
- [gudang.ts (model)](file://backend/src/model/gudang/gudang.ts)
- [routes/inventory.ts](file://backend/src/routes/inventory.ts)
- [routes/mutasiGudang.ts](file://backend/src/routes/mutasiGudang.ts)
- [routes/stokOpname.ts](file://backend/src/routes/stokOpname.ts)
- [routes/gudang.ts](file://backend/src/routes/gudang.ts)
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
This document provides detailed API documentation for inventory management, covering:
- Inventory Balance endpoints for real-time stock levels, location tracking, and balance calculations.
- Warehouse Mutation APIs for recording item-level warehouse movements with append-only audit trails.
- Stocktaking endpoints for physical inventory counts, variance analysis, and reconciliation through the inventory ledger.
- Warehouse management for defining storage locations and organizational structure.
- Idempotency guarantees, multi-location transfers, stock adjustments, and compliance-oriented append-only ledger design.

The system uses two complementary ledgers:
- `StokItemMutasi` is an append-only legacy ledger where balance equals total MASUK minus total KELUAR.
- The modern inventory ledger uses `InventoryMovement`, `StockBalance`, and `InventoryLocation` to support location-aware balances, transfers, adjustments, reversals, and approvals.

## Project Structure
The inventory-related backend code follows a layered structure:
- Routes define HTTP endpoints and apply authentication, authorization, and permission checks.
- Controllers parse and validate request data, enforce business rules, and delegate to model functions.
- Models perform database transactions, enforce idempotency, update ledgers, and return structured results.
- Prisma schema defines master data, append-only movement tables, balances, and relationships.

```mermaid
graph TB
Client["Client Application"] --> Routes["Express Routes"]
Routes --> Controllers["Controllers"]
Controllers --> Models["Domain Models"]
Models --> DB["Prisma + MySQL"]
subgraph "Routes"
INV["/api/inventory/*"]
MUT["/api/mutasi-gudang/*"]
OPN["/api/stok-opname/*"]
GUD["/api/gudang/*"]
end
subgraph "Controllers"
CINV["inventory controller"]
CMUT["mutasiGudang controller"]
COPN["stokOpname controller"]
CGUD["gudang controller"]
end
subgraph "Models"
MINV["inventory model"]
MMUT["mutasiGudang model"]
MOPN["stokOpname model"]
MGUD["gudang model"]
end
INV --> CINV
MUT --> CMUT
OPN --> COPN
GUD --> CGUD
CINV --> MINV
CMUT --> MMUT
COPN --> MOPN
CGUD --> MGUD
MINV --> DB
MMUT --> DB
MOPN --> DB
MGUD --> DB
```

**Diagram sources**
- [routes/inventory.ts:21-60](file://backend/src/routes/inventory.ts#L21-L60)
- [routes/mutasiGudang.ts:11-21](file://backend/src/routes/mutasiGudang.ts#L11-L21)
- [routes/stokOpname.ts:9-17](file://backend/src/routes/stokOpname.ts#L9-L17)
- [routes/gudang.ts:11-21](file://backend/src/routes/gudang.ts#L11-L21)
- [inventory.ts (controller):1-23](file://backend/src/controller/inventory/inventory.ts#L1-L23)
- [mutasiGudang.ts (controller):1-10](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L10)
- [stokOpname.ts (controller):1-8](file://backend/src/controller/stokOpname/stokOpname.ts#L1-L8)
- [gudang.ts (controller):1-9](file://backend/src/controller/gudang/gudang.ts#L1-L9)

**Section sources**
- [routes/inventory.ts:21-60](file://backend/src/routes/inventory.ts#L21-L60)
- [routes/mutasiGudang.ts:11-22](file://backend/src/routes/mutasiGudang.ts#L11-L22)
- [routes/stokOpname.ts:9-18](file://backend/src/routes/stokOpname.ts#L9-L18)
- [routes/gudang.ts:11-22](file://backend/src/routes/gudang.ts#L11-L22)

## Core Components
- Inventory Balance and Movement: Real-time balances by item or individual barang, movement history, opening balances, adjustments, approvals, and reversals.
- Warehouse Mutation: Append-only per-item warehouse movement records with bulk operations and pagination.
- Stocktaking: Physical count sessions, variance calculation, automatic adjustment posting, and session summaries.
- Warehouse Management: CRUD for warehouses, deactivation instead of deletion, allowed item types per warehouse, and synchronized inventory location mapping.

Key responsibilities:
- Route layer enforces permissions such as `INVENTORY_VIEW`, `INVENTORY_MOVE`, `INVENTORY_ADJUST`, `INVENTORY_ADJUST_APPROVE`, `MUTASI_GUDANG`, `KELOLA_ITEM`, and admin-only access.
- Controller layer validates inputs, maps legacy fields, applies scope checks, and returns serialized responses.
- Model layer performs atomic transactions, idempotency checks, ledger updates, and balance projections.

**Section sources**
- [routes/inventory.ts:23-58](file://backend/src/routes/inventory.ts#L23-L58)
- [routes/mutasiGudang.ts:13-19](file://backend/src/routes/mutasiGudang.ts#L13-L19)
- [routes/stokOpname.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [routes/gudang.ts:13-19](file://backend/src/routes/gudang.ts#L13-L19)

## Architecture Overview
The inventory architecture separates concerns across routes, controllers, models, and the database schema.

```mermaid
classDiagram
class InventoryController {
+getInventoryLocationsHandler()
+mapWarehouseLocationHandler()
+mapDivisionLocationHandler()
+getInventoryBalancesHandler()
+postInventoryMovementHandler()
+listStockAdjustmentsHandler()
+requestStockAdjustmentHandler()
+approveStockAdjustmentHandler()
+rejectStockAdjustmentHandler()
+reverseInventoryMovementHandler()
}
class InventoryModel {
+listInventoryLocations()
+mapWarehouseLocation()
+mapDivisionLocation()
+getInventoryBalances()
+postInventoryMovementInTransaction()
+transferItemBetweenWarehouses()
+consumeItemAtLocation()
+receiveItemToDivision()
+getItemStockTotal()
+listStockAdjustments()
}
class MutasiGudangController {
+catatMutasiHandler()
+catatMutasiBulkHandler()
+listMutasiHandler()
+getMutasiBarangHandler()
+getMutasiGudangHandler()
}
class MutasiGudangModel {
+catatMutasi()
+catatMutasiBulk()
+listMutasi()
+getMutasiByBarang()
+getMutasiByGudang()
}
class StokOpnameController {
+buatSesiOpnameHandler()
+listSesiOpnameHandler()
+getSesiOpnameHandler()
}
class StokOpnameModel {
+buatSesiOpname()
+listSesiOpname()
+getSesiOpnameById()
}
class GudangController {
+listGudangHandler()
+createGudangHandler()
+updateGudangHandler()
+deleteGudangHandler()
+setGudangJenisHandler()
}
class GudangModel {
+listGudang()
+createGudang()
+updateGudang()
+deactivateGudang()
+setGudangJenis()
}
InventoryController --> InventoryModel : "uses"
MutasiGudangController --> MutasiGudangModel : "uses"
StokOpnameController --> StokOpnameModel : "uses"
GudangController --> GudangModel : "uses"
```

**Diagram sources**
- [inventory.ts (controller):81-457](file://backend/src/controller/inventory/inventory.ts#L81-L457)
- [inventory.ts (model):1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [mutasiGudang.ts (controller):23-170](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L170)
- [mutasiGudang.ts (model):29-204](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L29-L204)
- [stokOpname.ts (controller):14-82](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L82)
- [stokOpname.ts (model):31-123](file://backend/src/model/stokOpname/stokOpname.ts#L31-L123)
- [gudang.ts (controller):20-130](file://backend/src/controller/gudang/gudang.ts#L20-L130)
- [gudang.ts (model):42-132](file://backend/src/model/gudang/gudang.ts#L42-L132)

## Detailed Component Analysis

### Inventory Balance and Movement Endpoints
These endpoints provide real-time stock levels, location tracking, movement history, and controlled adjustments.

#### GET /api/inventory/balances
Returns non-zero inventory balances filtered by item, barang, or location.

- Method: GET
- Query parameters:
  - `itemId`: positive integer; mutually exclusive with `barangId`.
  - `barangId`: positive integer; mutually exclusive with `itemId`.
  - `locationId`: positive integer.
- Response: Array of balance entries with `itemId`, `barangId`, `locationId`, and `quantity`.
- Permissions: `INVENTORY_VIEW`.

Validation and behavior:
- Positive integer validation for query parameters.
- Mutual exclusion between `itemId` and `barangId`.
- Balances are aggregated from `StockBalance` and filtered by active locations when needed.

**Section sources**
- [routes/inventory.ts:29-29](file://backend/src/routes/inventory.ts#L29-L29)
- [inventory.ts (controller):131-152](file://backend/src/controller/inventory/inventory.ts#L131-L152)
- [inventory.ts (model):631-672](file://backend/src/model/inventory/inventory.ts#L631-L672)

#### POST /api/inventory/items/summary
Returns incoming, outgoing, and net movement totals for multiple items within a date range.

- Method: POST
- Body:
  - `ids`: array of 1–200 positive integers.
  - `dari`: optional YYYY-MM-DD string.
  - `sampai`: optional YYYY-MM-DD string; must be greater than or equal to `dari`.
- Response: Object keyed by item ID with `masuk`, `keluar`, and `net`.
- Permissions: `INVENTORY_VIEW`.

Validation and behavior:
- Array length limits and positive integer validation.
- Date parsing and range validation.
- Incoming/outgoing sums computed over warehouse locations within the specified time window.

**Section sources**
- [routes/inventory.ts:30-30](file://backend/src/routes/inventory.ts#L30-L30)
- [inventory.ts (controller):154-190](file://backend/src/controller/inventory/inventory.ts#L154-L190)
- [inventory.ts (model):674-722](file://backend/src/model/inventory/inventory.ts#L674-L722)

#### POST /api/inventory/items/totals
Returns total stock across all active locations for multiple items.

- Method: POST
- Body:
  - `ids`: array of 1–200 positive integers.
- Response: Object keyed by item ID with total quantity.
- Permissions: `INVENTORY_VIEW`.

**Section sources**
- [routes/inventory.ts:31-31](file://backend/src/routes/inventory.ts#L31-L31)
- [inventory.ts (controller):192-206](file://backend/src/controller/inventory/inventory.ts#L192-L206)
- [inventory.ts (model):742-759](file://backend/src/model/inventory/inventory.ts#L742-L759)

#### GET /api/inventory/movements
Lists recent inventory movements with filters and pagination.

- Method: GET
- Query parameters:
  - `itemId`, `barangId`, `locationId`: positive integers; `itemId` and `barangId` are mutually exclusive.
  - `take`: positive integer up to 500.
- Response: Array of movement objects including item, barang, source/target locations, user, and timestamps.
- Permissions: `INVENTORY_VIEW`.

**Section sources**
- [routes/inventory.ts:32-32](file://backend/src/routes/inventory.ts#L32-L32)
- [inventory.ts (controller):208-231](file://backend/src/controller/inventory/inventory.ts#L208-L231)
- [inventory.ts (model):268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)

#### POST /api/inventory/movements
Creates an append-only inventory movement for transfer, opening, or adjustment.

- Method: POST
- Body:
  - Exactly one of `itemId` or `barangId`; `barangId` is restricted to QC/shipment workflows.
  - For transfers: both `fromLocationId` and `toLocationId` required.
  - For openings: `toLocationId` required.
  - `quantity`: positive finite number with safe integer micro-unit precision.
  - `idempotencyKey`: string of 8–191 characters.
  - `reason`: non-empty trimmed string.
  - `occurredAt`: optional valid ISO date string.
- Response: Created movement object.
- Permissions: `INVENTORY_MOVE` for transfers; `INVENTORY_ADJUST` for openings/adjustments.

Validation and behavior:
- Strict input validation for IDs, quantities, keys, reasons, and dates.
- Permission enforcement based on movement type.
- Movement type inferred from presence of source/target locations.
- Idempotency enforced via unique key matching against existing movements.

**Section sources**
- [routes/inventory.ts:33-33](file://backend/src/routes/inventory.ts#L33-L33)
- [inventory.ts (controller):233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)
- [inventory.ts (model):394-496](file://backend/src/model/inventory/inventory.ts#L394-L496)

#### POST /api/inventory/movements/:id/reverse
Creates a reversal movement without deleting the original movement.

- Method: POST
- Path parameter: `id` positive integer.
- Body: `reason` string with minimum length.
- Response: Reversal movement object.
- Permissions: `INVENTORY_ADJUST`.

Behavior:
- Original movement remains intact.
- Reversal creates a new append-only entry with reason and audit trail.

**Section sources**
- [routes/inventory.ts:34-38](file://backend/src/routes/inventory.ts#L34-L38)
- [inventory.ts (controller):433-457](file://backend/src/controller/inventory/inventory.ts#L433-L457)

#### GET /api/inventory/locations
Lists inventory locations, optionally filtered by division or warehouse type.

- Method: GET
- Permissions: `INVENTORY_VIEW` or `INVENTORY_ADJUST_APPROVE`.
- Response: Locations with owner details (`gudang` or `divisi`).

**Section sources**
- [routes/inventory.ts:24-24](file://backend/src/routes/inventory.ts#L24-L24)
- [inventory.ts (controller):81-87](file://backend/src/controller/inventory/inventory.ts#L81-L87)
- [inventory.ts (model):77-98](file://backend/src/model/inventory/inventory.ts#L77-L98)

#### POST /api/inventory/locations/warehouse
Maps a warehouse to an inventory location.

- Method: POST
- Body: `gudangId` positive integer.
- Response: Mapped inventory location.
- Permissions: `INVENTORY_LOCATION_MANAGE`.

**Section sources**
- [routes/inventory.ts:25-25](file://backend/src/routes/inventory.ts#L25-L25)
- [inventory.ts (controller):89-97](file://backend/src/controller/inventory/inventory.ts#L89-L97)
- [inventory.ts (model):100-108](file://backend/src/model/inventory/inventory.ts#L100-L108)

#### POST /api/inventory/locations/division
Maps a division to an inventory location.

- Method: POST
- Body: `divisiId` positive integer.
- Response: Mapped inventory location.
- Permissions: `INVENTORY_LOCATION_MANAGE`.

**Section sources**
- [routes/inventory.ts:26-26](file://backend/src/routes/inventory.ts#L26-L26)
- [inventory.ts (controller):99-107](file://backend/src/controller/inventory/inventory.ts#L99-L107)
- [inventory.ts (model):110-122](file://backend/src/model/inventory/inventory.ts#L110-L122)

#### GET /api/inventory/items/unmapped-legacy
Lists items with legacy balances that have no default inventory location.

- Method: GET
- Permissions: `INVENTORY_LOCATION_MANAGE`.
- Response: Items with calculated legacy balance.

**Section sources**
- [routes/inventory.ts:27-27](file://backend/src/routes/inventory.ts#L27-L27)
- [inventory.ts (controller):109-115](file://backend/src/controller/inventory/inventory.ts#L109-L115)
- [inventory.ts (model):124-156](file://backend/src/model/inventory/inventory.ts#L124-L156)

#### PUT /api/inventory/items/:itemId/default-location
Sets the default inventory location for an item.

- Method: PUT
- Path parameter: `itemId` positive integer.
- Body: `locationId` positive integer.
- Response: Updated item with default location.
- Permissions: `INVENTORY_LOCATION_MANAGE`.

Behavior:
- Prevents changing default location if old location has non-zero balance.
- Creates opening movement for legacy balances when migrating to location-aware ledger.

**Section sources**
- [routes/inventory.ts:28-28](file://backend/src/routes/inventory.ts#L28-L28)
- [inventory.ts (controller):117-129](file://backend/src/controller/inventory/inventory.ts#L117-L129)
- [inventory.ts (model):158-241](file://backend/src/model/inventory/inventory.ts#L158-L241)

#### Stock Adjustment Workflows
Adjustments require approval and include scope-based validation.

- List adjustments: GET `/api/inventory/adjustments`
- Request adjustment: POST `/api/inventory/adjustments`
- Approve adjustment: POST `/api/inventory/adjustments/:id/approve`
- Reject adjustment: POST `/api/inventory/adjustments/:id/reject`

Permissions:
- View: `INVENTORY_VIEW` or `INVENTORY_ADJUST_APPROVE`.
- Request: `INVENTORY_ADJUST`.
- Approve/Reject: `INVENTORY_ADJUST_APPROVE`.

Scope and validation:
- Adjustments are scoped by division or warehouse depending on role and permissions.
- Location activity and ownership checks prevent unauthorized adjustments.
- Approval workflow prevents self-approval and stale state changes.

**Section sources**
- [routes/inventory.ts:39-58](file://backend/src/routes/inventory.ts#L39-L58)
- [inventory.ts (controller):304-431](file://backend/src/controller/inventory/inventory.ts#L304-L431)
- [inventory.ts (model):761-800](file://backend/src/model/inventory/inventory.ts#L761-L800)

### Warehouse Mutation (Mutasi Gudang) Endpoints
These endpoints record per-item warehouse movements with append-only audit trails.

#### POST /api/mutasi-gudang
Records a single warehouse mutation for a specific item.

- Method: POST
- Body:
  - Either `barangId` or `kodeBarang`; if using code, it is resolved to an item ID.
  - At least one of `gudangAsalId` or `gudangTujuanId`.
  - Optional `keterangan`.
- Response: Created movement record with item, source/target warehouse, and user.
- Permissions: `MUTASI_GUDANG`.

Validation and behavior:
- Ensures current warehouse matches source warehouse.
- Prevents same source and target warehouse.
- Updates item’s current warehouse atomically with audit record creation.

**Section sources**
- [routes/mutasiGudang.ts:18-18](file://backend/src/routes/mutasiGudang.ts#L18-L18)
- [mutasiGudang.ts (controller):23-61](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L61)
- [mutasiGudang.ts (model):29-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L29-L76)

#### POST /api/mutasi-gudang/bulk
Records warehouse mutations for multiple items in one destination.

- Method: POST
- Body:
  - `barangIds`: array of 1–500 positive integers.
  - `gudangTujuanId`: positive integer or null for removal.
  - Optional `keterangan`.
- Response: Success list and summary.
- Permissions: `MUTASI_GUDANG`.

Validation and behavior:
- All-or-nothing transaction: failure on any item rolls back entire batch.
- Validates destination warehouse existence.
- Prevents moving items already at destination.

**Section sources**
- [routes/mutasiGudang.ts:19-19](file://backend/src/routes/mutasiGudang.ts#L19-L19)
- [mutasiGudang.ts (controller):63-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L63-L101)
- [mutasiGudang.ts (model):85-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L85-L144)

#### GET /api/mutasi-gudang
Lists warehouse mutation history with pagination and filters.

- Method: GET
- Query parameters:
  - `page`, `limit`: pagination.
  - `barangId`, `kodeBarang`, `gudangId`: filters.
  - `dari`, `sampai`: date range.
- Response: Paginated list with metadata.
- Permissions: `BARANG_LIHAT`.

**Section sources**
- [routes/mutasiGudang.ts:15-15](file://backend/src/routes/mutasiGudang.ts#L15-L15)
- [mutasiGudang.ts (controller):103-148](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L103-L148)
- [mutasiGudang.ts (model):156-186](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L156-L186)

#### GET /api/mutasi-gudang/barang/:barangId
Lists mutation history for a specific item.

- Method: GET
- Path parameter: `barangId` positive integer.
- Response: Recent mutation records.
- Permissions: `BARANG_LIHAT`.

**Section sources**
- [routes/mutasiGudang.ts:16-16](file://backend/src/routes/mutasiGudang.ts#L16-L16)
- [mutasiGudang.ts (controller):150-159](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L150-L159)
- [mutasiGudang.ts (model):188-194](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L188-L194)

#### GET /api/mutasi-gudang/gudang/:gudangId
Lists mutation history involving a specific warehouse.

- Method: GET
- Path parameter: `gudangId` positive integer.
- Response: Recent mutation records.
- Permissions: `BARANG_LIHAT`.

**Section sources**
- [routes/mutasiGudang.ts:17-17](file://backend/src/routes/mutasiGudang.ts#L17-L17)
- [mutasiGudang.ts (controller):161-170](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L161-L170)
- [mutasiGudang.ts (model):197-204](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L197-L204)

### Stocktaking (Stok Opname) Endpoints
Stocktaking captures physical counts, computes variances, and posts adjustments through the inventory ledger.

#### POST /api/stok-opname
Creates a stocktaking session with physical counts.

- Method: POST
- Body:
  - `items`: array of 1–200 entries, each with `itemId` and `stokFisik`.
  - Optional `keterangan`.
- Response: Created session with lines including system stock, physical stock, and variance.
- Permissions: `KELOLA_ITEM`.

Validation and behavior:
- Duplicate item IDs within a session are rejected.
- System stock is read from the inventory ledger.
- Non-zero variance automatically posts an adjustment movement to the item’s default inventory location.
- Session date uses business day logic.

**Section sources**
- [routes/stokOpname.ts:13-13](file://backend/src/routes/stokOpname.ts#L13-L13)
- [stokOpname.ts (controller):14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stokOpname.ts (model):31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

#### GET /api/stok-opname
Lists stocktaking sessions with pagination and summary.

- Method: GET
- Query parameters: `page`, `limit`.
- Response: Sessions with line counts and variance totals.
- Permissions: `KELOLA_ITEM` or `BARANG_LIHAT`.

**Section sources**
- [routes/stokOpname.ts:14-14](file://backend/src/routes/stokOpname.ts#L14-L14)
- [stokOpname.ts (controller):60-69](file://backend/src/controller/stokOpname/stokOpname.ts#L60-L69)
- [stokOpname.ts (model):93-116](file://backend/src/model/stokOpname/stokOpname.ts#L93-L116)

#### GET /api/stok-opname/:id
Gets a specific stocktaking session with detail.

- Method: GET
- Path parameter: `id` positive integer.
- Response: Session with lines and user information.
- Permissions: `KELOLA_ITEM` or `BARANG_LIHAT`.

**Section sources**
- [routes/stokOpname.ts:15-15](file://backend/src/routes/stokOpname.ts#L15-L15)
- [stokOpname.ts (controller):71-82](file://backend/src/controller/stokOpname/stokOpname.ts#L71-L82)
- [stokOpname.ts (model):118-123](file://backend/src/model/stokOpname/stokOpname.ts#L118-L123)

### Warehouse Management Endpoints
These endpoints manage storage locations and organizational structure.

#### GET /api/gudang
Lists warehouses with item counts and allowed item types.

- Method: GET
- Response: Warehouses with visibility-scoped item counts.

**Section sources**
- [routes/gudang.ts:15-15](file://backend/src/routes/gudang.ts#L15-L15)
- [gudang.ts (controller):20-27](file://backend/src/controller/gudang/gudang.ts#L20-L27)
- [gudang.ts (model):42-48](file://backend/src/model/gudang/gudang.ts#L42-L48)

#### POST /api/gudang
Creates a warehouse and its corresponding inventory location.

- Method: POST
- Body: `kode`, `name`, optional `isActive`.
- Response: Created warehouse with inventory location mapping.
- Access: Admin only.

**Section sources**
- [routes/gudang.ts:16-16](file://backend/src/routes/gudang.ts#L16-L16)
- [gudang.ts (controller):29-49](file://backend/src/controller/gudang/gudang.ts#L29-L49)
- [gudang.ts (model):50-74](file://backend/src/model/gudang/gudang.ts#L50-L74)

#### PUT /api/gudang/:id
Updates warehouse details and synchronizes inventory location.

- Method: PUT
- Path parameter: `id` positive integer.
- Body: Optional `kode`, `name`, `isActive`.
- Response: Updated warehouse.
- Access: Admin only.

**Section sources**
- [routes/gudang.ts:17-17](file://backend/src/routes/gudang.ts#L17-L17)
- [gudang.ts (controller):51-87](file://backend/src/controller/gudang/gudang.ts#L51-L87)
- [gudang.ts (model):76-108](file://backend/src/model/gudang/gudang.ts#L76-L108)

#### DELETE /api/gudang/:id
Deactivates a warehouse instead of deleting it.

- Method: DELETE
- Path parameter: `id` positive integer.
- Response: Deactivated warehouse with message preserving historical data.
- Access: Admin only.

**Section sources**
- [routes/gudang.ts:18-18](file://backend/src/routes/gudang.ts#L18-L18)
- [gudang.ts (controller):89-105](file://backend/src/controller/gudang/gudang.ts#L89-L105)
- [gudang.ts (model):110-112](file://backend/src/model/gudang/gudang.ts#L110-L112)

#### PUT /api/gudang/:id/jenis
Sets allowed item types for a warehouse.

- Method: PUT
- Path parameter: `id` positive integer.
- Body: `jenis` array of strings.
- Response: Updated warehouse with allowed types.
- Access: Admin only.

**Section sources**
- [routes/gudang.ts:19-19](file://backend/src/routes/gudang.ts#L19-L19)
- [gudang.ts (controller):107-130](file://backend/src/controller/gudang/gudang.ts#L107-L130)
- [gudang.ts (model):114-132](file://backend/src/model/gudang/gudang.ts#L114-L132)

## Dependency Analysis
The inventory subsystem depends on several domain models and shared utilities:
- Inventory model depends on stock balance aggregation, location mapping, and movement posting.
- Stocktaking model depends on inventory model for ledger posting and business day utilities.
- Warehouse mutation model depends on item lookup and cache invalidation.
- Warehouse model depends on status scope filtering and inventory location synchronization.

```mermaid
graph LR
INV_CTRL["inventory controller"] --> INV_MODEL["inventory model"]
INV_MODEL --> STOCK["stock balance"]
INV_MODEL --> LOC["inventory location"]
INV_MODEL --> MOV["inventory movement"]
STOK_OPNAME_CTRL["stokOpname controller"] --> STOK_OPNAME_MODEL["stokOpname model"]
STOK_OPNAME_MODEL --> INV_MODEL
MUT_CTRL["mutasiGudang controller"] --> MUT_MODEL["mutasiGudang model"]
MUT_MODEL --> BARANG_CACHE["barang cache"]
GUD_CTRL["gudang controller"] --> GUD_MODEL["gudang model"]
GUD_MODEL --> LOC
```

**Diagram sources**
- [inventory.ts (controller):1-23](file://backend/src/controller/inventory/inventory.ts#L1-L23)
- [inventory.ts (model):1-4](file://backend/src/model/inventory/inventory.ts#L1-L4)
- [stokOpname.ts (controller):1-8](file://backend/src/controller/stokOpname/stokOpname.ts#L1-L8)
- [stokOpname.ts (model):1-4](file://backend/src/model/stokOpname/stokOpname.ts#L1-L4)
- [mutasiGudang.ts (controller):1-10](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L10)
- [mutasiGudang.ts (model):1-3](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L3)
- [gudang.ts (controller):1-9](file://backend/src/controller/gudang/gudang.ts#L1-L9)
- [gudang.ts (model):1-2](file://backend/src/model/gudang/gudang.ts#L1-L2)

**Section sources**
- [inventory.ts (model):1-4](file://backend/src/model/inventory/inventory.ts#L1-L4)
- [stokOpname.ts (model):1-4](file://backend/src/model/stokOpname/stokOpname.ts#L1-L4)
- [mutasiGudang.ts (model):1-3](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L3)
- [gudang.ts (model):1-2](file://backend/src/model/gudang/gudang.ts#L1-L2)

## Performance Considerations
- Use pagination for large lists such as mutation history and stocktaking sessions.
- Limit batch sizes:
  - Item summary and totals accept up to 200 item IDs.
  - Warehouse mutation bulk accepts up to 500 item IDs.
  - Stocktaking sessions accept up to 200 lines.
- Prefer filtering by `itemId`, `barangId`, or `locationId` to reduce result sets.
- Avoid frequent repeated calls to the same idempotency key; reuse keys only for intended retries.
- Deactivate warehouses instead of deleting them to preserve historical data and avoid expensive cascade operations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common error scenarios and their meanings:

- Insufficient stock: Attempted transfer or consumption exceeds available balance.
- Idempotency conflict: Same idempotency key used for different movement parameters.
- Location not found: Source/target location does not exist or is inactive.
- Item not found: Referenced item ID is invalid.
- Adjustment not found or already reviewed: Adjustment workflow state mismatch.
- Scope denied: User lacks permission or division scope for the requested operation.
- Warehouse mutation conflicts: Source warehouse mismatch or same source/target warehouse.
- Legacy balance negative: Migration to location-aware ledger requires reconciliation before setting default location.

Recommended actions:
- Verify item and location IDs before calling movement endpoints.
- Ensure idempotency keys are unique per intended transaction.
- Check user permissions and division scope for adjustments.
- Review stocktaking session lines for zero-variance vs non-zero-variance postings.
- Use deactivation for warehouses to maintain audit integrity.

**Section sources**
- [inventory.ts (controller):57-79](file://backend/src/controller/inventory/inventory.ts#L57-L79)
- [inventory.ts (model):5-28](file://backend/src/model/inventory/inventory.ts#L5-L28)
- [mutasiGudang.ts (controller):57-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L57-L60)
- [mutasiGudang.ts (model):5-12](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L5-L12)

## Conclusion
The inventory management system provides robust, auditable, and compliant APIs for stock control and warehouse operations. It combines:
- Real-time balance queries and movement history.
- Append-only ledger design ensuring immutability and traceability.
- Idempotency guarantees preventing duplicate postings.
- Approval workflows for stock adjustments.
- Stocktaking processes reconciling physical counts with system balances.
- Warehouse management supporting organizational structure and location mapping.

Integrators should follow the documented validation rules, permission requirements, and idempotency practices to ensure reliable and compliant inventory operations.

[No sources needed since this section summarizes without analyzing specific files]