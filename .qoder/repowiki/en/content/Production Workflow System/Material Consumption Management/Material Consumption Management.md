# Material Consumption Management

<cite>
**Referenced Files in This Document**
- [pemakaianMaterial.ts](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts)
- [pemakaianMaterial-model.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts)
- [permintaanBarang-model.ts](file://backend/src/model/permintaanBarang/permintaanBarang.ts)
- [inventory-model.ts](file://backend/src/model/inventory/inventory.ts)
- [wip-model.ts](file://backend/src/model/wip/wip.ts)
- [reports-model.ts](file://backend/src/model/reports/reports.ts)
- [pemakaian-material-routes.ts](file://backend/src/routes/pemakaian-material.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [seed-permintaan-pemakaian.ts](file://backend/prisma/seed-permintaan-pemakaian.ts)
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
This document explains the material consumption management system used to record, approve, and analyze material usage during production. It covers:
- Recording manual material consumption against approved material requests.
- Automatic inventory ledger updates for division stock balances.
- Approval workflow for material requests and its impact on warehouse-to-division transfers.
- Integration with production orders, daily production records, BOMs, and lot genealogy for variance analysis.
- Handling over-consumption scenarios and audit trails.
- Real-time inventory visibility through WIP reports and low-stock conflict handling.

The system is built around three main concepts:
- **Material Request**: a department asks for materials; approval moves stock from warehouses to the requesting division’s location.
- **Manual Material Consumption**: the division records how much remains after use; the system derives consumed quantity and posts inventory movements.
- **Consumption Analytics**: actual consumption is compared with theoretical BOM requirements per finished goods or production output.

## Project Structure
The material consumption feature spans controllers, models, routes, database schema, and reporting modules:

```mermaid
graph TB
Client["Client App"] --> Routes["Material Consumption Routes"]
Routes --> Controller["Pemakaian Material Controller"]
Controller --> Model["Pemakaian Material Model"]
Model --> Inventory["Inventory Ledger Model"]
Model --> Wip["WIP Report Model"]
Model --> Permintaan["Material Request Model"]
Model --> Schema["Prisma Schema"]
Reports["Reports Model"] --> Schema
Reports --> BomResolver["BOM Resolver"]
```

**Diagram sources**
- [pemakaian-material-routes.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [pemakaianMaterial.ts:1-271](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L271)
- [pemakaianMaterial-model.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [inventory-model.ts:1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [wip-model.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)
- [permintaanBarang-model.ts:1-734](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L1-L734)
- [reports-model.ts:1-800](file://backend/src/model/reports/reports.ts#L1-L800)
- [schema.prisma:800-1200](file://backend/prisma/schema.prisma#L800-L1200)

**Section sources**
- [pemakaian-material-routes.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [pemakaianMaterial.ts:1-271](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L271)
- [pemakaianMaterial-model.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [schema.prisma:800-1200](file://backend/prisma/schema.prisma#L800-L1200)

## Core Components
- **Material Request (`PermintaanBarang`)**: defines what materials are needed, by whom, and their requested quantities. Approval can move stock from warehouses to the requester’s division location.
- **Manual Material Consumption (`PemakaianMaterial`)**: records how much material remains at the division after use. The system calculates received and consumed quantities based on previous records and current stock.
- **Inventory Ledger (`InventoryMovement`, `StockBalance`)**: append-only ledger that tracks real inventory changes across locations. Division locations are created automatically when needed.
- **WIP Report (`getWipRows`)**: aggregates division-level material balances, including receipts, manual usage, production consumption, and WIP transfers.
- **Reports (`getMaterialConsumption`)**: compares actual material consumption with theoretical BOM requirements, producing variance and warnings.

Key responsibilities:
- Input validation and business rule enforcement occur in the controller and model layers.
- Inventory updates are performed atomically inside database transactions.
- Reporting uses lot genealogy and BOM explosion to compute theoretical needs.

**Section sources**
- [permintaanBarang-model.ts:1-734](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L1-L734)
- [pemakaianMaterial-model.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [inventory-model.ts:1-800](file://backend/src/model/inventory/inventory.ts#L1-L800)
- [wip-model.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)
- [reports-model.ts:1-800](file://backend/src/model/reports/reports.ts#L1-L800)

## Architecture Overview
The end-to-end flow connects client requests to validated business logic, database persistence, and inventory ledger updates.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Routes"
participant Controller as "Controller"
participant Model as "Model"
participant DB as "Database"
participant Inv as "Inventory Ledger"
Client->>Routes : POST /api/pemakaian-material
Routes->>Controller : createPemakaianHandler
Controller->>Model : createPemakaian(input, userId)
Model->>DB : validate request, divisi, items
Model->>DB : create PemakaianMaterial + items
Model->>Inv : receiveItemToDivision (first receipt)
Model->>Inv : postInventoryMovementInTransaction (manual usage)
Inv-->>Model : movement recorded
Model-->>Controller : PemakaianMaterial record
Controller-->>Client : 201 Created
```

**Diagram sources**
- [pemakaian-material-routes.ts:16-21](file://backend/src/routes/pemakaian-material.ts#L16-L21)
- [pemakaianMaterial.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial-model.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory-model.ts:567-617](file://backend/src/model/inventory/inventory.ts#L567-L617)

## Detailed Component Analysis

### Manual Material Consumption Workflow
Recording material consumption involves validating the request, computing received and consumed quantities, creating the consumption record, and posting inventory movements.

```mermaid
flowchart TD
Start(["Create Consumption"]) --> ValidateInput["Validate permintaanId, divisiId, items"]
ValidateInput --> CheckApproval["Check Permintaan approval = DISETUJUI"]
CheckApproval --> ValidRequest{"Request valid?"}
ValidRequest --> |No| Error400["Return validation error"]
ValidRequest --> |Yes| ResolveSisa["Resolve previous sisa per (divisi, item)"]
ResolveSisa --> ComputeDipakai["Compute jumlahDiterima and jumlahDipakai"]
ComputeDipakai --> CreateRecord["Create PemakaianMaterial + items"]
CreateRecord --> FirstReceipt{"First receipt for (divisi, item)?"}
FirstReceipt --> |Yes| ReceiveToDivision["receiveItemToDivision from warehouse to division"]
FirstReceipt --> |No| SkipReceive["Skip receipt"]
ReceiveToDivision --> PostUsage["Post ADJUSTMENT OUT if jumlahDipakai > 0"]
SkipReceive --> PostUsage
PostUsage --> Done(["Done"])
Error400 --> End(["End"])
Done --> End
```

**Diagram sources**
- [pemakaianMaterial.ts:120-177](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L120-L177)
- [pemakaianMaterial-model.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [pemakaianMaterial-model.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory-model.ts:567-617](file://backend/src/model/inventory/inventory.ts#L567-L617)

#### Key Behaviors
- **Received quantity (`jumlahDiterima`)**: derived from the latest previous consumption record for the same division and item; fallback to approved quantity if no prior record exists.
- **Consumed quantity (`jumlahDipakai`)**: computed as `jumlahDiterima - jumlahSisa`.
- **First receipt posting**: only posted once per (division, item), moving stock from a warehouse location to the division location.
- **Manual usage posting**: an adjustment movement is posted when `jumlahDipakai > 0`.

**Section sources**
- [pemakaianMaterial-model.ts:124-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L124-L215)
- [pemakaianMaterial-model.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory-model.ts:567-617](file://backend/src/model/inventory/inventory.ts#L567-L617)

### Approval Workflow for Material Requests
Material requests must be approved before consumption can reference them. Approval also moves stock from warehouses to the target warehouse and later to the division location.

```mermaid
sequenceDiagram
participant Approver as "Approver"
participant PermintaanModel as "Permintaan Model"
participant DB as "Database"
participant Inv as "Inventory Ledger"
Approver->>PermintaanModel : setApproval(id, DISETUJUI, keputusan, userId)
PermintaanModel->>DB : lock PermintaanBarang row
PermintaanModel->>DB : load items with master Item
PermintaanModel->>Inv : resolve warehouse sources per item
PermintaanModel->>Inv : consumeItemAtLocation (outbound from source)
PermintaanModel->>Inv : postInventoryMovementInTransaction (inbound to target warehouse)
PermintaanModel->>DB : update item decisions and request status
PermintaanModel-->>Approver : updated PermintaanBarang
```

**Diagram sources**
- [permintaanBarang-model.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)
- [inventory-model.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)
- [inventory-model.ts:599-617](file://backend/src/model/inventory/inventory.ts#L599-L617)

#### Approval Rules
- Only roles `gudang` or `admin` can approve.
- Items without master mapping cannot be approved.
- Approved quantity cannot exceed available warehouse stock.
- Cancellation reverses previously moved stock back to source locations.

**Section sources**
- [permintaanBarang-model.ts:364-407](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L364-L407)
- [permintaanBarang-model.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)

### Inventory Impact Calculations
The system maintains a strict separation between:
- **Master item stock (`Item.stok`)**: legacy aggregate field.
- **Location-based inventory (`StockBalance`)**: authoritative balance per location.
- **Append-only ledger (`InventoryMovement`)**: immutable history of all movements.

When recording consumption:
- If it is the first time a division receives an item, stock is transferred from a warehouse location to the division location.
- If manual usage is recorded, an adjustment movement reduces the division location balance.
- Production consumption is tracked separately via daily production records and lot genealogy.

```mermaid
flowchart TD
A["Consumption Record"] --> B{"First receipt for division+item?"}
B --> |Yes| C["Transfer from warehouse to division"]
B --> |No| D["Skip transfer"]
C --> E{"Manual usage > 0?"}
D --> E
E --> |Yes| F["Adjustment OUT from division location"]
E --> |No| G["No additional movement"]
F --> H["Ledger updated"]
G --> H
```

**Diagram sources**
- [pemakaianMaterial-model.ts:273-330](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L273-L330)
- [inventory-model.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)

**Section sources**
- [pemakaianMaterial-model.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory-model.ts:503-617](file://backend/src/model/inventory/inventory.ts#L503-L617)

### Integration with Production Orders and BOM Variance Analysis
Material consumption analytics compare actual consumption with theoretical requirements derived from BOMs. Two bases are supported:
- **FINISHGOOD**: actual consumption traced through lot genealogy linked to finished goods.
- **PRODUKSI**: actual consumption taken from daily production records within the period.

```mermaid
flowchart TD
Start(["Generate Consumption Report"]) --> ChooseBasis{"Basis"}
ChooseBasis --> |FINISHGOOD| FG["Load finished goods units<br/>and linked production lines"]
ChooseBasis --> |PRODUKSI| PROD["Load daily production headers and HASIL lines"]
FG --> Actual["Aggregate actual leaf quantities via lot genealogy"]
PROD --> Actual
Actual --> Theoretical["Explode BOM per variant/date<br/>to compute theoretical needs"]
Theoretical --> Variance["Compare actual vs theoretical<br/>compute variance and percentage"]
Variance --> Warnings["Collect warnings:<br/>missing BOM, incomplete genealogy"]
Warnings --> Output(["Report rows + summary"])
```

**Diagram sources**
- [reports-model.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

#### Variance Output Fields
- `theoreticalQty`: expected material need based on BOM explosion.
- `actualQty`: aggregated actual consumption from lot genealogy or production records.
- `variance`: `actualQty - theoreticalQty`.
- `variancePercentage`: percentage deviation when theoretical is non-zero.
- `comparisonStatus`: MATCH, TEORITIS_ONLY, or AKTUAL_ONLY.

**Section sources**
- [reports-model.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

### Over-Consumption Scenarios
Over-consumption is handled through validation and explicit error codes:
- **Insufficient stock**: attempting to consume more than available returns `INSUFFICIENT_STOCK`.
- **Invalid remaining quantity**: `jumlahSisa` cannot exceed current division stock; negative values are rejected.
- **Locked records**: once inventory ledger entries exist, consumption records cannot be edited or deleted; corrections require reversal.

```mermaid
flowchart TD
A["User submits consumption"] --> B["Validate jumlahSisa >= 0"]
B --> C{"jumlahSisa <= previous saldo?"}
C --> |No| E["Return JUMLAH_PEMAKAIAN_INVALID"]
C --> |Yes| D["Compute jumlahDipakai"]
D --> F{"Available stock >= jumlahDipakai?"}
F --> |No| G["Return INSUFFICIENT_STOCK"]
F --> |Yes| H["Post movements and save record"]
```

**Diagram sources**
- [pemakaianMaterial-model.ts:192-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L192-L215)
- [inventory-model.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)

**Section sources**
- [pemakaianMaterial-model.ts:192-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L192-L215)
- [inventory-model.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)

### Audit Trail and Compliance
Auditability is ensured through:
- Unique transaction numbers generated per day for both material requests and consumption records.
- Append-only inventory movements with idempotency keys.
- User attribution for creation, approval, and adjustments.
- Status transitions and rejection/repair tracking for quality-related consumption.

```mermaid
classDiagram
class PermintaanBarang {
+id
+noPermintaan
+approval
+items
}
class PemakaianMaterial {
+id
+nomor
+sumber
+tanggal
+userId
+items
}
class InventoryMovement {
+id
+itemId
+fromLocationId
+toLocationId
+type
+quantity
+sourceType
+sourceId
+occurredAt
}
class StockBalance {
+itemId
+locationId
+quantity
}
PermintaanBarang --> InventoryMovement : "approval transfers"
PemakaianMaterial --> InventoryMovement : "receipt + usage"
InventoryMovement --> StockBalance : "updates balance"
```

**Diagram sources**
- [schema.prisma:888-942](file://backend/prisma/schema.prisma#L888-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [inventory-model.ts:268-319](file://backend/src/model/inventory/inventory.ts#L268-L319)

**Section sources**
- [permintaanBarang-model.ts:113-133](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L113-L133)
- [pemakaianMaterial-model.ts:84-100](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L84-L100)
- [inventory-model.ts:268-319](file://backend/src/model/inventory/inventory.ts#L268-L319)

### Real-Time Inventory Updates and Low Stock Notifications
Real-time visibility comes from:
- WIP report endpoints that reflect division-level balances.
- Inventory movement queries that expose recent ledger activity.
- Conflict responses for insufficient stock, which clients can surface as low-stock alerts.

```mermaid
sequenceDiagram
participant UI as "Dashboard UI"
participant API as "GET /api/pemakaian-material/stok-divisi"
participant Model as "getStokPerDivisi"
participant Wip as "getWipRows"
UI->>API : query date range
API->>Model : getStokPerDivisi(params)
Model->>Wip : getWipRows(params)
Wip-->>Model : aggregated WIP rows
Model-->>API : data grouped by division
API-->>UI : division material balances
```

**Diagram sources**
- [pemakaianMaterial.ts:207-216](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L207-L216)
- [pemakaianMaterial-model.ts:402-440](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L402-L440)
- [wip-model.ts:47-253](file://backend/src/model/wip/wip.ts#L47-L253)

**Section sources**
- [pemakaianMaterial.ts:207-216](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L207-L216)
- [pemakaianMaterial-model.ts:402-440](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L402-L440)
- [wip-model.ts:47-253](file://backend/src/model/wip/wip.ts#L47-L253)

## Dependency Analysis
The material consumption module depends on several core services:

```mermaid
graph LR
PM["Pemakaian Material Model"] --> INV["Inventory Model"]
PM --> PRM["Permintaan Bara ng Model"]
PM --> WIP["WIP Model"]
RPT["Reports Model"] --> INV
RPT --> BOM["BOM Resolver"]
SCHEMA["Prisma Schema"] --> PM
SCHEMA --> PRM
SCHEMA --> INV
```

**Diagram sources**
- [pemakaianMaterial-model.ts:1-11](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L11)
- [permintaanBarang-model.ts:1-12](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L1-L12)
- [reports-model.ts:1-11](file://backend/src/model/reports/reports.ts#L1-L11)
- [schema.prisma:800-1200](file://backend/prisma/schema.prisma#L800-L1200)

**Section sources**
- [pemakaianMaterial-model.ts:1-11](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L11)
- [permintaanBarang-model.ts:1-12](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L1-L12)
- [reports-model.ts:1-11](file://backend/src/model/reports/reports.ts#L1-L11)

## Performance Considerations
- **Batching and parallel queries**: listing consumption and WIP data use parallel aggregation where possible.
- **Caching in reports**: BOM explosion results are cached per variant and date key to avoid repeated computation.
- **Lot genealogy caching**: leaf quantity calculations reuse previously resolved lot graphs.
- **Transaction safety**: critical operations run inside Prisma transactions to prevent partial updates and race conditions.

Recommendations:
- Monitor large WIP datasets; the current WIP aggregation loads historical rows into memory.
- Prefer filtering by date ranges and divisions to reduce query scope.
- Use pagination for consumption lists to limit payload size.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- **Insufficient stock**: occurs when consumption exceeds available location balance. Resolve by adjusting stock or reducing consumption quantity.
- **Invalid remaining quantity**: `jumlahSisa` exceeds previous saldo. Correct the input to reflect realistic leftover stock.
- **Locked consumption record**: editing or deleting is blocked once ledger entries exist. Use reversal or correction workflows instead.
- **Missing BOM**: theoretical consumption cannot be calculated. Define effective BOMs for variants.
- **Incomplete genealogy**: lot chain is broken. Ensure production outputs and quality inspections link to lot records.

Error handling in the controller maps internal errors to HTTP statuses:
- 400 for validation failures.
- 404 for not found.
- 409 for conflicts such as duplicate transaction numbers, insufficient stock, or locked records.
- 500 for unexpected server errors.

**Section sources**
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)
- [pemakaianMaterial-model.ts:442-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L502)
- [inventory-model.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)

## Conclusion
The material consumption management system provides a robust workflow for recording manual material usage, enforcing approvals, updating inventory ledgers, and generating variance reports. It integrates tightly with production orders, BOM definitions, and lot genealogy to ensure traceability and compliance. Over-consumption is prevented through validation and ledger constraints, while WIP reports offer real-time visibility into division stock balances. For best results, maintain accurate BOMs, keep lot links intact, and use the provided reports to monitor performance and identify anomalies.

[No sources needed since this section summarizes without analyzing specific files]