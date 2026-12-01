# Inventory Impact Calculation

<cite>
**Referenced Files in This Document**   
- [inventory.ts](file://backend/src/model/inventory/inventory.ts)
- [pemakaianMaterial.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts)
- [pemakaianMaterial.controller.ts](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts)
- [mutasiGudang.ts](file://backend/src/model/mutasiGudang/mutasiGudang.ts)
- [tanggalBisnis.ts](file://backend/src/lib/tanggalBisnis.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [PRD.md](file://.agents/PRD.md)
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
This document explains the inventory impact calculation system triggered by material consumption. When a division consumes materials, the system automatically posts inventory movements that reflect where stock came from and where it is consumed. The design distinguishes between first-time receipt posting into a division location and subsequent usage postings against that same division location. It also documents location-based inventory management across warehouse and division locations, idempotency mechanisms to prevent duplicate ledger entries, source type tracking for auditability, integration with the main inventory ledger, handling of insufficient stock scenarios, real-time balance updates through `StockBalance`, and business date calculations that determine reporting periods.

## Project Structure
The relevant implementation lives in the backend model and controller layers:

- Controller layer parses and validates API requests for material consumption.
- Model layer performs business validation, calculates received versus used quantities, ensures division inventory locations exist, and posts inventory movements.
- Inventory model provides shared movement posting, location mapping, balance queries, and transfer/consume primitives.
- Business date utilities normalize dates to the local business timezone for consistent period boundaries.
- Prisma schema defines the inventory ledger, balances, locations, and related entities.

```mermaid
graph TB
Client["Client App"] --> Controller["Pemakaian Material Controller"]
Controller --> Model["Pemakaian Material Model"]
Model --> InventoryModel["Inventory Model"]
InventoryModel --> Ledger["Inventory Movement Ledger"]
InventoryModel --> Balance["Stock Balance"]
Model --> Location["Division Inventory Location"]
Model --> Dates["Business Date Utilities"]
```

**Diagram sources**
- [pemakaianMaterial.controller.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)
- [tanggalBisnis.ts:17-30](file://backend/src/lib/tanggalBisnis.ts#L17-L30)

**Section sources**
- [pemakaianMaterial.controller.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)
- [tanggalBisnis.ts:17-30](file://backend/src/lib/tanggalBisnis.ts#L17-L30)

## Core Components
- **Material Consumption Controller**: Validates request fields, maps business errors to HTTP responses, and delegates creation/update/delete operations to the model.
- **Material Consumption Model**: Computes `jumlahDiterima` (received) and `jumlahDipakai` (used), enforces approval and ownership rules, creates the consumption record, and posts inventory movements.
- **Inventory Model**: Provides functions to ensure division locations, receive items into divisions, consume stock at locations, transfer stock, query balances, and post ledger movements atomically.
- **Business Date Utility**: Normalizes input dates to the business timezone and computes start-of-business-day values.
- **Prisma Schema**: Defines `InventoryLocation`, `InventoryMovement`, `StockBalance`, `PemakaianMaterial`, `PemakaianMaterialItem`, and related tables.

Key responsibilities:
- First-time receipt posting occurs only when there is no prior consumption record for the same item and division.
- Subsequent manual usage postings are always posted as adjustments out of the division location.
- Stock is debited from a warehouse location and credited to the division location during receipt.
- Consumption reduces stock at the division location using FIFO-like allocation across available balance rows.
- All movements are idempotent via unique keys and source tracking.

**Section sources**
- [pemakaianMaterial.controller.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [pemakaianMaterial.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)
- [tanggalBisnis.ts:17-30](file://backend/src/lib/tanggalBisnis.ts#L17-L30)

## Architecture Overview
The end-to-end flow for material consumption is:

1. Client calls the material consumption endpoint.
2. Controller validates inputs and calls the model.
3. Model validates the request, resolves previous division stock, and creates the consumption header and items.
4. For each item:
   - If this is the first time the division receives this item, the system selects a warehouse source location and posts a transfer from warehouse to division.
   - If the item has been used (`jumlahDipakai > 0`), the system posts an adjustment out of the division location.
5. Inventory model writes `InventoryMovement` rows and updates `StockBalance` atomically within a transaction.
6. Controller returns success or maps domain errors to appropriate HTTP status codes.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Pemakaian Material Controller"
participant Model as "Pemakaian Material Model"
participant Inventory as "Inventory Model"
participant DB as "Database"
Client->>Controller : POST /api/pemakaian-material
Controller->>Controller : Validate body and dates
Controller->>Model : createPemakaian(input, userId)
Model->>DB : Begin transaction
Model->>DB : Create PemakaianMaterial + items
Model->>Inventory : ensureDivisionInventoryLocation(divisiId)
alt First receipt for (division, item)
Model->>Inventory : receiveItemToDivision(...)
Inventory->>Inventory : consumeItemAtLocation(fromLocationId)
Inventory->>DB : Post OUT movement
Inventory->>DB : Post IN movement to division
end
alt Manual usage > 0
Model->>Inventory : postInventoryMovementInTransaction(ADJUSTMENT)
Inventory->>DB : Post ADJUSTMENT movement
end
Model->>DB : Commit transaction
Controller-->>Client : 201 Created
```

**Diagram sources**
- [pemakaianMaterial.controller.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)

## Detailed Component Analysis

### Material Consumption Controller
Responsibilities:
- Parse and validate request fields such as `permintaanId`, `divisiId`, `tanggal`, and `items`.
- Map domain errors like insufficient stock or missing location to client-friendly HTTP responses.
- Delegate persistence to the model.

Error handling highlights:
- Insufficient stock and missing location are returned as conflict responses rather than server errors.
- Unique constraint violations are treated as conflicts.

**Section sources**
- [pemakaianMaterial.controller.ts:22-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L22-L118)
- [pemakaianMaterial.controller.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)

### Material Consumption Model
Responsibilities:
- Validate the request against approved purchase requests and division ownership.
- Compute `jumlahDiterima` and `jumlahDipakai` based on the latest recorded remaining quantity per division and item.
- Generate a unique consumption number based on the business day.
- Ensure the division inventory location exists.
- Post inventory movements:
  - First-time receipt: transfer from warehouse to division.
  - Usage: adjustment out of division.
- Protect update/delete operations if ledger entries already exist.

Date handling:
- Uses business day start to compute the effective date and numbering prefix.

Receipt source selection:
- Prefers the item’s default inventory location if it has positive stock; otherwise selects the warehouse location with the highest positive balance.

Insufficient stock handling:
- Throws a domain error when no warehouse stock is available for first-time receipt.

Ledger locking:
- Prevents modification or deletion of consumption records once linked to inventory movements.

```mermaid
flowchart TD
Start(["Create Consumption"]) --> Validate["Validate request<br/>and division ownership"]
Validate --> Compute["Compute jumlahDiterima<br/>and jumlahDipakai"]
Compute --> SaveHeader["Save PemakaianMaterial<br/>and items"]
SaveHeader --> EnsureLoc["Ensure division location exists"]
EnsureLoc --> CheckFirst{"First receipt<br/>for (division,item)?"}
CheckFirst --> |Yes| SelectSource["Select warehouse source location"]
SelectSource --> ReceiptTransfer["Receive to division:<br/>OUT from warehouse<br/>IN to division"]
CheckFirst --> |No| SkipReceipt["Skip receipt posting"]
ReceiptTransfer --> CheckUsage{"Manual usage > 0?"}
SkipReceipt --> CheckUsage
CheckUsage --> |Yes| UsageAdjustment["Post ADJUSTMENT OUT<br/>from division"]
CheckUsage --> |No| End(["Done"])
UsageAdjustment --> End
```

**Diagram sources**
- [pemakaianMaterial.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [pemakaianMaterial.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [pemakaianMaterial.ts:487-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L487-L502)

**Section sources**
- [pemakaianMaterial.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [pemakaianMaterial.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [pemakaianMaterial.ts:487-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L487-L502)

### Inventory Model
Responsibilities:
- Ensure division inventory locations exist and are active.
- Consume stock at a specific location across multiple balance rows.
- Receive items into a division by moving stock from a warehouse location.
- Transfer stock between locations.
- Provide balance queries for warehouse and total inventory.
- Post inventory movements atomically with idempotency protection.

Key functions:
- `ensureDivisionInventoryLocation`: Creates or reuses a division location.
- `consumeItemAtLocation`: Debits stock from a location, splitting across available balance rows.
- `receiveItemToDivision`: Performs outbound debit from source and inbound credit to division.
- `transferItemStock`: Posts a transfer movement.
- `getItemWarehouseBalances`, `getInventoryItemTotals`: Read current balances.

Idempotency:
- Each movement uses a unique `idempotencyKey`.
- Duplicate keys are rejected or matched depending on context.

Source tracking:
- Movements include `sourceType` and `sourceId` to link back to business events such as material consumption.

```mermaid
classDiagram
class InventoryModel {
+ensureDivisionInventoryLocation(tx, divisionId)
+consumeItemAtLocation(tx, input)
+receiveItemToDivision(tx, input)
+transferItemStock(tx, input)
+getItemWarehouseBalances(itemId)
+getInventoryItemTotals(itemIds)
}
class PemakaianMaterialModel {
+createInTx(tx, input, userId)
+validateAndPrepare(tx, input)
+resolveReceiptSourceLocation(tx, itemId, preferredLocationId)
}
class Database {
<<tables>>
InventoryLocation
InventoryMovement
StockBalance
PemakaianMaterial
PemakaianMaterialItem
}
InventoryModel --> Database : "writes movements and balances"
PemakaianMaterialModel --> InventoryModel : "delegates receipt and usage"
```

**Diagram sources**
- [inventory.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)
- [pemakaianMaterial.ts:217-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L217-L341)

**Section sources**
- [inventory.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)

### Data Models and Ledger Integration
Important entities:
- `InventoryLocation`: Represents warehouse and division storage points.
- `InventoryMovement`: Append-only ledger of inventory changes with type, quantity, locations, idempotency key, source type, source ID, user, timestamp, and optional reversal linkage.
- `StockBalance`: Real-time aggregated balance per item/batch/location combination updated alongside movements.
- `PemakaianMaterial` and `PemakaianMaterialItem`: Capture consumption headers and line-level received/used/remaining quantities.
- `ProduksiHarian` and `HasilProduksiHarian`: Production-related entities that also integrate with inventory movements.

Relationships:
- Consumption records can be linked to inventory movements through `pemakaianMaterialItemId`.
- Production outputs and consumptions link to inventory movements via `hasilProduksiHarianId` or `produksiHarianId`.

Legacy migration note:
- Legacy stock balances were migrated idempotently into the new inventory ledger for raw materials, preserving history while establishing correct opening balances.

**Section sources**
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1275-1290](file://backend/prisma/schema.prisma#L1275-L1290)
- [schema.prisma:1381-1400](file://backend/prisma/schema.prisma#L1381-L1400)
- [PRD.md:174-186](file://.agents/PRD.md#L174-L186)

## Dependency Analysis
Component relationships:

- Controller depends on model for business logic and error mapping.
- Model depends on inventory model for ledger posting and location management.
- Inventory model depends on database transactions and Prisma-generated clients.
- Business date utility is used to normalize consumption dates.

External integrations:
- Warehouse movement history (`RiwayatMutasiGudang`) is separate from inventory ledger but shares similar concepts of location transfers.
- Production daily output integrates with inventory movements for production consumption and output posting.

```mermaid
graph LR
Controller["Pemakaian Material Controller"] --> Model["Pemakaian Material Model"]
Model --> Inventory["Inventory Model"]
Model --> Dates["Business Date Utilities"]
Inventory --> DB["Database Tables"]
Model --> DB
```

**Diagram sources**
- [pemakaianMaterial.controller.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)
- [tanggalBisnis.ts:17-30](file://backend/src/lib/tanggalBisnis.ts#L17-L30)

**Section sources**
- [pemakaianMaterial.controller.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)
- [tanggalBisnis.ts:17-30](file://backend/src/lib/tanggalBisnis.ts#L17-L30)

## Performance Considerations
- Transactions: Creation and ledger posting occur within a single database transaction to ensure consistency.
- Batched balance reads: Consumption splits across existing balance rows to avoid large single-row updates.
- Idempotency keys: Prevent duplicate ledger entries without requiring expensive reconciliation at write time.
- Source location selection: Chooses the most stocked warehouse location to minimize fragmentation.
- Queries: Balance and movement queries use indexed fields such as `itemId`, `locationId`, and `occurredAt`.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- Insufficient stock at division:
  - Cause: Division balance does not cover requested usage.
  - Resolution: Receive more stock into the division or reduce usage amount.
  - Error code: `INSUFFICIENT_STOCK`.

- Missing division inventory location:
  - Cause: Division location not created or inactive.
  - Resolution: Ensure division location exists and is active.
  - Error code: `LOCATION_NOT_FOUND`.

- Duplicate consumption number:
  - Cause: Concurrent retries producing the same unique key.
  - Resolution: Retry safely; the model handles unique constraint conflicts by re-executing the transaction.

- Attempting to modify or delete consumption after ledger posting:
  - Cause: Ledger entry already exists.
  - Resolution: Use inventory adjustment or reversal instead of direct modification.
  - Error code: `PEMAKAIAN_TERKUNCI`.

- Invalid request data:
  - Cause: Missing or invalid fields such as `permintaanId`, `divisiId`, or `items`.
  - Resolution: Correct request payload according to validation rules.

**Section sources**
- [pemakaianMaterial.controller.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)
- [pemakaianMaterial.ts:487-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L487-L502)

## Conclusion
The inventory impact calculation system ties material consumption directly to the inventory ledger. First-time receipts move stock from a warehouse location into the division location, while subsequent manual usage postings adjust stock out of the division. Location-based management ensures accurate visibility across warehouses and divisions, and idempotency keys plus source type tracking provide robust auditability. Real-time balances are maintained through `StockBalance`, and business date normalization ensures consistent reporting periods. Together, these components deliver reliable, auditable, and scalable inventory accounting for production material consumption.