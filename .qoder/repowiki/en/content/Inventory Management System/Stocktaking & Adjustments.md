# Stocktaking & Adjustments

<cite>
**Referenced Files in This Document**
- [stokOpname.ts](file://backend/src/controller/stokOpname/stokOpname.ts)
- [stokOpname-model.ts](file://backend/src/model/stokOpname/stokOpname.ts)
- [stokOpname-routes.ts](file://backend/src/routes/stokOpname.ts)
- [inventory-model.ts](file://backend/src/model/inventory/inventory.ts)
- [inventory-controller.ts](file://backend/src/controller/inventory/inventory.ts)
- [inventory-routes.ts](file://backend/src/routes/inventory.ts)
- [stokItem-model.ts](file://backend/src/model/stokItem/stokItem.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [migration-stok-opname-sesi.sql](file://backend/prisma/migrations/20261013163049_add_stok_opname_sesi/migration.sql)
- [migration-stock-adjustment-approval.sql](file://backend/prisma/migrations/20261029150000_stock_adjustment_approval/migration.sql)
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
This document explains the stocktaking and inventory adjustment processes implemented in the system. It covers:

- The StokOpname (stocktaking) workflow: session creation, physical count recording, variance calculation, and automatic ledger posting for non-zero variances.
- The inventory adjustment approval workflow: request creation, role-based permissions, stale-balance protection, audit trail, and approved movement posting.
- Handling discrepancies between physical counts and system records, including validation rules, idempotency, and error handling.
- Integration with the general ledger through a unified `InventoryMovement` ledger and `StockBalance` location balances.
- Practical examples for creating sessions, recording counts, calculating variances, and processing adjustments.
- Support for partial stocktakes, cycle counting patterns, and automated triggers based on thresholds or schedules.

The implementation uses a single source of truth for operational stock balances (`StockBalance`) while keeping legacy mutation history (`StokItemMutasi`) frozen for compatibility.

## Project Structure
Stocktaking and adjustments are implemented across controllers, models, routes, and database schema definitions:

- Stocktaking controller and model handle session creation, line recording, variance computation, and automatic adjustment movements.
- Inventory model provides the unified movement ledger, balance updates, and the formal stock adjustment approval workflow.
- Routes expose REST endpoints protected by authentication and permission checks.
- Prisma schema defines stocktaking sessions, lines, inventory locations, movements, balances, and adjustment requests.

```mermaid
graph TB
Client["Client Application"] --> OpnameRoutes["Stocktaking Routes"]
Client --> InventoryRoutes["Inventory Routes"]
OpnameRoutes --> OpnameController["Stocktaking Controller"]
InventoryRoutes --> InventoryController["Inventory Controller"]
OpnameController --> OpnameModel["Stocktaking Model"]
InventoryController --> InventoryModel["Inventory Model"]
OpnameModel --> Ledger["Inventory Movement Ledger"]
InventoryModel --> Ledger
Ledger --> Balances["Stock Balance"]
Ledger --> Schema["Prisma Schema"]
```

**Diagram sources**
- [stokOpname-routes.ts:1-18](file://backend/src/routes/stokOpname.ts#L1-L18)
- [inventory-routes.ts:1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [stokOpname.ts:1-83](file://backend/src/controller/stokOpname/stokOpname.ts#L1-L83)
- [inventory-controller.ts:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [stokOpname-model.ts:1-124](file://backend/src/model/stokOpname/stokOpname.ts#L1-L124)
- [inventory-model.ts:1-1534](file://backend/src/model/inventory/inventory.ts#L1-L1534)
- [schema.prisma:849-885](file://backend/prisma/schema.prisma#L849-L885)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)

**Section sources**
- [stokOpname-routes.ts:1-18](file://backend/src/routes/stokOpname.ts#L1-L18)
- [inventory-routes.ts:1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [schema.prisma:849-885](file://backend/prisma/schema.prisma#L849-L885)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)

## Core Components
- Stocktaking session model: creates a session, locks items, reads system stock from location balances, records physical counts, computes variance, and posts an ADJUSTMENT movement when variance is non-zero.
- Inventory adjustment model: supports requesting adjustments, approving them with stale-balance checks, rejecting them with notes, and linking approved adjustments to a posted movement.
- Unified ledger: all operational changes go through `InventoryMovement`, which updates `StockBalance` per location and optionally updates the legacy `Item.stok` projection for one-way movements.
- Permissions: stocktaking requires item management or viewing permissions; adjustment requests require inventory adjustment permissions; approvals require a dedicated approval permission.

Key responsibilities:
- Session creation and listing: controller validates input and delegates to the model.
- Variance analysis: model calculates difference between physical and system quantities.
- Adjustment approval: model enforces scope, self-approval prevention, and balance staleness before posting.

**Section sources**
- [stokOpname-model.ts:23-91](file://backend/src/model/stokOpname/stokOpname.ts#L23-L91)
- [inventory-model.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [inventory-model.ts:1000-1055](file://backend/src/model/inventory/inventory.ts#L1000-L1055)
- [inventory-model.ts:1111-1383](file://backend/src/model/inventory/inventory.ts#L1111-L1383)

## Architecture Overview
The stocktaking and adjustment workflows share the same ledger architecture:

- Stocktaking writes `StokOpnameSesi` and `StokOpnameBaris`, then posts `InventoryMovement` entries for non-zero variances.
- Formal adjustments create `StockAdjustment` records that remain pending until approved; approval posts a corresponding `InventoryMovement`.
- Both flows update `StockBalance` per location and maintain audit trails via movement records and user references.

```mermaid
sequenceDiagram
participant Client as "Client"
participant OpnameRoutes as "Stocktaking Routes"
participant OpnameController as "Stocktaking Controller"
participant OpnameModel as "Stocktaking Model"
participant InventoryModel as "Inventory Model"
participant Ledger as "Inventory Movement"
participant Balances as "Stock Balance"
Client->>OpnameRoutes : POST /api/stok-opname
OpnameRoutes->>OpnameController : Validate and call handler
OpnameController->>OpnameModel : buatSesiOpname(items, keterangan, userId)
OpnameModel->>OpnameModel : lockItem(itemId)
OpnameModel->>InventoryModel : getItemStockTotal(itemId)
InventoryModel-->>OpnameModel : systemQuantity
OpnameModel->>Ledger : postInventoryMovementInTransaction(ADJUSTMENT if selisih != 0)
Ledger->>Balances : Update StockBalance
OpnameModel-->>OpnameController : Sesi with baris
OpnameController-->>Client : 201 Session created
```

**Diagram sources**
- [stokOpname-routes.ts:13-15](file://backend/src/routes/stokOpname.ts#L13-L15)
- [stokOpname.ts:15-58](file://backend/src/controller/stokOpname/stokOpname.ts#L15-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:619-629](file://backend/src/model/inventory/inventory.ts#L619-L629)
- [inventory-model.ts:1111-1383](file://backend/src/model/inventory/inventory.ts#L1111-L1383)

## Detailed Component Analysis

### Stocktaking Workflow
The stocktaking workflow supports mass counting within a session:

- Input validation ensures at least one item and no more than the configured maximum rows.
- Duplicate items within a session are rejected.
- Each row locks the item, reads system stock from location balances, records physical stock, and computes variance.
- Non-zero variance automatically posts an ADJUSTMENT movement to the item’s default inventory location.
- Zero-variance rows still persist as proof that the item was counted.

```mermaid
flowchart TD
Start(["Create Stocktaking Session"]) --> Validate["Validate items array<br/>and stokFisik values"]
Validate --> Valid{"Input valid?"}
Valid --> |No| Error400["Return 400 validation error"]
Valid --> |Yes| CreateSession["Create StokOpnameSesi"]
CreateSession --> ForEachItem["For each item:<br/>lock item, read system stock"]
ForEachItem --> ComputeVariance["Compute selisih = fisik - sistem"]
ComputeVariance --> RecordRow["Record StokOpnameBaris"]
RecordVariance{"selisih != 0?"}
RecordVariance --> |Yes| PostAdjustment["Post InventoryMovement ADJUSTMENT"]
RecordVariance --> |No| SkipPosting["Skip posting"]
PostAdjustment --> NextItem["Next item"]
SkipPosting --> NextItem
NextItem --> Done(["Return session with lines"])
```

**Diagram sources**
- [stokOpname.ts:15-58](file://backend/src/controller/stokOpname/stokOpname.ts#L15-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

**Section sources**
- [stokOpname.ts:15-58](file://backend/src/controller/stokOpname/stokOpname.ts#L15-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [schema.prisma:858-885](file://backend/prisma/schema.prisma#L858-L885)
- [migration-stok-opname-sesi.sql:1-37](file://backend/prisma/migrations/20261013163049_add_stok_opname_sesi/migration.sql#L1-L37)

### Inventory Adjustment Approval Workflow
Formal inventory adjustments follow a controlled approval process:

- Request creation validates item and location, computes difference against current balance, and stores a snapshot of the latest related movement.
- Approval enforces:
  - Existence of the adjustment.
  - Location scope matching the reviewer’s division (unless admin).
  - Pending status only.
  - Prevention of self-approval unless explicitly allowed by admin context.
  - Stale-balance check: the current balance must match the recorded system quantity.
- On approval, an ADJUSTMENT movement is posted and linked to the adjustment record.
- Rejection records reviewer identity, timestamp, and review notes without changing stock.

```mermaid
sequenceDiagram
participant Client as "Client"
participant InvRoutes as "Inventory Routes"
participant InvController as "Inventory Controller"
participant InvModel as "Inventory Model"
participant Ledger as "Inventory Movement"
Client->>InvRoutes : POST /api/inventory/adjustments
InvRoutes->>InvController : requestStockAdjustmentHandler
InvController->>InvModel : requestStockAdjustment(...)
InvModel-->>InvController : PENDING adjustment
InvController-->>Client : 201 Created
Client->>InvRoutes : POST /api/inventory/adjustments/ : id/approve
InvRoutes->>InvController : approveStockAdjustmentHandler
InvController->>InvModel : approveStockAdjustment(id, reviewerId, divisiId)
InvModel->>InvModel : Validate scope, status, self-approval, stale balance
InvModel->>Ledger : postInventoryMovementInTransaction(ADJUSTMENT)
InvModel-->>InvController : APPROVED adjustment with movementId
InvController-->>Client : 200 Approved
```

**Diagram sources**
- [inventory-routes.ts:44-57](file://backend/src/routes/inventory.ts#L44-L57)
- [inventory-controller.ts:334-408](file://backend/src/controller/inventory/inventory.ts#L334-L408)
- [inventory-model.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)

**Section sources**
- [inventory-controller.ts:334-408](file://backend/src/controller/inventory/inventory.ts#L334-L408)
- [inventory-model.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)
- [migration-stock-adjustment-approval.sql:1-31](file://backend/prisma/migrations/20261029150000_stock_adjustment_approval/migration.sql#L1-L31)

### Data Models and Relationships
The core data models include:

- `StokOpnameSesi`: tracks stocktaking sessions with date, notes, creator, and child lines.
- `StokOpnameBaris`: records per-item system stock, physical stock, and variance; links back to the session and item.
- `InventoryLocation`: represents warehouse and division locations used as the authoritative stock storage.
- `InventoryMovement`: append-only ledger capturing every operational change, including adjustments, transfers, openings, reversals, and production-related movements.
- `StockBalance`: current per-location balances keyed by item/barang, batch, lot, and location.
- `StockAdjustment`: formal adjustment request with system quantity, physical quantity, difference, reason, status, requester, approver/reviewer, and linked movement.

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
+item
+ledger[]
}
class InventoryLocation {
+int id
+string code
+string name
+type
+gudangId
+divisiId
+isActive
+stockBalances[]
+stockAdjustments[]
}
class InventoryMovement {
+bigint id
+itemId
+barangId
+batchId
+fromLocationId
+toLocationId
+type
+quantity
+idempotencyKey
+sourceType
+sourceId
+reason
+userId
+occurredAt
+reversalOfId
+groupUuid
}
class StockBalance {
+bigint id
+string balanceKey
+itemId
+barangId
+batchId
+pemakaianMaterialItemId
+locationId
+quantity
+updatedAt
}
class StockAdjustment {
+int id
+int itemId
+int locationId
+int batchId
+systemQuantity
+physicalQuantity
+difference
+snapshotMovementId
+reason
+status
+requestedById
+approvedById
+reviewedById
+movementId
+reviewNotes
+requestedAt
+reviewedAt
}
StokOpnameSesi "1" --> "many" StokOpnameBaris : "has lines"
StokOpnameBaris --> Item : "references item"
InventoryMovement --> InventoryLocation : "from/to"
StockBalance --> InventoryLocation : "per location"
StockAdjustment --> InventoryLocation : "applies to"
StockAdjustment --> InventoryMovement : "links approved movement"
```

**Diagram sources**
- [schema.prisma:858-885](file://backend/prisma/schema.prisma#L858-L885)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)

**Section sources**
- [schema.prisma:858-885](file://backend/prisma/schema.prisma#L858-L885)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)

### Permission and Role Requirements
- Stocktaking endpoints require authentication and authorization. Creating sessions requires the item management permission; listing and retrieving sessions require either item management or item viewing permission.
- Inventory adjustment endpoints require authentication and authorization. Listing adjustments requires inventory view or approval permission; requesting adjustments requires inventory adjustment permission; approving or rejecting adjustments requires the dedicated inventory adjustment approval permission.
- A supervisor role is seeded with the approval permission through migration.

```mermaid
flowchart TD
Auth["authenticate()"] --> Authorize["authorize()"]
Authorize --> CheckPermission["requirePermission(...)"]
CheckPermission --> Allowed["Proceed to handler"]
CheckPermission --> Denied["Return 403 forbidden"]
```

**Diagram sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [inventory-routes.ts:23-57](file://backend/src/routes/inventory.ts#L23-L57)
- [migration-stock-adjustment-approval.sql:13-31](file://backend/prisma/migrations/20261029150000_stock_adjustment_approval/migration.sql#L13-L31)

**Section sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [inventory-routes.ts:23-57](file://backend/src/routes/inventory.ts#L23-L57)
- [migration-stock-adjustment-approval.sql:13-31](file://backend/prisma/migrations/20261029150000_stock_adjustment_approval/migration.sql#L13-L31)

### Examples

#### Example 1: Create a Stocktaking Session
- Send a POST request to the stocktaking endpoint with an array of items containing `itemId` and `stokFisik`.
- The controller validates the payload and calls the model to create a session.
- The model locks each item, reads system stock from location balances, records physical stock, computes variance, and posts an adjustment movement if needed.

Expected behavior:
- Returns a 201 response with the created session and its lines.
- Returns 400 for invalid payloads or duplicate items.
- Returns 404 if an item does not exist.

**Section sources**
- [stokOpname.ts:15-58](file://backend/src/controller/stokOpname/stokOpname.ts#L15-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)

#### Example 2: Record Physical Counts and Calculate Variances
- For each item in the session:
  - System stock is read from `StockBalance` totals across active locations.
  - Variance equals physical stock minus system stock.
  - If variance is non-zero, an ADJUSTMENT movement is posted to the item’s default inventory location.
  - If variance is zero, the row is still recorded as proof of counting.

**Section sources**
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:619-629](file://backend/src/model/inventory/inventory.ts#L619-L629)

#### Example 3: Request an Inventory Adjustment
- Send a POST request to the inventory adjustments endpoint with `itemId`, `locationId`, optional `batchId`, `physicalQuantity`, and a reason.
- The controller validates inputs and checks location scope.
- The model computes the difference against current balance and creates a PENDING adjustment.

**Section sources**
- [inventory-controller.ts:334-388](file://backend/src/controller/inventory/inventory.ts#L334-L388)
- [inventory-model.ts:803-888](file://backend/src/model/inventory/inventory.ts#L803-L888)

#### Example 4: Approve an Inventory Adjustment
- Send a POST request to approve the adjustment by ID.
- The controller passes the reviewer’s identity and division scope to the model.
- The model validates scope, prevents self-approval, checks for stale balance, and posts an ADJUSTMENT movement.
- The adjustment status becomes APPROVED and links to the posted movement.

**Section sources**
- [inventory-controller.ts:390-408](file://backend/src/controller/inventory/inventory.ts#L390-L408)
- [inventory-model.ts:890-998](file://backend/src/model/inventory/inventory.ts#L890-L998)

### Handling Discrepancies Between Physical Counts and System Records
- Stocktaking directly compares physical counts with system totals and posts adjustments automatically when differences exist.
- Formal adjustments capture the discrepancy in a request with explicit reasons and allow controlled approval.
- Validation rules prevent:
  - Zero-difference adjustment requests.
  - Self-approval by the requester.
  - Approval when the underlying balance has changed since the request.
  - Out-of-scope adjustments outside the reviewer’s division.

**Section sources**
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-model.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)

### Partial Stocktakes and Cycle Counting
- Stocktaking sessions support partial counts: you can submit any subset of items per session.
- Cycle counting can be implemented by repeatedly creating sessions focused on specific items, batches, or locations over time.
- WIP stocktake sessions also exist for tracking counts at inventory locations, separate from the legacy stocktaking model.

**Section sources**
- [stokOpname.ts:15-58](file://backend/src/controller/stokOpname/stokOpname.ts#L15-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [schema.prisma:1526-1558](file://backend/prisma/schema.prisma#L1526-L1558)

### Automated Stocktaking Triggers
- The backend does not implement built-in automated triggers for stocktaking based on thresholds or schedules.
- Automation should be implemented externally:
  - Time-based schedulers can invoke the stocktaking session creation endpoint periodically.
  - Threshold-based triggers can monitor inventory levels or variance reports and initiate cycles when limits are exceeded.
- When automating, ensure:
  - Idempotency keys are generated consistently.
  - User context and permissions are provided.
  - Rate limiting and retry logic handle failures gracefully.

[No sources needed since this section provides general guidance]

### General Ledger Integration and Financial Reporting Impact
- All operational changes flow through `InventoryMovement`, ensuring a single append-only ledger.
- Adjustments from stocktaking and approved formal adjustments both post ADJUSTMENT movements.
- `StockBalance` reflects current stock per location; `Item.stok` is updated only for one-way movements to maintain a legacy projection.
- Reversals are supported for non-production and non-adjustment movements; adjustment-linked movements cannot be reversed directly and require a new adjustment correction.

```mermaid
flowchart TD
Change["Operational Change"] --> Movement["Create InventoryMovement"]
Movement --> BalanceUpdate["Update StockBalance per location"]
Movement --> LegacyProjection["Update Item.stok if one-way"]
Movement --> AuditTrail["Persist sourceType/sourceId/reason/user"]
```

**Diagram sources**
- [inventory-model.ts:1111-1383](file://backend/src/model/inventory/inventory.ts#L1111-L1383)
- [inventory-model.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)

**Section sources**
- [inventory-model.ts:1111-1383](file://backend/src/model/inventory/inventory.ts#L1111-L1383)
- [inventory-model.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)

## Dependency Analysis
The following diagram shows how controllers, models, routes, and schema components depend on each other:

```mermaid
graph LR
Routes_Opname["routes/stokOpname.ts"] --> Controller_Opname["controller/stokOpname/stokOpname.ts"]
Controller_Opname --> Model_Opname["model/stokOpname/stokOpname.ts"]
Routes_Inventory["routes/inventory.ts"] --> Controller_Inventory["controller/inventory/inventory.ts"]
Controller_Inventory --> Model_Inventory["model/inventory/inventory.ts"]
Model_Opname --> Model_Inventory
Model_Opname --> Model_StokItem["model/stokItem/stokItem.ts"]
Model_Inventory --> Schema["prisma/schema.prisma"]
Model_Opname --> Schema
```

**Diagram sources**
- [stokOpname-routes.ts:1-18](file://backend/src/routes/stokOpname.ts#L1-L18)
- [stokOpname.ts:1-83](file://backend/src/controller/stokOpname/stokOpname.ts#L1-L83)
- [stokOpname-model.ts:1-124](file://backend/src/model/stokOpname/stokOpname.ts#L1-L124)
- [inventory-routes.ts:1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [inventory-controller.ts:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory-model.ts:1-1534](file://backend/src/model/inventory/inventory.ts#L1-L1534)
- [stokItem-model.ts:1-174](file://backend/src/model/stokItem/stokItem.ts#L1-L174)
- [schema.prisma:849-885](file://backend/prisma/schema.prisma#L849-L885)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)

**Section sources**
- [stokOpname-routes.ts:1-18](file://backend/src/routes/stokOpname.ts#L1-L18)
- [stokOpname.ts:1-83](file://backend/src/controller/stokOpname/stokOpname.ts#L1-L83)
- [stokOpname-model.ts:1-124](file://backend/src/model/stokOpname/stokOpname.ts#L1-L124)
- [inventory-routes.ts:1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [inventory-controller.ts:1-458](file://backend/src/controller/inventory/inventory.ts#L1-L458)
- [inventory-model.ts:1-1534](file://backend/src/model/inventory/inventory.ts#L1-L1534)
- [stokItem-model.ts:1-174](file://backend/src/model/stokItem/stokItem.ts#L1-L174)
- [schema.prisma:849-885](file://backend/prisma/schema.prisma#L849-L885)
- [schema.prisma:1381-1524](file://backend/prisma/schema.prisma#L1381-L1524)

## Performance Considerations
- Batch stocktaking limits the number of rows per session to reduce transaction size and improve throughput.
- Item locking prevents concurrent modifications during stocktaking, avoiding race conditions but potentially serializing operations on the same item.
- Ledger posting uses idempotency keys to avoid duplicate postings under retries.
- Queries for balances and summaries use aggregation and filtering to minimize data transfer.
- Pagination is applied to session listings and movement queries.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- Invalid stocktaking payload:
  - Ensure `items` is an array with positive integer `itemId` and non-negative integer `stokFisik`.
  - Avoid duplicate items within the same session.
  - Maximum rows per session is enforced.

- Missing item or default location:
  - Stocktaking requires the item to exist and have a default inventory location configured.
  - If missing, configure the default location before running stocktaking.

- Adjustment request errors:
  - Ensure `physicalQuantity` is valid and the reason meets minimum length requirements.
  - Verify the location is active and within the requester’s scope.

- Approval errors:
  - Self-approval is blocked unless explicitly allowed by admin context.
  - Stale balance means the underlying stock changed after the request; reject and re-request.
  - Scope denial indicates the adjustment belongs to another division.

- Movement reversal restrictions:
  - Production-linked movements cannot be reversed directly.
  - Adjustment-linked movements must be corrected via a new adjustment rather than reversal.

**Section sources**
- [stokOpname.ts:15-58](file://backend/src/controller/stokOpname/stokOpname.ts#L15-L58)
- [stokOpname-model.ts:31-91](file://backend/src/model/stokOpname/stokOpname.ts#L31-L91)
- [inventory-controller.ts:57-79](file://backend/src/controller/inventory/inventory.ts#L57-L79)
- [inventory-controller.ts:334-408](file://backend/src/controller/inventory/inventory.ts#L334-L408)
- [inventory-model.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [inventory-model.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)

## Conclusion
The system implements a robust stocktaking and inventory adjustment framework centered on a unified ledger and location-based balances. Stocktaking captures physical counts and automatically adjusts stock when variances occur, while formal adjustments provide a controlled approval workflow with strong auditability. Permissions enforce role-based access, and error handling protects against common pitfalls such as stale balances, self-approval, and out-of-scope operations. For automation, external schedulers and threshold monitors can trigger stocktaking sessions and adjustment requests, integrating seamlessly with the existing API surface.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Endpoints Summary

- Stocktaking
  - POST `/api/stok-opname`: Create session with items and optional notes.
  - GET `/api/stok-opname?page&limit`: List sessions with summary.
  - GET `/api/stok-opname/:id`: Retrieve session details.

- Inventory
  - GET `/api/inventory/locations`: List inventory locations.
  - POST `/api/inventory/locations/warehouse`: Map warehouse location.
  - POST `/api/inventory/locations/division`: Map division location.
  - GET `/api/inventory/items/unmapped-legacy`: List unmapped legacy balances.
  - PUT `/api/inventory/items/:itemId/default-location`: Set default location for item.
  - GET `/api/inventory/balances`: Get inventory balances.
  - POST `/api/inventory/items/summary`: Get item summary over a date range.
  - POST `/api/inventory/items/totals`: Get item totals.
  - GET `/api/inventory/movements`: List movements.
  - POST `/api/inventory/movements`: Post opening, transfer, or adjustment movement.
  - POST `/api/inventory/movements/:id/reverse`: Reverse a movement.
  - GET `/api/inventory/adjustments`: List adjustments.
  - POST `/api/inventory/adjustments`: Request adjustment.
  - POST `/api/inventory/adjustments/:id/approve`: Approve adjustment.
  - POST `/api/inventory/adjustments/:id/reject`: Reject adjustment.

**Section sources**
- [stokOpname-routes.ts:11-15](file://backend/src/routes/stokOpname.ts#L11-L15)
- [inventory-routes.ts:23-57](file://backend/src/routes/inventory.ts#L23-L57)