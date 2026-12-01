# Location Management

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [gudang.ts (model)](file://backend/src/model/gudang/gudang.ts)
- [gudang.ts (controller)](file://backend/src/controller/gudang/gudang.ts)
- [gudang.ts (routes)](file://backend/src/routes/gudang.ts)
- [inventory.ts (model)](file://backend/src/model/inventory/inventory.ts)
- [inventory.ts (controller)](file://backend/src/controller/inventory/inventory.ts)
- [inventory.ts (routes)](file://backend/src/routes/inventory.ts)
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
This document explains the warehouse location management system used by the application. It focuses on how Gudang (warehouse) entities are modeled, how they relate to InventoryLocation records, and how inventory movements track stock across locations. It also documents current capabilities for location assignment, availability checks, access control, and reporting, while clearly separating implemented behavior from future enhancement opportunities such as capacity limits, temperature controls, security levels, and explicit parent-child location hierarchies.

The system currently supports:
- Master warehouses via the `Gudang` model.
- Logical storage locations via the `InventoryLocation` model with two types: `WAREHOUSE` and `DIVISION`.
- Item default locations and per-location stock balances.
- Append-only inventory movement tracking with idempotency and reversals.
- Stock adjustments with approval workflows.
- Basic location-based access control through roles and permissions.

It does not yet implement:
- Explicit parent-child hierarchy between locations.
- Capacity limits per location.
- Temperature or environmental controls.
- Security levels per location.
- Operational status beyond active/inactive.

## Project Structure
The warehouse and location features span database schema definitions, backend models, controllers, and routes. The most relevant areas are:

- Database schema: defines `Gudang`, `InventoryLocation`, `InventoryMovement`, `StockBalance`, and related models.
- Warehouse master API: CRUD endpoints for `Gudang`.
- Inventory location API: mapping warehouses and divisions to logical locations, listing locations, setting item defaults, posting movements, and managing stock adjustments.

```mermaid
graph TB
subgraph "Database Schema"
Gudang["Gudang<br/>Master warehouse"]
InventoryLocation["InventoryLocation<br/>Logical storage location"]
InventoryMovement["InventoryMovement<br/>Append-only movement ledger"]
StockBalance["StockBalance<br/>Per-item per-location balance"]
Item["Item<br/>Product master"]
end
subgraph "Backend API"
GudangController["Gudang Controller"]
InventoryController["Inventory Controller"]
GudangRoutes["/api/gudang/*"]
InventoryRoutes["/api/inventory/*"]
end
GudangController --> Gudang
InventoryController --> InventoryLocation
InventoryController --> InventoryMovement
InventoryController --> StockBalance
InventoryController --> Item
GudangRoutes --> GudangController
InventoryRoutes --> InventoryController
```

**Diagram sources**
- [schema.prisma:337-350](file://backend/prisma/schema.prisma#L337-L350)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [gudang.ts (controller):20-130](file://backend/src/controller/gudang/gudang.ts#L20-L130)
- [inventory.ts (controller):81-458](file://backend/src/controller/inventory/inventory.ts#L81-L458)

**Section sources**
- [schema.prisma:337-350](file://backend/prisma/schema.prisma#L337-L350)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [gudang.ts (controller):20-130](file://backend/src/controller/gudang/gudang.ts#L20-L130)
- [inventory.ts (controller):81-458](file://backend/src/controller/inventory/inventory.ts#L81-L458)

## Core Components
This section summarizes the core data structures and their responsibilities.

### Gudang (Warehouse Master)
- Purpose: Represents a physical or logical warehouse master.
- Key fields: identifier, unique code, name, active flag, timestamps.
- Relationships:
  - Links to legacy `Barang` records that may still carry a warehouse reference.
  - Links to historical warehouse movement records (`RiwayatMutasiGudang`).
  - Links to allowed item types stored in `GudangJenisItem`.
  - One-to-one logical mapping to an `InventoryLocation` record of type `WAREHOUSE`.

Current attributes do not include capacity, temperature, security level, or operational state beyond active/inactive.

**Section sources**
- [schema.prisma:337-350](file://backend/prisma/schema.prisma#L337-L350)
- [schema.prisma:352-363](file://backend/prisma/schema.prisma#L352-L363)
- [schema.prisma:365-387](file://backend/prisma/schema.prisma#L365-L387)
- [gudang.ts (model):50-107](file://backend/src/model/gudang/gudang.ts#L50-L107)

### InventoryLocation (Logical Storage Location)
- Purpose: Represents a concrete storage location where stock is tracked.
- Types:
  - `WAREHOUSE`: tied to a `Gudang`.
  - `DIVISION`: tied to a production division (`Divisi`).
- Key fields: unique code, name, type, owner identifiers, active flag, timestamps.
- Relationships:
  - Incoming and outgoing inventory movements.
  - Default location for items.
  - Per-location stock balances.
  - Sessions and lines for WIP stocktakes.
  - Links to finished goods receipts, customer shipments, and returns.

There is no explicit parent-child relationship field; hierarchy must be represented at the application layer if needed.

**Section sources**
- [schema.prisma:1275-1278](file://backend/prisma/schema.prisma#L1275-L1278)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [inventory.ts (model):70-98](file://backend/src/model/inventory/inventory.ts#L70-L98)

### InventoryMovement (Append-only Movement Ledger)
- Purpose: Records every change in inventory quantity, including transfers, openings, production consumption, adjustments, reversals, and other business events.
- Key fields: item or product reference, batch reference, source and destination locations, quantity, idempotency key, source type and ID, reason, user, timestamp, optional reversal link, optional group UUID.
- Guarantees:
  - Idempotent writes using `idempotencyKey`.
  - Reversal support without deleting original movements.
  - Indexed queries by item, barang, batch, and locations.

**Section sources**
- [schema.prisma:1280-1290](file://backend/prisma/schema.prisma#L1280-L1290)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [inventory.ts (model):268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)

### StockBalance (Per-Location Stock Snapshot)
- Purpose: Tracks the current quantity of an item at a specific location.
- Key fields: composite balance key, optional item/barang/batch/lots, location reference, quantity, update timestamp.
- Used by:
  - Availability checks before transfers or consumption.
  - Reporting per location.
  - Legacy migration into the new inventory model.

**Section sources**
- [schema.prisma:1461-1482](file://backend/prisma/schema.prisma#L1461-L1482)
- [inventory.ts (model):309-319](file://backend/src/model/inventory/inventory.ts#L309-L319)

### Item and Default Inventory Location
- Purpose: Defines product masters and optionally assigns a default inventory location.
- Behavior:
  - If a default location already has stock, it must be moved out before changing the default.
  - During first-time mapping, legacy balances can be migrated as opening movements into the new location.

**Section sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [inventory.ts (model):158-241](file://backend/src/model/inventory/inventory.ts#L158-L241)

## Architecture Overview
The warehouse location system follows a layered architecture:

- Routes define HTTP endpoints and enforce authentication and permissions.
- Controllers validate input, map requests to domain functions, and serialize responses.
- Models encapsulate business logic, transactions, and database operations.
- Prisma schema defines the relational structure and indexes.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Express Routes"
participant Controller as "Inventory Controller"
participant Model as "Inventory Model"
participant DB as "Prisma / Database"
Client->>Routes : POST /api/inventory/movements
Routes->>Controller : postInventoryMovementHandler
Controller->>Controller : validate inputs and permissions
Controller->>Model : postInventoryMovement(...)
Model->>DB : create InventoryMovement
Model->>DB : update StockBalance
DB-->>Model : success
Model-->>Controller : movement result
Controller-->>Client : 201 JSON movement
```

**Diagram sources**
- [inventory.ts (routes):24-33](file://backend/src/routes/inventory.ts#L24-L33)
- [inventory.ts (controller):233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)
- [inventory.ts (model):268-307](file://backend/prisma/schema.prisma#L1409-L1459)

## Detailed Component Analysis

### Gudang (Warehouse) Entity Structure
The `Gudang` entity is the master definition of a warehouse. When created or updated, the system ensures a corresponding `InventoryLocation` exists with type `WAREHOUSE`. The controller enforces:
- Unique warehouse code.
- Required name.
- Boolean active flag.
- Deactivation instead of deletion to preserve history.

```mermaid
classDiagram
class Gudang {
+number id
+string kode
+string name
+boolean isActive
+DateTime createdAt
+DateTime updatedAt
}
class InventoryLocation {
+number id
+string code
+string name
+enum type
+number gudangId
+boolean isActive
+DateTime createdAt
+DateTime updatedAt
}
Gudang "1" --> "1" InventoryLocation : "mapped by WH-{id}"
```

**Diagram sources**
- [schema.prisma:337-350](file://backend/prisma/schema.prisma#L337-L350)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [gudang.ts (model):50-107](file://backend/src/model/gudang/gudang.ts#L50-L107)

**Section sources**
- [schema.prisma:337-350](file://backend/prisma/schema.prisma#L337-L350)
- [gudang.ts (controller):29-105](file://backend/src/controller/gudang/gudang.ts#L29-L105)
- [gudang.ts (model):50-132](file://backend/src/model/gudang/gudang.ts#L50-L132)

### InventoryLocation and Location Hierarchy
Currently, `InventoryLocation` does not have a parent-child relationship field. Locations are either:
- Tied to a warehouse via `gudangId`.
- Tied to a division via `divisiId`.

If hierarchical organization is required, it should be added as a `parentLocationId` foreign key referencing another `InventoryLocation`. Until then, hierarchy can only be represented conceptually in application code or through naming conventions.

```mermaid
flowchart TD
Start(["Define Location Needs"]) --> TypeCheck{"WAREHOUSE or DIVISION?"}
TypeCheck --> |WAREHOUSE| MapWh["Map to InventoryLocation with type WAREHOUSE"]
TypeCheck --> |DIVISION| MapDiv["Map to InventoryLocation with type DIVISION"]
MapWh --> ActiveCheck{"Location active?"}
MapDiv --> ActiveCheck
ActiveCheck --> |Yes| UseLocation["Use location for stock tracking"]
ActiveCheck --> |No| Error["Reject operation with LOCATION_NOT_FOUND"]
```

**Diagram sources**
- [inventory.ts (model):70-122](file://backend/src/model/inventory/inventory.ts#L70-L122)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)

**Section sources**
- [schema.prisma:1275-1278](file://backend/prisma/schema.prisma#L1275-L1278)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [inventory.ts (model):70-122](file://backend/src/model/inventory/inventory.ts#L70-L122)

### Location Attributes: Capacity, Temperature, Security, Operational Status
Implemented attributes:
- Code and name.
- Type: `WAREHOUSE` or `DIVISION`.
- Owner: warehouse or division.
- Active/inactive flag.

Not implemented:
- Capacity limit.
- Temperature control.
- Security level.
- Operational status beyond active/inactive.

Recommendation:
- Add fields such as `capacityLimit`, `temperatureMin`, `temperatureMax`, `securityLevel`, and `operationalStatus` to `InventoryLocation`.
- Add validation in the inventory controller and model to enforce constraints during placement and transfer.

**Section sources**
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [inventory.ts (controller):233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)

### Setting Up Complex Warehouse Structures
Current setup steps:
1. Create a `Gudang` master record.
2. Ensure a mapped `InventoryLocation` of type `WAREHOUSE` exists.
3. Optionally set allowed item types for the warehouse via `GudangJenisItem`.
4. Assign a default inventory location to items when appropriate.
5. Post opening or transfer movements to populate stock.

Example workflow:
- Create warehouse master.
- Map warehouse to logical location.
- Set item default location.
- Post opening movement to initialize stock.
- Transfer stock between locations as needed.

**Section sources**
- [gudang.ts (controller):29-48](file://backend/src/controller/gudang/gudang.ts#L29-L48)
- [gudang.ts (model):50-74](file://backend/src/model/gudang/gudang.ts#L50-L74)
- [inventory.ts (controller):89-129](file://backend/src/controller/inventory/inventory.ts#L89-L129)
- [inventory.ts (model):158-241](file://backend/src/model/inventory/inventory.ts#L158-L241)

### Assigning Items to Specific Locations
Items can be assigned to a default location. Before changing a default location:
- Any existing stock at the old default location must be moved out.
- Legacy balances are reconciled by creating opening movements when mapping an item for the first time.

```mermaid
flowchart TD
Start(["Set Default Location"]) --> CheckOld["Has old default location?"]
CheckOld --> |Yes| CheckStock["Check stock at old location"]
CheckStock --> |Non-zero| MoveFirst["Move stock out first"]
CheckStock --> |Zero| UpdateDefault["Update default location"]
CheckOld --> |No| MigrateLegacy["Migrate legacy balance as OPENING movement"]
MigrateLegacy --> UpdateDefault
UpdateDefault --> End(["Done"])
```

**Diagram sources**
- [inventory.ts (model):158-241](file://backend/src/model/inventory/inventory.ts#L158-L241)

**Section sources**
- [inventory.ts (model):158-241](file://backend/src/model/inventory/inventory.ts#L158-L241)

### Managing Location Availability
Availability is checked against `StockBalance` for the target location. Transfers and consumption validate sufficient stock before proceeding. The system:
- Aggregates available quantities across lot rows.
- Rejects operations when insufficient stock exists.
- Uses idempotency keys to prevent duplicate movements.

```mermaid
flowchart TD
Start(["Transfer or Consume"]) --> Validate["Validate inputs and permissions"]
Validate --> CheckSource["Check source location balance"]
CheckSource --> Sufficient{"Sufficient stock?"}
Sufficient --> |No| Insufficient["Throw INSUFFICIENT_STOCK"]
Sufficient --> |Yes| CreateMovement["Create append-only movement"]
CreateMovement --> UpdateBalance["Update StockBalance"]
UpdateBalance --> Done(["Success"])
```

**Diagram sources**
- [inventory.ts (model):321-342](file://backend/src/model/inventory/inventory.ts#L321-L342)
- [inventory.ts (model):503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)
- [inventory.ts (controller):233-302](file://backend/src/controller/inventory/inventory.ts#L233-L302)

**Section sources**
- [inventory.ts (model):321-342](file://backend/src/model/inventory/inventory.ts#L321-L342)
- [inventory.ts (model):503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)

### Integration with Inventory Movements
Every stock change is recorded in `InventoryMovement`. The controller supports:
- Manual opening movements.
- Manual transfers between locations.
- Manual adjustments.
- Reversals that create a new movement linked to the original.

The model provides:
- Movement listing with filters by item, barang, or location.
- Balance aggregation per location.
- Warehouse-specific balance summaries.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Inventory Controller"
participant Model as "Inventory Model"
participant DB as "Database"
Client->>Controller : GET /api/inventory/movements
Controller->>Model : listInventoryMovements(filters)
Model->>DB : query InventoryMovement with joins
DB-->>Model : movement rows
Model-->>Controller : serialized movements
Controller-->>Client : 200 JSON movements
```

**Diagram sources**
- [inventory.ts (controller):208-231](file://backend/src/controller/inventory/inventory.ts#L208-L231)
- [inventory.ts (model):268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)

**Section sources**
- [inventory.ts (controller):208-231](file://backend/src/controller/inventory/inventory.ts#L208-L231)
- [inventory.ts (model):268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)

### Reporting Capabilities for Location-Based Analytics
Available reporting helpers:
- List inventory movements filtered by item, barang, or location.
- Get inventory balances by item, barang, or location.
- Get item summary of incoming/outgoing/net quantities over a date range.
- Get total inventory per item across active locations.
- Get warehouse-specific item balances.

These functions enable basic analytics such as:
- Stock position per location.
- Inbound and outbound trends per item.
- Total stock across all active locations.

**Section sources**
- [inventory.ts (model):268-307](file://backend/src/model/inventory/inventory.ts#L268-L307)
- [inventory.ts (model):631-759](file://backend/src/model/inventory/inventory.ts#L631-L759)
- [inventory.ts (controller):131-206](file://backend/src/controller/inventory/inventory.ts#L131-L206)

### Location-Based Access Controls
Access control is enforced at the route and controller layers:
- Warehouse master endpoints require admin authorization.
- Inventory endpoints require specific permissions:
  - `INVENTORY_VIEW` for reading locations, balances, movements, and summaries.
  - `INVENTORY_MOVE` for transferring stock between locations.
  - `INVENTORY_ADJUST` for adjustments and reversals.
  - `INVENTORY_ADJUST_APPROVE` for approving/rejecting adjustments.
  - `INVENTORY_LOCATION_MANAGE` for mapping locations and setting item defaults.

Division-scoped users are restricted to their division’s location unless they have admin or approver privileges.

**Section sources**
- [gudang.ts (routes):15-19](file://backend/src/routes/gudang.ts#L15-L19)
- [inventory.ts (routes):24-58](file://backend/src/routes/inventory.ts#L24-L58)
- [inventory.ts (controller):277-282](file://backend/src/controller/inventory/inventory.ts#L277-L282)
- [inventory.ts (controller):304-332](file://backend/src/controller/inventory/inventory.ts#L304-L332)

### Capacity Planning and Optimization Suggestions
Current implementation does not enforce capacity limits or environmental constraints. To add capacity planning:
- Add capacity-related fields to `InventoryLocation`.
- Validate available capacity before placing or transferring stock.
- Surface utilization metrics in reports.

For optimization suggestions:
- Group high-turnover items near dispatch locations.
- Separate hazardous or sensitive items into controlled zones once security and temperature fields are added.
- Use item default locations to streamline receiving and picking.
- Monitor location utilization and rebalance stock periodically.

[No sources needed since this section provides general guidance]

## Dependency Analysis
The following diagram shows how components depend on each other:

```mermaid
graph LR
Routes_Gudang["/api/gudang/*"] --> Controller_Gudang["Gudang Controller"]
Controller_Gudang --> Model_Gudang["Gudang Model"]
Model_Gudang --> Schema_Gudang["Gudang & InventoryLocation"]
Routes_Inventory["/api/inventory/*"] --> Controller_Inventory["Inventory Controller"]
Controller_Inventory --> Model_Inventory["Inventory Model"]
Model_Inventory --> Schema_Inventory["InventoryLocation, InventoryMovement, StockBalance"]
```

**Diagram sources**
- [gudang.ts (routes):15-19](file://backend/src/routes/gudang.ts#L15-L19)
- [gudang.ts (controller):20-130](file://backend/src/controller/gudang/gudang.ts#L20-L130)
- [gudang.ts (model):42-132](file://backend/src/model/gudang/gudang.ts#L42-L132)
- [inventory.ts (routes):24-58](file://backend/src/routes/inventory.ts#L24-L58)
- [inventory.ts (controller):81-458](file://backend/src/controller/inventory/inventory.ts#L81-L458)
- [inventory.ts (model):30-122](file://backend/src/model/inventory/inventory.ts#L30-L122)

**Section sources**
- [gudang.ts (routes):15-19](file://backend/src/routes/gudang.ts#L15-L19)
- [inventory.ts (routes):24-58](file://backend/src/routes/inventory.ts#L24-L58)

## Performance Considerations
- Movement queries are indexed by item, barang, batch, and location pairs to support efficient filtering.
- Balance aggregation uses grouped queries to minimize application-side computation.
- Idempotency keys prevent duplicate writes and reduce reconciliation overhead.
- Large movement histories should be paginated using the `take` parameter.
- Avoid querying all locations at once; filter by warehouse or division when possible.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and resolutions:
- `LOCATION_NOT_FOUND`: The referenced location is missing or inactive. Verify the location exists and is active.
- `ITEM_NOT_FOUND`: The item identifier is invalid. Confirm the item exists.
- `INSUFFICIENT_STOCK`: Not enough stock at the source location. Move stock into the source location or reduce the requested quantity.
- `IDEMPOTENCY_CONFLICT`: A movement with the same idempotency key already exists with different parameters. Generate a unique key per request.
- `SCOPE_DENIED`: The user lacks permission for the requested action. Check role and permission assignments.
- `ADJUSTMENT_NOT_FOUND` / `ADJUSTMENT_ALREADY_REVIEWED` / `STALE_ADJUSTMENT`: Adjustment workflow state issues. Review adjustment status and approvals.

**Section sources**
- [inventory.ts (controller):57-79](file://backend/src/controller/inventory/inventory.ts#L57-L79)
- [inventory.ts (model):5-28](file://backend/src/model/inventory/inventory.ts#L5-L28)

## Conclusion
The warehouse location management system provides a solid foundation for tracking inventory across warehouses and divisions using logical locations and append-only movements. While it currently lacks explicit hierarchy, capacity limits, temperature controls, security levels, and advanced operational statuses, its design allows these features to be added incrementally. For now, operators should rely on active/inactive flags, location types, and permission-based access controls to manage warehouse operations safely and accurately.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Reference Summary

#### Warehouse Master Endpoints
- `GET /api/gudang`
- `POST /api/gudang`
- `PUT /api/gudang/:id`
- `DELETE /api/gudang/:id`
- `PUT /api/gudang/:id/jenis`

Permissions:
- Read: authenticated and authorized.
- Write/Delete/Jenis: admin-only.

**Section sources**
- [gudang.ts (routes):15-19](file://backend/src/routes/gudang.ts#L15-L19)
- [gudang.ts (controller):20-130](file://backend/src/controller/gudang/gudang.ts#L20-L130)

#### Inventory Location and Movement Endpoints
- `GET /api/inventory/locations`
- `POST /api/inventory/locations/warehouse`
- `POST /api/inventory/locations/division`
- `GET /api/inventory/items/unmapped-legacy`
- `PUT /api/inventory/items/:itemId/default-location`
- `GET /api/inventory/balances`
- `POST /api/inventory/items/summary`
- `POST /api/inventory/items/totals`
- `GET /api/inventory/movements`
- `POST /api/inventory/movements`
- `POST /api/inventory/movements/:id/reverse`
- `GET /api/inventory/adjustments`
- `POST /api/inventory/adjustments`
- `POST /api/inventory/adjustments/:id/approve`
- `POST /api/inventory/adjustments/:id/reject`

Permissions:
- View: `INVENTORY_VIEW`.
- Move: `INVENTORY_MOVE`.
- Adjust: `INVENTORY_ADJUST`.
- Approve: `INVENTORY_ADJUST_APPROVE`.
- Manage locations: `INVENTORY_LOCATION_MANAGE`.

**Section sources**
- [inventory.ts (routes):24-58](file://backend/src/routes/inventory.ts#L24-L58)
- [inventory.ts (controller):81-458](file://backend/src/controller/inventory/inventory.ts#L81-L458)