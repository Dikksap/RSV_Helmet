# Item & Barang Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [item.ts](file://backend/src/model/item/item.ts)
- [barang.ts](file://backend/src/model/barang/barang.ts)
- [barang.crud.ts](file://backend/src/model/barang/barang.crud.ts)
- [barang.generate.ts](file://backend/src/model/barang/barang.generate.ts)
- [listQuery.ts](file://backend/src/controller/barang/listQuery.ts)
- [query.controller.ts](file://backend/src/controller/barang/query.controller.ts)
- [divisiScope.ts](file://backend/src/lib/divisiScope.ts)
- [seed.ts](file://backend/prisma/seed.ts)
</cite>

## Update Summary
**Changes Made**
- Added new sorting infrastructure with BARANG_SORTS constant array and BARANG_ORDER_BY mapping
- Enhanced listBarang function with optional return information attachment via withRetur parameter
- Added gudang group inclusion support via withGudangGroup parameter  
- Introduced attachReturInfo function for efficient return history data processing
- Updated query parsing to validate and handle new sorting options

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
This document explains the data model and operational behavior behind the inventory tracking system, focusing on:
- **Item**: the master record for sellable or consumable products.
- **Barang**: individual physical instances of an item, carrying batch, warehouse, status, date, and lineage information.
- **BarangCounter**: production counting table that assigns sequential numbers to generated barang per batch, variant, and day.
- **Relationships**: one Item concept maps to many Barang physical units through ProductVariant and ProductionBatch.
- **Access control and stock management**: division-scoped visibility, permission-based status visibility, and transactional stock/batch accounting.
- **Enhanced sorting and filtering**: systematic sorting infrastructure with predefined sort options and order mappings.
- **Return history integration**: efficient processing of return history data with optional attachment to barang listings.

The goal is to help both technical and non-technical readers understand how items are modeled, how barang are created and tracked, and how production counting and inventory boundaries work.

## Project Structure
The relevant code lives primarily under `backend`:
- Database schema is defined in Prisma.
- Business logic for Item is in `src/model/item`.
- Business logic for Barang, including creation, generation, status transitions, statistics, and enhanced listing capabilities, is in `src/model/barang`.
- Query parsing and validation for barang listing is in `src/controller/barang`.
- Division scoping helper is in `src/lib`.
- Seed scripts demonstrate batch and counter initialization.

```mermaid
graph TB
subgraph "Database Schema"
S_Item["Item"]
S_Barang["Barang"]
S_Variant["ProductVariant"]
S_Batch["ProductionBatch"]
S_Counter["BarangCounter"]
S_Gudang["Gudang"]
S_Status["StatusBarang"]
S_Riwayat["RiwayatBarang"]
end
subgraph "Backend Model Layer"
M_Item["item.ts"]
M_Barang["barang.ts"]
M_CRUD["barang.crud.ts"]
M_Gen["barang.generate.ts"]
M_Divisi["divisiScope.ts"]
end
subgraph "Controller Layer"
C_ListQuery["listQuery.ts"]
C_QueryCtrl["query.controller.ts"]
end
S_Item --> S_Variant
S_Barang --> S_Variant
S_Barang --> S_Batch
S_Barang --> S_Gudang
S_Barang --> S_Status
S_Barang --> S_Riwayat
S_Counter --> S_Batch
S_Counter --> S_Variant
M_Item --> S_Item
M_Barang --> S_Barang
M_CRUD --> S_Barang
M_CRUD --> S_Counter
M_CRUD --> S_Batch
M_Gen --> S_Barang
M_Gen --> S_Counter
M_Gen --> S_Batch
M_Divisi --> M_Barang
C_ListQuery --> M_Barang
C_QueryCtrl --> M_Barang
```

**Diagram sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:513-590](file://backend/prisma/schema.prisma#L513-L590)
- [item.ts:12-59](file://backend/src/model/item/item.ts#L12-L59)
- [barang.ts:50-146](file://backend/src/model/barang/barang.ts#L50-L146)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)
- [barang.generate.ts:142-244](file://backend/src/model/barang/barang.generate.ts#L142-L244)
- [listQuery.ts:1-134](file://backend/src/controller/barang/listQuery.ts#L1-L134)
- [query.controller.ts:26-39](file://backend/src/controller/barang/query.controller.ts#L26-L39)
- [divisiScope.ts:1-13](file://backend/src/lib/divisiScope.ts#L1-L13)

**Section sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:513-590](file://backend/prisma/schema.prisma#L513-L590)
- [item.ts:12-59](file://backend/src/model/item/item.ts#L12-L59)
- [barang.ts:50-146](file://backend/src/model/barang/barang.ts#L50-L146)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)
- [barang.generate.ts:142-244](file://backend/src/model/barang/barang.generate.ts#L142-L244)
- [listQuery.ts:1-134](file://backend/src/controller/barang/listQuery.ts#L1-L134)
- [query.controller.ts:26-39](file://backend/src/controller/barang/query.controller.ts#L26-L39)
- [divisiScope.ts:1-13](file://backend/src/lib/divisiScope.ts#L1-L13)

## Core Components
### Item Model
Item represents a master product or material definition. It includes:
- Unique item code and name.
- Optional image path.
- Optional division ownership via `divisiId`.
- Optional default inventory location.
- Unit of measure, defaulting to pieces.
- Optional classification field `jenis`.
- A legacy `stok` decimal column.
- Active/inactive flag.
- Timestamps.

Item is linked to many downstream entities such as requests, material usage, stock mutations, BOM entries, daily production lines, WIP transfers, inventory movements, stock balances, routing inputs/outputs, stocktake lines, rejects, and daily production items.

Key responsibilities:
- Master catalog for sellable or consumable goods.
- Optional business grouping by division.
- Optional default storage location.
- Classification support through `jenis`.

**Section sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [item.ts:12-59](file://backend/src/model/item/item.ts#L12-L59)

### Barang Model
Barang represents a single physical unit or serializable instance tied to a ProductVariant and optionally a ProductionBatch. Key fields include:
- Unique barcode-like identifier `kodeBarang`.
- Variant reference (`variantId`).
- Batch reference (`batchId`).
- Optional group reference (`groupId`).
- Optional warehouse reference (`gudangId`).
- Optional quality inspection line link.
- Optional daily production output link.
- Optional business date (`tanggal`).
- Status string referencing `StatusBarang`.
- Finish-good timestamp.
- Timestamps.

Barang connects to:
- Variant (product/style/color/size).
- Batch (production batch).
- Group (barang group).
- Warehouse (storage location).
- Quality inspection lines.
- Daily production items.
- Status history (`RiwayatBarang`).
- Inventory movements and stock balances.
- Shipment lines.

Business rules enforced by the model layer:
- Status must be valid and active.
- Status transitions are validated against allowed transitions.
- Batch assignment affects batch total production counts.
- Barcode uniqueness is enforced.
- Date and variant references are validated.

**Updated** Enhanced with new sorting infrastructure and return history integration capabilities.

**Section sources**
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [barang.ts:50-146](file://backend/src/model/barang/barang.ts#L50-L146)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)

### BarangCounter Model
BarangCounter tracks sequential numbering for generated barang:
- Primary key auto-increment.
- Composite unique key over `batchId`, `variantId`, and `tanggal`.
- Current count for the combination.
- References to ProductionBatch and ProductVariant.

It ensures that each batch-day-variant combination has a monotonic sequence number used to generate unique barcodes.

**Section sources**
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [barang.crud.ts:181-211](file://backend/src/model/barang/barang.crud.ts#L181-L211)
- [barang.generate.ts:111-140](file://backend/src/model/barang/barang.generate.ts#L111-L140)

### Relationship Between Items and Barangs
Conceptually:
- An Item defines what can be sold or consumed.
- A Barang is a concrete physical unit produced or managed.
- The direct database link between Item and Barang is not a foreign key; instead, Barang links to ProductVariant, while Item is a separate master with optional division and classification.
- In practice, Item and Barang may be associated at application level through variant mapping, request lines, BOM, or reporting views.

```mermaid
erDiagram
ITEM {
int id PK
string kode UK
string nama
string imagePath
int divisiId
int defaultInventoryLocationId
string unit
string jenis
decimal stok
boolean isActive
datetime createdAt
datetime updatedAt
}
BARANG {
int id PK
string kodeBarang UK
int variantId FK
int batchId FK
int groupId
int gudangId
int qualityInspectionLineId
int hasilProduksiHarianItemId
datetime tanggal
string status
datetime finishGoodAt
datetime createdAt
datetime updatedAt
}
PRODUCTVARIANT {
int id PK
string kodeVariant UK
}
PRODUCTIONBATCH {
int id PK
int nomorBatch UK
int totalProduksi
int kapasitas
enum status
}
BARANGCOUNTER {
int id PK
int batchId FK
int variantId FK
datetime tanggal
int currentCount
}
ITEM ||--o{ BARANG : "associated via application logic<br/>and variant/product context"
BARANG }o--|| PRODUCTVARIANT : "belongs to"
BARANG }o--|| PRODUCTIONBATCH : "produced in"
BARANGCOUNTER }o--|| PRODUCTIONBATCH : "counts per batch"
BARANGCOUNTER }o--|| PRODUCTVARIANT : "counts per variant"
```

**Diagram sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:425-433](file://backend/prisma/schema.prisma#L425-L433)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:513-590](file://backend/prisma/schema.prisma#L513-L590)

## Architecture Overview
The inventory architecture separates master definitions from physical units:
- **Master layer**: Item and ProductVariant define what exists.
- **Physical layer**: Barang records actual produced or handled units.
- **Batch layer**: ProductionBatch groups production runs and capacity.
- **Counting layer**: BarangCounter provides deterministic sequencing for barcode generation.
- **Status layer**: StatusBarang and RiwayatBarang track lifecycle and audit trail.
- **Warehouse layer**: Gudang and RiwayatMutasiGudang track storage and movement.
- **Sorting layer**: Systematic sorting infrastructure with predefined sort options and order mappings.
- **Return history layer**: Efficient processing and attachment of return history data.

```mermaid
sequenceDiagram
participant Client as "Client"
participant API as "Barang API"
participant ListQuery as "listQuery.ts"
participant CRUD as "barang.crud.ts"
participant Gen as "barang.generate.ts"
participant DB as "Prisma / MySQL"
Client->>API : Create or generate Barang
API->>ListQuery : Parse and validate query parameters
ListQuery->>CRUD : Execute with sorting and filters
alt Manual barcode provided
CRUD->>DB : Validate variant, batch, status
CRUD->>DB : Insert Barang
CRUD->>DB : Insert RiwayatBarang
CRUD->>DB : Update ProductionBatch.totalProduksi
else Auto-generate barcode
CRUD->>DB : Lock active batch
CRUD->>DB : Allocate BarangCounter row
CRUD->>DB : Insert Barang
CRUD->>DB : Insert RiwayatBarang
CRUD->>DB : Update ProductionBatch.totalProduksi
end
alt withRetur enabled
CRUD->>DB : Fetch return history
CRUD->>DB : Attach return info to results
end
CRUD-->>API : Barang result
API-->>Client : Success response
```

**Diagram sources**
- [listQuery.ts:47-134](file://backend/src/controller/barang/listQuery.ts#L47-L134)
- [query.controller.ts:26-39](file://backend/src/controller/barang/query.controller.ts#L26-L39)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)
- [barang.generate.ts:142-244](file://backend/src/model/barang/barang.generate.ts#L142-L244)
- [schema.prisma:513-590](file://backend/prisma/schema.prisma#L513-L590)

## Detailed Component Analysis

### Item Creation Workflow
Item creation supports:
- Creating a new item with code, name, optional division, unit, classification, and active flag.
- Listing items with filters for search text, division, active state, and classification.
- Updating item metadata.
- Deleting an item.
- Bulk updating item fields like classification and division.

Business rules:
- Division validation occurs during bulk updates.
- Image path operations are supported separately.

```mermaid
flowchart TD
Start(["Create Item"]) --> Validate["Validate input fields"]
Validate --> Valid{"Valid?"}
Valid --> |No| Error["Return validation error"]
Valid --> |Yes| Save["Insert Item into database"]
Save --> IncludeDivisi["Include division info"]
IncludeDivisi --> Return(["Return created Item"])
```

**Diagram sources**
- [item.ts:50-59](file://backend/src/model/item/item.ts#L50-L59)
- [item.ts:82-99](file://backend/src/model/item/item.ts#L82-L99)

**Section sources**
- [item.ts:12-59](file://backend/src/model/item/item.ts#L12-L59)
- [item.ts:82-99](file://backend/src/model/item/item.ts#L82-L99)

### Enhanced Barang Sorting Infrastructure
**New Feature** The barang model now includes a comprehensive sorting infrastructure that provides systematic and validated sorting capabilities:

#### Sort Options and Order Mapping
- **BARANG_SORTS**: A readonly array defining all supported sort options: "terbaru", "terlama", "tanggal_desc", "tanggal_asc", "kode_asc", "kode_desc".
- **BARANG_ORDER_BY**: A mapping object that translates sort strings to Prisma orderBy configurations.

#### Supported Sort Operations
- **terbaru**: Sort by creation date descending, then by ID descending.
- **terlama**: Sort by creation date ascending, then by ID ascending.
- **tanggal_desc**: Sort by business date descending, then by ID descending.
- **tanggal_asc**: Sort by business date ascending, then by ID ascending.
- **kode_asc**: Sort by barcode ascending, then by ID ascending.
- **kode_desc**: Sort by barcode descending, then by ID descending.

#### Query Validation
The listQuery parser validates sort parameters against the BARANG_SORTS array and returns appropriate error messages for invalid sort values.

```mermaid
flowchart TD
Request["Sort Request"] --> Validate["Validate against BARANG_SORTS"]
Validate --> Valid{"Valid sort option?"}
Valid --> |No| Error["Return 400 error with valid options"]
Valid --> |Yes| MapOrder["Map to BARANG_ORDER_BY"]
MapOrder --> ApplyOrder["Apply Prisma orderBy configuration"]
ApplyOrder --> Execute["Execute sorted query"]
```

**Diagram sources**
- [barang.ts:107-118](file://backend/src/model/barang/barang.ts#L107-L118)
- [listQuery.ts:73-79](file://backend/src/controller/barang/listQuery.ts#L73-L79)

**Section sources**
- [barang.ts:105-118](file://backend/src/model/barang/barang.ts#L105-L118)
- [listQuery.ts:73-79](file://backend/src/controller/barang/listQuery.ts#L73-L79)

### Enhanced Barang Listing with Return History Integration
**Updated** The listBarang function has been significantly enhanced with optional features for improved data retrieval and return history integration:

#### New Parameters
- **withGudangGroup**: When true, includes warehouse and group information in the response using `barangListInclude`.
- **withRetur**: When true, attaches return history information to each barang record.

#### Return History Processing
- **attachReturInfo**: Efficiently processes return history data and attaches it to barang records.
- **getReturInfo**: Queries return history in chunks of 1000 to optimize performance.
- **ReturInfo interface**: Defines the structure of return history data including whether a barang has been returned, count of returns, and last return date.

#### Enhanced Query Building
- **buildBarangWhere**: Extended to support `pernahRetur` filter for finding barang that have been returned.
- **Conditional includes**: Dynamically selects between basic and extended include configurations based on `withGudangGroup`.

```mermaid
flowchart TD
Start(["listBarang Request"]) --> CheckParams{"Check withRetur & withGudangGroup"}
CheckParams --> BuildWhere["Build where clause"]
BuildWhere --> SelectInclude{"Select include type"}
SelectInclude --> |withGudangGroup| ExtendedInclude["Use barangListInclude"]
SelectInclude --> |basic| BasicInclude["Use barangInclude"]
ExtendedInclude --> ExecuteQuery["Execute query"]
BasicInclude --> ExecuteQuery
ExecuteQuery --> CheckRetur{"withRetur enabled?"}
CheckRetur --> |Yes| AttachReturn["Attach return history"]
CheckRetur --> |No| ReturnData["Return data"]
AttachReturn --> ReturnData
ReturnData --> End(["Return enhanced data"])
```

**Diagram sources**
- [barang.ts:149-174](file://backend/src/model/barang/barang.ts#L149-L174)
- [barang.ts:215-227](file://backend/src/model/barang/barang.ts#L215-L227)
- [barang.ts:190-213](file://backend/src/model/barang/barang.ts#L190-L213)

**Section sources**
- [barang.ts:70-74](file://backend/src/model/barang/barang.ts#L70-L74)
- [barang.ts:76-80](file://backend/src/model/barang/barang.ts#L76-L80)
- [barang.ts:149-174](file://backend/src/model/barang/barang.ts#L149-L174)
- [barang.ts:190-227](file://backend/src/model/barang/barang.ts#L190-L227)

### Barang Assignment and Generation Processes
Barang assignment covers:
- Manual creation with explicit barcode.
- Automatic barcode generation using batch allocation and counter sequencing.
- Bulk generation across multiple batches when quantity exceeds batch capacity.
- Status validation and transition enforcement.
- History recording for every barang lifecycle change.

Barcode format:
- Batch prefix: `BC` followed by zero-padded batch number.
- Variant code: from ProductVariant.
- Date segment: day-month-year.
- Sequence number: zero-padded counter per batch-variant-day.

Batch handling:
- Reuses active batch if available.
- Creates new batch when none exists.
- Marks batch completed when total production reaches capacity.
- Adjusts batch totals atomically within transactions.

Counter handling:
- Uses composite unique key `(batchId, variantId, tanggal)` to ensure monotonic sequence.
- Locks counter rows during allocation to avoid race conditions.

```mermaid
flowchart TD
Start(["Generate Barang"]) --> CheckManual{"Manual barcode?"}
CheckManual --> |Yes| ManualPath["Validate variant, batch, status"]
ManualPath --> InsertManual["Insert Barang + history"]
InsertManual --> UpdateBatchManual["Update batch total"]
UpdateBatchManual --> Done(["Done"])
CheckManual --> |No| AutoPath["Find or create active batch"]
AutoPath --> CapacityCheck{"Batch full?"}
CapacityCheck --> |Yes| NewBatch["Create next batch"]
CapacityCheck --> |No| Allocate["Allocate BarangCounter"]
NewBatch --> Allocate
Allocate --> GenerateCode["Generate barcode"]
GenerateCode --> InsertAuto["Insert Barang + history"]
InsertAuto --> UpdateBatchAuto["Update batch total"]
UpdateBatchAuto --> Done
```

**Diagram sources**
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)
- [barang.generate.ts:142-244](file://backend/src/model/barang/barang.generate.ts#L142-L244)
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)

**Section sources**
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)
- [barang.generate.ts:142-244](file://backend/src/model/barang/barang.generate.ts#L142-L244)

### Inventory Tracking Mechanisms
Inventory tracking relies on:
- Barang-level warehouse assignment (`gudangId`).
- Movement history via `RiwayatMutasiGudang`.
- Stock balances and inventory movements linked to Barang and Item contexts.
- Status-driven visibility and filtering.
- Division-scoped access control for listing and operations.

Stock calculation note:
- The schema comment indicates that barang quantities are calculated via `_count`, not a dedicated stock column, emphasizing append-only movement history rather than mutable stock fields.

```mermaid
graph LR
Barang["Barang"] --> Gudang["Gudang"]
Barang --> RiwayatMutasi["RiwayatMutasiGudang"]
Barang --> InventoryMovement["InventoryMovement"]
Barang --> StockBalance["StockBalance"]
Item["Item"] --> Permintaan["PermintaanBarangItem"]
Item --> Pemakaian["PemakaianMaterialItem"]
```

**Diagram sources**
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)

**Section sources**
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)

### Division-Based Access Control and Stock Management Patterns
Division scoping:
- `getBatasDivisi` returns admin scope or user's division scope.
- Admin bypasses division limits; other roles are restricted to their division.

Permission-based status visibility:
- Roles have permissions controlling which barang statuses they can view.
- Status visibility is applied through `statusScopeFilter`.

Stock management patterns:
- Barang status changes are validated and recorded.
- Bulk scanning allows batch status updates with duplicate detection.
- Barang list queries apply pagination, filters, and status scope.

```mermaid
flowchart TD
Request["Incoming request"] --> GetAccess["Resolve RoleAccess"]
GetAccess --> Scope["getBatasDivisi()"]
Scope --> Admin{"Admin?"}
Admin --> |Yes| NoDivisionLimit["No division limit"]
Admin --> |No| ApplyDivision["Apply divisiId filter"]
ApplyDivision --> StatusFilter["Apply statusScopeFilter"]
NoDivisionLimit --> StatusFilter
StatusFilter --> Query["Execute query with filters"]
Query --> Response["Return scoped results"]
```

**Diagram sources**
- [divisiScope.ts:1-13](file://backend/src/lib/divisiScope.ts#L1-L13)
- [barang.ts:95-146](file://backend/src/model/barang/barang.ts#L95-L146)

**Section sources**
- [divisiScope.ts:1-13](file://backend/src/lib/divisiScope.ts#L1-L13)
- [barang.ts:95-146](file://backend/src/model/barang/barang.ts#L95-L146)

## Dependency Analysis
Key dependencies:
- `item.ts` depends on Prisma client for Item CRUD.
- `barang.ts` aggregates functions from `barang.crud.ts`, `barang.generate.ts`, and `barang.status.js`.
- `barang.crud.ts` depends on Prisma transactions, status validation, and cache invalidation.
- `barang.generate.ts` depends on Prisma transactions, batch capacity logic, and counter allocation.
- `divisiScope.ts` provides role-based division boundary helper.
- `listQuery.ts` depends on BARANG_SORTS for query validation.
- `query.controller.ts` orchestrates the enhanced listing with return history integration.

```mermaid
graph TB
ItemModel["item.ts"] --> Prisma["Prisma Client"]
BarangModel["barang.ts"] --> BarangCRUD["barang.crud.ts"]
BarangModel --> BarangGen["barang.generate.ts"]
BarangModel --> ListQuery["listQuery.ts"]
BarangModel --> QueryCtrl["query.controller.ts"]
BarangCRUD --> Prisma
BarangGen --> Prisma
BarangModel --> DivisiScope["divisiScope.ts"]
ListQuery --> Prisma
QueryCtrl --> Prisma
```

**Diagram sources**
- [item.ts:1-59](file://backend/src/model/item/item.ts#L1-L59)
- [barang.ts:1-49](file://backend/src/model/barang/barang.ts#L1-L49)
- [barang.crud.ts:1-10](file://backend/src/model/barang/barang.crud.ts#L1-L10)
- [barang.generate.ts:1-16](file://backend/src/model/barang/barang.generate.ts#L1-L16)
- [listQuery.ts:1-134](file://backend/src/controller/barang/listQuery.ts#L1-L134)
- [query.controller.ts:1-39](file://backend/src/controller/barang/query.controller.ts#L1-L39)
- [divisiScope.ts:1-13](file://backend/src/lib/divisiScope.ts#L1-L13)

**Section sources**
- [item.ts:1-59](file://backend/src/model/item/item.ts#L1-L59)
- [barang.ts:1-49](file://backend/src/model/barang/barang.ts#L1-L49)
- [barang.crud.ts:1-10](file://backend/src/model/barang/barang.crud.ts#L1-L10)
- [barang.generate.ts:1-16](file://backend/src/model/barang/barang.generate.ts#L1-L16)
- [listQuery.ts:1-134](file://backend/src/controller/barang/listQuery.ts#L1-L134)
- [query.controller.ts:1-39](file://backend/src/controller/barang/query.controller.ts#L1-L39)
- [divisiScope.ts:1-13](file://backend/src/lib/divisiScope.ts#L1-L13)

## Performance Considerations
- Use pagination for large barang lists to reduce payload size.
- Prefer filtered queries with indexes on `variantId`, `batchId`, `gudangId`, `status`, and `tanggal`.
- Avoid unnecessary includes; only include related data when needed.
- Batch operations should use transactions to maintain consistency.
- Counter allocation uses locking to prevent race conditions during high-concurrency generation.
- Cache invalidation is triggered after barang mutations to keep derived views consistent.
- **New**: Return history processing uses chunked queries (1000 items at a time) to optimize memory usage.
- **New**: Conditional include selection reduces unnecessary data loading when warehouse/group info is not required.
- **New**: Predefined sort mappings eliminate runtime sort computation overhead.

## Troubleshooting Guide
Common issues and resolutions:
- Invalid or inactive status: Ensure the status exists and is active before creating or updating barang.
- Duplicate barcode: Check uniqueness constraints on `kodeBarang`; manual creation validates duplicates.
- Missing variant or batch: Validate references before creating barang; errors are thrown if not found.
- Batch capacity exceeded: System automatically creates a new batch when the active batch reaches capacity.
- Division access denied: Confirm user role and division scope; admins bypass division limits.
- Status transition not allowed: Verify allowed transitions configured in status transition rules.
- **New**: Invalid sort parameter: Ensure sort value matches one of the predefined options in BARANG_SORTS.
- **New**: Return history not appearing: Check that withRetur parameter is set to true when calling listBarang.

Operational tips:
- Use bulk scan endpoints for batch status updates and inspect failed entries for specific errors.
- Review `RiwayatBarang` for audit trails of status changes.
- Monitor `ProductionBatch.totalProduksi` and `BarangCounter.currentCount` for production progress.
- **New**: Use the predefined sort options rather than custom sorting to leverage optimized database queries.
- **New**: Enable withGudangGroup when warehouse and group information is needed to avoid additional queries.

**Section sources**
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)
- [barang.ts:279-327](file://backend/src/model/barang/barang.ts#L279-L327)
- [listQuery.ts:73-79](file://backend/src/controller/barang/listQuery.ts#L73-L79)

## Conclusion
The Item and Barang models form the backbone of the inventory tracking system:
- Item defines master product or material definitions with optional division and classification.
- Barang captures physical units with batch, warehouse, status, date, and lineage.
- BarangCounter ensures deterministic sequencing for barcode generation per batch, variant, and day.
- Division-based access control and permission-driven status visibility enforce secure, scoped operations.
- Transactional batch and counter management guarantees consistency during high-volume production.
- **Enhanced sorting infrastructure** provides systematic and validated sorting capabilities with predefined sort options.
- **Return history integration** enables efficient processing and attachment of return history data to barang listings.
- **Conditional data inclusion** optimizes performance by selectively loading warehouse and group information.

This structure supports scalable manufacturing workflows, traceability, robust inventory control, and enhanced data retrieval capabilities.