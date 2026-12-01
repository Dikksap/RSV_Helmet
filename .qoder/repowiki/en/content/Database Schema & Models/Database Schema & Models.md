# Database Schema & Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [2026082503000000_add_barang_and_variant_code/migration.sql](file://backend/prisma/migrations/2026082503000000_add_barang_and_variant_code/migration.sql)
- [seed-production-order.ts](file://backend/prisma/seed-production-order.ts)
- [seed-production-flow.ts](file://backend/prisma/seed-production-flow.ts)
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
This document describes the RSV Helmet database schema and data models implemented with Prisma. It focuses on the core entities used for production planning, work-in-progress tracking, inventory management, quality control, repair workflows, and finished goods logistics. The documentation explains entity relationships, field definitions, constraints, indexes, business rules embedded in the schema, migration strategy, validation behavior, and common Prisma client access patterns.

The system is modeled around:
- Master data: items, variants, batches, locations, divisions, users, roles, permissions.
- Production planning: production orders, routing stages, capacity, schedule overrides, work orders.
- Execution: daily production results, material consumption, WIP transfers, stock adjustments.
- Quality and repair: inspections, defects, assignments, repair attempts, rejections.
- Inventory ledger: append-only movements, balances, stocktakes, shipments, returns.

**Section sources**
- [schema.prisma:1-119](file://backend/prisma/schema.prisma#L1-L119)

## Project Structure
The database schema lives in a single Prisma schema file under `backend/prisma/schema.prisma`. Migrations are stored as timestamped folders under `backend/prisma/migrations`, each containing a SQL migration file. Seed scripts populate master data and example production flows.

```mermaid
graph TB
A["Prisma Schema<br/>backend/prisma/schema.prisma"] --> B["Migrations<br/>backend/prisma/migrations/*"]
A --> C["Generated Client<br/>backend/generated/prisma"]
D["Seed Scripts<br/>backend/prisma/seed-*.ts"] --> A
E["Backend Controllers<br/>backend/src/controller/*"] --> C
F["Frontend API Clients<br/>frontend/src/api/*.ts"] --> E
```

**Diagram sources**
- [schema.prisma:1-7](file://backend/prisma/schema.prisma#L1-L7)
- [seed-production-order.ts:27-56](file://backend/prisma/seed-production-order.ts#L27-L56)

**Section sources**
- [schema.prisma:1-119](file://backend/prisma/schema.prisma#L1-L119)
- [seed-production-order.ts:27-56](file://backend/prisma/seed-production-order.ts#L27-L56)

## Core Components
This section summarizes the primary models requested in the objective and their responsibilities.

| Model | Purpose | Key Fields | Relationships | Constraints & Indexes | Business Rules |
|---|---|---|---|---|---|
| User | System user account | id, name, email, password, avatarPath, role, isActive, divisiId, timestamps | Role via roleRef; Divisi via divisiId; many audit and workflow relations | Unique email; indexes on role and divisiId | Role is a string code referencing Role.kode; isActive controls login visibility |
| Role | RBAC role definition | id, kode, nama, timestamps | Users via UserRole; RolePermission; RoleBarangStatusPermission | Unique kode | Kode is lowercase canonical form for role lookup |
| Permission | RBAC permission definition | id, kode, nama, kelompok, timestamps | RolePermission | Unique kode | Kelompok groups permissions (e.g., BARANG) |
| Item | Material or component master | id, kode, nama, imagePath, divisiId, defaultInventoryLocationId, unit, jenis, stok, isActive, timestamps | Divisi; InventoryLocation; many production/inventory relations | Unique kode; indexes on divisiId, defaultInventoryLocationId, jenis | Stok is legacy; current balance uses StockBalance and InventoryMovement |
| Barang | Finished good serial item | id, kodeBarang, variantId, batchId, groupId, gudangId, qualityInspectionLineId, hasilProduksiHarianItemId, tanggal, status, finishGoodAt, timestamps | ProductVariant; ProductionBatch; BarangGroup; Gudang; StatusBarang; RiwayatBarang; InventoryMovement; Shipment lines | Unique kodeBarang; indexes on variantId, batchId, groupId, gudangId, qualityInspectionLineId, finishGoodAt, status, tanggal+variantId+status | Status references dynamic StatusBarang; history tracked by RiwayatBarang |
| VariantProduk (ProductVariant) | Product style/color/size combination | id, kodeVariant, productId, styleId, colorId, sizeId, tanggal, timestamps | Product, Style, Color, Size | Unique kodeVariant; unique composite on product/style/color/size; indexes on foreign keys | Used across orders, realizations, BOMs, inspection lines |
| ProductionOrder | Planned production period and items | id, nomor, periode, label, totalQty, status, mulaiProduksi, timestamps | Items via ProductionOrderItem; capacities; realizations; schedule edits; work orders | Unique nomor; indexes on periode, status | Status enum drives lifecycle from draft to closed/batal |
| WipTransfer | Inter-division transfer request/approval | id, nomor, tanggal, divisiAsalId, divisiTujuanId, arah, status, userId, approvedById, approvedAt, keterangan, timestamps | Divisi asal/tujuan; User creator/approver; WipTransferItem; PemakaianMaterial | Unique nomor; indexes on tanggal, asal/tujuan+tanggal, status, userId, approvedById | Arah distinguishes KIRIM vs MINTA; approval flow controlled by status |
| InventoryMovement | Append-only inventory event | id, itemId, barangId, batchId, fromLocationId, toLocationId, pemakaianMaterialItemId, hasilProduksiHarianId, hasilProduksiHarianItemId, produksiHarianId, type, quantity, idempotencyKey, sourceType, sourceId, reason, userId, occurredAt, reversalOfId, groupUuid, createdAt | Item, Barang, Batch, Locations, PemakaianMaterialItem, HasilProduksiHarian, ProduksiHarian, User, Reversal pair | Unique idempotencyKey; indexes on itemId/barangId/batchId+occurredAt, location pairs, sourceType/sourceId, groupUuid | Type enum covers opening, production, transfer, QC, repair, shipment, return, adjustment, reversal |
| QualityInspection | Inspection header | id, number, status, inspectedAt, inspectorId, reopenedFromId, reopenReason, notes, timestamps | Inspector User; reopened chain; lines | Unique number; indexes on status+inspectedAt, inspectorId, reopenedFromId | Status DRAFT/COMPLETED; supports reopening into new inspection |
| Other core entities | Subassembly, Bom, PemakaianMaterial, HasilProduksiHarian, ProduksiHarian, InventoryLocation, StockBalance, StockAdjustment, WipStocktakeSession, RepairAssignment, RepairAttempt, FinishedGoodsReceipt, CustomerShipment, ShipmentReturn | See detailed sections below | Extensive cross-references between production, inventory, quality, and logistics | Many unique codes and composite indexes | Enforce hierarchical BOM, append-only ledgers, approval workflows, traceability |

**Section sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:607-646](file://backend/prisma/schema.prisma#L607-L646)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1560-1616](file://backend/prisma/schema.prisma#L1560-L1616)

## Architecture Overview
The schema implements a layered manufacturing ERP model:

- Master Data Layer: User, Role, Permission, Item, Product, Style, Color, Size, ProductVariant, Divisi, Gudang, InventoryLocation, ProductionBatch, StatusBarang, StatusTransition.
- Planning Layer: ProductionOrder, ProductionOrderItem, ProductionCapacity, ProductionScheduleTargetEdit, ProductionScheduleAllocEdit, ProductionRouting, ProductionRoutingStage, ProductionWorkOrder.
- Execution Layer: HasilProduksiHarian, HasilProduksiHarianItem, PemakaianMaterial, PemakaianMaterialItem, ProduksiHarian, ProduksiHarianItem, WipTransfer, WipTransferItem, WipTransferAlokasi.
- Inventory Ledger Layer: InventoryMovement, StockBalance, StokItemMutasi, StokOpnameSesi, StokOpnameBaris, StockAdjustment, WipStocktakeSession, WipStocktakeLine.
- Quality & Repair Layer: QualityInspection, QualityInspectionLine, QualityDefect, RepairAssignment, RepairAttempt, WipReject, WipRejectLot, WipRejectRepairAttempt, WipRejectRepairLot, QualityRejectReason.
- Logistics Layer: FinishedGoodsReceipt, FinishedGoodsReceiptLine, CustomerShipment, CustomerShipmentLine, ShipmentReturn, ShipmentReturnLine.

```mermaid
graph TB
subgraph "Master Data"
U["User"]
R["Role"]
P["Permission"]
I["Item"]
V["ProductVariant"]
D["Divisi"]
G["Gudang"]
L["InventoryLocation"]
B["ProductionBatch"]
S["StatusBarang"]
end
subgraph "Planning"
PO["ProductionOrder"]
PR["ProductionRouting"]
PS["ProductionRoutingStage"]
PW["ProductionWorkOrder"]
end
subgraph "Execution"
HP["HasilProduksiHarian"]
PM["PemakaianMaterial"]
WT["WipTransfer"]
PH["ProduksiHarian"]
end
subgraph "Inventory"
IM["InventoryMovement"]
SB["StockBalance"]
SA["StockAdjustment"]
WS["WipStocktakeSession"]
end
subgraph "Quality"
QI["QualityInspection"]
QD["QualityDefect"]
RA["RepairAssignment"]
WR["WipReject"]
end
subgraph "Logistics"
FG["FinishedGoodsReceipt"]
CS["CustomerShipment"]
SR["ShipmentReturn"]
end
PO --> PR
PR --> PS
PO --> PW
HP --> PM
HP --> IM
PH --> IM
WT --> PM
IM --> SB
SA --> IM
WS --> SB
QI --> QD
QD --> RA
WR --> RA
QI --> FG
FG --> CS
CS --> SR
I --> IM
V --> PO
D --> PS
D --> WT
G --> L
B --> IM
S --> PO
```

**Diagram sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:607-646](file://backend/prisma/schema.prisma#L607-L646)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1560-1616](file://backend/prisma/schema.prisma#L1560-L1616)

## Detailed Component Analysis

### User, Role, Permission, and RBAC
- User stores identity, role code, division assignment, and activity flag.
- Role and Permission define RBAC capabilities; RolePermission links them.
- RoleBarangStatusPermission controls visibility per barang status.
- User.role references Role.kode through a named relation, enforcing referential integrity at the application level while storing role as a string code.

```mermaid
classDiagram
class User {
+Int id
+String name
+String email
+String password
+String? avatarPath
+String role
+Boolean isActive
+Int? divisiId
+DateTime createdAt
+DateTime updatedAt
}
class Role {
+Int id
+String kode
+String nama
+DateTime createdAt
+DateTime updatedAt
}
class Permission {
+Int id
+String kode
+String nama
+String kelompok
+DateTime createdAt
+DateTime updatedAt
}
class RolePermission {
+Int roleId
+Int permissionId
+DateTime createdAt
}
class RoleBarangStatusPermission {
+Int roleId
+String statusKode
+Boolean canView
+DateTime createdAt
+DateTime updatedAt
}
User --> Role : "roleRef"
Role --> RolePermission : "permissions"
Permission --> RolePermission : "roles"
Role --> RoleBarangStatusPermission : "barang status visibility"
```

**Diagram sources**
- [schema.prisma:121-164](file://backend/prisma/schema.prisma#L121-L164)
- [schema.prisma:172-223](file://backend/prisma/schema.prisma#L172-L223)

**Section sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)

### Item, Gudang, InventoryLocation, and Stock Balances
- Item is the central material/component master. Its stok column is legacy; actual balances come from StockBalance and InventoryMovement.
- Gudang represents warehouse masters; InventoryLocation generalizes storage locations into warehouses and divisions.
- StokItemMutasi is an append-only ledger for item-level stock changes tied to requests, stocktakes, or daily production.
- StockBalance provides current balances keyed by item/barang/batch/lot and location.

```mermaid
flowchart TD
Start(["Create Inventory Movement"]) --> Validate["Validate source and destination locations"]
Validate --> CheckLedger["Append InventoryMovement row"]
CheckLedger --> UpdateBalance["Update StockBalance for affected key"]
UpdateBalance --> RecordAudit["Record userId and occurredAt"]
RecordAudit --> End(["Balance Consistent"])
```

**Diagram sources**
- [schema.prisma:1275-1482](file://backend/prisma/schema.prisma#L1275-L1482)

**Section sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:828-886](file://backend/prisma/schema.prisma#L828-L886)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)

### Barang, ProductVariant, and Production Batch
- Barang represents individual finished goods units with a unique barcode-like identifier.
- ProductVariant defines product combinations (product/style/color/size).
- ProductionBatch groups production runs with counters and capacity metadata.
- RiwayatBarang tracks status transitions over time.

```mermaid
erDiagram
PRODUCTVARIANT ||--o{ BARANG : "produces"
PRODUCTIONBATCH ||--o{ BARANG : "groups"
BARANG ||--o{ RIWAYATBARANG : "status history"
BARANG ||--o{ INVENTORYMOVEMENT : "movement events"
BARANG ||--o{ CUSTOMERSHIPMENTLINE : "shipment lines"
```

**Diagram sources**
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:513-569](file://backend/prisma/schema.prisma#L513-L569)

**Section sources**
- [schema.prisma:399-461](file://backend/prisma/schema.prisma#L399-L461)
- [schema.prisma:513-589](file://backend/prisma/schema.prisma#L513-L589)

### Production Order, Routing, and Work Orders
- ProductionOrder captures planned production per period with items and statuses.
- ProductionRouting and ProductionRoutingStage define process steps and responsible divisions.
- ProductionWorkOrder breaks orders into stage-specific work tasks with lifecycle timestamps.

```mermaid
sequenceDiagram
participant Planner as "Planner"
participant Order as "ProductionOrder"
participant Routing as "ProductionRoutingStage"
participant Work as "ProductionWorkOrder"
Planner->>Order : Create order with items
Planner->>Routing : Define stages and sequence
Order->>Work : Generate work orders per stage
Work->>Work : Release -> In Progress -> Completed -> Closed
```

**Diagram sources**
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

**Section sources**
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

### WipTransfer and Material Consumption
- WipTransfer models inter-division transfer requests with approval workflow and direction (send vs request).
- PemakaianMaterial and PemakaianMaterialItem track material receipts and consumption, linking to requests, daily production, and WIP transfers.
- WipTransferItem connects transferred items to specific lots consumed in production.

```mermaid
flowchart TD
A["Create WipTransfer"] --> B["Approve Transfer"]
B --> C["Allocate to PemakaianMaterialItem"]
C --> D["Consume in HasilProduksiHarian"]
D --> E["Update InventoryMovement"]
```

**Diagram sources**
- [schema.prisma:1021-1140](file://backend/prisma/schema.prisma#L1021-L1140)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)

**Section sources**
- [schema.prisma:1021-1140](file://backend/prisma/schema.prisma#L1021-L1140)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)

### InventoryMovement, StockAdjustment, and Stocktakes
- InventoryMovement is the immutable ledger for all stock changes, supporting reversals and grouping.
- StockAdjustment formalizes discrepancies with approval/review workflow and creates movement upon approval.
- WipStocktakeSession and WipStocktakeLine record physical counts against system quantities.

```mermaid
stateDiagram-v2
[*] --> Pending
Pending --> Approved : "approve"
Pending --> Rejected : "reject"
Approved --> MovementCreated : "create movement"
MovementCreated --> [*]
Rejected --> [*]
```

**Diagram sources**
- [schema.prisma:1409-1524](file://backend/prisma/schema.prisma#L1409-L1524)
- [schema.prisma:1526-1558](file://backend/prisma/schema.prisma#L1526-L1558)

**Section sources**
- [schema.prisma:1409-1558](file://backend/prisma/schema.prisma#L1409-L1558)

### QualityInspection, Defects, and Repair Workflow
- QualityInspection captures inspection headers and line-level results.
- QualityDefect records defect details and assigns repair tasks.
- RepairAssignment and RepairAttempt track repair progress and outcomes.
- WipReject models reject handling with repair attempts and lot-level allocations.

```mermaid
classDiagram
class QualityInspection {
+Int id
+String number
+QualityInspectionStatus status
+DateTime inspectedAt
+Int inspectorId
+Int? reopenedFromId
+String? reopenReason
+String? notes
+DateTime createdAt
+DateTime updatedAt
}
class QualityInspectionLine {
+Int id
+Int inspectionId
+Int? pemakaianMaterialItemId
+Int? barangId
+Int? reopenedFromLineId
+Int? repairAttemptId
+Int? productionRoutingId
+Int? productVariantId
+Decimal inspectedQuantity
+Decimal passedQuantity
+Decimal repairQuantity
+Decimal rejectedQuantity
+DateTime createdAt
}
class QualityDefect {
+Int id
+Int inspectionLineId
+String description
+Decimal quantity
+Int? foundAtDivisionId
+Int? originDivisionId
+Int? repairDivisionId
+DateTime createdAt
}
class RepairAssignment {
+Int id
+Int inspectionLineId
+Int defectId
+Int repairDivisionId
+Decimal quantity
+RepairAssignmentStatus status
+Int assignedById
+DateTime assignedAt
+DateTime? completedAt
+Int? reviewedById
+DateTime? reviewedAt
+String? reviewNotes
+DateTime createdAt
+DateTime updatedAt
}
class RepairAttempt {
+Int id
+Int assignmentId
+Int performedById
+RepairAttemptOutcome outcome
+Decimal quantityAttempted
+Decimal quantityRepaired
+Decimal quantityRemaining
+String? notes
+DateTime performedAt
+Int? reviewedById
+DateTime? reviewedAt
+Boolean? reviewApproved
+String? reviewNotes
+DateTime createdAt
}
QualityInspection "1" --> "many" QualityInspectionLine
QualityInspectionLine "1" --> "many" QualityDefect
QualityDefect "1" --> "many" RepairAssignment
RepairAssignment "1" --> "many" RepairAttempt
```

**Diagram sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)

**Section sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)

### Finished Goods Receipt, Customer Shipment, and Returns
- FinishedGoodsReceipt records receipt of finished goods into a location.
- CustomerShipment models outbound shipments with posted/cancelled states.
- ShipmentReturn handles inbound returns with condition notes.

```mermaid
sequenceDiagram
participant QC as "QualityInspection"
participant FG as "FinishedGoodsReceipt"
participant CS as "CustomerShipment"
participant SR as "ShipmentReturn"
QC->>FG : Link passed inspection lines
FG->>CS : Create shipment from location
CS->>SR : Receive return to location
```

**Diagram sources**
- [schema.prisma:1696-1806](file://backend/prisma/schema.prisma#L1696-L1806)

**Section sources**
- [schema.prisma:1696-1806](file://backend/prisma/schema.prisma#L1696-L1806)

## Dependency Analysis
Key dependency patterns:
- Referential integrity enforced via Prisma relations with onDelete behaviors: Restrict prevents deletion when referenced, Cascade removes dependent rows, SetNull allows orphaning where appropriate.
- Many tables use unique codes (nomor, kode, kodeBarang, kodeVariant) to support external identifiers and idempotent operations.
- Audit trails are embedded via userId, createdAt, updatedAt, and explicit timestamps like inspectedAt, assignedAt, occurredAt.
- Indexes are strategically placed on frequently filtered columns such as tanggal, status, divisiId, locationId, and composite keys for performance.

```mermaid
graph LR
User --> Role
Role --> RolePermission
Permission --> RolePermission
Item --> InventoryMovement
Barang --> InventoryMovement
ProductionOrder --> ProductionWorkOrder
ProductionRoutingStage --> ProductionWorkOrder
PemakaianMaterialItem --> InventoryMovement
HasilProduksiHarian --> InventoryMovement
WipTransfer --> PemakaianMaterialItem
QualityInspectionLine --> RepairAssignment
RepairAssignment --> RepairAttempt
```

**Diagram sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:607-677](file://backend/prisma/schema.prisma#L607-L677)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)

**Section sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:607-677](file://backend/prisma/schema.prisma#L607-L677)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)

## Performance Considerations
- Use unique codes and composite indexes to optimize lookups by date ranges, divisions, locations, and statuses.
- Prefer querying StockBalance for current balances instead of recomputing from InventoryMovement.
- Leverage indexes on tanggal, status, divisiId, locationId, and composite keys such as orderId+tanggal or itemId+locationId.
- Avoid scanning large append-only tables without filters; always include occurredAt, sourceType+sourceId, or groupUuid where applicable.
- For heavy reporting, consider read replicas or materialized views generated from the schema’s views (e.g., finishgood views mentioned in migrations).

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Foreign key constraint violations: Ensure related rows exist before creating linked records; check onDelete behaviors (Restrict vs Cascade).
- Duplicate unique codes: Verify nomor, kode, kodeBarang, kodeVariant uniqueness before inserts.
- Balance inconsistencies: Confirm that every change goes through InventoryMovement and StockBalance updates; avoid direct mutations.
- Approval workflow failures: Validate StockAdjustment status transitions and ensure movement creation only after approval.
- Reopening inspections: Ensure reopenedFromId and reopenedFromLineId are set correctly to maintain lineage.

**Section sources**
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)
- [schema.prisma:1560-1616](file://backend/prisma/schema.prisma#L1560-L1616)

## Conclusion
The RSV Helmet database schema provides a robust foundation for helmet manufacturing operations. It separates master data, planning, execution, inventory, quality, and logistics into well-defined entities with clear relationships and constraints. The schema emphasizes traceability through append-only ledgers, approval workflows, and comprehensive indexing. Migration history shows iterative evolution toward dynamic statuses, routing, inventory balancing, and ERP-grade quality and logistics features.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Migration Strategy and Schema Evolution
- Migrations are timestamped and applied sequentially; each folder contains a SQL migration describing table alterations or creations.
- Notable evolutions include adding ERP/QC/Inventory/Shipment features, dynamic status transitions, production routing, WIP flow, stocktaking, and repair workflows.
- Example migrations:
  - Adding InventoryLocation and InventoryMovement tables.
  - Introducing Barang and ProductVariant linkage with RiwayatBarang.

```mermaid
flowchart TD
A["Schema Change"] --> B["Generate Migration SQL"]
B --> C["Apply Migration"]
C --> D["Verify Tables and Indexes"]
D --> E["Run Seeds if Needed"]
```

**Diagram sources**
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:1-35](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L1-L35)
- [2026082503000000_add_barang_and_variant_code/migration.sql:26-56](file://backend/prisma/migrations/2026082503000000_add_barang_and_variant_code/migration.sql#L26-L56)

**Section sources**
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:1-35](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L1-L35)
- [2026082503000000_add_barang_and_variant_code/migration.sql:26-56](file://backend/prisma/migrations/2026082503000000_add_barang_and_variant_code/migration.sql#L26-L56)

### Data Validation Rules and Business Constraints
- Unique constraints: nomor, kode, kodeBarang, kodeVariant, idempotencyKey, and composite uniques protect data integrity.
- Enum constraints: Status enums enforce valid states for orders, transfers, movements, inspections, repairs, and shipments.
- Referential integrity: Relations with onDelete behaviors prevent orphaned or inconsistent data.
- Business rules:
  - Inventory changes must be append-only via InventoryMovement.
  - StockAdjustment requires approval before movement creation.
  - Barang status history is recorded in RiwayatBarang.
  - WipTransfer requires approval and tracks direction and division ownership.

**Section sources**
- [schema.prisma:598-605](file://backend/prisma/schema.prisma#L598-L605)
- [schema.prisma:806-826](file://backend/prisma/schema.prisma#L806-L826)
- [schema.prisma:1280-1303](file://backend/prisma/schema.prisma#L1280-L1303)
- [schema.prisma:1484-1524](file://backend/prisma/schema.prisma#L1484-L1524)

### Common Queries and Access Patterns Using Prisma Client
Examples of typical queries based on seed scripts and schema usage:

- Find a product variant by product, style, color, and size:
  - Pattern: findFirst with where clause matching product, style, color, size.
  - Reference: [seed-production-order.ts:27-56](file://backend/prisma/seed-production-order.ts#L27-L56)

- Query items and divisions for production flow setup:
  - Pattern: findMany with select fields for id and nama.
  - Reference: [seed-production-flow.ts:36-52](file://backend/prisma/seed-production-flow.ts#L36-L52)

- Create BOM items and link to routing:
  - Pattern: create with nested relations for bomItem and routing stages.
  - Reference: [seed-production-flow.ts:167-167](file://backend/prisma/seed-production-flow.ts#L167-L167)

- Idempotent creation of daily production records:
  - Pattern: findUnique by idempotencyKey then create if absent.
  - Reference: [seed-production-flow.ts:256-267](file://backend/prisma/seed-production-flow.ts#L256-L267)

- Retrieve pemakaianMaterialItem history for allocation:
  - Pattern: findMany with select to fetch historical lots.
  - Reference: [seed-permintaan-pemakaian.ts:80-80](file://backend/prisma/seed-permintaan-pemakaian.ts#L80-L80)

These patterns illustrate how the schema supports practical operations: master data lookup, production planning, BOM configuration, daily production recording, and material allocation.

**Section sources**
- [seed-production-order.ts:27-56](file://backend/prisma/seed-production-order.ts#L27-L56)
- [seed-production-flow.ts:36-52](file://backend/prisma/seed-production-flow.ts#L36-L52)
- [seed-production-flow.ts:167-167](file://backend/prisma/seed-production-flow.ts#L167-L167)
- [seed-production-flow.ts:256-267](file://backend/prisma/seed-production-flow.ts#L256-L267)
- [seed-permintaan-pemakaian.ts:80-80](file://backend/prisma/seed-permintaan-pemakaian.ts#L80-L80)