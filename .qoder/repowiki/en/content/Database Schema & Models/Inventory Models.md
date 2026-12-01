# Inventory Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [inventory.ts](file://backend/src/model/inventory/inventory.ts)
- [stokItem.ts](file://backend/src/model/stokItem/stokItem.ts)
- [stokOpname.ts](file://backend/src/model/stokOpname/stokOpname.ts)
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
This document explains the inventory data model used by the system, focusing on:
- The append-only `InventoryMovement` ledger for audit trails of all stock changes.
- The current inventory snapshot model `StockBalance`, derived from movements.
- The legacy division-level stock tracking model `StokItemMutasi`.
- The stocktaking models `StokOpnameSesi` and `StokOpnameBaris`.
- The approval workflow model `StockAdjustment` for inventory corrections.

The design separates immutable movement history from mutable balance snapshots, while keeping a frozen legacy ledger for historical compatibility.

## Project Structure
The inventory domain is implemented primarily in backend model files and defined in the Prisma schema:
- Data model definitions are in the Prisma schema.
- Movement posting, balance updates, transfers, consumption, adjustments, and stocktaking logic live in TypeScript model modules.
- Legacy item-level stock operations remain in the stokItem module but are marked deprecated for new postings.

```mermaid
graph TB
Schema["Prisma Schema<br/>Models"]
InventoryModel["Inventory Model<br/>Movements, Balances, Adjustments"]
StokItemModel["Legacy Stock Model<br/>StokItemMutasi"]
OpnameModel["Stocktaking Model<br/>Sessions and Lines"]
Schema --> InventoryModel
Schema --> StokItemModel
Schema --> OpnameModel
InventoryModel --> OpnameModel
InventoryModel --> StokItemModel
```

**Diagram sources**
- [schema.prisma:1275-1520](file://backend/prisma/schema.prisma#L1275-L1520)
- [inventory.ts:1091-1383](file://backend/src/model/inventory/inventory.ts#L1091-L1383)
- [stokItem.ts:117-137](file://backend/src/model/stokItem/stokItem.ts#L117-L137)
- [stokOpname.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

**Section sources**
- [schema.prisma:1275-1520](file://backend/prisma/schema.prisma#L1275-L1520)
- [inventory.ts:1091-1383](file://backend/src/model/inventory/inventory.ts#L1091-L1383)
- [stokItem.ts:117-137](file://backend/src/model/stokItem/stokItem.ts#L117-L137)
- [stokOpname.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

## Core Components
The inventory system centers on four core concepts:

| Concept | Purpose | Key Behavior |
|---|---|---|
| `InventoryMovement` | Append-only audit trail of every stock change | Immutable rows; idempotent posting; supports reversals and grouping |
| `StockBalance` | Current physical inventory per location, batch, and lot | Mutable snapshot updated by movements |
| `StokItemMutasi` | Legacy item-level stock mutation ledger | Frozen for new operational postings; kept for compatibility |
| `StokOpnameSesi` / `StokOpnameBaris` | Stocktaking sessions and counted lines | Records system vs physical quantities and posts adjustments when needed |
| `StockAdjustment` | Approval workflow for inventory corrections | Captures snapshot, enforces review rules, and posts an approved adjustment movement |

**Section sources**
- [schema.prisma:1409-1520](file://backend/prisma/schema.prisma#L1409-L1520)
- [inventory.ts:1061-1089](file://backend/src/model/inventory/inventory.ts#L1061-L1089)
- [stokItem.ts:43-55](file://backend/src/model/stokItem/stokItem.ts#L43-L55)
- [stokOpname.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

## Architecture Overview
The inventory architecture uses two complementary ledgers:

1. **Append-only movement ledger**: Every stock event creates one or more `InventoryMovement` rows. Reversals are explicit new rows rather than edits.
2. **Mutable balance ledger**: `StockBalance` holds current quantities per item/barang, batch, lot, and location. It is updated atomically with each movement.
3. **Legacy ledger**: `StokItemMutasi` remains available for historical reports but is not the source of truth for current balances.
4. **Stocktaking integration**: Physical counts compare against `StockBalance`; differences post `ADJUSTMENT` movements to the same ledger.
5. **Approval workflow**: `StockAdjustment` captures requested corrections, validates scope and staleness, and only posts a movement after approval.

```mermaid
graph TB
subgraph "Ledger Layer"
Movement["InventoryMovement<br/>Append-only audit trail"]
Balance["StockBalance<br/>Current location-level quantity"]
end
subgraph "Legacy Layer"
Legacy["StokItemMutasi<br/>Frozen item-level mutations"]
end
subgraph "Stocktaking"
Session["StokOpnameSesi"]
Line["StokOpnameBaris"]
end
subgraph "Adjustment Workflow"
Adjustment["StockAdjustment<br/>PENDING → APPROVED / REJECTED"]
end
Operation["Operational Processes<br/>Production, Transfer, Consumption"]
PhysicalCount["Physical Counting"]
Reviewer["Reviewer"]
Operation --> Movement
Movement --> Balance
Legacy --> Balance
PhysicalCount --> Session
Session --> Line
Line --> Movement
PhysicalCount --> Adjustment
Reviewer --> Adjustment
Adjustment --> Movement
```

**Diagram sources**
- [schema.prisma:1409-1520](file://backend/prisma/schema.prisma#L1409-L1520)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)
- [stokOpname.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

## Detailed Component Analysis

### InventoryMovement
`InventoryMovement` is the canonical audit record for stock changes. Each row records:
- What changed: item or barang, optional batch, optional WIP lot.
- Where it changed: source and destination locations.
- Why it changed: type, reason, source type, source identifier.
- Who and when: user and occurrence timestamp.
- How it relates: reversal link and group UUID for multi-leg transfers.

Key properties:
- Unique idempotency key prevents duplicate postings.
- Reversal links preserve original movement identity.
- Group UUID groups related legs of a transfer or reversal.
- Indexed fields support queries by item, barang, batch, location, production context, and source reference.

```mermaid
classDiagram
class InventoryMovement {
+BigInt id
+Int? itemId
+Int? barangId
+Int? batchId
+Int? fromLocationId
+Int? toLocationId
+Int? pemakaianMaterialItemId
+Int? hasilProduksiHarianId
+Int? hasilProduksiHarianItemId
+Int? produksiHarianId
+InventoryMovementType type
+Decimal quantity
+String idempotencyKey
+String sourceType
+String sourceId
+String? reason
+Int? userId
+DateTime occurredAt
+BigInt? reversalOfId
+String? groupUuid
}
class Item
class Barang
class ProductionBatch
class PemakaianMaterialItem
class HasilProduksiHarian
class HasilProduksiHarianItem
class ProduksiHarian
class User
class InventoryLocation
InventoryMovement --> Item : "optional"
InventoryMovement --> Barang : "optional"
InventoryMovement --> ProductionBatch : "optional"
InventoryMovement --> PemakaianMaterialItem : "optional"
InventoryMovement --> HasilProduksiHarian : "optional"
InventoryMovement --> HasilProduksiHarianItem : "optional"
InventoryMovement --> ProduksiHarian : "optional"
InventoryMovement --> User : "created by"
InventoryMovement --> InventoryLocation : "from and to"
InventoryMovement --> InventoryMovement : "reversalOf"
```

**Diagram sources**
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

**Section sources**
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [inventory.ts:1091-1124](file://backend/src/model/inventory/inventory.ts#L1091-L1124)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

### StockBalance
`StockBalance` is the current inventory snapshot. A row represents the net quantity for a specific combination of:
- Item or barang
- Batch
- WIP lot
- Location

It is updated by movement posting logic:
- Debit destination location.
- Credit source location.
- Ensure balance rows exist before updating.
- Keep non-zero balances visible as distinct rows.

```mermaid
classDiagram
class StockBalance {
+BigInt id
+String balanceKey
+Int? itemId
+Int? barangId
+Int? batchId
+Int? pemakaianMaterialItemId
+Int locationId
+Decimal quantity
+DateTime updatedAt
}
class Item
class Barang
class ProductionBatch
class PemakaianMaterialItem
class InventoryLocation
StockBalance --> Item : "optional"
StockBalance --> Barang : "optional"
StockBalance --> ProductionBatch : "optional"
StockBalance --> PemakaianMaterialItem : "optional"
StockBalance --> InventoryLocation : "location"
```

**Diagram sources**
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)

**Section sources**
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [inventory.ts:1288-1368](file://backend/src/model/inventory/inventory.ts#L1288-L1368)

### StokItemMutasi
`StokItemMutasi` is the legacy item-level mutation ledger. Its comment states that the balance equals the sum of incoming minus outgoing entries, and corrections are done through reversal rows rather than edits. The implementation marks this ledger as frozen for new operational postings and directs callers to use the location-based movement ledger.

Key responsibilities:
- Historical reporting of item-level stock changes.
- Compatibility with older modules.
- Not the authoritative source for current operational balances.

```mermaid
flowchart TD
Start["Legacy Mutation Entry"] --> Record["Record MASUK or KELUAR"]
Record --> Correction{"Correction Needed?"}
Correction --> |Yes| Reversal["Create Reversal Row"]
Correction --> |No| End["Keep Original Row"]
Reversal --> End
```

**Diagram sources**
- [schema.prisma:828-853](file://backend/prisma/schema.prisma#L828-L853)
- [stokItem.ts:117-137](file://backend/src/model/stokItem/stokItem.ts#L117-L137)

**Section sources**
- [schema.prisma:828-853](file://backend/prisma/schema.prisma#L828-L853)
- [stokItem.ts:17-55](file://backend/src/model/stokItem/stokItem.ts#L17-L55)
- [stokItem.ts:117-137](file://backend/src/model/stokItem/stokItem.ts#L117-L137)

### StokOpnameSesi and StokOpnameBaris
Stocktaking is modeled as a session containing multiple counted lines. For each line:
- System quantity is read from `StockBalance`.
- Physical quantity is recorded.
- Difference is stored.
- If difference is nonzero, an `ADJUSTMENT` movement is posted to the item’s default inventory location.

```mermaid
sequenceDiagram
participant Clerk as "Clerk"
participant Session as "StokOpnameSesi"
participant Line as "StokOpnameBaris"
participant Ledger as "StockBalance"
participant Movement as "InventoryMovement"
Clerk->>Session : Create stocktaking session
Session->>Line : Add counted items
Line->>Ledger : Read system quantity
Line->>Line : Compute difference
alt Difference is nonzero
Line->>Movement : Post ADJUSTMENT movement
Movement->>Ledger : Update StockBalance
else Difference is zero
Line->>Line : Keep line without adjustment
end
```

**Diagram sources**
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)
- [stokOpname.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

**Section sources**
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)
- [stokOpname.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

### StockAdjustment
`StockAdjustment` provides an approval workflow for correcting inventory discrepancies outside automatic stocktaking. It captures:
- Item, location, and optional batch.
- System quantity at request time.
- Physical quantity provided by the requester.
- Calculated difference.
- Snapshot movement identifier for traceability.
- Requester, approver, reviewer, status, notes, and linked movement after approval.

Workflow rules include:
- Validation of inputs and nonzero difference.
- Scope checks for division boundaries.
- Prevention of self-approval unless explicitly allowed.
- Staleness check ensuring system quantity has not changed since the request.
- Posting an `ADJUSTMENT` movement only after approval.

```mermaid
stateDiagram-v2
[*] --> PENDING
PENDING --> APPROVED : "approve"
PENDING --> REJECTED : "reject"
APPROVED --> [*]
REJECTED --> [*]
```

**Diagram sources**
- [schema.prisma:1484-1520](file://backend/prisma/schema.prisma#L1484-L1520)
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)

**Section sources**
- [schema.prisma:1484-1520](file://backend/prisma/schema.prisma#L1484-L1520)
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)

## Dependency Analysis
The inventory components have clear dependency relationships:

- `InventoryMovement` depends on `Item`, `Barang`, `ProductionBatch`, `PemakaianMaterialItem`, `HasilProduksiHarian`, `HasilProduksiHarianItem`, `ProduksiHarian`, `User`, and `InventoryLocation`.
- `StockBalance` depends on `Item`, `Barang`, `ProductionBatch`, `PemakaianMaterialItem`, and `InventoryLocation`.
- `StokOpnameSesi` and `StokOpnameBaris` depend on `Item` and create `InventoryMovement` rows when differences exist.
- `StockAdjustment` depends on `Item`, `InventoryLocation`, `User`, and optionally `InventoryMovement`.
- Legacy `StokItemMutasi` depends on `Item`, `PermintaanBarangItem`, `StokOpnameBaris`, `HasilProduksiHarianItem`, and `User`.

```mermaid
graph LR
Movement["InventoryMovement"] --> Item["Item"]
Movement --> Barang["Barang"]
Movement --> Batch["ProductionBatch"]
Movement --> Lot["PemakaianMaterialItem"]
Movement --> ProdHdr["HasilProduksiHarian"]
Movement --> ProdItem["HasilProduksiHarianItem"]
Movement --> DailyProd["ProduksiHarian"]
Movement --> User["User"]
Movement --> Location["InventoryLocation"]
Balance["StockBalance"] --> Item
Balance --> Barang
Balance --> Batch
Balance --> Lot
Balance --> Location
Opname["StokOpnameSesi / Baris"] --> Item
Opname --> Movement
Adjustment["StockAdjustment"] --> Item
Adjustment --> Location
Adjustment --> User
Adjustment --> Movement
```

**Diagram sources**
- [schema.prisma:1409-1520](file://backend/prisma/schema.prisma#L1409-L1520)

**Section sources**
- [schema.prisma:1409-1520](file://backend/prisma/schema.prisma#L1409-L1520)

## Performance Considerations
- Use indexed query patterns: item, barang, batch, location, and source references are heavily indexed in `InventoryMovement`.
- Prefer aggregate queries over `StockBalance` for totals instead of scanning full movement histories.
- Avoid reading legacy `StokItemMutasi` for current balances; it is intended for historical analysis.
- Idempotency keys prevent duplicate work and reduce retry storms.
- Division-scoped approvals and location locks help avoid contention during concurrent adjustments.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their meanings:

| Error Code | Meaning | Typical Cause | Resolution |
|---|---|---|---|
| `INVALID_MOVEMENT` | Invalid movement input | Missing or invalid item/barang, bad quantity, invalid locations, wrong opening movement constraints | Validate inputs and ensure exactly one of item or barang is provided |
| `LOCATION_NOT_FOUND` | Location missing or inactive | Wrong location ID or inactive warehouse/division location | Verify active location exists |
| `ITEM_NOT_FOUND` | Item or barang missing | Invalid item/barang ID | Confirm master data exists |
| `LOT_NOT_FOUND` | WIP lot missing | Invalid `pemakaianMaterialItemId` | Check lot belongs to the item |
| `INSUFFICIENT_STOCK` | Not enough balance | Attempted debit exceeds available quantity | Reduce quantity or move stock first |
| `IDEMPOTENCY_CONFLICT` | Duplicate key with different payload | Same idempotency key used for different movement | Generate unique idempotency keys |
| `MOVEMENT_NOT_FOUND` | Movement does not exist | Reversal target missing | Verify movement ID |
| `ALREADY_REVERSED` | Movement already reversed | Duplicate reversal attempt | Use existing reversal |
| `MOVEMENT_HAS_DEPENDENCY` | Movement cannot be reversed directly | Linked to production or adjustment | Reverse through production process or submit new adjustment |
| `SCOPE_DENIED` | Adjustment or reversal outside division scope | Cross-division access | Restrict to authorized division |
| `ADJUSTMENT_NOT_FOUND` | Adjustment missing | Invalid adjustment ID | Verify adjustment exists |
| `ADJUSTMENT_ALREADY_REVIEWED` | Adjustment already reviewed | Approving or rejecting twice | Refresh state and act once |
| `ADJUSTMENT_SELF_APPROVAL` | Self-approval blocked | Requester reviewing own request | Use another reviewer or admin override |
| `STALE_ADJUSTMENT` | System balance changed since request | Concurrent update between request and approval | Reject and resubmit based on latest balance |
| `NO_DIFFERENCE` | No correction needed | Physical equals system quantity | Skip adjustment |
| `STOK_KURANG` | Legacy item stock insufficient | Deprecated operation would make item stock negative | Use location-based movement ledger |

**Section sources**
- [inventory.ts:5-28](file://backend/src/model/inventory/inventory.ts#L5-L28)
- [inventory.ts:803-1055](file://backend/src/model/inventory/inventory.ts#L803-L1055)
- [inventory.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)
- [stokItem.ts:35-41](file://backend/src/model/stokItem/stokItem.ts#L35-L41)

## Conclusion
The inventory model separates immutable audit history from mutable balance snapshots:
- `InventoryMovement` is the single source of truth for what happened.
- `StockBalance` is the current inventory state derived from movements.
- `StokItemMutasi` remains as a frozen legacy ledger for historical compatibility.
- `StokOpnameSesi` and `StokOpnameBaris` integrate physical counting into the same movement ledger.
- `StockAdjustment` adds controlled approval workflows for corrections.

This design supports reliable reconciliation, auditability, and safe concurrency across warehouses, divisions, batches, and WIP lots.

[No sources needed since this section summarizes without analyzing specific files]