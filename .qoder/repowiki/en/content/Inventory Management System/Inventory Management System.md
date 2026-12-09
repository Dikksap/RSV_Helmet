# Inventory Management System

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [remove production inventory modules migration](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql)
- [item controller](file://backend/src/controller/item/item.ts)
- [item model](file://backend/src/model/item/item.ts)
- [item routes](file://backend/src/routes/item.ts)
- [mutasiGudang route](file://backend/src/routes/mutasiGudang.ts)
- [mutasiGudang controller](file://backend/src/controller/mutasiGudang/mutasiGudang.ts)
- [mutasiGudang model](file://backend/src/model/mutasiGudang/mutasiGudang.ts)
- [KelolaItem frontend page](file://frontend/src/pages/admin/KelolaItem.tsx)
</cite>

## Update Summary
**Changes Made**
- Removed all documentation for complex stock balance tracking, period filtering, real-time inventory tracking, location-based visualization, and production system integration features.
- Updated content to reflect the simplified system focusing on basic item CRUD operations, search/filtering, bulk operations, role-based permissions, and image upload functionality.
- Simplified warehouse mutation documentation to focus on per-item location tracking without complex stock calculations or approval workflows.
- Removed references to removed tables: `InventoryMovement`, `StockBalance`, `StockAdjustment`, `InventoryLocation`, `FinishedGoodsReceipt`, and related production tables.
- Updated examples and diagrams to reflect the current simplified architecture.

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
This document describes the current simplified inventory management system after the removal of advanced inventory modules. The system no longer maintains complex stock balance tracking, period filtering, real-time inventory tracking, location-based visualization, or production system integration. Instead, it focuses on basic item CRUD operations, search and filtering capabilities, bulk operations, role-based permissions, and image upload functionality.

The active design provides two main capabilities:
- **Item Master Management**: Basic CRUD operations for items with search, filtering, bulk updates, and image upload support
- **Warehouse Movement Tracking**: Simple append-only movement history for individual items between warehouses

There is no aggregate stock balance calculation, no approved stock adjustment workflow, no automatic material consumption deduction, and no complex production integration. The system emphasizes simplicity and reliability over complex inventory accounting features.

**Section sources**
- [remove production inventory modules migration:448-602](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L448-L602)
- [schema.prisma:149-168](file://backend/prisma/schema.prisma#L149-L168)

## Project Structure
The surviving inventory-related code is organized around two primary functional areas:

### Item Management
- Route layer: exposes public item listing, authenticated CRUD operations, bulk updates, and image management endpoints
- Controller layer: validates input, handles file uploads, manages image storage, and processes bulk operations
- Model layer: performs database operations for item CRUD, search filtering, and bulk updates
- Frontend: comprehensive UI with search, filtering, bulk selection, and image upload capabilities

### Warehouse Movement Tracking
- Route layer: exposes authenticated endpoints for recording movements and viewing history
- Controller layer: validates movement requests, resolves item codes, and enforces permissions
- Model layer: performs atomic updates to item locations and creates append-only movement history
- Database schema: keeps master data such as `Item`, `Barang`, `Gudang`, and `RiwayatMutasiGudang`

```mermaid
graph TB
Client["Client Application"]
ItemRoutes["Item Routes"]
MutasiRoutes["Warehouse Mutation Routes"]
ItemController["Item Controller"]
MutasiController["Mutation Controller"]
ItemModel["Item Model"]
MutasiModel["Mutation Model"]
Prisma["Prisma Client"]
DB["MySQL Database"]
Client --> ItemRoutes
Client --> MutasiRoutes
ItemRoutes --> ItemController
MutasiRoutes --> MutasiController
ItemController --> ItemModel
MutasiController --> MutasiModel
ItemModel --> Prisma
MutasiModel --> Prisma
Prisma --> DB
```

**Diagram sources**
- [item routes:1-35](file://backend/src/routes/item.ts#L1-L35)
- [mutasiGudang route:1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [item controller:1-325](file://backend/src/controller/item/item.ts#L1-L325)
- [mutasiGudang controller:1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)

**Section sources**
- [item routes:1-35](file://backend/src/routes/item.ts#L1-L35)
- [item controller:1-325](file://backend/src/controller/item/item.ts#L1-L325)
- [item model:1-100](file://backend/src/model/item/item.ts#L1-L100)
- [mutasiGudang route:1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [mutasiGudang controller:1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)
- [mutasiGudang model:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)

## Core Components

### Item Master Management
- **Basic CRUD Operations**: Create, read, update, and delete items with validation
- **Search and Filtering**: Search by code/name, filter by division, type, and active status
- **Bulk Operations**: Update multiple items atomically (type, division assignment)
- **Image Upload**: Upload, view, and delete item images with optimization
- **Role-Based Permissions**: Protected endpoints requiring `KELOLA_ITEM` permission
- **Public Access**: Read-only access for dropdowns and catalogs without authentication

### Warehouse Movement Tracking
- **Per-Item Location Tracking**: Each `Barang` has a single `gudangId` representing current warehouse
- **Append-Only History**: `RiwayatMutasiGudang` records source, destination, quantity, timestamp, user, and notes
- **Single-Unit Semantics**: Each `Barang` represents one helmet unit, so quantity is always 1
- **Transaction Consistency**: Location updates and history insertion happen atomically
- **Validation**: Source warehouse must match current location; destination must exist
- **Bulk Operations**: Move multiple items atomically with conflict detection

Removed capabilities include:
- Centralized `InventoryMovement` ledger with complex transaction types
- Composite `StockBalance` rows with period filtering and allocation logic
- `StockAdjustment` requests, approvals, and audit-linked adjustments
- `InventoryLocation` mapping between warehouses and divisions
- Automatic production material consumption and finished goods receipt posting
- Real-time inventory tracking and location-based visualization
- Complex FIFO allocation across multiple balance rows

**Section sources**
- [schema.prisma:149-168](file://backend/prisma/schema.prisma#L149-L168)
- [schema.prisma:202-224](file://backend/prisma/schema.prisma#L202-L224)
- [item controller:77-325](file://backend/src/controller/item/item.ts#L77-L325)
- [mutasiGudang model:29-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L29-L76)

## Architecture Overview
The current architecture is intentionally narrow and focused. It provides two independent functional areas that don't depend on each other:

### Item Management Flow
Clients authenticate (except for public read endpoints), validate input parameters, and delegate to the item model. The model performs database operations with proper error handling and returns serialized item data including computed image URLs.

### Warehouse Movement Flow
Controllers accept warehouse mutation requests, validate them against business rules, and delegate to the model. The model checks current item locations, validates warehouses, updates item locations, and appends history rows within transactions.

```mermaid
sequenceDiagram
participant Client as "Client"
participant ItemRoute as "Item Route"
participant ItemController as "Item Controller"
participant ItemModel as "Item Model"
participant DB as "Database"
Client->>ItemRoute : POST /api/items
ItemRoute->>ItemController : Authenticate and authorize
ItemController->>ItemModel : createItem(parsedData)
ItemModel->>DB : Insert item record
ItemModel-->>ItemController : Created item
ItemController-->>Client : 201 Item JSON
```

**Diagram sources**
- [item routes:25](file://backend/src/routes/item.ts#L25)
- [item controller:120-131](file://backend/src/controller/item/item.ts#L120-L131)
- [item model:50-59](file://backend/src/model/item/item.ts#L50-L59)

## Detailed Component Analysis

### Item Management System

#### Basic CRUD Operations
The item management system provides comprehensive CRUD operations with robust validation:

- **Create**: Validates required fields (kode, nama), optional fields (divisiId, unit, jenis, isActive), and unique constraints
- **Read**: Public endpoint for listing/searching items, authenticated endpoint for detailed item retrieval
- **Update**: Partial updates with field-level validation and conflict detection
- **Delete**: Soft deletion with cascade handling for related records

#### Search and Filtering
The system supports flexible search and filtering capabilities:
- Text search across item code and name
- Division-based filtering
- Type-based filtering (RAW MATERIAL, SM, HABIS PAKAI, custom types)
- Active status filtering
- Combined filters with logical AND operations

#### Bulk Operations
Bulk update functionality allows updating multiple items atomically:
- Supports updating item type and division assignment
- Validates all IDs before processing
- Returns count of successfully updated items
- Handles unknown IDs gracefully (ignores them)

#### Image Management
Comprehensive image upload and management system:
- Supports JPEG, PNG, and WebP formats
- Maximum file size of 5MB
- Automatic image optimization and storage
- Versioned URLs for cache busting
- Cleanup of old images when replaced

**Section sources**
- [item controller:50-75](file://backend/src/controller/item/item.ts#L50-L75)
- [item controller:77-104](file://backend/src/controller/item/item.ts#L77-L104)
- [item controller:120-131](file://backend/src/controller/item/item.ts#L120-L131)
- [item controller:134-178](file://backend/src/controller/item/item.ts#L134-L178)
- [item controller:181-191](file://backend/src/controller/item/item.ts#L181-L191)
- [item controller:193-275](file://backend/src/controller/item/item.ts#L193-L275)
- [item controller:277-325](file://backend/src/controller/item/item.ts#L277-L325)

### Current Append-Only Warehouse Movement Log
The warehouse movement system uses `RiwayatMutasiGudang` as the only append-only record. It captures:
- `barangId`: the tracked item
- `gudangAsalId`: optional source warehouse
- `gudangTujuanId`: optional destination warehouse  
- `jumlah`: always one because each `Barang` is one unit
- `tanggal`: movement timestamp
- `keterangan`: optional note
- `userId`: optional user who caused the change

There is no endpoint to edit or delete historical rows. Corrections must be expressed as additional moves or external reconciliation.

**Section sources**
- [schema.prisma:202-224](file://backend/prisma/schema.prisma#L202-L224)
- [mutasiGudang model:29-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L29-L76)

### Per-Item Location Tracking
Each `Barang` has a nullable `gudangId`. A null value means the item currently has no assigned warehouse. Movement validation requires the recorded source warehouse to match the item's current location before allowing a move. This prevents accidental transfers from a warehouse the item does not occupy.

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
Transfers move one or more `Barang` records from their current warehouse to another. The single-item operation validates the exact source warehouse. The bulk operation derives the source warehouse from each item's current location and fails atomically if any item is already at the destination or if any referenced item is missing.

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

#### Example 1: Creating an Item
A client posts item data with required fields (kode, nama) and optional fields (divisiId, unit, jenis, isActive). The controller validates all inputs, normalizes the code to uppercase, and creates the item record.

Expected outcome:
- New item created with auto-generated ID
- Unique constraint enforced on kode
- Related division validated if provided
- Item returned with full details

**Section sources**
- [item controller:120-131](file://backend/src/controller/item/item.ts#L120-L131)
- [item model:50-59](file://backend/src/model/item/item.ts#L50-L59)

#### Example 2: Searching Items
A client queries items with search terms, division filter, type filter, and active status filter. The controller parses and validates query parameters, then delegates to the model for database querying.

Expected outcome:
- Filtered list of items matching all criteria
- Results sorted by name and code
- Division information included
- Image URLs computed for display

**Section sources**
- [item controller:77-104](file://backend/src/controller/item/item.ts#L77-L104)
- [item model:12-25](file://backend/src/model/item/item.ts#L12-L25)

#### Example 3: Bulk Update Items
A client sends up to 500 item IDs with fields to update (jenis, divisiId). The controller validates all inputs, ensures at least one field is provided, and performs atomic bulk update.

Expected outcome:
- All specified items updated atomically
- Unknown IDs ignored (not counted in result)
- Count of successfully updated items returned
- Division validation performed if divisiId provided

**Section sources**
- [item controller:277-325](file://backend/src/controller/item/item.ts#L277-L325)
- [item model:82-99](file://backend/src/model/item/item.ts#L82-L99)

#### Example 4: Single Item Warehouse Move
A client posts a mutation with `barangId` and a destination warehouse. The controller accepts either `barangId` or `kodeBarang`. The model loads the current `Barang.gudangId`, validates the source warehouse, validates the destination warehouse, updates the location, and inserts one history row.

Expected outcome:
- `Barang.gudangId` points to the destination warehouse
- One `RiwayatMutasiGudang` row records the move
- The barang cache is cleared

**Section sources**
- [mutasiGudang controller:23-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L60)
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

#### Example 5: Bulk Transfer to One Warehouse
A client sends up to 500 `barangIds` and one destination warehouse. The model validates the destination, loads all items, rejects the request if any item is already at the destination, then updates all locations and creates one history row per item.

Expected outcome:
- All affected `Barang.gudangId` values point to the destination
- One history row per item
- Either all changes succeed or none do

**Section sources**
- [mutasiGudang controller:63-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L63-L101)
- [mutasiGudang model:90-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L90-L144)

#### Example 6: Querying Movement History
A client lists mutations filtered by item, warehouse, barcode, or date range. The model builds a `where` clause, counts total rows, and returns paginated results with included barang, warehouse, and user details.

Expected outcome:
- Paginated response with `data` and `meta`
- Results ordered by newest first
- Optional filtering by item, warehouse, barcode, or date range

**Section sources**
- [mutasiGudang controller:103-148](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L103-L148)
- [mutasiGudang model:156-185](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L156-L185)

## Dependency Analysis
The current system has two independent dependency sets:

### Item Management Dependencies
- Master data: `Item`, `Divisi`
- File storage: Image upload and management
- Caching: None required for basic operations
- Authentication: Required for write operations

### Warehouse Movement Dependencies
- Master data: `Barang`, `Gudang`, `User`
- Movement history: `RiwayatMutasiGudang`
- Caching: `clearBarangCache` invalidates cached barang data after mutations

Removed dependencies include:
- `InventoryLocation`, `InventoryMovement`, `StockBalance`, `StockAdjustment`
- `HasilProduksiHarian`, `ProduksiHarian`, `PemakaianMaterial`, `PemakaianMaterialItem`
- `QualityInspectionLine`, `FinishedGoodsReceipt`, `CustomerShipment`
- Production routing, work orders, realization, schedule edits, and WIP transfer tables

```mermaid
graph LR
Item["Item"]
Divisi["Divisi"]
Barang["Barang"]
Gudang["Gudang"]
User["User"]
History["RiwayatMutasiGudang"]
Item --> Divisi
Barang --> History
Gudang --> History
User --> History
```

**Diagram sources**
- [schema.prisma:149-168](file://backend/prisma/schema.prisma#L149-L168)
- [schema.prisma:202-224](file://backend/prisma/schema.prisma#L202-L224)
- [schema.prisma:342-374](file://backend/prisma/schema.prisma#L342-L374)

**Section sources**
- [schema.prisma:149-168](file://backend/prisma/schema.prisma#L149-L168)
- [schema.prisma:202-224](file://backend/prisma/schema.prisma#L202-L224)
- [schema.prisma:342-374](file://backend/prisma/schema.prisma#L342-L374)

## Performance Considerations
- **Item Management**: 
  - Database indexes on `Item.kode`, `Item.divisiId`, and `Item.jenis` support common queries
  - Search uses `contains` operator for partial matching
  - Bulk operations use single `updateMany` query for efficiency
  - Image URLs include version parameters for cache busting

- **Warehouse Movements**:
  - Indexes exist on `RiwayatMutasiGudang.barangId`, `tanggal`, `gudangAsalId`, `gudangTujuanId`, and `userId`, supporting common filters
  - Pagination limits movement listing to avoid large scans
  - Bulk mutation uses `updateMany` and `createMany` inside a single transaction
  - Clearing the barang cache after mutations keeps downstream reads consistent
  - Avoid bypassing the mutation controller; direct writes to `Barang.gudangId` would break the append-only history invariant

## Troubleshooting Guide

### Item Management Errors
Common errors and their meanings:
- `Kode item sudah dipakai`: Duplicate item code during creation/update
- `Divisi tidak ditemukan`: Referenced division not found
- `Field 'kode' wajib diisi`: Missing required kode field
- `Field 'nama' wajib diisi`: Missing required nama field
- `Field 'divisiId' harus angka bulat positif`: Invalid division ID format
- `Field 'jenis' maksimal 50 karakter`: Type field too long
- `Item tidak ditemukan`: Item ID not found during update/delete

### Warehouse Movement Errors
Common errors and their meanings:
- `BARANG_TIDAK_DITEMUKAN`: Item not found during single mutation
- `GUDANG_TIDAK_DITEMUKAN`: Referenced warehouse not found
- `GUDANG_ASL_TIDAK_SSESUAI_LOKASI_BARANG_Saat_INI`: Recorded source warehouse does not match the item's current location
- `GUDANG_ASL_DAN_TUJUAN_TIDAK_BOLEH_SAMA`: Source and destination are identical
- `BARANG_SUDAH_DI_GUDANG_TUJUAN`: Bulk item is already at the destination
- `BARANG_TIDAK_DITEMUKAN_BULK`: One or more bulk item IDs are missing
- `FIELD_BARANG_ID_ATAU_KODE_BARANG_WAJIB_ISI_VALID`: Neither valid `barangId` nor `kodeBarang` was provided
- `MINIMAL_SATU_DARI_GUDANG_ASL_ID_ATAU_GUDANG_TUJUAN_ID_WAJIB_ISI`: No source or destination warehouse was supplied
- Invalid numeric or date query parameters return explicit validation messages

Recommended steps:
- For item issues: Confirm the item exists and check for duplicate codes
- For warehouse issues: Confirm the item exists and its current `Barang.gudangId`
- Use the correct source warehouse for single-item moves
- For bulk moves, ensure no item is already at the destination
- Filter movement history by item, warehouse, or date range when investigating discrepancies
- Do not assume aggregate stock totals exist; inspect per-item locations and history

**Section sources**
- [item controller:120-191](file://backend/src/controller/item/item.ts#L120-L191)
- [item controller:277-325](file://backend/src/controller/item/item.ts#L277-L325)
- [mutasiGudang controller:23-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L101)
- [mutasiGudang model:34-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L144)

## Conclusion
After removing the advanced inventory modules, the system retains a focused and simplified approach to inventory management. The system now provides:

- **Item Master Management**: Complete CRUD operations with search, filtering, bulk updates, and image upload capabilities
- **Warehouse Movement Tracking**: Simple per-item location tracking with append-only movement history
- **Role-Based Security**: Proper authentication and authorization for protected endpoints
- **Reliable Data Integrity**: Transactional consistency for critical operations

The implementation emphasizes simplicity, reliability, and maintainability rather than complex inventory accounting features. When extending the system, preserve the invariant that location changes must update `Barang.gudangId` and create a corresponding history row through the existing mutation functions, while maintaining the separation between item master management and warehouse movement tracking.