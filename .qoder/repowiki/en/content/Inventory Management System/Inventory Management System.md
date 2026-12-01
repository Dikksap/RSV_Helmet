# Inventory Management System

<cite>
**Referenced Files in This Document**
- [inventory.ts](file://backend/src/model/inventory/inventory.ts)
- [inventory controller](file://backend/src/controller/inventory/inventory.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [PRD.md](file://.agents/PRD.md)
- [rsv-backend.agent.md](file://.github/agents/rsv-backend.agent.md)
- [inventory balance migration](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
- [stock adjustment approval migration](file://backend/prisma/migrations/20261029150000_stock_adjustment_approval/migration.sql)
- [ERP QC inventory shipment migration](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [HP canonical and FG traceability migration](file://backend/prisma/migrations/20261109120000_hp_canonical_and_fg_traceability/migration.sql)
- [daily production model](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts)
- [e2e HP finish good script](file://backend/scripts/e2e-hp-finishgood.ts)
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
This document explains the inventory management system with a focus on its append-only ledger design, location-based stock balances, warehouse operations, stock adjustments with approvals, audit trails, and integration with production workflows. The system treats `InventoryMovement` as the single source of truth for inventory changes. Stock balances are maintained per item or individual barang, batch, WIP lot, and inventory location. All stock changes go through centralized model functions so that idempotency, negative-balance prevention, transfer grouping, and synchronization between physical and system inventory remain consistent.

The target behavior is defined by the product requirements: only one ledger exists, balances must match aggregated movements, all stock changes must pass through the central service, movement and balance updates happen atomically, locking prevents race conditions, negative stock at the same truth source is rejected, adjustments require reasons and supervisor approval, transfers create paired movements, and production posting/output must be atomic and idempotent.

**Section sources**
- [PRD.md:174-199](file://.agents/PRD.md#L174-L199)
- [rsv-backend.agent.md:17-25](file://.github/agents/rsv-backend.agent.md#L17-L25)

## Project Structure
The inventory subsystem spans three main layers:

- Controller layer: validates HTTP input, enforces permissions, maps request parameters to domain inputs, and returns serialized responses.
- Model layer: implements business rules, append-only ledger posting, balance updates, adjustment workflow, reversals, and reporting helpers.
- Database schema: defines master data (`Item`, `Barang`, `Gudang`, `Divisi`), locations (`InventoryLocation`), ledger (`InventoryMovement`), balances (`StockBalance`), adjustments (`StockAdjustment`), and related production/QC/shipment tables.

```mermaid
graph TB
Client["Client Application"]
Routes["Express Routes"]
Controller["Inventory Controller"]
Model["Inventory Model"]
Prisma["Prisma Client"]
DB["MySQL Database"]
Client --> Routes
Routes --> Controller
Controller --> Model
Model --> Prisma
Prisma --> DB
```

**Diagram sources**
- [inventory controller:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory.ts:1091-1534](file://backend/src/model/inventory/inventory.ts#L1091-L1534)
- [schema.prisma:1446-1524](file://backend/prisma/schema.prisma#L1446-L1524)

**Section sources**
- [inventory controller:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory.ts:1-1534](file://backend/src/model/inventory/inventory.ts#L1-L1534)
- [schema.prisma:1446-1524](file://backend/prisma/schema.prisma#L1446-L1524)

## Core Components
- Append-only ledger: `InventoryMovement` records every stock change without edit or delete. Corrections use reversal or approved adjustments.
- Location-based balances: `StockBalance` stores quantity per combination of item/barang, batch, WIP lot, and active inventory location.
- Inventory locations: `InventoryLocation` represents warehouses and divisions; locations can be mapped from `Gudang` and `Divisi`.
- Adjustments: `StockAdjustment` captures system vs physical quantities, reason, requester, approver/reviewer, status, and the resulting movement.
- Production integration: daily production records consume materials and post outputs through the same ledger.
- Finished goods receipt: finished goods are posted separately from QC decisions into an inventory location.

Key responsibilities:
- Validate movement inputs and enforce decimal precision.
- Prevent negative balances at the affected location/batch/lot.
- Ensure idempotency via unique keys.
- Group paired transfer movements.
- Synchronize legacy `Item.stok` only for one-way movements.

**Section sources**
- [schema.prisma:1446-1524](file://backend/prisma/schema.prisma#L1446-L1524)
- [inventory.ts:1061-1534](file://backend/src/model/inventory/inventory.ts#L1061-L1534)
- [PRD.md:174-199](file://.agents/PRD.md#L174-L199)

## Architecture Overview
The inventory architecture centers on a transactional ledger model. Controllers expose endpoints for locations, balances, movements, adjustments, and reversals. The model performs validation, locking, idempotency checks, balance updates, and audit linking.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Inventory Controller"
participant Model as "Inventory Model"
participant DB as "Database"
Client->>Controller : POST /api/inventory/movements
Controller->>Controller : Validate input and permissions
Controller->>Model : postInventoryMovement(...)
Model->>DB : Check idempotency key
Model->>DB : Lock locations and balances
Model->>DB : Create InventoryMovement
Model->>DB : Update StockBalance rows
Model-->>Controller : Movement result
Controller-->>Client : 201 Movement JSON
```

**Diagram sources**
- [inventory controller:233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)
- [inventory.ts:1091-1124](file://backend/src/model/inventory/inventory.ts#L1091-L1124)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

## Detailed Component Analysis

### Append-Only Ledger Design
The ledger is append-only. Every stock event creates a new row in `InventoryMovement`. There is no endpoint to update or delete historical movements. Corrections are expressed as:
- Reversal: a new movement that swaps source and destination and links back to the original movement.
- Adjustment: a supervised process that posts an `ADJUSTMENT` movement after approval.

Important behaviors:
- Idempotency: duplicate submissions with the same `idempotencyKey` return the existing movement if the payload matches.
- Validation: exactly one of `itemId` or `barangId` is required; quantity must be positive with up to six decimal places; locations must exist and be active; opening movements must credit one location; transfers must involve two different locations.
- Balance consistency: when a source location is debited, the current balance must cover the requested quantity.
- One-way projection: `Item.stok` is updated only for one-way movements (opening or consumption); transfers do not change total item stock.

```mermaid
flowchart TD
Start(["Post Movement"]) --> Validate["Validate itemId/barangId, quantity, locations, type"]
Validate --> Idempotent{"Idempotency Key Exists?"}
Idempotent --> |Yes| Compare["Compare prior movement fields"]
Compare --> |Same| ReturnPrior["Return Existing Movement"]
Compare --> |Different| Conflict["Throw IDEMPOTENCY_CONFLICT"]
Idempotent --> |No| Lock["Lock Locations and Balances"]
Lock --> SourceCheck{"Source Location Has Enough Stock?"}
SourceCheck --> |No| Insufficient["Throw INSUFFICIENT_STOCK"]
SourceCheck --> |Yes| CreateLedger["Create InventoryMovement"]
CreateLedger --> UpdateBalances["Update StockBalance Rows"]
UpdateBalances --> SyncItem{"One-Way Movement?"}
SyncItem --> |Yes| SyncStok["Sync Item.stok"]
SyncItem --> |No| SkipStok["Skip Total Item Stock Change"]
SyncStok --> End(["Return Movement"])
SkipStok --> End
```

**Diagram sources**
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)
- [inventory.ts:1111-1124](file://backend/src/model/inventory/inventory.ts#L1111-L1124)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

**Section sources**
- [inventory.ts:1091-1534](file://backend/src/model/inventory/inventory.ts#L1091-L1534)

### Stock Balance Calculations
Stock balances are stored in `StockBalance` with a composite key derived from:
- Item or barang identity
- Batch identity
- WIP lot identity
- Inventory location identity

Balances are updated atomically with ledger entries. Aggregation queries support:
- Per-location balance
- Warehouse-wide totals
- Item totals across active locations
- Incoming/outgoing summaries over date ranges

Legacy migration created opening movements for raw material items and mapped default inventory locations where needed.

```mermaid
erDiagram
INVENTORY_MOVEMENT {
bigint id PK
int itemId
int barangId
int batchId
int pemakaianMaterialItemId
int fromLocationId
int toLocationId
enum type
decimal quantity
string idempotencyKey UK
string sourceType
string sourceId
text reason
int userId
datetime occurredAt
bigint reversalOfId
string groupUuid
}
STOCK_BALANCE {
bigint id PK
string balanceKey UK
int itemId
int barangId
int batchId
int pemakaianMaterialItemId
int locationId
decimal quantity
datetime updatedAt
}
INVENTORY_LOCATION {
int id PK
string code
string name
enum type
int gudangId
int divisiId
boolean isActive
}
ITEM {
int id PK
string kode
string nama
string unit
decimal stok
}
BARANG {
int id PK
string kodeBarang
int batchId
}
PRODUCTION_BATCH {
int id PK
int nomorBatch
}
PEMAKAIAN_MATERIAL_ITEM {
int id PK
int itemId
}
INVENTORY_MOVEMENT }o--|| INVENTORY_LOCATION : "fromLocationId"
INVENTORY_MOVEMENT }o--|| INVENTORY_LOCATION : "toLocationId"
STOCK_BALANCE }o--|| INVENTORY_LOCATION : "locationId"
STOCK_BALANCE }o--o| ITEM : "itemId"
STOCK_BALANCE }o--o| BARANG : "barangId"
STOCK_BALANCE }o--o| PRODUCTION_BATCH : "batchId"
STOCK_BALANCE }o--o| PEMAKAIAN_MATERIAL_ITEM : "pemakaianMaterialItemId"
```

**Diagram sources**
- [schema.prisma:1446-1482](file://backend/prisma/schema.prisma#L1446-L1482)
- [schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)
- [inventory.ts:1385-1398](file://backend/src/model/inventory/inventory.ts#L1385-L1398)

**Section sources**
- [inventory.ts:309-364](file://backend/src/model/inventory/inventory.ts#L309-L364)
- [inventory.ts:619-759](file://backend/src/model/inventory/inventory.ts#L619-L759)
- [inventory balance migration:8-24](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L8-L24)
- [inventory balance migration:118-143](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L118-L143)

### Location-Based Inventory Tracking
Locations represent both warehouses and production divisions:
- Warehouse locations map to `Gudang`.
- Division locations map to `Divisi`.
- Legacy stock was migrated into the new ledger, including opening movements for raw material items.
- Default inventory locations can be assigned to items, with safeguards against moving items with non-zero balances away from their current location.

Reporting supports:
- Listing active locations filtered by division or warehouse.
- Getting balances per warehouse.
- Summarizing incoming and outgoing movements by item within a date range.

**Section sources**
- [inventory.ts:32-122](file://backend/src/model/inventory/inventory.ts#L32-L122)
- [inventory.ts:124-241](file://backend/src/model/inventory/inventory.ts#L124-L241)
- [inventory.ts:674-759](file://backend/src/model/inventory/inventory.ts#L674-L759)
- [inventory balance migration:103-143](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L103-L143)

### Warehouse Operations

#### Item Receipts and Opening Balances
Opening balances are recorded as `OPENING` movements into a target location. Legacy raw material balances were imported idempotently using a dedicated migration. Manual opening movements can also be posted through the inventory movement endpoint when appropriate.

**Section sources**
- [inventory.ts:221-233](file://backend/src/model/inventory/inventory.ts#L221-L233)
- [inventory balance migration:125-143](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L125-L143)

#### Transfers
Transfers move stock between locations without changing total item stock. The implementation:
- Validates that both locations are active and valid.
- Checks available balances before posting.
- Creates paired source and destination movements.
- Groups paired movements with a deterministic UUID.
- Supports FIFO-style allocation across multiple balance rows.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Inventory Controller"
participant Model as "Inventory Model"
participant DB as "Database"
Client->>Controller : Transfer request
Controller->>Model : transferItemBetweenWarehouses(...)
Model->>DB : Lock item and locations
Model->>DB : Read available balances
Model->>DB : Post source movement
Model->>DB : Post destination movement
Model-->>Controller : Repeated or successful transfer
Controller-->>Client : Transfer result
```

**Diagram sources**
- [inventory.ts:366-497](file://backend/src/model/inventory/inventory.ts#L366-L497)
- [inventory.ts:1400-1413](file://backend/src/model/inventory/inventory.ts#L1400-L1413)

**Section sources**
- [inventory.ts:321-497](file://backend/src/model/inventory/inventory.ts#L321-L497)

#### Adjustments
Adjustments allow correcting differences between system and physical inventory. The workflow:
1. Requester submits a `StockAdjustment` with system quantity, physical quantity, reason, and scope.
2. Supervisor approves or rejects the adjustment.
3. Approved adjustments post an `ADJUSTMENT` movement and link it to the adjustment record.
4. Rejected adjustments remain auditable with reviewer notes.

Self-approval is blocked unless the reviewer is explicitly marked as admin. Stale adjustments are rejected if the underlying balance has changed since the snapshot.

```mermaid
stateDiagram-v2
[*] --> PENDING
PENDING --> APPROVED : "Supervisor approves"
PENDING --> REJECTED : "Supervisor rejects"
APPROVED --> [*]
REJECTED --> [*]
```

**Diagram sources**
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [stock adjustment approval migration:1-31](file://backend/prisma/migrations/20261029150000_stock_adjustment_approval/migration.sql#L1-L31)

**Section sources**
- [inventory.ts:803-1055](file://backend/src/model/inventory/inventory.ts#L803-L1055)
- [inventory controller:304-431](file://backend/src/controller/inventory/inventory.ts#L304-L431)
- [stock adjustment approval migration:1-31](file://backend/prisma/migrations/20261029150000_stock_adjustment_approval/migration.sql#L1-L31)

#### Stocktaking Processes
WIP stocktaking uses sessions and lines to capture physical counts. Discrepancies are recorded with reasons and should flow through approved adjustments rather than direct ledger edits. The system explicitly forbids silent negative balances and requires audit trails for all corrections.

**Section sources**
- [schema.prisma:1526-1558](file://backend/prisma/schema.prisma#L1526-L1558)
- [rsv-backend.agent.md:17-25](file://.github/agents/rsv-backend.agent.md#L17-L25)

### Approval Workflows for Inventory Adjustments
The approval workflow enforces:
- Scope checks based on division or warehouse role.
- Non-self-approval unless admin.
- Stale-balance detection.
- Audit linkage between adjustment and resulting movement.
- Distinct statuses: `PENDING`, `APPROVED`, `REJECTED`.

Permissions include `INVENTORY_ADJUST_APPROVE`, granted to the supervisor role by migration.

**Section sources**
- [inventory.ts:890-1055](file://backend/src/model/inventory/inventory.ts#L890-L1055)
- [inventory controller:390-431](file://backend/src/controller/inventory/inventory.ts#L390-L431)
- [stock adjustment approval migration:13-31](file://backend/prisma/migrations/20261029150000_stock_adjustment_approval/migration.sql#L13-L31)

### Audit Trail for Inventory Changes
Every movement includes:
- Type: `OPENING`, `PRODUCTION`, `TRANSFER`, `QC`, `REPAIR`, `SHIPMENT`, `RETURN`, `ADJUSTMENT`, `REVERSAL`.
- Source type and source ID for traceability.
- User who caused the change.
- Occurred timestamp.
- Optional reversal link.
- Optional group UUID for paired transfers.

Reversals cannot bypass production transactions or adjustment-linked movements; they must follow the intended correction path.

**Section sources**
- [schema.prisma:1446-1459](file://backend/prisma/schema.prisma#L1446-L1459)
- [inventory.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)

### Integration Between Inventory and Production

#### Automatic Material Consumption
Daily production records define input, output, and consumption lines. The production model posts inventory movements for:
- Input items consumed from a division location.
- Output items credited to a division location.
- Non-variant, non-SM output items treated as regular item stock movements.

Consumption uses FIFO allocation across available balances and ensures sufficient stock before posting.

**Section sources**
- [daily production model:1000-1039](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1000-L1039)
- [inventory.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)

#### Finished Goods Receipt Posting
Finished goods receipts are separate from QC decisions. A receipt links approved inspection lines to individual barang records and posts finished goods into an inventory location. This keeps QC outcomes and physical receipt events distinct while maintaining full traceability.

**Section sources**
- [ERP QC inventory shipment migration:163-191](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L163-L191)
- [schema.prisma:1696-1727](file://backend/prisma/schema.prisma#L1696-L1727)
- [HP canonical and FG traceability migration:25-54](file://backend/prisma/migrations/20261109120000_hp_canonical_and_fg_traceability/migration.sql#L25-L54)

### Concrete Examples

#### Example 1: Manual Opening Movement
A manual opening movement credits a single location for an item. The controller derives the movement type as `OPENING` when only `toLocationId` is provided. The model validates that opening movements have exactly one destination location and then posts the ledger entry and balance update.

Expected outcome:
- One `OPENING` movement.
- Positive balance at the target location.
- No source location debit.

**Section sources**
- [inventory controller:233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)
- [inventory.ts:1513-1518](file://backend/src/model/inventory/inventory.ts#L1513-L1518)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

#### Example 2: Warehouse Transfer
A client requests a transfer of a positive quantity from one warehouse location to another. The controller requires `INVENTORY_MOVE` permission. The model locks both locations, reads available balances, and posts paired `TRANSFER` movements. If the same idempotency key is repeated with identical details, the prior movement is returned.

Expected outcome:
- Source balance decreases.
- Destination balance increases.
- Total item stock remains unchanged.
- Paired movements share a deterministic group UUID.

**Section sources**
- [inventory controller:233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)
- [inventory.ts:366-497](file://backend/src/model/inventory/inventory.ts#L366-L497)
- [inventory.ts:1400-1413](file://backend/src/model/inventory/inventory.ts#L1400-L1413)

#### Example 3: Stock Adjustment Approval
An operator measures physical stock and submits an adjustment request. The system computes the difference from the current system balance. A supervisor reviews the request and approves it. The model posts an `ADJUSTMENT` movement and links it to the adjustment.

Expected outcome:
- Adjustment status becomes `APPROVED`.
- A new movement reflects the signed difference.
- The adjustment record contains the movement ID and reviewer information.

**Section sources**
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [inventory controller:334-408](file://backend/src/controller/inventory/inventory.ts#L334-L408)

#### Example 4: Daily Production Consumption and Output
A daily production record consumes an input item and produces an output item. The production model posts consumption and output movements under the same production header. An end-to-end test asserts that two movements are created and that the output lot balance is consistent.

Expected outcome:
- One consumption movement.
- One output movement.
- Output lot tracking remains consistent.

**Section sources**
- [daily production model:1000-1039](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1000-L1039)
- [e2e HP finish good script:28-64](file://backend/scripts/e2e-hp-finishgood.ts#L28-L64)

## Dependency Analysis
The inventory model depends on several domain areas:

- Master data: `Item`, `Barang`, `ProductionBatch`, `Gudang`, `Divisi`.
- Locations: `InventoryLocation`.
- Ledger and balances: `InventoryMovement`, `StockBalance`.
- Adjustments: `StockAdjustment`.
- Production: `HasilProduksiHarian`, `ProduksiHarian`, `PemakaianMaterialItem`.
- Quality and shipments: `QualityInspectionLine`, `FinishedGoodsReceipt`, `CustomerShipment`.

```mermaid
graph LR
Item["Item"]
Barang["Barang"]
Batch["ProductionBatch"]
Location["InventoryLocation"]
Movement["InventoryMovement"]
Balance["StockBalance"]
Adjustment["StockAdjustment"]
HP["HasilProduksiHarian"]
Lot["PemakaianMaterialItem"]
FG["FinishedGoodsReceipt"]
Item --> Movement
Barang --> Movement
Batch --> Movement
Location --> Movement
Movement --> Balance
Adjustment --> Movement
HP --> Movement
Lot --> Movement
FG --> Movement
```

**Diagram sources**
- [schema.prisma:1446-1524](file://backend/prisma/schema.prisma#L1446-L1524)
- [schema.prisma:1696-1727](file://backend/prisma/schema.prisma#L1696-L1727)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

**Section sources**
- [schema.prisma:1446-1524](file://backend/prisma/schema.prisma#L1446-L1524)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

## Performance Considerations
- Use indexed columns for frequent filters: item/barang IDs, location IDs, occurrence timestamps, source types, and group UUIDs.
- Prefer aggregation queries over reading full ledgers for balance calculations.
- Limit pagination for movement and adjustment lists to avoid large scans.
- Keep idempotency keys stable and scoped to the operation to prevent accidental reuse.
- Avoid bypassing the central model; direct writes can break balance consistency and audit integrity.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and their meanings:
- `INVALID_MOVEMENT`: Invalid input, mismatched batch, invalid location, or incorrect movement type.
- `LOCATION_NOT_FOUND`: Location missing or inactive.
- `ITEM_NOT_FOUND`: Item or barang reference missing.
- `LOT_NOT_FOUND`: WIP lot reference missing or mismatched.
- `INSUFFICIENT_STOCK`: Source balance insufficient for consumption or transfer.
- `IDEMPOTENCY_CONFLICT`: Duplicate key used for a different movement.
- `MOVEMENT_NOT_FOUND`: Reversal target missing.
- `ALREADY_REVERSED`: Original movement already reversed.
- `MOVEMENT_HAS_DEPENDENCY`: Cannot reverse production-linked or adjustment-linked movements directly.
- `SCOPE_DENIED`: Adjustment or reversal outside allowed division scope.
- `ADJUSTMENT_NOT_FOUND`: Adjustment record missing.
- `ADJUSTMENT_ALREADY_REVIEWED`: Adjustment already approved or rejected.
- `ADJUSTMENT_SELF_APPROVAL`: Requester attempted self-approval.
- `STALE_ADJUSTMENT`: Underlying balance changed since adjustment snapshot.
- `NO_DIFFERENCE`: Physical quantity equals system quantity; no adjustment needed.

Recommended steps:
- Verify item/barang and location IDs.
- Confirm the movement type matches the intent.
- Check available balances before consumption or transfer.
- Review idempotency keys for duplicates.
- For production-related issues, reverse through the originating production workflow rather than reversing the movement directly.
- For adjustment issues, re-request after confirming the latest system balance.

**Section sources**
- [inventory.ts:5-28](file://backend/src/model/inventory/inventory.ts#L5-L28)
- [inventory.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)
- [inventory.ts:803-1055](file://backend/src/model/inventory/inventory.ts#L803-L1055)
- [inventory controller:57-79](file://backend/src/controller/inventory/inventory.ts#L57-L79)

## Conclusion
The inventory management system enforces a strict append-only ledger with location-based balances, controlled adjustments, and strong auditability. All stock changes flow through centralized model functions that validate inputs, lock resources, prevent negative balances, and synchronize balances atomically. Warehouse operations, production consumption, finished goods receipts, and stock adjustments are integrated consistently, ensuring real-time visibility across locations while preserving historical correctness. When extending the system, always use the inventory model’s posting functions and preserve the invariant that the ledger is the single source of truth.

[No sources needed since this section summarizes without analyzing specific files]