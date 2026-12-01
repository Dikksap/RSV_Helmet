# Stocktaking Workflow

<cite>
**Referenced Files in This Document**
- [stokOpname.ts](file://backend/src/controller/stokOpname/stokOpname.ts)
- [stokOpname-model.ts](file://backend/src/model/stokOpname/stokOpname.ts)
- [stokOpname-routes.ts](file://backend/src/routes/stokOpname.ts)
- [inventory-model.ts](file://backend/src/model/inventory/inventory.ts)
- [stokItem-model.ts](file://backend/src/model/stokItem/stokItem.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [stok-opname.test.ts](file://backend/tests/stok-opname.test.ts)
- [stok-opname-model.test.ts](file://backend/tests/stok-opname-model.test.ts)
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
10. [Appendices](#appendices)

## Introduction
This document explains the Stocktaking (StokOpname) workflow implemented in the system. It covers the complete inventory counting process from creating a count session to finalizing results, discrepancy detection and resolution, automatic variance calculations, manual adjustment workflows, approval hierarchy, role-based permissions, handling of damaged or missing items, integration with warehouse management systems, audit trails, and reporting capabilities for inventory accuracy metrics.

The stocktaking implementation is built around:
- Count sessions that record physical counts per item.
- Automatic comparison between physical stock and system stock derived from the location-based inventory ledger.
- Immediate posting of non-zero variances as inventory adjustments.
- A separate manual stock adjustment request and approval flow for controlled corrections.
- Append-only movement records and balance snapshots for full auditability.

## Project Structure
The stocktaking feature spans controllers, models, routes, database schema, and tests:

```mermaid
graph TB
Client["Client App"] --> Routes["/api/stok-opname Routes"]
Routes --> Controller["StokOpname Controller"]
Controller --> Model["Stocktake Model"]
Model --> Inventory["Inventory Ledger Model"]
Model --> ItemLock["Item Lock Utility"]
Model --> DB["Prisma Database"]
Inventory --> DB
ItemLock --> DB
```

**Diagram sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:1111-1124](file://backend/src/model/inventory/inventory.ts#L1111-L1124)
- [stokItem-model.ts:59-61](file://backend/src/model/stokItem/stokItem.ts#L59-L61)

**Section sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

## Core Components
- StokOpname controller: validates input, enforces limits, maps errors, and delegates to the model.
- Stocktake model: creates sessions, locks items, reads system stock, computes variances, posts adjustments, and returns summaries.
- Inventory ledger model: provides system stock totals, idempotent movement posting, and manual adjustment request/approval/rejection flows.
- Item lock utility: serializes concurrent operations on the same item to prevent race conditions.
- Prisma schema: defines stocktake sessions, lines, inventory movements, balances, locations, and stock adjustments.

Key responsibilities:
- Input validation and permission checks occur at the route and controller layers.
- Business logic for counting, variance calculation, and ledger posting occurs in the model layer.
- Auditability is achieved through append-only movements and balance updates.

**Section sources**
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [stokItem-model.ts:59-61](file://backend/src/model/stokItem/stokItem.ts#L59-L61)
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)
- [schema.prisma:1280-1290](file://backend/prisma/schema.prisma#L1280-L1290)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)

## Architecture Overview
The stocktaking workflow integrates with the broader inventory ledger. Count sessions are created against items; each line compares physical stock to system stock computed from active inventory locations. Non-zero differences post ADJUSTMENT movements to the default inventory location of the item. Manual adjustments can also be requested and approved through a controlled workflow.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "StokOpname Routes"
participant Controller as "StokOpname Controller"
participant Model as "Stocktake Model"
participant Inventory as "Inventory Ledger"
participant DB as "Database"
Client->>Routes : POST /api/stok-opname
Routes->>Controller : authorize + requirePermission("KELOLA_ITEM")
Controller->>Model : buatSesiOpname(items, keterangan, userId)
Model->>DB : create StokOpnameSesi
loop For each item
Model->>DB : lockItem(itemId)
Model->>DB : read Item.defaultInventoryLocationId
Model->>Inventory : getItemStockTotal(itemId)
Model->>DB : create StokOpnameBaris
alt selisih != 0
Model->>Inventory : postInventoryMovementInTransaction(ADJUSTMENT)
end
end
Model-->>Controller : sesi with baris
Controller-->>Client : 201 Session
```

**Diagram sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:1111-1124](file://backend/src/model/inventory/inventory.ts#L1111-L1124)
- [stokItem-model.ts:59-61](file://backend/src/model/stokItem/stokItem.ts#L59-L61)

## Detailed Component Analysis

### Stocktaking Session Creation
The session creation endpoint accepts an array of items with physical counts. The controller validates:
- Array length between 1 and a maximum limit.
- Each item has a positive integer itemId and non-negative integer stokFisik.
- No duplicate items within one session.
- Optional keterangan must be a string.

On success, the controller calls the model to create the session and return it.

```mermaid
flowchart TD
Start(["POST /api/stok-opname"]) --> Validate["Validate items array<br/>itemId positive integer<br/>stokFisik >= 0<br/>no duplicates"]
Validate --> Valid{"Valid?"}
Valid --> |No| Error400["Return 400"]
Valid --> |Yes| CallModel["Call buatSesiOpname(items, keterangan, userId)"]
CallModel --> Success["Return 201 session"]
CallModel --> NotFound["Map P2003 -> 404 not found"]
```

**Diagram sources**
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stok-opname.test.ts:41-73](file://backend/tests/stok-opname.test.ts#L41-L73)

**Section sources**
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stok-opname.test.ts:41-73](file://backend/tests/stok-opname.test.ts#L41-L73)

### Variance Calculation and Automatic Adjustment Posting
The stocktake model performs these steps inside a transaction:
- Sorts items by itemId to ensure deterministic processing.
- Creates a session with business date.
- For each item:
  - Locks the item row to serialize concurrent approvals/mutations.
  - Reads the item’s default inventory location.
  - Computes system stock total from active inventory locations.
  - Calculates selisih = stokFisik - sistem.
  - Saves the line including stokSistem, stokFisik, and selisih.
  - If selisih is non-zero, posts an ADJUSTMENT movement to/from the default location using idempotency keys and source references.

```mermaid
flowchart TD
SessStart["Create StokOpnameSesi"] --> LoopItems["Iterate sorted items"]
LoopItems --> Lock["lockItem(itemId)"]
Lock --> ReadItem["Read Item.defaultInventoryLocationId"]
ReadItem --> CheckLoc{"Default location set?"}
CheckLoc --> |No| ErrorLoc["Throw LOKASI_DEFAULT_BELUM_DISET"]
CheckLoc --> |Yes| ReadSystem["getItemStockTotal(itemId)"]
ReadSystem --> Calc["selisih = stokFisik - sistem"]
Calc --> SaveLine["Create StokOpnameBaris"]
SaveLine --> DiffCheck{"selisih != 0?"}
DiffCheck --> |Yes| PostAdj["postInventoryMovementInTransaction(ADJUSTMENT)"]
DiffCheck --> |No| NextItem["Next item"]
PostAdj --> NextItem
NextItem --> End["Return session with baris"]
```

**Diagram sources**
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:619-629](file://backend/src/model/inventory/inventory.ts#L619-L629)
- [inventory-model.ts:1111-1124](file://backend/src/model/inventory/inventory.ts#L1111-L1124)
- [stokItem-model.ts:59-61](file://backend/src/model/stokItem/stokItem.ts#L59-L61)

**Section sources**
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [stok-opname-model.test.ts:52-118](file://backend/tests/stok-opname-model.test.ts#L52-L118)

### Manual Stock Adjustment Request and Approval
Manual adjustments provide a controlled correction path:
- Request: validates inputs, ensures location is active, computes difference from current balance, rejects zero-difference requests, captures snapshot of latest movement, and stores a pending adjustment.
- Approve: locks scope, prevents self-approval, verifies balance has not changed since request, posts ADJUSTMENT movement, marks adjustment approved, and links movement.
- Reject: validates scope, prevents self-rejection, marks adjustment rejected with review notes.

```mermaid
sequenceDiagram
participant User as "Requester"
participant Adjust as "Adjustment API"
participant Model as "Inventory Model"
participant DB as "Database"
User->>Adjust : requestStockAdjustment(itemId, locationId, physicalQuantity, reason)
Adjust->>Model : validate + compute difference
Model->>DB : create StockAdjustment(PENDING)
Adjust-->>User : adjustment with status PENDING
User->>Adjust : approveStockAdjustment(adjustmentId, reviewerId)
Adjust->>Model : check scope + stale balance
Model->>DB : postInventoryMovementInTransaction(ADJUSTMENT)
Model->>DB : update StockAdjustment(APPROVED)
Adjust-->>User : approved adjustment with movementId
```

**Diagram sources**
- [inventory-model.ts:803-888](file://backend/src/model/inventory/inventory.ts#L803-L888)
- [inventory-model.ts:890-998](file://backend/src/model/inventory/inventory.ts#L890-L998)
- [inventory-model.ts:1000-1055](file://backend/src/model/inventory/inventory.ts#L1000-L1055)

**Section sources**
- [inventory-model.ts:803-888](file://backend/src/model/inventory/inventory.ts#L803-L888)
- [inventory-model.ts:890-998](file://backend/src/model/inventory/inventory.ts#L890-L998)
- [inventory-model.ts:1000-1055](file://backend/src/model/inventory/inventory.ts#L1000-L1055)

### Role-Based Permissions and Access Control
Access to stocktaking endpoints is protected by authentication and authorization middleware:
- Creating sessions requires the KELOLA_ITEM permission.
- Listing and viewing sessions require either KELOLA_ITEM or BARANG_LIHAT permission.

```mermaid
flowchart TD
Req["Incoming Request"] --> Auth["authenticate()"]
Auth --> Authorize["authorize()"]
Authorize --> PermCreate{"POST /api/stok-opname"}
PermCreate --> |Requires| Perm1["KELOLA_ITEM"]
Authorize --> PermList{"GET /api/stok-opname"}
PermList --> |Requires| Perm2["KELOLA_ITEM or BARANG_LIHAT"]
PermList --> PermDetail{"GET /api/stok-opname/:id"}
PermDetail --> |Requires| Perm2
```

**Diagram sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)

**Section sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)

### Data Models and Relationships
The stocktaking data model includes:
- StokOpnameSesi: session header with date, notes, creator, and child lines.
- StokOpnameBaris: per-item count line with system stock, physical stock, and variance.
- InventoryMovement: append-only movement records with type ADJUSTMENT for stock changes.
- StockBalance: running balance per item/batch/lot/location.
- InventoryLocation: warehouse or division locations used for stock tracking.
- StockAdjustment: manual adjustment requests with approval state and linked movement.

```mermaid
classDiagram
class StokOpnameSesi {
+int id
+DateTime tanggal
+string keterangan
+int userId
+createdAt
+baris[]
}
class StokOpnameBaris {
+int id
+int sesiId
+int itemId
+int stokSistem
+int stokFisik
+int selisih
}
class InventoryMovement {
+bigint id
+int? itemId
+int? barangId
+int? batchId
+int? fromLocationId
+int? toLocationId
+enum type
+decimal quantity
+string idempotencyKey
+string sourceType
+string sourceId
+DateTime occurredAt
}
class StockBalance {
+bigint id
+string balanceKey
+int? itemId
+int? barangId
+int? batchId
+int locationId
+decimal quantity
}
class InventoryLocation {
+int id
+string code
+string name
+enum type
+bool isActive
}
class StockAdjustment {
+int id
+int itemId
+int locationId
+int? batchId
+decimal systemQuantity
+decimal physicalQuantity
+decimal difference
+enum status
+int requestedById
+int? approvedById
+int? reviewedById
+bigint? movementId
}
StokOpnameSesi "1" --> "*" StokOpnameBaris : "has many"
StokOpnameBaris "*" --> "1" StokOpnameSesi : "belongs to"
InventoryMovement "*" --> "1" InventoryLocation : "from/to"
StockBalance "*" --> "1" InventoryLocation : "location"
StockAdjustment "*" --> "1" InventoryMovement : "linked movement"
```

**Diagram sources**
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)
- [schema.prisma:1280-1290](file://backend/prisma/schema.prisma#L1280-L1290)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)

**Section sources**
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)
- [schema.prisma:1280-1290](file://backend/prisma/schema.prisma#L1280-L1290)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)

### Handling Damaged or Missing Items
Damaged or missing items are handled through the standard discrepancy mechanism:
- During counting, if physical stock is less than system stock, selisih becomes negative and an outgoing ADJUSTMENT movement is posted.
- If physical stock exceeds system stock, selisih is positive and an incoming ADJUSTMENT movement is posted.
- Zero-variance lines are still recorded as proof that the item was counted.
- For manual control, users can request a StockAdjustment with detailed reasons; approval triggers a single adjustment movement.

Operational guidance:
- Always assign a default inventory location to items before running stocktakes.
- Use manual adjustments when you need additional context beyond automatic variance posting.
- Keep reasons descriptive for audit and reconciliation.

**Section sources**
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:803-888](file://backend/src/model/inventory/inventory.ts#L803-L888)
- [inventory-model.ts:890-998](file://backend/src/model/inventory/inventory.ts#L890-L998)

### Partial vs Full Inventory Counts
- Partial counts: submit only the subset of items physically available during the count window. The system processes only those items and posts adjustments for their variances.
- Full counts: submit all relevant items. The system computes variances across the entire set and posts corresponding adjustments.

Both approaches share the same validation rules and posting behavior.

**Section sources**
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stok-opname.test.ts:41-73](file://backend/tests/stok-opname.test.ts#L41-L73)

### Integration with Warehouse Management Systems
Stocktaking integrates with the warehouse management system via:
- InventoryLocation representing warehouses and divisions.
- StockBalance aggregating quantities per location.
- InventoryMovement recording every change, including ADJUSTMENT from stocktaking.
- Default inventory location per item ensuring consistent posting targets.

Integration points:
- When setting default inventory locations, legacy balances may be migrated into the new ledger.
- Movement records include sourceType/sourceId linking back to stocktaking sessions and lines.
- Reconciliation reports can use InventoryMovement and StockBalance to verify counts.

**Section sources**
- [inventory-model.ts:158-240](file://backend/src/model/inventory/inventory.ts#L158-L240)
- [inventory-model.ts:619-629](file://backend/src/model/inventory/inventory.ts#L619-L629)
- [inventory-model.ts:1111-1124](file://backend/src/model/inventory/inventory.ts#L1111-L1124)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)

### Audit Trail and Reporting Capabilities
Audit trail:
- Every stocktaking line is persisted with system stock, physical stock, and selisih.
- Non-zero variances generate InventoryMovement records with type ADJUSTMENT and source references to the session and line.
- Manual adjustments are tracked in StockAdjustment with requester, approver, reviewer, status, and linked movement.

Reporting:
- Session listing returns aggregated totals for positive and negative variances per session.
- Movement queries support filtering by item, location, and time ranges.
- Balance queries provide current stock levels per location.

```mermaid
flowchart TD
Sessions["StokOpnameSesi + Baris"] --> Movements["InventoryMovement(ADJUSTMENT)"]
Movements --> Balances["StockBalance"]
ManualAdj["StockAdjustment"] --> Movements
Reports["Session Summary + Movement Queries"] --> Analytics["Inventory Accuracy Metrics"]
```

**Diagram sources**
- [stokOpname-model.ts:93-116](file://backend/src/model/stokOpname/stokOpname.ts#L93-L116)
- [inventory-model.ts:268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)

**Section sources**
- [stokOpname-model.ts:93-116](file://backend/src/model/stokOpname/stokOpname.ts#L93-L116)
- [inventory-model.ts:268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)

## Dependency Analysis
The stocktaking module depends on:
- Authentication and authorization middleware for access control.
- Inventory ledger model for reading system stock and posting movements.
- Item locking utility to serialize concurrent operations.
- Prisma client for database transactions and queries.

```mermaid
graph LR
Routes["stokOpname-routes.ts"] --> Controller["stokOpname.ts"]
Controller --> Model["stokOpname-model.ts"]
Model --> Inventory["inventory-model.ts"]
Model --> ItemLock["stokItem-model.ts"]
Model --> Schema["schema.prisma"]
Inventory --> Schema
ItemLock --> Schema
```

**Diagram sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:1111-1124](file://backend/src/model/inventory/inventory.ts#L1111-L1124)
- [stokItem-model.ts:59-61](file://backend/src/model/stokItem/stokItem.ts#L59-L61)
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)

**Section sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:1111-1124](file://backend/src/model/inventory/inventory.ts#L1111-L1124)
- [stokItem-model.ts:59-61](file://backend/src/model/stokItem/stokItem.ts#L59-L61)
- [schema.prisma:855-886](file://backend/prisma/schema.prisma#L855-L886)

## Performance Considerations
- Batched processing: sessions accept up to a maximum number of lines to avoid oversized payloads.
- Deterministic ordering: items are sorted by itemId to ensure stable processing order.
- Transactional integrity: all session and movement operations run within a single database transaction.
- Idempotency: movement posting uses unique idempotency keys to prevent duplicate adjustments.
- Concurrency control: item-level row locks prevent race conditions during concurrent mutations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid input:
  - Empty items array, negative physical stock, duplicate items, or invalid types result in 400 responses.
  - Ensure items conform to expected structure and constraints.
- Not found:
  - If an itemId does not exist, the controller maps database error to 404.
  - Verify item IDs before submitting.
- Missing default inventory location:
  - Stocktaking requires each item to have a default inventory location; otherwise, the model throws a specific error.
  - Set default inventory locations before running stocktakes.
- Self-approval restrictions:
  - Manual adjustments cannot be approved or rejected by the same user unless explicitly allowed as admin.
  - Assign a different reviewer for adjustments.
- Stale adjustment:
  - If the balance changes after requesting an adjustment, approval fails; reject and resubmit based on the latest balance.
- Scope denial:
  - Adjustments and reversals enforce division scope; ensure the reviewer operates within the correct division boundary.

**Section sources**
- [stokOpname.ts:14-58](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L58)
- [stok-opname.test.ts:41-73](file://backend/tests/stok-opname.test.ts#L41-L73)
- [stok-opname-model.test.ts:107-118](file://backend/tests/stok-opname-model.test.ts#L107-L118)
- [inventory-model.ts:803-888](file://backend/src/model/inventory/inventory.ts#L803-L888)
- [inventory-model.ts:890-998](file://backend/src/model/inventory/inventory.ts#L890-L998)
- [inventory-model.ts:1000-1055](file://backend/src/model/inventory/inventory.ts#L1000-L1055)

## Conclusion
The Stocktaking workflow provides a robust, auditable process for reconciling physical inventory with system records. It supports both automatic variance posting and controlled manual adjustments, integrates tightly with the warehouse management ledger, and enforces role-based permissions and concurrency safety. By leveraging append-only movements, balance snapshots, and comprehensive session and adjustment records, the system enables accurate inventory reporting and reliable reconciliation across partial and full counts.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Endpoints Summary
- POST /api/stok-opname
  - Purpose: Create a stocktaking session with physical counts.
  - Permissions: KELOLA_ITEM.
  - Body: items array with itemId and stokFisik; optional keterangan.
  - Responses: 201 on success; 400 for validation errors; 404 if item not found.

- GET /api/stok-opname
  - Purpose: List stocktaking sessions with summary statistics.
  - Permissions: KELOLA_ITEM or BARANG_LIHAT.
  - Query: page, limit.
  - Response: paginated list with total plus/minus variances.

- GET /api/stok-opname/:id
  - Purpose: Retrieve a specific session with lines and user info.
  - Permissions: KELOLA_ITEM or BARANG_LIHAT.
  - Response: session details or 404 if not found.

**Section sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [stokOpname.ts:14-82](file://backend/src/controller/stokOpname/stokOpname.ts#L14-L82)
- [stok-opname.test.ts:41-84](file://backend/tests/stok-opname.test.ts#L41-L84)