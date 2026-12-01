# Inventory Ledger & Audit Trail

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [inventory.ts](file://backend/src/model/inventory/inventory.ts)
- [inventory controller](file://backend/src/controller/inventory/inventory.ts)
- [InventoryLedger.tsx](file://frontend/src/pages/admin/InventoryLedger.tsx)
- [migration.sql](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
- [PRD.md](file://.agents/PRD.md)
- [smoke-reports.ts](file://backend/scripts/smoke-reports.ts)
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
This document explains the Inventory Ledger and audit trail system that records every inventory movement as an append-only, timestamped, user-attributed transaction with a source reference. It also documents the running-balance engine that maintains `StockBalance` rows per item or individual product, batch, WIP lot, and location. The system supports filtering historical movements by item, product, location, and movement type, while stock adjustments require approval before affecting balances. Legacy stock is migrated idempotently into the new ledger without altering existing history.

## Project Structure
The inventory subsystem spans database schema definitions, backend business logic, API controllers, and an administrative frontend page:

- Database schema defines the immutable ledger, balance table, locations, and adjustment workflow.
- Backend model implements validation, idempotency, reversal, consumption, transfer, and adjustment flows.
- Controller exposes REST endpoints for listing, posting, reversing, and approving inventory operations.
- Frontend provides the Inventory Ledger UI for browsing balances, movements, approvals, and manual transactions.

```mermaid
graph TB
subgraph "Frontend"
IL["InventoryLedger.tsx"]
end
subgraph "Backend"
Ctl["Controller<br/>inventory.ts"]
Model["Model<br/>inventory.ts"]
end
subgraph "Database"
IM["InventoryMovement"]
SB["StockBalance"]
SL["StockAdjustment"]
LOC["InventoryLocation"]
ITM["Item / Barang"]
end
IL --> Ctl
Ctl --> Model
Model --> IM
Model --> SB
Model --> SL
Model --> LOC
Model --> ITM
```

**Diagram sources**
- [InventoryLedger.tsx:110-209](file://frontend/src/pages/admin/InventoryLedger.tsx#L110-L209)
- [inventory controller:81-301](file://backend/src/controller/inventory/inventory.ts#L81-L301)
- [inventory.ts:1091-1383](file://backend/src/model/inventory/inventory.ts#L1091-L1383)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)

**Section sources**
- [schema.prisma:1275-1482](file://backend/prisma/schema.prisma#L1275-L1482)
- [inventory.ts:1091-1534](file://backend/src/model/inventory/inventory.ts#L1091-L1534)
- [inventory controller:81-301](file://backend/src/controller/inventory/inventory.ts#L81-L301)
- [InventoryLedger.tsx:110-209](file://frontend/src/pages/admin/InventoryLedger.tsx#L110-L209)

## Core Components
- **Append-only ledger**: `InventoryMovement` stores each movement with a unique idempotency key, source type, source ID, user, timestamp, optional reversal link, and optional grouping UUID.
- **Running balance table**: `StockBalance` holds one row per `(item/barang, batch, WIP lot, location)` combination; quantity is updated atomically with each movement.
- **Locations**: `InventoryLocation` represents warehouses and divisions as active storage nodes.
- **Adjustments**: `StockAdjustment` captures physical counts, system snapshots, differences, approval state, and the resulting movement.
- **Legacy migration**: Legacy raw-material balances are imported idempotently into the new ledger when items are mapped to default locations.

Key responsibilities:
- Validate inputs and enforce positive quantities with up to six decimal places.
- Prevent double-posting through idempotency keys.
- Enforce sufficient stock before debiting locations.
- Keep financial reporting accurate by updating balances inside the same transaction as ledger entries.
- Provide safe reversals only for non-production, non-adjustment-originated movements.

**Section sources**
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)
- [schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)
- [migration.sql:1-24](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L1-L24)

## Architecture Overview
The ledger follows a strict write path:

1. Client calls the inventory controller.
2. Controller validates request parameters and permissions.
3. Model validates business rules and checks idempotency.
4. Transaction locks relevant locations and balances.
5. Movement row is inserted.
6. Balance rows are incremented or decremented atomically.
7. Optional legacy item totals are synchronized.

```mermaid
sequenceDiagram
participant FE as "InventoryLedger.tsx"
participant CTRL as "Controller"
participant MODEL as "Model"
participant DB as "Prisma / MySQL"
FE->>CTRL : POST movement / GET balances / GET movements
CTRL->>CTRL : Parse, validate, check permissions
CTRL->>MODEL : postInventoryMovement(...)
MODEL->>DB : Check idempotencyKey
alt Duplicate key
MODEL-->>CTRL : Return prior movement
else New movement
MODEL->>DB : Lock locations and StockBalance rows
MODEL->>DB : INSERT InventoryMovement
MODEL->>DB : UPDATE StockBalance (increment/decrement)
MODEL->>DB : Sync Item.stok if one-way move
MODEL-->>CTRL : Return movement
end
CTRL-->>FE : JSON response
```

**Diagram sources**
- [inventory controller:233-301](file://backend/src/controller/inventory/inventory.ts#L233-L301)
- [inventory.ts:1091-1124](file://backend/src/model/inventory/inventory.ts#L1091-L1124)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

## Detailed Component Analysis

### Append-only Movement Ledger
Every movement is recorded once and never edited. Fields include:
- Item or individual product identity.
- Batch and WIP lot references where applicable.
- Source and destination locations.
- Type such as opening, production, transfer, QC, repair, shipment, return, adjustment, or reversal.
- Idempotency key, source type, source ID, reason, user, and occurrence time.
- Optional reversal link and deterministic group UUID for related transfers.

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
+String type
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
class InventoryLocation {
+Int id
+String code
+String name
+Enum type
+Boolean isActive
}
class Item {
+Int id
+String kode
+String nama
+String unit
}
class Barang {
+Int id
+String kodeBarang
+Int? batchId
}
class PemakaianMaterialItem {
+Int id
+Decimal jumlahSisa
}
InventoryMovement --> InventoryLocation : "fromLocation"
InventoryMovement --> InventoryLocation : "toLocation"
InventoryMovement --> Item : "itemId"
InventoryMovement --> Barang : "barangId"
InventoryMovement --> PemakaianMaterialItem : "pemakaianMaterialItemId"
```

**Diagram sources**
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:1047-1076](file://backend/prisma/schema.prisma#L1047-L1076)

**Section sources**
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)

### Running Balance Engine
`StockBalance` is the authoritative running total per item or product, batch, WIP lot, and location. Each movement updates the affected balance rows within the same transaction. The balance key encodes item/product identity, batch, WIP lot, and location.

```mermaid
flowchart TD
Start(["Post movement"]) --> Validate["Validate input and idempotency"]
Validate --> LockLocs["Lock source and destination locations"]
LockLocs --> EnsureBalances["Ensure StockBalance rows exist"]
EnsureBalances --> CheckSource["Check source balance >= quantity"]
CheckSource --> InsertLedger["Insert InventoryMovement"]
InsertLedger --> UpdateBalances["Update StockBalance rows"]
UpdateBalances --> OneWaySync{"One-way move?"}
OneWaySync --> |Yes| SyncItem["Sync Item.stok"]
OneWaySync --> |No| Done(["Done"])
SyncItem --> Done
```

**Diagram sources**
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)

**Section sources**
- [inventory.ts:1218-1398](file://backend/src/model/inventory/inventory.ts#L1218-L1398)
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)

### Adjustment Workflow
Stock adjustments capture a snapshot of system quantity, physical count, difference, requester, approver, reviewer, and the resulting movement. Adjustments cannot be posted directly; they must pass approval and stale-balance checks.

```mermaid
stateDiagram-v2
[*] --> PENDING
PENDING --> APPROVED : "approve"
PENDING --> REJECTED : "reject"
APPROVED --> [*]
REJECTED --> [*]
```

**Diagram sources**
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)

**Section sources**
- [inventory.ts:803-1055](file://backend/src/model/inventory/inventory.ts#L803-L1055)
- [schema.prisma:1490-1524](file://backend/prisma/schema.prisma#L1490-L1524)

### Reversal Rules
Reversals create a new movement that swaps source and destination and links back to the original. Production-linked and adjustment-originated movements cannot be reversed directly.

```mermaid
flowchart TD
Start(["Reverse movement"]) --> FindOriginal["Find original movement"]
FindOriginal --> DependencyCheck{"Linked to production or adjustment?"}
DependencyCheck --> |Yes| Block["Block reversal"]
DependencyCheck --> |No| ScopeCheck{"Within allowed division scope?"}
ScopeCheck --> |No| Deny["Deny access"]
ScopeCheck --> |Yes| ExistingCheck{"Already reversed?"}
ExistingCheck --> |Yes| Conflict["Conflict or return existing reversal"]
ExistingCheck --> |No| CreateReversal["Create REVERSAL movement"]
CreateReversal --> Done(["Done"])
```

**Diagram sources**
- [inventory.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)

**Section sources**
- [inventory.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)

### Filtering and Search Capabilities
The backend movement list supports filtering by item, individual product, and location. The frontend adds client-side search across movement text fields, location filters, and movement-type filters.

- Backend query filters:
  - `itemId`, `barangId`, single `locationId`, or multiple `locationIds`.
  - Returns recent movements ordered by occurrence time and ID.
- Frontend filters:
  - Free-text search over movement type, source type, source ID, reason, item codes/names, product codes, and location codes/names.
  - Location filter matches either source or destination.
  - Movement-type filter narrows results to exact types.

```mermaid
flowchart TD
Input["User applies filters"] --> BackendFilter["Backend: itemId / barangId / locationId(s)"]
BackendFilter --> LoadMovements["Load recent movements"]
LoadMovements --> FrontendSearch["Frontend: text, location, type"]
FrontendSearch --> Display["Render filtered movement rows"]
```

**Diagram sources**
- [inventory.ts:268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)
- [InventoryLedger.tsx:454-483](file://frontend/src/pages/admin/InventoryLedger.tsx#L454-L483)

**Section sources**
- [inventory.ts:268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)
- [inventory controller:208-231](file://backend/src/controller/inventory/inventory.ts#L208-L231)
- [InventoryLedger.tsx:454-483](file://frontend/src/pages/admin/InventoryLedger.tsx#L454-L483)

### Common Audit Scenarios

#### Investigating Stock Discrepancies
- Use the balance view to locate non-zero balances at specific locations.
- Filter movements by location and free text to trace incoming and outgoing entries.
- If physical count differs from system quantity, submit a stock adjustment with a detailed reason.
- Approve the adjustment after confirming the balance snapshot and scope.
- Review the resulting adjustment movement and its linked adjustment record.

Operational guidance:
- Prefer approved adjustments for corrections rather than direct reversals.
- Use reversal only for eligible manual or non-production-originated movements.

**Section sources**
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [InventoryLedger.tsx:280-344](file://frontend/src/pages/admin/InventoryLedger.tsx#L280-L344)

#### Tracking Material Consumption Patterns
- Consumption appears as production or transfer movements debiting source locations.
- For WIP lots, movements can reference `pemakaianMaterialItemId` to tie consumption to allocated material lots.
- Use movement source type and source ID to connect consumption to production orders, daily production records, or material requests.

**Section sources**
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)

#### Generating Compliance Reports
- Export or summarize movements by date range, item/product, location, and type.
- Use reconciliation scripts to compare finished goods, material consumption, and legacy data.
- Maintain audit trails through idempotency keys, source references, timestamps, and user attribution.

Example script usage:
- The smoke-report script demonstrates calling report functions with date ranges and printing summaries, warnings, and sample rows.

**Section sources**
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)
- [PRD.md:174-186](file://.agents/PRD.md#L174-L186)

## Dependency Analysis
The inventory model depends on several master and transactional entities:

- `Item` and `Barang` identify what is moving.
- `InventoryLocation` identifies where stock resides.
- `PemakaianMaterialItem` ties inventory to WIP lots.
- `HasilProduksiHarian` and `ProduksiHarian` provide production context.
- `StockAdjustment` drives approved corrections.
- `User` attributes who created or reviewed movements and adjustments.

```mermaid
graph LR
ITM["Item"] --> IM["InventoryMovement"]
BRG["Barang"] --> IM
LOC["InventoryLocation"] --> IM
LOT["PemakaianMaterialItem"] --> IM
PROD["HasilProduksiHarian"] --> IM
PH["ProduksiHarian"] --> IM
ADJ["StockAdjustment"] --> IM
USR["User"] --> IM
IM --> SB["StockBalance"]
```

**Diagram sources**
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)
- [schema.prisma:1234-1273](file://backend/prisma/schema.prisma#L1234-L1273)
- [schema.prisma:1154-1209](file://backend/prisma/schema.prisma#L1154-L1209)

**Section sources**
- [schema.prisma:1154-1209](file://backend/prisma/schema.prisma#L1154-L1209)
- [schema.prisma:1234-1273](file://backend/prisma/schema.prisma#L1234-L1273)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

## Performance Considerations
- All critical writes use database transactions with explicit row locking for locations and balance rows to prevent race conditions.
- Idempotency keys avoid duplicate postings and reduce retry overhead.
- Balance queries aggregate by indexed columns such as item, product, batch, lot, and location.
- Movement listing uses pagination via a `take` parameter to limit result sets.
- Legacy balance import runs once per item mapping and is idempotent, avoiding repeated migrations.

Recommendations:
- Keep movement queries scoped by item/product/location/date to leverage indexes.
- Avoid large unbounded scans by using the provided filters and pagination.
- Use approved adjustments instead of ad-hoc reversals for correction workflows.

**Section sources**
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)
- [inventory controller:208-231](file://backend/src/controller/inventory/inventory.ts#L208-L231)
- [migration.sql:153-199](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L153-L199)

## Troubleshooting Guide
Common errors and their meanings:

- `INVALID_MOVEMENT`: Invalid input, mismatched item/product, invalid quantity, invalid location IDs, or incorrect movement type configuration.
- `LOCATION_NOT_FOUND`: Source or destination location missing or inactive.
- `ITEM_NOT_FOUND`: Referenced item or product does not exist.
- `LOT_NOT_FOUND`: WIP lot reference is missing or invalid.
- `INSUFFICIENT_STOCK`: Source balance is less than requested quantity.
- `IDEMPOTENCY_CONFLICT`: Same idempotency key used for a different movement.
- `MOVEMENT_NOT_FOUND`: Reversal target does not exist.
- `ALREADY_REVERSED`: Original movement already has a reversal.
- `MOVEMENT_HAS_DEPENDENCY`: Movement belongs to production or adjustment and cannot be reversed directly.
- `SCOPE_DENIED`: Adjustment or reversal outside allowed division scope.
- `ADJUSTMENT_NOT_FOUND`: Adjustment record missing.
- `ADJUSTMENT_ALREADY_REVIEWED`: Adjustment already approved or rejected.
- `ADJUSTMENT_SELF_APPROVAL`: Requester attempted self-approval or self-rejection.
- `STALE_ADJUSTMENT`: System balance changed since adjustment was submitted.
- `NO_DIFFERENCE`: Physical quantity equals system quantity; no adjustment needed.

Resolution steps:
- Validate all required fields and ensure positive quantities with up to six decimals.
- Confirm locations are active and belong to the correct warehouse or division.
- Use approved adjustments for corrections; reserve reversals for eligible movements.
- Retry idempotent requests with the same key only when the intended payload matches the prior movement.
- Resubmit stale adjustments after refreshing system balances.

**Section sources**
- [inventory.ts:5-28](file://backend/src/model/inventory/inventory.ts#L5-L28)
- [inventory.ts:803-1055](file://backend/src/model/inventory/inventory.ts#L803-L1055)
- [inventory.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)

## Conclusion
The Inventory Ledger provides a robust, auditable foundation for inventory accounting. Every movement is append-only, timestamped, attributed to a user, and linked to a source transaction. Running balances are maintained atomically per item/product, batch, WIP lot, and location. Adjustments introduce controlled corrections through an approval workflow, while reversals preserve integrity by restricting which movements can be undone. Together, these mechanisms support accurate financial reporting, reliable audits, and clear investigation paths for discrepancies and consumption patterns.