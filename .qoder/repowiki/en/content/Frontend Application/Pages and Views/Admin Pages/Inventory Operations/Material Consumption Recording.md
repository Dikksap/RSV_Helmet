# Material Consumption Recording

<cite>
**Referenced Files in This Document**
- [pemakaianMaterial.ts](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts)
- [pemakaianMaterial-model.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [hasilProduksiHarian.ts](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts)
- [seed-permintaan-pemakaian.ts](file://backend/prisma/seed-permintaan-pemakaian.ts)
- [seed-item.ts](file://backend/prisma/seed-item.ts)
- [smoke-reports.ts](file://backend/scripts/smoke-reports.ts)
- [e2e-hp-finishgood.ts](file://backend/scripts/e2e-hp-finishgood.ts)
- [test-perakitan-e2e.ts](file://backend/scripts/test-perakitan-e2e.ts)
- [add-perakitan-routing.ts](file://backend/scripts/add-perakitan-routing.ts)
- [rsv-backend.agent.md](file://.github/agents/rsv-backend.agent.md)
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
This document explains the Material Consumption recording system used by production operators to record material usage against approved material requests and production activities. It covers:

- How operators record consumption with batch-like lot tracking through `PemakaianMaterialItem.jumlahSisa`.
- Quantity validation rules, including division stock checks and duplicate item prevention.
- The approval workflow for material requests and how approval can automatically create consumption records.
- Real-time stock updates via inventory movements and WIP balances.
- Integration with production routing so materials are consumed at appropriate stages.
- Examples for normal production usage, scrap recording, and rework material consumption.
- How consumption records feed into cost accounting and production analytics through reports.

The system is implemented in the backend under the `pemakaian-material` domain, with database models defined in Prisma and business logic split between controllers and model layers.

## Project Structure
The material consumption feature spans several layers:

- API routes and controller layer parse and validate user input.
- Model layer enforces domain rules, creates consumption documents, posts inventory movements, and integrates with WIP, routing, and reporting.
- Database schema defines consumption headers, line items, daily production records, routing, and inventory ledger tables.
- Seed scripts and end-to-end tests demonstrate realistic flows such as request approval, production output, and transfer allocation.

```mermaid
graph TB
Controller["Controller<br/>pemakaianMaterial.ts"] --> Model["Model<br/>pemakaianMaterial-model.ts"]
Model --> Inventory["Inventory Helpers<br/>inventory.ts"]
Model --> DailyProduction["Daily Production<br/>hasilProduksiHarian.ts"]
Model --> Schema["Prisma Schema<br/>schema.prisma"]
Controller --> Routes["Express Routes"]
Reports["Smoke Reports<br/>smoke-reports.ts"] --> Schema
E2E["E2E Tests<br/>e2e-hp-finishgood.ts"] --> DailyProduction
```

**Diagram sources**
- [pemakaianMaterial.ts:180-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L180-L270)
- [pemakaianMaterial-model.ts:245-350](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L350)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)
- [e2e-hp-finishgood.ts:1-64](file://backend/scripts/e2e-hp-finishgood.ts#L1-L64)

**Section sources**
- [pemakaianMaterial.ts:180-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L180-L270)
- [pemakaianMaterial-model.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)

## Core Components
The core components are:

- **Material Request (`PermintaanBarang`)**: Departmental request for raw materials or components. Approval transitions the request to an approved state and may auto-create consumption records.
- **Material Consumption Header (`PemakaianMaterial`)**: A transaction document linking a request, division, date, source type, optional daily production record, optional WIP transfer, and notes.
- **Consumption Line (`PemakaianMaterialItem`)**: Tracks per-item received quantity, used quantity, remaining balance, unit, and remarks. It also links to inventory movements, stock balances, quality inspection lines, and WIP transfers.
- **Daily Production (`HasilProduksiHarian`)**: Records production activity with input (`MASUK`), output (`HASIL`), and consumption (`KELUAR`) lines. It consumes WIP lots and produces new lots.
- **Production Routing**: Defines allowed input/output items per stage and division, ensuring consumption happens at the correct process step.
- **Inventory Ledger (`InventoryMovement`, `StockBalance`, `InventoryLocation`)**: Append-only location ledger that reflects real-time stock changes from consumption, production, transfers, adjustments, and other operations.

Key responsibilities:

- Controller validates HTTP payloads and maps them to model inputs.
- Model validates business rules, generates unique document numbers, computes derived quantities, and posts ledger entries.
- Schema provides immutable history and strong relationships across domains.

**Section sources**
- [pemakaianMaterial.ts:120-177](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L120-L177)
- [pemakaianMaterial-model.ts:13-31](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L13-L31)
- [schema.prisma:888-942](file://backend/prisma/schema.prisma#L888-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1143-1226](file://backend/prisma/schema.prisma#L1143-L1226)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)

## Architecture Overview
The material consumption architecture follows a layered design:

- **API Layer**: Express routes expose endpoints for listing, creating, updating, and deleting consumption records.
- **Controller Layer**: Parses and validates request bodies, query parameters, and dates. It delegates business logic to the model layer.
- **Model Layer**: Enforces domain constraints, calculates derived fields, manages transactions, and writes to the inventory ledger.
- **Database Layer**: Stores append-only movement history, current balances, and traceability links.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Controller<br/>pemakaianMaterial.ts"
participant Model as "Model<br/>pemakaianMaterial-model.ts"
participant Inventory as "Inventory Helpers"
participant DB as "Database"
Client->>Controller : POST /api/pemakaian-material
Controller->>Controller : Parse & validate payload
Controller->>Model : createPemakaian(input, userId)
Model->>DB : Validate request & division
Model->>DB : Create PemakaianMaterial header
Model->>Inventory : receiveItemToDivision()
Inventory->>DB : Post IN movement (first receipt)
Model->>Inventory : postInventoryMovementInTransaction()
Inventory->>DB : Post ADJUSTMENT OUT movement (usage)
Model-->>Controller : Return created record
Controller-->>Client : 201 Created
```

**Diagram sources**
- [pemakaianMaterial.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial-model.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [schema.prisma:1409-1459](file://backend/prisma/schema.prisma#L1409-L1459)

**Section sources**
- [pemakaianMaterial.ts:180-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L180-L270)
- [pemakaianMaterial-model.ts:245-350](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L350)

## Detailed Component Analysis

### Material Consumption Controller
Responsibilities:

- Parse and validate request body fields: `permintaanId`, `divisiId`, `tanggal`, `keterangan`, and `items`.
- For each item, validate `permintaanBarangItemId`, `jumlahSisa`, optional `satuan`, and optional `keteranganSisa`.
- Support pagination and filtering for list endpoints.
- Map domain errors to HTTP status codes, including conflict responses for insufficient stock or locked records.

Validation highlights:

- Positive integer parsing for IDs.
- Date parsing supporting `YYYY-MM-DD` and full ISO strings.
- Decimal parsing for remaining balance.
- Range validation ensuring end date is not earlier than start date.

Error handling:

- Domain-specific error codes map to 400, 404, or 409 responses.
- Database unique violations return conflict messages.
- Insufficient stock and missing location errors are surfaced as conflicts rather than server errors.

**Section sources**
- [pemakaianMaterial.ts:22-80](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L22-L80)
- [pemakaianMaterial.ts:120-177](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L120-L177)
- [pemakaianMaterial.ts:180-270](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L180-L270)

### Material Consumption Model
Responsibilities:

- Validate that the material request exists and is approved.
- Ensure the division matches the request department.
- Prevent duplicate items within one consumption transaction.
- Compute `jumlahDiterima` (received balance before usage) and `jumlahDipakai` (used quantity).
- Generate unique consumption document numbers based on business day prefix.
- Post inventory movements for first-time division receipts and manual usage.
- Protect consumption records from modification or deletion after they are linked to production, transfers, or inventory ledger entries.

Key algorithms:

- `resolveSisaSebelumnya`: Finds the latest remaining balance for a division and item; falls back to approved quantity if no prior record exists.
- `validateAndPrepare`: Validates request, division, items, and derives safe usage values.
- `createInTx`: Creates the consumption header and items, then posts receipt and usage movements atomically.
- `updatePemakaian` and `deletePemakaian`: Apply guards preventing changes when records are already consumed, transferred, or posted to inventory.

Batch-like lot tracking:

- Each consumption line tracks `jumlahSisa`, which acts as a lot balance.
- Production consumption links to specific `PemakaianMaterialItem` rows, preserving traceability.

Real-time stock updates:

- First receipt per division/item posts an IN movement from a warehouse location to the division location.
- Manual usage posts an ADJUSTMENT OUT movement from the division location.
- Idempotency keys prevent duplicate postings.

Approval integration:

- Consumption creation requires an approved request.
- Seed scripts show how approval can auto-create consumption records with adjusted dates and quantities.

**Section sources**
- [pemakaianMaterial-model.ts:64-83](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L64-L83)
- [pemakaianMaterial-model.ts:124-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L124-L215)
- [pemakaianMaterial-model.ts:245-350](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L350)
- [pemakaianMaterial-model.ts:442-542](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L542)
- [seed-permintaan-pemakaian.ts:149-169](file://backend/prisma/seed-permintaan-pemakaian.ts#L149-L169)

### Data Models and Relationships
Important models:

- `PermintaanBarang` and `PermintaanBarangItem`: Master request and line items.
- `PemakaianMaterial` and `PemakaianMaterialItem`: Consumption header and line items.
- `HasilProduksiHarian` and `HasilProduksiHarianItem`: Daily production records and lines.
- `HasilProduksiPemakaian`: Links production output lines to consumption lots.
- `ProductionRoutingStage`, `ProductionRoutingStageInput`, `ProductionRoutingStageOutput`: Define valid input/output items per stage.
- `InventoryMovement`, `StockBalance`, `InventoryLocation`: Location-based ledger and balances.

Relationships:

- Consumption lines link to request items and items.
- Production consumption links to consumption lines.
- Inventory movements link to consumption lines, production records, and locations.
- Routing stages constrain which items can be consumed or produced at each stage.

```mermaid
erDiagram
PERMINTAAN_BARANG ||--o{ PERMINTAAN_BARANG_ITEM : contains
PEMAKAIAN_MATERIAL ||--o{ PEMAKAIAN_MATERIAL_ITEM : has_lines
PEMAKAIAN_MATERIAL_ITEM ||--o{ HASIL_PRODUKSI_PEMAKAIAN : consumed_by_production
HASIL_PRODUKSI_HARIAN ||--o{ HASIL_PRODUKSI_HARIAN_ITEM : has_lines
PRODUCTION_ROUTING_STAGE ||--o{ PRODUCTION_ROUTING_STAGE_INPUT : accepts_inputs
PRODUCTION_ROUTING_STAGE ||--o{ PRODUCTION_ROUTING_STAGE_OUTPUT : produces_outputs
PEMAKAIAN_MATERIAL_ITEM ||--o{ INVENTORY_MOVEMENT : posts_movements
INVENTORY_LOCATION ||--o{ INVENTORY_MOVEMENT : source_or_destination
```

**Diagram sources**
- [schema.prisma:888-942](file://backend/prisma/schema.prisma#L888-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1143-1226](file://backend/prisma/schema.prisma#L1143-L1226)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)

**Section sources**
- [schema.prisma:888-942](file://backend/prisma/schema.prisma#L888-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1143-1226](file://backend/prisma/schema.prisma#L1143-L1226)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1381-1482](file://backend/prisma/schema.prisma#L1381-L1482)

### Approval Workflow for Material Requests
Flow:

1. Department submits a material request with items.
2. Supervisor approves the request, optionally setting approved quantities per item.
3. Approval can automatically create consumption records where the remaining balance equals the approved quantity.
4. Once consumption records exist, they can be used for production consumption or WIP transfers.

Rules enforced by the model:

- Only approved requests can be consumed.
- Division must match the request department.
- Items must belong to the same approved request.
- Remaining balance cannot exceed current division stock.

Seed behavior:

- Seed scripts simulate approvals and automatic consumption creation, spreading dates and chaining balances.

**Section sources**
- [pemakaianMaterial-model.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [seed-permintaan-pemakaian.ts:149-169](file://backend/prisma/seed-permintaan-pemakaian.ts#L149-L169)
- [seed-item.ts:150-192](file://backend/prisma/seed-item.ts#L150-L192)

### Production Routing Integration
Routing ensures materials are consumed at appropriate stages:

- Routing stages define allowed input and output items per stage.
- Daily production uses routing to validate inputs and outputs.
- Consumption is tied to WIP lots, so production can consume only available lots at the correct stage.

Example flow:

- Buffing → Base Coat → Decal Solid/Motif → Top Coat → Perakitan.
- Scripts add Perakitan stage and configure routing inputs/outputs.
- End-to-end tests submit production records that consume input lots and produce output lots.

```mermaid
flowchart TD
Start(["Submit Daily Production"]) --> ValidateRouting["Validate Routing Stage<br/>Inputs & Outputs"]
ValidateRouting --> CheckWip["Check WIP Lots<br/>PemakaianMaterialItem.sisa"]
CheckWip --> ConsumeLots["Consume Input Lots<br/>HasilProduksiPemakaian"]
ConsumeLots --> ProduceOutput["Create Output Lot<br/>HasilProduksiHarianItem"]
ProduceOutput --> PostMovements["Post Inventory Movements"]
PostMovements --> End(["Production Complete"])
```

**Diagram sources**
- [add-perakitan-routing.ts:1-46](file://backend/scripts/add-perakitan-routing.ts#L1-L46)
- [test-perakitan-e2e.ts:68-117](file://backend/scripts/test-perakitan-e2e.ts#L68-L117)
- [e2e-hp-finishgood.ts:28-64](file://backend/scripts/e2e-hp-finishgood.ts#L28-L64)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1143-1226](file://backend/prisma/schema.prisma#L1143-L1226)

**Section sources**
- [add-perakitan-routing.ts:1-46](file://backend/scripts/add-perakitan-routing.ts#L1-L46)
- [test-perakitan-e2e.ts:68-117](file://backend/scripts/test-perakitan-e2e.ts#L68-L117)
- [e2e-hp-finishgood.ts:28-64](file://backend/scripts/e2e-hp-finishgood.ts#L28-L64)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

### Consumption Scenarios

#### Normal Production Usage
- Operator records consumption against an approved request.
- System posts receipt movement if it is the first receipt for that division/item.
- System posts usage movement for the consumed quantity.
- Production later consumes the lot through daily production.

#### Scrap Recording
- Scrap can be recorded as part of daily production consumption or as a separate adjustment.
- The system discourages bypassing helpers; all stock changes should go through inventory movement helpers.
- Quality reject and repair flows link to consumption lots for traceability.

#### Rework Material Consumption
- Rework uses WIP rejects and repair attempts.
- Rejected lots are linked to consumption lines.
- Repair attempts and allocations maintain lot-level traceability.

Domain rule summary:

- Use `createHasilProduksi` for production activity instead of inserting rows directly.
- Use `createWipTransfer` and `approveWipTransfer` for WIP transfers.
- Never modify movement history in place; use reversals or adjustments.

**Section sources**
- [rsv-backend.agent.md:17-25](file://.github/agents/rsv-backend.agent.md#L17-L25)
- [pemakaianMaterial-model.ts:442-542](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L542)
- [schema.prisma:1143-1226](file://backend/prisma/schema.prisma#L1143-L1226)

### Real-Time Stock Updates and Analytics
Real-time updates:

- Inventory movements are appended with idempotency keys.
- Stock balances are updated per location and lot.
- Consumption receipts and usage are posted immediately upon creation.

Analytics and cost accounting:

- Reports include material consumption summaries by finish goods or production basis.
- Consumption records link to production, routing, and inventory movements, enabling traceability and cost roll-up.
- Smoke reports demonstrate querying consumption data and reconciliation results.

```mermaid
graph TB
Consumption["Consumption Records"] --> Ledger["Inventory Movement Ledger"]
Consumption --> Balances["Stock Balances"]
Production["Daily Production"] --> Ledger
Production --> Balances
Reports["Material Consumption Reports"] --> Ledger
Reports --> Balances
```

**Diagram sources**
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

**Section sources**
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

## Dependency Analysis
Component dependencies:

- Controller depends on model functions for business logic.
- Model depends on Prisma client, inventory helpers, and business-day utilities.
- Daily production depends on BOM resolution, inventory posting, and WIP lot management.
- Routing configuration is maintained separately and validated during production.

Potential coupling concerns:

- Consumption creation posts inventory movements; any change to inventory helpers affects consumption behavior.
- Approval automation in seed scripts assumes specific consumption semantics.
- Routing changes affect which items can be consumed at which stages.

```mermaid
graph LR
Controller["Controller"] --> Model["Model"]
Model --> Prisma["Prisma Client"]
Model --> Inventory["Inventory Helpers"]
Model --> DailyProd["Daily Production"]
DailyProd --> Bom["BOM Resolver"]
DailyProd --> Routing["Production Routing"]
```

**Diagram sources**
- [pemakaianMaterial.ts:1-20](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L20)
- [pemakaianMaterial-model.ts:1-11](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L11)
- [hasilProduksiHarian.ts:1-21](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L21)

**Section sources**
- [pemakaianMaterial.ts:1-20](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L20)
- [pemakaianMaterial-model.ts:1-11](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L11)
- [hasilProduksiHarian.ts:1-21](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L21)

## Performance Considerations
- Pagination and filtering reduce payload size for consumption lists.
- Transactions ensure consistency when creating consumption and posting multiple movements.
- Idempotency keys prevent duplicate ledger entries and retries from causing double charges.
- Indexes on frequently queried fields improve performance for consumption queries, movements, and balances.

Recommendations:

- Keep consumption payloads minimal and validated at the controller layer.
- Avoid bypassing inventory helpers to prevent inconsistent balances.
- Monitor report queries for large date ranges and consider additional filters.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- **Insufficient stock**: Occurs when division stock is not enough for receipt or usage. Resolve by approving more material or correcting previous consumption records.
- **Location not found**: Occurs when division inventory location is missing. Ensure division locations are configured.
- **Locked consumption**: Occurs when consumption is already linked to production, transfers, or ledger entries. Use reversal or correction workflows instead of direct edits.
- **Duplicate item in transaction**: Occurs when the same request item appears twice. Remove duplicates.
- **Invalid remaining balance**: Occurs when remaining balance exceeds current division stock or is negative. Correct the operator entry.

Error mapping:

- Domain errors map to 400, 404, or 409 responses.
- Unique constraint violations return conflict messages.
- Insufficient stock and missing location errors are surfaced as conflicts.

**Section sources**
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)
- [pemakaianMaterial-model.ts:442-542](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L542)

## Conclusion
The Material Consumption recording system provides a robust, auditable way for production operators to record material usage against approved requests and production activities. It enforces strong validation, maintains lot-level traceability, integrates with production routing, and updates inventory ledgers in real time. Through approval automation, WIP transfers, and daily production, the system supports normal production usage, scrap recording, and rework scenarios. Reports and analytics leverage the consistent ledger to support cost accounting and production insights.

[No sources needed since this section summarizes without analyzing specific files]