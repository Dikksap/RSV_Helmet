# Inventory Movements & Ledger

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [mutasiGudang.ts (model)](file://backend/src/model/mutasiGudang/mutasiGudang.ts)
- [mutasiGudang.ts (controller)](file://backend/src/controller/mutasiGudang/mutasiGudang.ts)
- [mutasiGudang.ts (routes)](file://backend/src/routes/mutasiGudang.ts)
- [inventory.ts (model)](file://backend/src/model/inventory/inventory.ts)
- [inventory.ts (controller)](file://backend/src/controller/inventory/inventory.ts)
- [inventory.ts (routes)](file://backend/src/routes/inventory.ts)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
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
This document explains the inventory movement ledger system used by the RSV Helmet application. The system uses an append-only ledger design to ensure complete audit trails and immutability for all inventory changes. It covers two related layers:

- **Legacy warehouse movement layer**: per physical item (`Barang`) location history using `RiwayatMutasiGudang`.
- **Modern inventory movement layer**: per logical item (`Item`) location ledger using `InventoryMovement`, with idempotency, reversals, batch tracking, production integration, and stock adjustment workflows.

The documentation maps how transactions are created, validated, posted, audited, reversed, and integrated with production material consumption and finished goods posting.

## Project Structure
The relevant code is split across Prisma schema definitions, model services, Express controllers, and route registrations:

```mermaid
graph TB
subgraph "Schema"
S1["schema.prisma<br/>Models: Item, Barang, Gudang,<br/>RiwayatMutasiGudang, InventoryLocation,<br/>InventoryMovement, StockBalance"]
end
subgraph "Legacy Warehouse Layer"
M1["model/mutasiGudang/mutasiGudang.ts"]
C1["controller/mutasiGudang/mutasiGudang.ts"]
R1["routes/mutasiGudang.ts"]
end
subgraph "Modern Inventory Layer"
M2["model/inventory/inventory.ts"]
C2["controller/inventory/inventory.ts"]
R2["routes/inventory.ts"]
end
S1 --> M1
S1 --> M2
R1 --> C1
C1 --> M1
R2 --> C2
C2 --> M2
```

**Diagram sources**
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [schema.prisma:1381-1459](file://backend/prisma/schema.prisma#L1381-L1459)
- [mutasiGudang.ts (model):1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [mutasiGudang.ts (controller):1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)
- [mutasiGudang.ts (routes):1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [inventory.ts (model):1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [inventory.ts (controller):1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory.ts (routes):1-61](file://backend/src/routes/inventory.ts#L1-L61)

**Section sources**
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [schema.prisma:1381-1459](file://backend/prisma/schema.prisma#L1381-L1459)
- [mutasiGudang.ts (model):1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [mutasiGudang.ts (controller):1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)
- [mutasiGudang.ts (routes):1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [inventory.ts (model):1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [inventory.ts (controller):1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory.ts (routes):1-61](file://backend/src/routes/inventory.ts#L1-L61)

## Core Components
The inventory ledger has two complementary components:

| Component | Purpose | Key Model(s) | Immutability Mechanism |
|---|---|---|---|
| Legacy warehouse movement | Tracks individual physical item location changes | `RiwayatMutasiGudang` | Append-only; corrections use new movements |
| Modern inventory movement | Tracks logical item balances across locations, batches, and WIP lots | `InventoryMovement`, `StockBalance`, `InventoryLocation` | Append-only ledger with unique idempotency keys and reversal links |

### Append-Only Ledger Design
- History rows are never updated or deleted.
- Corrections are recorded as new entries:
  - Reversal movements link back to the original via `reversalOfId`.
  - Legacy balance adjustments create additional ledger rows rather than modifying existing ones.
- Balances are derived from ledger sums or maintained in `StockBalance` based on active locations.

**Section sources**
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql:125-143](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L125-L143)

## Architecture Overview
The system separates request handling, business rules, and persistence:

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Express Routes"
participant Controller as "Controller"
participant Model as "Model Service"
participant DB as "Prisma / Database"
Client->>Routes : "POST /api/inventory/movements"
Routes->>Controller : "postInventoryMovementHandler"
Controller->>Controller : "validate inputs, permissions"
Controller->>Model : "postInventoryMovement(...)"
Model->>DB : "Create InventoryMovement"
DB-->>Model : "Movement row"
Model->>DB : "Update StockBalance"
DB-->>Model : "Updated balances"
Model-->>Controller : "Movement result"
Controller-->>Client : "201 Movement JSON"
```

**Diagram sources**
- [inventory.ts (routes):32-38](file://backend/src/routes/inventory.ts#L32-L38)
- [inventory.ts (controller):233-301](file://backend/src/controller/inventory/inventory.ts#L233-L301)
- [inventory.ts (model):1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

## Detailed Component Analysis

### Legacy Warehouse Movement: `RiwayatMutasiGudang`
The legacy layer tracks movement of individual physical items (`Barang`) between warehouses (`Gudang`). Each record represents one unit movement, not a quantity change.

#### Data Model Summary
| Field | Meaning |
|---|---|
| `id` | Primary key |
| `barangId` | Physical item being moved |
| `gudangAsalId` | Source warehouse (nullable) |
| `gudangTujuanId` | Destination warehouse (nullable) |
| `jumlah` | Always `1` because each row is one physical item |
| `tanggal` | Movement timestamp |
| `keterangan` | Optional note |
| `userId` | User who performed the movement |
| `createdAt` | Audit creation time |

#### Supported Transaction Types
The legacy API does not use a typed enum like the modern layer. Instead, transaction semantics are expressed through combinations of source and destination:

| Business meaning | `gudangAsalId` | `gudangTujuanId` | Interpretation |
|---|---:|---:|---|
| Incoming receipt | `null` | warehouse ID | Item enters a warehouse |
| Outgoing issue | warehouse ID | `null` | Item leaves a warehouse |
| Internal transfer | warehouse A | warehouse B | Item moves between warehouses |
| Adjustment | Not represented directly | Adjustments are typically done through other processes such as stocktake or manual correction |

#### Validation Rules
- The source warehouse must match the current `gudangId` of the `Barang`.
- Source and destination cannot be the same.
- Both referenced warehouses must exist.
- Bulk operations validate that every requested item exists and is not already at the destination.

#### Idempotency and Rollback
- There is no global idempotency key on `RiwayatMutasiGudang`.
- Failures inside the transaction roll back both the `Barang.gudangId` update and the history row insertion.
- Corrections are made by creating additional movement rows rather than editing or deleting existing rows.

```mermaid
flowchart TD
Start(["catatMutasi"]) --> FindBarang["Find Barang by id"]
FindBarang --> Found{"Barang found?"}
Found --> |No| NotFound["Throw MutasiError 404"]
Found --> |Yes| CheckSource["Validate source matches current gudangId"]
CheckSource --> SourceValid{"Source valid?"}
SourceValid --> |No| Conflict["Throw MutasiError 409"]
SourceValid --> CheckSame["Reject if source equals destination"]
CheckSame --> SameValid{"Different locations?"}
SameValid --> |No| BadRequest["Throw MutasiError 400"]
SameValid --> ValidateWarehouses["Validate source and destination warehouses"]
ValidateWarehouses --> WarehousesOK{"Warehouses exist?"}
WarehousesOK --> |No| NotFound2["Throw MutasiError 404"]
WarehousesOK --> UpdateBarang["Update Barang.gudangId"]
UpdateBarang --> CreateHistory["Insert RiwayatMutasiGudang"]
CreateHistory --> ClearCache["Clear barang cache"]
ClearCache --> End(["Return history row"])
```

**Diagram sources**
- [mutasiGudang.ts (model):34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)

**Section sources**
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [mutasiGudang.ts (model):14-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L14-L76)
- [mutasiGudang.ts (controller):23-60](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L60)
- [mutasiGudang.ts (routes):15-19](file://backend/src/routes/mutasiGudang.ts#L15-L19)

### Modern Inventory Movement: `InventoryMovement`
The modern layer is the canonical inventory ledger. It supports item-level balances, location-based accounting, batch tracking, WIP lot tracking, production integration, and controlled reversals.

#### Data Model Summary
| Field | Meaning |
|---|---|
| `id` | Auto-incremented bigint primary key |
| `itemId` | Logical item reference |
| `barangId` | Physical item reference (optional) |
| `batchId` | Production batch reference |
| `fromLocationId` | Source inventory location |
| `toLocationId` | Destination inventory location |
| `pemakaianMaterialItemId` | WIP lot consumed or produced |
| `hasilProduksiHarianId` | Daily production header |
| `hasilProduksiHarianItemId` | Daily production line |
| `produksiHarianId` | Daily production aggregate |
| `type` | Movement type enum |
| `quantity` | Decimal quantity |
| `idempotencyKey` | Unique key preventing duplicate postings |
| `sourceType` | Business source category string |
| `sourceId` | Business document identifier string |
| `reason` | Human-readable reason |
| `userId` | Creator user |
| `occurredAt` | Business event timestamp |
| `reversalOfId` | Original movement being reversed |
| `groupUuid` | Grouping key for multi-step operations |
| `createdAt` | System creation timestamp |

#### Supported Transaction Types
The `InventoryMovementType` enum defines the supported types:

| Type | Meaning | Typical Use Case |
|---|---|---|
| `OPENING` | Opening balance entry | Legacy migration, initial stock setup |
| `PRODUCTION` | Material consumption or finished goods posting | Production routing, daily production realization |
| `TRANSFER` | Movement between locations | Warehouse-to-warehouse, division transfers, WIP receipt |
| `QC` | Quality control movement | Inspection-related stock movement |
| `REPAIR` | Repair-related movement | Reject repair flow |
| `SHIPMENT` | Customer shipment | Outbound delivery |
| `RETURN` | Shipment return | Returned goods |
| `ADJUSTMENT` | Stock adjustment | Stocktake discrepancy, manual correction |
| `REVERSAL` | Correction of a previous movement | Undo failed or incorrect operation |

**Section sources**
- [schema.prisma:1280-1290](file://backend/prisma/schema.prisma#L1280-L1290)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:35-55](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L35-L55)

#### Transaction Creation Flow
The controller determines the movement type based on input:

| Input pattern | Determined type | Source type |
|---|---|---|
| `fromLocationId` and `toLocationId` present | `TRANSFER` | `MANUAL_TRANSFER` |
| Only `toLocationId` present | `OPENING` | `MANUAL_OPENING` |
| Neither location present | `ADJUSTMENT` | `MANUAL_ADJUSTMENT` |

```mermaid
flowchart TD
Start(["POST /api/inventory/movements"]) --> Parse["Parse itemId/barangId, locations, quantity, idempotencyKey, reason"]
Parse --> Validate["Validate positive integers, quantity > 0, key length, reason presence"]
Validate --> Permission["Check INVENTORY_MOVE or INVENTORY_ADJUST permission"]
Permission --> DetermineType{"Has from and to location?"}
DetermineType --> |Yes| Transfer["Set type = TRANSFER"]
DetermineType --> |No| HasTo{"Has only to location?"}
HasTo --> |Yes| Opening["Set type = OPENING"]
HasTo --> |No| Adjustment["Set type = ADJUSTMENT"]
Transfer --> Post["Call postInventoryMovement"]
Opening --> Post
Adjustment --> Post
Post --> Result(["Return movement"])
```

**Diagram sources**
- [inventory.ts (controller):233-301](file://backend/src/controller/inventory/inventory.ts#L233-L301)

**Section sources**
- [inventory.ts (controller):233-301](file://backend/src/controller/inventory/inventory.ts#L233-L301)
- [inventory.ts (routes):32-38](file://backend/src/routes/inventory.ts#L32-L38)

#### Idempotency Handling
- `idempotencyKey` is unique per movement.
- Duplicate requests with the same key are rejected unless they exactly match an existing movement’s type, locations, and reason.
- Warehouse transfers implement extra idempotency checks by comparing prior movements and total posted quantity.

```mermaid
flowchart TD
Start(["Duplicate POST"]) --> Lookup["Lookup existing movements by idempotencyKey"]
Lookup --> Exists{"Existing movement found?"}
Exists --> |No| Create["Create new movement"]
Exists --> |Yes| Compare["Compare type, fromLocation, toLocation, reason"]
Compare --> Match{"Exact match?"}
Match --> |Yes| ReturnRepeated["Return repeated=true with prior quantity"]
Match --> |No| Conflict["Throw IDEMPOTENCY_CONFLICT"]
```

**Diagram sources**
- [inventory.ts (model):394-431](file://backend/src/model/inventory/inventory.ts#L394-L431)

**Section sources**
- [schema.prisma:1422-1423](file://backend/prisma/schema.prisma#L1422-L1423)
- [inventory.ts (model):394-431](file://backend/src/model/inventory/inventory.ts#L394-L431)

#### Rollback and Reversal Mechanisms
- Original movement rows are never deleted.
- A reversal creates a new movement with `reversalOfId` pointing to the original.
- Controllers enforce minimum reason length and ownership scope before allowing reversal.
- Errors include `ALREADY_REVERSED` and `MOVEMENT_HAS_DEPENDENCY`, indicating that some movements cannot be reversed due to downstream dependencies.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "reverseInventoryMovementHandler"
participant Model as "reverseInventoryMovement"
participant DB as "Database"
Client->>Controller : "POST /movements/ : id/reverse"
Controller->>Controller : "Validate id, reason, user, scope"
Controller->>Model : "reverseInventoryMovement(id, userId, reason, scope)"
Model->>DB : "Check original movement exists"
Model->>DB : "Check not already reversed"
Model->>DB : "Check no dependency blocks reversal"
Model->>DB : "Create reversal movement with reversalOfId"
DB-->>Model : "Reversal movement"
Model-->>Controller : "Reversal result"
Controller-->>Client : "201 Reversal JSON"
```

**Diagram sources**
- [inventory.ts (controller):433-457](file://backend/src/controller/inventory/inventory.ts#L433-L457)
- [schema.prisma:1428-1443](file://backend/prisma/schema.prisma#L1428-L1443)

**Section sources**
- [inventory.ts (controller):433-457](file://backend/src/controller/inventory/inventory.ts#L433-L457)
- [schema.prisma:1428-1443](file://backend/prisma/schema.prisma#L1428-L1443)

#### Stock Adjustment Workflow
Stock adjustments follow an approval workflow rather than direct ledger writes:

1. Requester submits a stock adjustment with item, location, optional batch, physical quantity, and reason.
2. Scope validation ensures the requester can only adjust allowed locations.
3. Approved adjustments create ledger movements.
4. Rejected adjustments preserve audit evidence without changing balances.

```mermaid
stateDiagram-v2
[*] --> PENDING : "requestStockAdjustment"
PENDING --> APPROVED : "approveStockAdjustment"
PENDING --> REJECTED : "rejectStockAdjustment"
APPROVED --> [*]
REJECTED --> [*]
```

**Diagram sources**
- [inventory.ts (controller):334-431](file://backend/src/controller/inventory/inventory.ts#L334-L431)
- [inventory.ts (routes):44-58](file://backend/src/routes/inventory.ts#L44-L58)

**Section sources**
- [inventory.ts (controller):334-431](file://backend/src/controller/inventory/inventory.ts#L334-L431)
- [inventory.ts (routes):44-58](file://backend/src/routes/inventory.ts#L44-L58)

### Integration with Production Workflows
Production workflows consume materials and post finished goods through the inventory ledger:

- Material consumption uses `consumeItemAtLocation`, which posts `PRODUCTION` movements against available stock balances.
- Division receipts use `receiveItemToDivision`, which debits the source location and credits the destination location as `TRANSFER`.
- Daily production records link to `HasilProduksiHarian` and may link to specific production lines.
- The agent documentation emphasizes using higher-level helpers instead of inserting production rows directly, so validations, WIP lots, and inventory ledger movements remain consistent.

```mermaid
flowchart TD
Start(["Production Consumption"]) --> CheckBalance["Check StockBalance availability"]
CheckBalance --> Enough{"Sufficient stock?"}
Enough --> |No| Insufficient["Throw INSUFFICIENT_STOCK"]
Enough --> |Yes| Consume["Post PRODUCTION movement per lot"]
Consume --> UpdateBalance["Update StockBalance"]
UpdateBalance --> LinkDocument["Link to production document"]
LinkDocument --> End(["Ledger updated"])
```

**Diagram sources**
- [inventory.ts (model):503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

**Section sources**
- [inventory.ts (model):503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)
- [schema.prisma:1154-1200](file://backend/prisma/schema.prisma#L1154-L1200)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

### Concrete Examples

#### Example 1: Creating an Incoming Receipt
Use the modern inventory movement endpoint when posting opening stock into a warehouse location:

- Method: `POST /api/inventory/movements`
- Body fields:
  - `itemId`: logical item identifier
  - `toLocationId`: target warehouse location
  - `quantity`: positive number
  - `idempotencyKey`: unique client-generated key
  - `reason`: explanation such as “Opening stock for raw material”
- Determined type: `OPENING`
- Expected response: 201 with movement data

#### Example 2: Creating an Outgoing Issue
Use the modern inventory movement endpoint when removing stock from a location without moving it elsewhere:

- Method: `POST /api/inventory/movements`
- Body fields:
  - `itemId`
  - `quantity`
  - `idempotencyKey`
  - `reason`
- Determined type: `ADJUSTMENT`
- Note: For production consumption, prefer production workflow helpers so lot and balance updates stay consistent.

#### Example 3: Creating an Internal Transfer
Use the modern inventory movement endpoint for warehouse-to-warehouse transfers:

- Method: `POST /api/inventory/movements`
- Body fields:
  - `itemId`
  - `fromLocationId`
  - `toLocationId`
  - `quantity`
  - `idempotencyKey`
  - `reason`
- Determined type: `TRANSFER`
- Validation includes checking both locations exist, are active, and are warehouses when required.

#### Example 4: Performing a Stock Adjustment
Use the stock adjustment workflow for discrepancies:

- Request: `POST /api/inventory/adjustments`
- Body fields:
  - `itemId`
  - `locationId`
  - `physicalQuantity`
  - `reason`
- Approval: `POST /api/inventory/adjustments/:id/approve`
- Rejection: `POST /api/inventory/adjustments/:id/reject`

#### Example 5: Reversing a Failed Operation
Use the reversal endpoint when correcting a previously posted movement:

- Method: `POST /api/inventory/movements/:id/reverse`
- Body field:
  - `reason`
- Behavior:
  - Creates a new movement linked to the original via `reversalOfId`.
  - Does not delete the original movement.

**Section sources**
- [inventory.ts (controller):233-301](file://backend/src/controller/inventory/inventory.ts#L233-L301)
- [inventory.ts (controller):334-457](file://backend/src/controller/inventory/inventory.ts#L334-L457)
- [inventory.ts (routes):32-58](file://backend/src/routes/inventory.ts#L32-L58)

## Dependency Analysis
The following diagram shows how routes, controllers, models, and schema models interact:

```mermaid
graph LR
R1["routes/mutasiGudang.ts"] --> C1["controller/mutasiGudang/mutasiGudang.ts"]
C1 --> M1["model/mutasiGudang/mutasiGudang.ts"]
M1 --> S1["schema.prisma<br/>RiwayatMutasiGudang, Barang, Gudang, User"]
R2["routes/inventory.ts"] --> C2["controller/inventory/inventory.ts"]
C2 --> M2["model/inventory/inventory.ts"]
M2 --> S2["schema.prisma<br/>InventoryMovement, StockBalance, InventoryLocation"]
```

**Diagram sources**
- [mutasiGudang.ts (routes):1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [mutasiGudang.ts (controller):1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)
- [mutasiGudang.ts (model):1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [inventory.ts (routes):1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [inventory.ts (controller):1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory.ts (model):1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [schema.prisma:1381-1459](file://backend/prisma/schema.prisma#L1381-L1459)

**Section sources**
- [mutasiGudang.ts (routes):1-22](file://backend/src/routes/mutasiGudang.ts#L1-L22)
- [mutasiGudang.ts (controller):1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)
- [mutasiGudang.ts (model):1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [inventory.ts (routes):1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [inventory.ts (controller):1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory.ts (model):1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [schema.prisma:1381-1459](file://backend/prisma/schema.prisma#L1381-L1459)

## Performance Considerations
- **Append-only history**: Avoid updating or deleting ledger rows; always insert new rows for corrections.
- **Transaction boundaries**: Critical operations use database transactions to prevent partial state changes.
- **Index usage**: The schema includes indexes on frequently filtered fields such as `itemId`, `barangId`, `occurredAt`, `fromLocationId`, `toLocationId`, and `sourceType/sourceId`.
- **Batch processing**: Bulk warehouse movements limit input size and deduplicate item IDs to reduce redundant work.
- **Micro-quantity arithmetic**: Warehouse transfers scale quantities to micro-units internally to avoid floating-point rounding errors during FIFO allocation.
- **Caching**: Warehouse movement operations clear cached barang data after successful mutations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Common Validation Errors
| Symptom | Likely Cause | Resolution |
|---|---|---|
| 400 invalid movement | Missing or invalid `itemId`/`barangId`, negative quantity, missing reason, or invalid idempotency key | Provide exactly one of `itemId` or `barangId`, positive quantity, and a non-empty reason |
| 409 insufficient stock | Attempted consumption exceeds available `StockBalance` | Reduce quantity or move stock into the source location first |
| 409 idempotency conflict | Duplicate request with conflicting parameters | Use a different idempotency key or resend identical parameters |
| 404 location not found | Invalid or inactive warehouse/division location | Verify `locationId` and ensure the location is active |
| 409 already reversed | Reversing a movement that already has a reversal | Do not reverse again; inspect the existing reversal |
| 409 movement has dependency | Reversal blocked by downstream documents | Resolve dependencies before reversing |

### Debugging Steps
1. **Check movement history**: Query `/api/inventory/movements` with `itemId`, `barangId`, or `locationId` filters.
2. **Check balances**: Query `/api/inventory/balances` to see current stock per location.
3. **Inspect adjustments**: List stock adjustments to see pending, approved, or rejected corrections.
4. **Verify idempotency**: If a duplicate request fails, compare the existing movement’s type, locations, and reason with the new request.
5. **Review reversals**: Confirm whether a movement already has a reversal linked via `reversalOfId`.

**Section sources**
- [inventory.ts (controller):57-79](file://backend/src/controller/inventory/inventory.ts#L57-L79)
- [inventory.ts (controller):208-231](file://backend/src/controller/inventory/inventory.ts#L208-L231)
- [inventory.ts (controller):304-331](file://backend/src/controller/inventory/inventory.ts#L304-L331)
- [inventory.ts (controller):433-457](file://backend/src/controller/inventory/inventory.ts#L433-L457)

## Conclusion
The inventory movement ledger system combines a legacy per-item warehouse movement model with a modern item-level inventory ledger. The modern layer is the authoritative source for balances and audit trails, enforcing immutability through append-only movements, idempotency keys, and explicit reversals. Legacy warehouse movements remain useful for tracing individual physical item location changes, while modern movements support production consumption, transfers, adjustments, QC, repair, shipments, and returns.

For reliable operations:
- Prefer the modern inventory movement APIs and helper functions.
- Always provide meaningful `sourceType`, `sourceId`, and `reason` values.
- Use idempotency keys to protect against retries.
- Use reversals instead of edits or deletes.
- Route production-related changes through production workflow helpers to keep WIP lots, balances, and ledger entries consistent.

[No sources needed since this section summarizes without analyzing specific files]