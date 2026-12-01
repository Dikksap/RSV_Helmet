# Warehouse Operations

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [gudang.ts](file://backend/src/model/gudang/gudang.ts)
- [gudang controller](file://backend/src/controller/gudang/gudang.ts)
- [mutasiGudang model](file://backend/src/model/mutasiGudang/mutasiGudang.ts)
- [mutasiGudang controller](file://backend/src/controller/mutasiGudang/mutasiGudang.ts)
- [wipTransfer model](file://backend/src/model/wipTransfer/wipTransfer.ts)
- [wipTransfer controller](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts)
- [PRD inventory section](file://.agents/PRD.md)
- [agent domain rules](file://.github/agents/rsv-backend.agent.md)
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
This document explains warehouse operations for the RSV Helmet system, focusing on item receipts, dispatches, inter-warehouse transfers, and Work-in-Process WIP transfers between production stages or divisions. It documents the Gudang warehouse entity, location-based inventory management through InventoryLocation and InventoryMovement, approval workflows for WIP transfers, audit logging, capacity and multi-warehouse considerations, and integration points with production orders, quality control, and sales fulfillment.

The system uses append-only movement history, idempotent ledger entries, FIFO lot allocation, and role-based authorization to keep inventory balances consistent across locations, production stages, QC, repair, shipments, and adjustments.

## Project Structure
Warehouse-related functionality is implemented across Prisma data models, backend controllers, and business logic modules:

- Data model definitions are centralized in the Prisma schema.
- Warehouse master and type restrictions are handled by the Gudang module.
- Item-level warehouse movements use RiwayatMutasiGudang and the MutasiGudang service.
- WIP transfers between divisions or production stages use WipTransfer, PemakaianMaterialItem, ProductionRouting, and InventoryMovement.
- Real-time visibility and balance tracking rely on InventoryLocation, StockBalance, and InventoryMovement.

```mermaid
graph TB
subgraph "Data Layer"
Schema["Prisma Schema<br/>Gudang, Barang, InventoryLocation,<br/>InventoryMovement, StockBalance,<br/>WipTransfer, PemakaianMaterialItem"]
end
subgraph "Service Layer"
GudangModel["Gudang Model<br/>create/update/deactivate"]
MutasiModel["MutasiGudang Model<br/>single/bulk moves"]
WipModel["WipTransfer Model<br/>create/approve/FIFO"]
end
subgraph "API Layer"
GudangController["Gudang Controller"]
MutasiController["MutasiGudang Controller"]
WipController["WipTransfer Controller"]
end
Schema --> GudangModel
Schema --> MutasiModel
Schema --> WipModel
GudangController --> GudangModel
MutasiController --> MutasiModel
WipController --> WipModel
```

**Diagram sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)
- [gudang.ts:1-133](file://backend/src/model/gudang/gudang.ts#L1-L133)
- [mutasiGudang model:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [wipTransfer model:1-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L800)

**Section sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)
- [gudang.ts:1-133](file://backend/src/model/gudang/gudang.ts#L1-L133)
- [mutasiGudang model:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [wipTransfer model:1-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L800)

## Core Components
- Gudang: Master warehouse entity representing storage locations. Each Gudang maps to an InventoryLocation of type WAREHOUSE.
- InventoryLocation: Location hierarchy node used for real-time stock balances and movement tracking.
- InventoryMovement: Append-only ledger recording all inventory changes with idempotency keys, source context, timestamps, and reversal links.
- StockBalance: Aggregated per-location balances derived from InventoryMovement.
- RiwayatMutasiGudang: Legacy append-only record of physical item moves between warehouses.
- WipTransfer: Approval-driven transfer workflow for moving items between divisions or production stages, backed by FIFO allocation and routing validation.
- PemakaianMaterialItem: Lot-level WIP balance used as the source for WIP transfers.

Key responsibilities:
- Gudang manages warehouse metadata and allowed item types.
- MutasiGudang handles single and bulk warehouse moves for finished goods or tracked items.
- WipTransfer manages creation, approval, rejection, and execution of WIP transfers with authorization checks and audit trails.
- InventoryMovement and StockBalance provide unified, auditable, real-time inventory visibility.

**Section sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)
- [PRD inventory section:174-186](file://.agents/PRD.md#L174-L186)

## Architecture Overview
The warehouse architecture separates master data, movement history, and real-time inventory ledgers while enforcing approvals and auditability.

```mermaid
graph TB
Client["Client App"]
API["Backend API"]
GudangSvc["Gudang Service"]
MutasiSvc["MutasiGudang Service"]
WipSvc["WipTransfer Service"]
InvSvc["Inventory Service"]
DB["Database"]
Client --> API
API --> GudangSvc
API --> MutasiSvc
API --> WipSvc
WipSvc --> InvSvc
GudangSvc --> DB
MutasiSvc --> DB
WipSvc --> DB
InvSvc --> DB
```

**Diagram sources**
- [gudang.ts:1-133](file://backend/src/model/gudang/gudang.ts#L1-L133)
- [mutasiGudang model:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [wipTransfer model:1-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L800)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)

## Detailed Component Analysis

### Gudang Warehouse Entity
Gudang represents a physical or logical warehouse. Creating or updating a Gudang automatically synchronizes its corresponding InventoryLocation so that real-time inventory can be tracked at the location level. Gudang also supports restricting which item types can be stored via GudangJenisItem.

Key behaviors:
- List warehouses with scoped counts based on status visibility.
- Create warehouse and its default InventoryLocation.
- Update warehouse metadata and sync InventoryLocation name and active state.
- Deactivate warehouse without deleting historical records.
- Set allowed item types for the warehouse.

```mermaid
flowchart TD
Start(["Create Gudang"]) --> Validate["Validate kode and name"]
Validate --> TxStart["Start Transaction"]
TxStart --> CreateGudang["Insert Gudang"]
CreateGudang --> SyncLocation["Upsert InventoryLocation<br/>type=WAREHOUSE"]
SyncLocation --> ReturnGudang["Return Gudang with counts and jenisItems"]
```

**Diagram sources**
- [gudang.ts:50-74](file://backend/src/model/gudang/gudang.ts#L50-L74)
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)

**Section sources**
- [gudang.ts:1-133](file://backend/src/model/gudang/gudang.ts#L1-L133)
- [gudang controller:1-131](file://backend/src/controller/gudang/gudang.ts#L1-L131)
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)

### Item Receipts into Inventory
Receipts can occur through multiple channels:
- Finished goods receipt linked to production output.
- Direct WIP adjustment for initial or corrective balances.
- Transfer approvals that allocate WIP lots and post movements.

The system prefers posting through inventory helpers rather than direct inserts to maintain balance invariants and idempotency.

```mermaid
sequenceDiagram
participant User as "User"
participant API as "API"
participant Wip as "WipTransfer Service"
participant Inv as "Inventory Service"
participant DB as "Database"
User->>API : Submit receipt or transfer request
API->>Wip : createWipTransfer or approveWipTransfer
Wip->>DB : Lock rows and validate routing/FIFO
Wip->>Inv : Post paired source/destination movements
Inv->>DB : Insert InventoryMovement + update StockBalance
DB-->>Wip : Confirm ledger updates
Wip-->>API : Return approved transfer with audit fields
API-->>User : Success response with movement references
```

**Diagram sources**
- [wipTransfer model:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [wipTransfer model:653-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L800)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

**Section sources**
- [agent domain rules:17-25](file://.github/agents/rsv-backend.agent.md#L17-L25)
- [wipTransfer model:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [wipTransfer model:653-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L800)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

### Outbound Shipments and Dispatches
Outbound dispatches are represented by shipment entities and their lines, which consume inventory from specific locations. The schema includes CustomerShipment and ShipmentReturn, linking to InventoryMovement and StockBalance through location-based tracking.

Operational flow:
- Select available stock at the outbound location.
- Reserve or consume stock via inventory movements.
- Record shipment lines and update balances atomically.
- Support returns with inspection states and reversal movements.

```mermaid
flowchart TD
StartShip["Start Shipment"] --> CheckStock["Check StockBalance at destination location"]
CheckStock --> Enough{"Enough stock?"}
Enough --> |No| Error["Reject shipment due to insufficient stock"]
Enough --> |Yes| PostMovements["Post InventoryMovement<br/>from location to shipment"]
PostMovements --> UpdateBalances["Update StockBalance"]
UpdateBalances --> RecordLines["Record CustomerShipmentLine"]
RecordLines --> Complete["Complete shipment"]
```

**Diagram sources**
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)

**Section sources**
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)

### Inter-Warehouse Transfers
Inter-warehouse transfers move individual tracked items between warehouses using RiwayatMutasiGudang. The MutasiGudang service ensures atomic updates and prevents invalid moves such as same-source-to-same-destination.

Key behaviors:
- Single-item transfer with explicit source and optional destination.
- Bulk transfer with automatic source resolution and all-or-nothing semantics.
- History appended with user attribution and timestamps.
- Cache invalidation after successful moves.

```mermaid
flowchart TD
StartMove["Submit Move Request"] --> ValidateInput["Validate barangId/kodeBarang and gudang IDs"]
ValidateInput --> AtomicTx["Start Transaction"]
AtomicTx --> CheckCurrentLoc["Check current Barang.gudangId"]
CheckCurrentLoc --> ValidMove{"Valid move?"}
ValidMove --> |No| Reject["Return error: invalid source or same location"]
ValidMove --> |Yes| UpdateBarang["Update Barang.gudangId"]
UpdateBarang --> AppendHistory["Append RiwayatMutasiGudang"]
AppendHistory --> InvalidateCache["Invalidate barang cache"]
InvalidateCache --> ReturnResult["Return mutation result"]
```

**Diagram sources**
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)
- [mutasiGudang model:90-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L90-L144)

**Section sources**
- [mutasiGudang model:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [mutasiGudang controller:1-171](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L1-L171)

### WIP Transfer Workflow
WIP transfers move items between divisions or production stages. They require approval, enforce routing constraints, and allocate FIFO lots from PemakaianMaterialItem.

Core steps:
- Resolve direction KIRIM or MINTA and division roles.
- Validate items, quantities, and availability.
- Enforce production routing stage transitions.
- Lock source items and FIFO lots.
- Approve or reject with audit fields.
- On approval, allocate lots and post inventory movements.

```mermaid
sequenceDiagram
participant Creator as "Creator"
participant API as "WipTransfer API"
participant Model as "WipTransfer Model"
participant Routing as "ProductionRouting"
participant Inv as "Inventory Service"
participant DB as "Database"
Creator->>API : Create WIP transfer
API->>Model : createWipTransfer(input, access)
Model->>Model : resolveArahDanDivisi()
Model->>Model : validateItems()
Model->>Model : pastikanWipCukup()
Model->>DB : Insert WipTransfer + items
Model-->>API : Draft transfer
Creator->>API : Approve transfer
API->>Model : approveWipTransfer(id, input, access)
Model->>Model : pastikanBolehApprove()
Model->>Routing : Validate routing stage transition
Model->>DB : Lock WipTransfer row
Model->>DB : Lock item rows and FIFO lots
Model->>Inv : Post paired movements
Inv->>DB : Insert InventoryMovement + update StockBalance
Model-->>API : Approved transfer with allocations
```

**Diagram sources**
- [wipTransfer model:218-307](file://backend/src/model/wipTransfer/wipTransfer.ts#L218-L307)
- [wipTransfer model:325-396](file://backend/src/model/wipTransfer/wipTransfer.ts#L325-L396)
- [wipTransfer model:425-458](file://backend/src/model/wipTransfer/wipTransfer.ts#L425-L458)
- [wipTransfer model:485-508](file://backend/src/model/wipTransfer/wipTransfer.ts#L485-L508)
- [wipTransfer model:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [wipTransfer model:653-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L800)

**Section sources**
- [wipTransfer model:1-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L800)
- [wipTransfer controller:1-239](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L239)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)

### Approval Processes and Authorization Checks
Authorization is enforced at multiple layers:
- Role-based admin vs non-admin behavior.
- Division-scoped access for creating and approving transfers.
- Direction-aware approver eligibility (MINTA requires origin division; KIRIM requires destination division).
- Rejection locks the transfer and clears approved allocations.

Audit logging:
- WipTransfer stores userId, approvedById, approvedAt, and keterangan.
- InventoryMovement stores userId, occurredAt, sourceType, sourceId, reason, and reversalOfId.
- RiwayatMutasiGudang stores userId, tanggal, and keterangan.

```mermaid
flowchart TD
StartApproval["Approve WIP Transfer"] --> CheckAccess["Check access and division role"]
CheckAccess --> Eligible{"Eligible approver?"}
Eligible --> |No| Deny["Reject with AKSES_DITOLAK"]
Eligible --> |Yes| CheckStatus["Check transfer status"]
CheckStatus --> Locked{"Already rejected?"}
Locked --> |Yes| Error["Return TRANSFER_TERKUNCI"]
Locked --> |No| ValidateApproval["Validate approved quantities"]
ValidateApproval --> RouteCheck{"Routing valid?"}
RouteCheck --> |No| Error2["Return ROUTING_INVALID"]
RouteCheck --> |Yes| AllocateFIFO["Allocate FIFO lots"]
AllocateFIFO --> PostLedger["Post InventoryMovement"]
PostLedger --> AuditFields["Set approvedById/approvedAt"]
AuditFields --> Done["Return approved transfer"]
```

**Diagram sources**
- [wipTransfer model:485-508](file://backend/src/model/wipTransfer/wipTransfer.ts#L485-L508)
- [wipTransfer model:653-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L800)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

**Section sources**
- [wipTransfer model:485-508](file://backend/src/model/wipTransfer/wipTransfer.ts#L485-L508)
- [wipTransfer model:653-800](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L800)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

### Practical Examples

#### Receiving Items into Inventory
- Use production realization or finished goods receipt flows to create inventory movements.
- For initial WIP balances, use direct WIP adjustment endpoints to create PemakaianMaterialItem and StockBalance.
- Always prefer helper functions that post InventoryMovement and update StockBalance atomically.

References:
- WIP adjustment endpoint path: [wipTransfer controller:150-237](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L150-L237)
- Movement model path: [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

#### Processing Outbound Shipments
- Verify StockBalance at the outbound location.
- Post InventoryMovement from the outbound location to the shipment context.
- Record shipment lines and return handling.

References:
- Shipment and return entities: [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)

#### Executing Internal Transfers
- For finished goods or tracked items: use MutasiGudang single or bulk endpoints.
- For WIP between divisions: create WipTransfer, then approve it to allocate lots and post movements.

References:
- MutasiGudang single/bulk paths: [mutasiGudang controller:23-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L101)
- WipTransfer create/approve paths: [wipTransfer controller:83-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L83-L147)

**Section sources**
- [wipTransfer controller:83-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L83-L147)
- [wipTransfer controller:150-237](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L150-L237)
- [mutasiGudang controller:23-101](file://backend/src/controller/mutasiGudang/mutasiGudang.ts#L23-L101)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

### Integration Points

#### Production Orders
- WIP transfers are validated against active ProductionRouting stages to ensure items only move to the next valid stage.
- ProductionOrder and related scheduling structures drive work orders and realization, which feed WIP availability.

References:
- Routing validation: [wipTransfer model:735-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L735-L784)
- Production order models: [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)

#### Quality Control
- Quality inspections and rejects are linked to items and production outputs.
- WIP rejects and repair attempts integrate with inventory movements and stock balances.

References:
- Quality models: [schema.prisma:20-115](file://backend/prisma/schema.prisma#L20-L115)

#### Sales Fulfillment
- Customer shipments and returns consume inventory from designated locations and support reversal flows.

References:
- Shipment models: [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)

**Section sources**
- [wipTransfer model:735-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L735-L784)
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:20-115](file://backend/prisma/schema.prisma#L20-L115)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)

### Capacity Management, Location Hierarchy, and Multi-Warehouse Scenarios
- Gudang supports multiple warehouses with isActive flags and allowed item types.
- InventoryLocation provides hierarchical location nodes for warehouses, divisions, QC, repair, and other operational areas.
- StockBalance tracks quantity per item/batch/lot/location, enabling multi-warehouse visibility.
- InventoryMovement provides append-only audit trails with idempotency keys and reversal support.

Capacity considerations:
- Warehouse capacity is not enforced by a dedicated capacity column in Gudang; instead, capacity planning is reflected in production scheduling and routing.
- Operational limits should be enforced at the application layer using StockBalance thresholds and business rules.

Multi-warehouse scenarios:
- Use Gudang for high-level warehouse grouping.
- Use InventoryLocation for precise location tracking.
- Use RiwayatMutasiGudang for legacy item-level warehouse moves.
- Use InventoryMovement for unified ledger across all movement types.

**Section sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)
- [PRD inventory section:174-186](file://.agents/PRD.md#L174-L186)

### Real-Time Visibility and Synchronization
Real-time visibility is achieved through:
- StockBalance keyed by item, batch, lot, and location.
- InventoryMovement providing immutable history with indexes for efficient queries.
- Cache invalidation after warehouse mutations to keep UI and reports consistent.

Synchronization mechanisms:
- Transactions ensure atomicity of updates.
- Idempotency keys prevent duplicate postings.
- ReversalOfId enables correction flows without overwriting history.

**Section sources**
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [mutasiGudang model:73-74](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L73-L74)

## Dependency Analysis
The following diagram shows key dependencies among warehouse components:

```mermaid
graph LR
Gudang["Gudang"] --> InventoryLocation["InventoryLocation"]
Barang["Barang"] --> Gudang
RiwayatMutasiGudang["RiwayatMutasiGudang"] --> Barang
RiwayatMutasiGudang --> Gudang
WipTransfer["WipTransfer"] --> Divisi["Divisi"]
WipTransfer --> Item["Item"]
WipTransfer --> PemakaianMaterialItem["PemakaianMaterialItem"]
WipTransfer --> ProductionRouting["ProductionRouting"]
InventoryMovement["InventoryMovement"] --> InventoryLocation
StockBalance["StockBalance"] --> InventoryLocation
```

**Diagram sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)

**Section sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)

## Performance Considerations
- Prefer bulk operations where possible, such as bulk warehouse moves and aggregated queries.
- Use indexed fields for frequent filters: itemId, barangId, locationId, occurrence time, and source identifiers.
- Avoid bypassing inventory helpers to prevent inconsistent balances and missed cache invalidation.
- Limit page sizes and use pagination for large histories.
- Leverage transactions to reduce lock contention and ensure consistency.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid source location: Ensure Barang.gudangId matches the requested source before moving.
- Same source and destination: Prevent self-transfers by validating gudangAsalId !== gudangTujuanId.
- Insufficient WIP: Check PemakaianMaterialItem saldo per division; adjust initial balances if needed.
- Unauthorized approval: Verify approver division matches direction requirements.
- Routing violation: Ensure target division corresponds to the next valid stage in active routing.
- Duplicate or missing items: Validate item uniqueness and existence in transfer lines.
- Cache staleness: After warehouse mutations, clear cached data to reflect updated balances.

Error categories:
- MutasiError: Used by MutasiGudang for validation and business rule failures.
- WipTransferError: Used by WipTransfer for validation, authorization, and routing errors.
- WipTransferKurangError: Indicates insufficient WIP availability at the source division.

**Section sources**
- [mutasiGudang model:5-12](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L5-L12)
- [mutasiGudang model:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)
- [wipTransfer model:59-73](file://backend/src/model/wipTransfer/wipTransfer.ts#L59-L73)
- [wipTransfer model:425-458](file://backend/src/model/wipTransfer/wipTransfer.ts#L425-L458)
- [wipTransfer model:485-508](file://backend/src/model/wipTransfer/wipTransfer.ts#L485-L508)

## Conclusion
The warehouse operations in this system combine master warehouse definitions, append-only movement history, and real-time inventory ledgers to support item receipts, outbound shipments, and inter-warehouse transfers. WIP transfers add a robust approval workflow with division-scoped authorization, routing validation, and FIFO lot allocation. Together, these components provide reliable, auditable, and scalable inventory management across multiple warehouses, production stages, QC, repair, and sales fulfillment processes.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Key Data Models Summary
- Gudang: Warehouse master with isActive and allowed item types.
- InventoryLocation: Location node for real-time balances and movement tracking.
- InventoryMovement: Immutable ledger with idempotency and reversal support.
- StockBalance: Aggregated per-location balances.
- RiwayatMutasiGudang: Legacy item-level warehouse move history.
- WipTransfer: Approval-driven WIP transfer with audit fields and routing checks.
- PemakaianMaterialItem: Lot-level WIP balance used as transfer source.

**Section sources**
- [schema.prisma:337-363](file://backend/prisma/schema.prisma#L337-L363)
- [schema.prisma:1381-1476](file://backend/prisma/schema.prisma#L1381-L1476)
- [schema.prisma:1078-1136](file://backend/prisma/schema.prisma#L1078-L1136)