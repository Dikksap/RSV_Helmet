# Domain-Driven Design Organization

<cite>
**Referenced Files in This Document**   
- [app.ts](file://backend/src/app.ts)
- [AGENTS.md](file://backend/AGENTS.md)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [wipTransfer.ts](file://backend/src/model/wipTransfer/wipTransfer.ts)
- [inventory.ts](file://backend/src/model/inventory/inventory.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [pemakaianMaterial.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts)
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
This document explains how RSV Helmet organizes its backend around business domains rather than technical layers. The codebase groups related entities, rules, and data access by domain: production, inventory, quality control, master data, user management, WIP transfer, material consumption, and daily production reporting. Each domain has a corresponding controller directory under `src/controller/<domain>/`, a model directory under `src/model/<domain>/`, and often a route file under `src/routes/`.

The design emphasizes:
- Clear domain boundaries with shared infrastructure in `src/lib/`.
- Strong database contracts defined in Prisma schema.
- Explicit business rules inside domain models instead of controllers.
- Loose coupling through typed inputs, error classes, and transactional operations.
- Consistent naming conventions that make the codebase navigable.

## Project Structure
At a high level, the backend follows this request flow:
- Express middleware handles CORS, JSON parsing, and authentication.
- Route files register endpoints and attach middleware.
- Controllers validate HTTP input and delegate to domain models.
- Domain models implement business logic, enforce constraints, and call Prisma.
- Shared utilities handle Prisma clients, JWT, Redis, caching, and date helpers.

```mermaid
graph TB
Client["Client"] --> App["Express App<br/>src/app.ts"]
App --> Routes["Routes<br/>src/routes/*"]
Routes --> Controllers["Controllers<br/>src/controller/*"]
Controllers --> Models["Domain Models<br/>src/model/*"]
Models --> Prisma["Prisma Client<br/>generated/prisma"]
Models --> DB["MySQL Database<br/>prisma/schema.prisma"]
```

**Diagram sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [AGENTS.md:30-44](file://backend/AGENTS.md#L30-L44)

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [AGENTS.md:15-44](file://backend/AGENTS.md#L15-L44)

## Core Components
The main domain components are:

| Domain | Controller Directory | Model Directory | Primary Responsibilities |
|---|---|---|---|
| Production | `src/controller/production-order/` | `src/model/production-order/` | Production orders, items, capacity, realization, schedule overrides |
| Inventory | `src/controller/inventory/` | `src/model/inventory/` | Locations, movements, balances, adjustments, transfers |
| Quality Control | `src/controller/quality/` | `src/model/quality/` | Routing, inspections, rejects, repair assignments |
| WIP Transfer | `src/controller/wipTransfer/` | `src/model/wipTransfer/` | Inter-division WIP requests, approvals, allocation, routing checks |
| Material Consumption | `src/controller/pemakaianMaterial/` | `src/model/pemakaianMaterial/` | Division material receipts, usage, stock reconciliation |
| Master Data | Multiple directories such as `barang`, `item`, `product`, `variantproduk`, `gudang`, `divisi`, `karyawan` | Corresponding `model/<domain>/` directories | Products, variants, items, warehouses, divisions, employees |
| User Management | `src/controller/user/`, `src/controller/auth/`, `src/controller/role/` | `src/model/user/`, `src/model/role/` | Users, roles, permissions, authentication |

Each domain folder typically contains:
- A primary model file for core business logic.
- Supporting files for queries, resolvers, or subdomains.
- A matching controller file for HTTP handling.
- Tests under `tests/` named after the feature.

**Section sources**
- [AGENTS.md:15-44](file://backend/AGENTS.md#L15-L44)
- [AGENTS.md:58-83](file://backend/AGENTS.md#L58-L83)

## Architecture Overview
The system is organized by domain, not by layer. Controllers stay thin; they do not contain complex business rules. Domain models encapsulate state transitions, validation, transactions, and cross-domain interactions.

```mermaid
graph TB
subgraph "HTTP Layer"
App["Express App"]
Routes["Route Files"]
Controllers["Controller Files"]
end
subgraph "Domain Layer"
Production["Production Order Model"]
Inventory["Inventory Model"]
Quality["Quality Routing Model"]
Wip["WIP Transfer Model"]
Pemakaian["Material Consumption Model"]
end
subgraph "Data Layer"
Prisma["Prisma Client"]
Schema["Prisma Schema"]
Database["MySQL"]
end
App --> Routes --> Controllers
Controllers --> Production
Controllers --> Inventory
Controllers --> Quality
Controllers --> Wip
Controllers --> Pemakaian
Production --> Prisma
Inventory --> Prisma
Quality --> Prisma
Wip --> Prisma
Pemakaian --> Prisma
Prisma --> Schema
Schema --> Database
```

**Diagram sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [production-order.ts:1-10](file://backend/src/model/production-order/production-order.ts#L1-L10)
- [inventory.ts:1-10](file://backend/src/model/inventory/inventory.ts#L1-L10)
- [routing.ts:1-10](file://backend/src/model/quality/routing.ts#L1-L10)
- [wipTransfer.ts:1-14](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L14)
- [pemakaianMaterial.ts:1-12](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L12)

## Detailed Component Analysis

### Production Domain: ProductionOrder
The production domain centers on `ProductionOrder`, which represents a planning document for one period with multiple variant items. It also manages capacity per stage, daily realization, and schedule overrides.

Key modeling aspects:
- `ProductionOrder` stores order metadata, status, and total quantity.
- `ProductionOrderItem` links an order to a product variant with quantity and priority.
- Capacity stages are seeded automatically when an order is created.
- Realization records actual output per variant per day.
- Schedule target and allocation edits allow manual overrides while keeping automatic scheduling intact.

```mermaid
classDiagram
class ProductionOrder {
+number id
+string nomor
+string periode
+string label
+number totalQty
+StatusProductionOrder status
+DateTime mulaiProduksi
}
class ProductionOrderItem {
+number id
+number orderId
+number variantId
+number qty
+number priority
}
class ProductionCapacity {
+number id
+number orderId
+string stage
+number kapasitasWeekday
+number kapasitasSabtu
+number hariKerja
+number totalKapasitas
}
class ProductionRealization {
+number id
+number orderId
+number variantId
+DateTime tanggal
+number qty
+number reject
}
ProductionOrder "1" o-- "many" ProductionOrderItem : "has"
ProductionOrder "1" o-- "many" ProductionCapacity : "has"
ProductionOrder "1" o-- "many" ProductionRealization : "has"
```

**Diagram sources**
- [schema.prisma:598-646](file://backend/prisma/schema.prisma#L598-L646)
- [schema.prisma:685-701](file://backend/prisma/schema.prisma#L685-L701)
- [schema.prisma:729-748](file://backend/prisma/schema.prisma#L729-L748)

Business rules visible in the production model include:
- Creating an order computes `totalQty` from its items.
- Default capacity stages are inserted automatically.
- Realization saves only non-zero entries and normalizes dates to start-of-day.
- Schedule allocation edits cannot exceed the master item quantity for a variant.

```mermaid
flowchart TD
Start(["Create Production Order"]) --> ValidateItems["Validate Items"]
ValidateItems --> ComputeTotal["Compute Total Quantity"]
ComputeTotal --> SeedCapacities["Seed Default Capacity Stages"]
SeedCapacities --> PersistOrder["Persist Order and Items"]
PersistOrder --> ReturnOrder["Return Order With Variants"]
```

**Diagram sources**
- [production-order.ts:31-33](file://backend/src/model/production-order/production-order.ts#L31-L33)
- [production-order.ts:79-101](file://backend/src/model/production-order/production-order.ts#L79-L101)

**Section sources**
- [production-order.ts:31-101](file://backend/src/model/production-order/production-order.ts#L31-L101)
- [production-order.ts:159-162](file://backend/src/model/production-order/production-order.ts#L159-L162)
- [production-order.ts:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order.ts:395-442](file://backend/src/model/production-order/production-order.ts#L395-L442)
- [schema.prisma:598-646](file://backend/prisma/schema.prisma#L598-L646)

### WIP Transfer Domain: WipTransfer
`WipTransfer` models inter-division movement of work-in-process materials. It supports two directions: sending (`KIRIM`) and requesting (`MINTA`). Approval is required before physical allocation and ledger posting occur.

Important behaviors:
- Direction and division resolution depend on whether the caller is admin or belongs to a division.
- Items must be active, unique, and of type `SM`.
- For outgoing transfers, available WIP is checked against division stock.
- Approval validates routing: a WIP item can move only to the next division allowed by the active production routing.
- Allocation uses FIFO over `PemakaianMaterialItem` rows and locks rows safely.
- Approved transfers create a linked `PemakaianMaterial` record at the destination and post inventory movements.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "WIP Transfer Controller"
participant Model as "WipTransfer Model"
participant Routing as "Quality Routing Model"
participant Inventory as "Inventory Model"
participant DB as "Database"
Client->>Controller : Create WIP Transfer
Controller->>Model : createWipTransfer(input, access)
Model->>DB : Validate divisions and items
Model->>DB : Check available WIP
Model->>DB : Create transfer header
Model-->>Controller : Transfer detail
Client->>Controller : Approve WIP Transfer
Controller->>Model : approveWipTransfer(id, approval, access)
Model->>Routing : Validate routing direction
Model->>DB : Lock source WIP rows FIFO
Model->>Inventory : Post outbound movement
Model->>Inventory : Post inbound movement
Model->>DB : Update transfer status
Model-->>Controller : Updated transfer detail
```

**Diagram sources**
- [wipTransfer.ts:510-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L510-L584)
- [wipTransfer.ts:653-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L784)
- [wipTransfer.ts:800-1010](file://backend/src/model/wipTransfer/wipTransfer.ts#L800-L1010)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [inventory.ts:930-973](file://backend/src/model/inventory/inventory.ts#L930-L973)

**Section sources**
- [wipTransfer.ts:59-116](file://backend/src/model/wipTransfer/wipTransfer.ts#L59-L116)
- [wipTransfer.ts:218-307](file://backend/src/model/wipTransfer/wipTransfer.ts#L218-L307)
- [wipTransfer.ts:325-396](file://backend/src/model/wipTransfer/wipTransfer.ts#L325-L396)
- [wipTransfer.ts:510-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L510-L584)
- [wipTransfer.ts:653-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L784)
- [wipTransfer.ts:800-1010](file://backend/src/model/wipTransfer/wipTransfer.ts#L800-L1010)

### Inventory Domain: InventoryMovement and Stock Balances
The inventory domain provides a unified ledger for stock movements across warehouses and division locations. It separates:
- Movement records: append-only audit trail.
- Stock balances: current quantities per location, batch, and lot.
- Adjustments: approval workflow for physical vs system differences.

Key concepts:
- `InventoryLocationType` distinguishes warehouse and division locations.
- `InventoryMovementType` includes opening, production, transfer, QC, repair, shipment, return, adjustment, and reversal.
- Movements use idempotency keys to prevent duplicate postings.
- Transfers update both source and destination balances atomically.
- Reversals create inverse movements but restrict reversing production-linked or adjustment-linked movements.

```mermaid
flowchart TD
Start(["Post Inventory Movement"]) --> ValidateInput["Validate itemId/barangId, locations, quantity"]
ValidateInput --> CheckIdempotency{"Idempotency Key Exists?"}
CheckIdempotency --> |Yes| AssertSame["Assert Same Movement"]
AssertSame --> ReturnPrior["Return Prior Movement"]
CheckIdempotency --> |No| ResolveEntities["Resolve Item, Barang, Lot, Location"]
ResolveEntities --> EnsureBalanceRows["Ensure Stock Balance Rows"]
EnsureBalanceRows --> CheckSourceStock["Check Source Stock Availability"]
CheckSourceStock --> CreateMovement["Create InventoryMovement"]
CreateMovement --> UpdateBalances["Update StockBalance"]
UpdateBalances --> SyncItemStok["Sync Item.stok When One-Way"]
SyncItemStok --> ReturnMovement["Return Movement"]
```

**Diagram sources**
- [inventory.ts:1091-1124](file://backend/src/model/inventory/inventory.ts#L1091-L1124)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)
- [inventory.ts:1447-1529](file://backend/src/model/inventory/inventory.ts#L1447-L1529)

**Section sources**
- [inventory.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)
- [inventory.ts:321-342](file://backend/src/model/inventory/inventory.ts#L321-L342)
- [inventory.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)
- [inventory.ts:803-998](file://backend/src/model/inventory/inventory.ts#L803-L998)
- [inventory.ts:1091-1534](file://backend/src/model/inventory/inventory.ts#L1091-L1534)
- [schema.prisma:1275-1290](file://backend/prisma/schema.prisma#L1275-L1290)
- [schema.prisma:1409-1430](file://backend/prisma/schema.prisma#L1409-L1430)

### Quality Control Domain: Production Routing
Quality control owns the production routing system, which defines ordered stages, responsible divisions, and input/output items. Routing is versioned and activated by replacing the previous active routing rather than mutating it in place.

Key behaviors:
- Active routing lookup finds the latest routing where a given output item appears as the final stage output.
- Stage lookup returns the first matching stage by sequence.
- Replacing active routing validates stages, divisions, and items, then creates a new version and deactivates the previous active routing.

```mermaid
classDiagram
class ProductionRouting {
+number id
+number version
+boolean isActive
}
class ProductionRoutingStage {
+number id
+number routingId
+string stage
+number sequence
+number divisiId
}
class QualityInspectionLine {
+number id
+number routingId
}
ProductionRouting "1" o-- "many" ProductionRoutingStage : "has"
ProductionRouting "1" o-- "many" QualityInspectionLine : "used by"
```

**Diagram sources**
- [schema.prisma:1305-1325](file://backend/prisma/schema.prisma#L1305-L1325)
- [routing.ts:52-58](file://backend/src/model/quality/routing.ts#L52-L58)
- [routing.ts:76-169](file://backend/src/model/quality/routing.ts#L76-L169)

**Section sources**
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [routing.ts:31-39](file://backend/src/model/quality/routing.ts#L31-L39)
- [routing.ts:76-169](file://backend/src/model/quality/routing.ts#L76-L169)
- [schema.prisma:1305-1325](file://backend/prisma/schema.prisma#L1305-L1325)

### Material Consumption Domain: PemakaianMaterial
`PemakaianMaterial` tracks material consumption tied to material requests and division stock. It reconciles what was received, used, and remaining at the division level, and posts corresponding inventory movements.

Important rules:
- Consumption requires an approved request belonging to the same division.
- Duplicate items within one consumption record are rejected.
- Remaining quantity cannot exceed the division’s current stock.
- First receipt per division-item pair posts an inventory movement into the division location.
- Manual usage posts an adjustment movement out of the division location.
- Records linked to production or WIP transfer are protected from unsafe updates or deletions.

```mermaid
flowchart TD
Start(["Create Material Consumption"]) --> ValidateRequest["Validate Request and Division"]
ValidateRequest --> ValidateItems["Validate Items and Remaining Stock"]
ValidateItems --> GenerateNomor["Generate Nomor"]
GenerateNomor --> SaveConsumption["Save Consumption Record"]
SaveConsumption --> EnsureDivisionLocation["Ensure Division Inventory Location"]
EnsureDivisionLocation --> ReceiptFirstTime{"First Receipt for Division-Item?"}
ReceiptFirstTime --> |Yes| ReceiveToDivision["Receive to Division Location"]
ReceiptFirstTime --> |No| SkipReceipt["Skip Receipt"]
ReceiveToDivision --> UsageCheck{"Usage > 0?"}
SkipReceipt --> UsageCheck
UsageCheck --> |Yes| PostAdjustment["Post Adjustment Movement"]
UsageCheck --> |No| ReturnRecord["Return Consumption Record"]
PostAdjustment --> ReturnRecord
```

**Diagram sources**
- [pemakaianMaterial.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [pemakaianMaterial.ts:245-342](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L342)
- [pemakaianMaterial.ts:442-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L502)

**Section sources**
- [pemakaianMaterial.ts:13-83](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L13-L83)
- [pemakaianMaterial.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [pemakaianMaterial.ts:245-342](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L342)
- [pemakaianMaterial.ts:442-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L543)

## Dependency Analysis
Domains interact through well-defined model functions rather than direct database coupling between unrelated features.

- WIP transfer depends on:
  - Quality routing to validate allowed division transitions.
  - Inventory to post outbound and inbound movements.
  - Material consumption to link approved allocations to destination lots.
- Material consumption depends on:
  - Inventory to receive materials and post adjustments.
  - WIP data to compute division stock reports.
- Inventory is a foundational domain used by WIP transfer, material consumption, production realization, and stock adjustments.
- Production order is mostly independent but conceptually drives demand for materials and WIP flows.

```mermaid
graph LR
Production["Production Order"] --> Demand["Demand Signal"]
Demand --> Pemakaian["Material Consumption"]
Pemakaian --> Inventory["Inventory"]
Wip["WIP Transfer"] --> Routing["Quality Routing"]
Wip --> Inventory
Pemakaian --> Inventory
Quality["Quality Routing"] --> Wip
```

**Diagram sources**
- [wipTransfer.ts:734-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L734-L784)
- [wipTransfer.ts:930-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L930-L973)
- [pemakaianMaterial.ts:282-330](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L282-L330)
- [inventory.ts:930-973](file://backend/src/model/inventory/inventory.ts#L930-L973)

**Section sources**
- [wipTransfer.ts:734-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L734-L784)
- [pemakaianMaterial.ts:282-330](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L282-L330)
- [inventory.ts:1218-1383](file://backend/src/model/inventory/inventory.ts#L1218-L1383)

## Performance Considerations
- Use Prisma transactions for multi-step domain operations to avoid partial writes.
- Prefer batched queries and grouped aggregations for reports and summaries.
- Avoid N+1 queries by selecting only needed relations in controllers and models.
- Use idempotency keys for inventory movements to safely handle retries.
- Lock rows explicitly when concurrent modifications could cause race conditions, especially for WIP allocation and balance updates.
- Keep controller logic focused on HTTP concerns; put heavy computation in models.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their typical origins:

| Symptom | Likely Origin | Resolution Approach |
|---|---|---|
| Duplicate movement posted | Missing or reused idempotency key | Verify `idempotencyKey`, `sourceType`, and `sourceId` |
| Insufficient stock error | Invalid movement or wrong source location | Check `fromLocationId`, available `StockBalance`, and movement type |
| WIP transfer rejected due to routing | Destination division not allowed by active routing | Review active routing stages and output/input items |
| Material consumption blocked because already used | Linked to production or WIP transfer | Use reversal or correction workflows instead of direct edit/delete |
| Adjustment self-approval denied | Same user requested and reviewed | Require another reviewer or use admin override where appropriate |
| Stale adjustment error | System balance changed since request | Reject and resubmit based on current balance |

**Section sources**
- [inventory.ts:1091-1124](file://backend/src/model/inventory/inventory.ts#L1091-L1124)
- [inventory.ts:1126-1216](file://backend/src/model/inventory/inventory.ts#L1126-L1216)
- [inventory.ts:890-998](file://backend/src/model/inventory/inventory.ts#L890-L998)
- [wipTransfer.ts:734-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L734-L784)
- [pemakaianMaterial.ts:442-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L502)

## Conclusion
RSV Helmet’s backend uses domain-driven organization to keep production, inventory, quality control, WIP transfer, material consumption, master data, and user management clearly separated yet interoperable. Controllers expose HTTP endpoints, models enforce business rules, and the Prisma schema defines the authoritative data contract. This structure makes the codebase easier to navigate, test, and extend while preserving loose coupling through explicit dependencies and transactional boundaries.

[No sources needed since this section summarizes without analyzing specific files]