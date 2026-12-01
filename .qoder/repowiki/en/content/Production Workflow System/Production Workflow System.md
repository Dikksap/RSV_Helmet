# Production Workflow System

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [resolver.ts](file://backend/src/model/bom/resolver.ts)
- [production-order.ts](file://backend/src/controller/production-order/production-order.ts)
- [hasilProduksiHarian.ts](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts)
- [wipTransfer.ts](file://backend/src/model/wipTransfer/wipTransfer.ts)
- [barang.status.ts](file://backend/src/model/barang/barang.status.ts)
- [seed-production-flow.ts](file://backend/prisma/seed-production-flow.ts)
- [seed-production-order.ts](file://backend/prisma/seed-production-order.ts)
- [e2e-hp-finishgood.ts](file://backend/scripts/e2e-hp-finishgood.ts)
- [smoke-reports.ts](file://backend/scripts/smoke-reports.ts)
- [PRD.md](file://.agents/PRD.md)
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
This document explains the production workflow system in RSV Helmet from end to end: Bill of Materials definition, dynamic routing, order planning, work-in-progress tracking, material consumption with approval workflows, quality control, and finished goods receipt. It focuses on how the codebase models state machines for production orders and item status transitions, how global and per-item routing stages are resolved, and how inventory movements remain consistent across planning, execution, and reporting.

The system is built around append-only ledger tables (`InventoryMovement`, `StokItemMutasi`), transactional model functions, and explicit state transitions enforced by database constraints and business logic.

## Project Structure
The production workflow spans several backend modules:

- **Master data**: Items, Product Variants, Divisions, Inventory Locations, Statuses.
- **BOM layer**: Hierarchical BOMs with subassemblies, versioning, effective-date resolution, and cycle detection.
- **Routing layer**: Global active routings with ordered stages, input/output items, and division ownership.
- **Planning layer**: Production Orders, Work Orders, capacities, schedule building, and daily realizations.
- **Execution layer**: Daily production records, WIP lots, transfers with approval, and inventory movement posting.
- **Quality and repair**: Inspections, rejects, repair assignments/attempts, and rework routing.
- **Reporting**: Finished goods summaries, material consumption, reconciliation, and traceability.

```mermaid
graph TB
Master["Master Data<br/>Items, Variants, Divisions"] --> BOM["BOM Layer<br/>Hierarchical & Effective"]
Master --> Routing["Routing Layer<br/>Global Active Stages"]
Planning["Planning Layer<br/>Orders, Schedule, Realization"] --> Execution["Execution Layer<br/>Daily Production, WIP, Transfers"]
Execution --> Quality["Quality & Repair<br/>Inspection, Rejects, Rework"]
Execution --> Reporting["Reporting<br/>FG Summary, Consumption, Reconciliation"]
BOM --> Planning
Routing --> Planning
Routing --> Execution
```

**Diagram sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1560-1599](file://backend/prisma/schema.prisma#L1560-L1599)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1560-1599](file://backend/prisma/schema.prisma#L1560-L1599)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

## Core Components
The production workflow is composed of these core components:

| Component | Responsibility | Key Models / Functions |
|---|---|---|
| BOM Definition | Define hierarchical product structures with subassemblies, versions, validity windows, scrap, and hierarchy validation. | `Bom`, `BomItem`, `Subassembly`, `createBom`, `updateBom`, `explodeVariantBom`, `explodeSubassemblyBom` |
| Dynamic Routing | Define global active production stages with sequence, division ownership, and multi-input/multi-output mapping. | `ProductionRouting`, `ProductionRoutingStage`, `ProductionRoutingStageInput`, `ProductionRoutingStageOutput` |
| Order Planning | Plan production by period, allocate variants, build schedules, record daily realization, and track stage realization. | `ProductionOrder`, `ProductionOrderItem`, `ProductionCapacity`, `ProductionRealization`, `ProductionRealizationStage`, schedule builder |
| WIP Tracking | Track lot balances, transfer requests, approvals, FIFO allocation, and location movements. | `PemakaianMaterial`, `PemakaianMaterialItem`, `WipTransfer`, `WipTransferItem`, `WipTransferAlokasi` |
| Daily Production | Record inputs, outputs, and consumptions; create variant units; post inventory movements; generate WIP lots. | `HasilProduksiHarian`, `HasilProduksiHarianItem`, `createHasilProduksi` |
| Item Lifecycle | Enforce allowed status transitions and audit history for physical items. | `Barang`, `StatusBarang`, `RiwayatBarang`, `updateBarangStatus` |
| Quality & Repair | Inspect lots/items, record defects, manage rejects, repair attempts, and rework routing. | `QualityInspection`, `QualityInspectionLine`, `WipReject`, `RepairAssignment`, `RepairAttempt` |
| Reporting | Summarize finished goods, material consumption, reconciliation, and traceability. | Report functions used by smoke tests and integration scripts |

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1560-1599](file://backend/prisma/schema.prisma#L1560-L1599)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

## Architecture Overview
The production workflow follows a layered architecture:

1. **Master data** defines what can be produced and where it moves.
2. **BOM + routing** define theoretical requirements and physical flow.
3. **Planning** converts demand into scheduled capacity and daily targets.
4. **Execution** turns plans into actual production, WIP, and inventory movements.
5. **Quality** gates movement toward finished goods and routes defects to repair.
6. **Reporting** aggregates planning, execution, and quality data.

```mermaid
sequenceDiagram
participant Planner as "Planner"
participant OrderAPI as "Production Order API"
participant Model as "Model Layer"
participant DB as "Database"
participant Reporter as "Reporting"
Planner->>OrderAPI : Create order with items and capacity
OrderAPI->>Model : createOrder()
Model->>DB : Insert ProductionOrder + items
Planner->>OrderAPI : GET schedule
OrderAPI->>Model : buildSchedule(capacities, overrides)
Model->>DB : Read capacities, edits
Model-->>OrderAPI : Scheduled rows + details
Planner->>Reporter : Query FG summary, consumption, reconciliation
Reporter->>DB : Aggregate movements, realizations, receipts
```

**Diagram sources**
- [production-order.ts:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order.ts:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:729-786](file://backend/prisma/schema.prisma#L729-L786)
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)

## Detailed Component Analysis

### Bill of Materials (BOM)
The BOM supports hierarchical definitions where an output can be either a final product variant or a subassembly. Each BOM has a version, optional validity window, and a tree of components that may reference raw items or other subassemblies.

Key behaviors:
- **Hierarchy validation**: Parent-child relationships must match declared levels within the same BOM.
- **Cycle detection**: Subassembly chains cannot recursively reference their own output.
- **Versioning and locking**: If a BOM is referenced by production transactions, direct updates are blocked; changes require a new version.
- **Effective BOM resolution**: For planning and reporting, only active BOMs valid at the business date are selected. Ambiguity is rejected rather than silently choosing one.
- **Explosion**: The resolver expands subassemblies recursively, applies scrap percentages, and reports incomplete expansions when child BOMs are missing or not effective.

```mermaid
flowchart TD
Start(["Create/Update BOM"]) --> ValidateHierarchy["Validate parent-child levels"]
ValidateHierarchy --> CheckCycle{"Subassembly cycle?"}
CheckCycle --> |Yes| RejectCycle["Reject with BOM_SIKLIKUS"]
CheckCycle --> |No| PersistBOM["Persist BOM header"]
PersistBOM --> PersistTree["Persist BOM item tree"]
PersistTree --> ResolveEffective["Resolve effective BOM by date"]
ResolveEffective --> Explode["Explode to leaf materials"]
Explode --> Incomplete{"Missing child BOM?"}
Incomplete --> |Yes| MarkIncomplete["Mark explosion incomplete"]
Incomplete --> |No| ReturnLines["Return sorted leaf lines"]
```

**Diagram sources**
- [bom.ts:139-163](file://backend/src/model/bom/bom.ts#L139-L163)
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)
- [bom.ts:213-259](file://backend/src/model/bom/bom.ts#L213-L259)
- [bom.ts:262-309](file://backend/src/model/bom/bom.ts#L262-L309)
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [resolver.ts:115-221](file://backend/src/model/bom/resolver.ts#L115-L221)
- [resolver.ts:225-274](file://backend/src/model/bom/resolver.ts#L225-L274)

Concrete usage examples:
- Creating a BOM for a product variant or subassembly with nested children and scrap.
- Updating a BOM safely: if referenced by production, the system forces a new version instead of mutating historical requirements.
- Resolving the effective BOM for a given business date and exploding it into leaf material requirements.

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)
- [seed-production-flow.ts:133-179](file://backend/prisma/seed-production-flow.ts#L133-L179)

### Dynamic Routing System
Routing defines the physical flow of production across divisions. The current implementation uses a single active global routing with multiple stages. Each stage has:
- A sequence number.
- A division responsible for the stage.
- Multiple allowed input items.
- Multiple allowed output items.

The seed script demonstrates a typical helmet production flow: Buffing → Base Coat → Decal branch → Top Coat → Perakitan. The migration history shows evolution from single input/output per stage to multi-item mappings and global routing without per-variant foreign keys.

```mermaid
classDiagram
class ProductionRouting {
+id
+version
+isActive
+stages[]
}
class ProductionRoutingStage {
+id
+routingId
+stage
+sequence
+divisiId
+inputItems[]
+outputItems[]
}
class ProductionRoutingStageInput {
+id
+routingStageId
+itemId
}
class ProductionRoutingStageOutput {
+id
+routingStageId
+itemId
}
ProductionRouting "1" --> "*" ProductionRoutingStage : "has stages"
ProductionRoutingStage "1" --> "*" ProductionRoutingStageInput : "accepts inputs"
ProductionRoutingStage "1" --> "*" ProductionRoutingStageOutput : "produces outputs"
```

**Diagram sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

Concrete usage examples:
- Seeding a global routing with multiple branches and assigning each stage to a division.
- Adding a final assembly stage whose inputs come from the previous stage’s outputs.
- Validating WIP transfers against active routing so that only items allowed as outputs of a source division can move forward.

**Section sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [seed-production-flow.ts:48-131](file://backend/prisma/seed-production-flow.ts#L48-L131)
- [seed-production-flow.ts:133-179](file://backend/prisma/seed-production-flow.ts#L133-L179)
- [wipTransfer.ts:735-759](file://backend/src/model/wipTransfer/wipTransfer.ts#L735-L759)

### Production Order Lifecycle and State Machine
Production Orders represent planned production by period. Their lifecycle states are:

- `DRAFT`: Created but not released.
- `RELEASED`: Ready for planning and scheduling.
- `IN_PROGRESS`: Actual production has started.
- `COMPLETED`: Output recorded and yield calculated.
- `CLOSED`: Finalized; no further changes.
- `BATAL`: Cancelled.

The PRD describes the intended transition path, while the schema and migration confirm the enum values and normalization from legacy statuses.

```mermaid
stateDiagram-v2
[*] --> DRAFT
DRAFT --> RELEASED : "release order"
RELEASED --> IN_PROGRESS : "first consumption or start"
IN_PROGRESS --> COMPLETED : "output recorded, yield computed"
COMPLETED --> CLOSED : "QC finalized"
DRAFT --> BATAL : "cancel"
RELEASED --> BATAL : "cancel"
IN_PROGRESS --> BATAL : "cancel"
COMPLETED --> BATAL : "cancel"
```

**Diagram sources**
- [PRD.md:205-221](file://.agents/PRD.md#L205-L221)
- [schema.prisma:598-605](file://backend/prisma/schema.prisma#L598-L605)
- [migration.sql:1-8](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql#L1-L8)

Concrete usage examples:
- Creating a production order with items and optional start date.
- Replacing capacity data per stage.
- Building a schedule using capacities, preparation days, QC days, and manual overrides.
- Saving daily realization per variant and per stage.

**Section sources**
- [production-order.ts:34-101](file://backend/src/controller/production-order/production-order.ts#L34-L101)
- [production-order.ts:169-253](file://backend/src/controller/production-order/production-order.ts#L169-L253)
- [production-order.ts:318-380](file://backend/src/controller/production-order/production-order.ts#L318-L380)
- [seed-production-order.ts:72-116](file://backend/prisma/seed-production-order.ts#L72-L116)
- [PRD.md:205-221](file://.agents/PRD.md#L205-L221)

### Material Consumption Tracking and Approval Workflows
Material consumption is tracked through two complementary flows:

1. **Direct consumption via daily production**: `HasilProduksiHarian` records inputs (`MASUK`), outputs (`HASIL`), and consumptions (`KELUAR`). Consumption reduces WIP lot balances and posts inventory movements.
2. **Request-driven consumption**: `PermintaanBarang` creates material requests; approved requests create `PemakaianMaterial` documents with lot-level balances.

WIP transfer approval ensures controlled movement between divisions:
- A transfer request is created with requested quantities.
- An approver reviews per-item decisions.
- On approval, FIFO allocation selects oldest available WIP lots.
- Paired source and destination inventory movements are written atomically.

```mermaid
flowchart TD
Request["Create PemintaanBarang"] --> Approve["Approve items"]
Approve --> CreateConsumption["Create PemakaianMaterial"]
CreateConsumption --> TrackLot["Track PemakaianMaterialItem saldo"]
TrackLot --> DailyProd["Record HasilProduksiHarian"]
DailyProd --> ConsumeWIP["Consume WIP lots"]
ConsumeWIP --> PostMovements["Post InventoryMovement"]
PostMovements --> Transfer["Create WipTransfer"]
Transfer --> ApproveTransfer["Approve transfer"]
ApproveTransfer --> AllocateFIFO["Allocate FIFO lots"]
AllocateFIFO --> MoveInventory["Move inventory source→destination"]
```

**Diagram sources**
- [schema.prisma:888-942](file://backend/prisma/schema.prisma#L888-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

Concrete usage examples:
- Creating a daily production record with idempotency key, ensuring duplicate submissions return the same document.
- Handling insufficient WIP by generating an automatic material request and returning structured error information.
- Creating a WIP transfer, approving it with per-item approved quantities, and verifying FIFO allocation and paired movements.

**Section sources**
- [hasilProduksiHarian.ts:1041-1097](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1041-L1097)
- [wipTransfer.ts:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [wipTransfer.ts:586-634](file://backend/src/model/wipTransfer/wipTransfer.ts#L586-L634)
- [wipTransfer.ts:636-651](file://backend/src/model/wipTransfer/wipTransfer.ts#L636-L651)
- [wipTransfer.ts:653-759](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L759)

### Work-in-Progress Tracking and Quality Control
WIP is represented by lot balances in `PemakaianMaterialItem`. Physical items are modeled by `Barang`, which carries a dynamic status and history. Quality inspections link to lots or individual items and can produce pass, repair, or reject outcomes.

Key behaviors:
- WIP stocktake sessions compare system vs physical quantities and record discrepancies.
- Quality inspection lines can target a lot, a physical item, or a repaired attempt.
- Rejects track reasons, repair division, repair stage, claimant, and repair attempts with review outcomes.
- Item status transitions are validated against allowed transitions and recorded in history.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant HP as "Daily Production"
participant WIP as "WIP Lots"
participant QC as "Quality Inspection"
participant FG as "Finished Goods"
Operator->>HP : Record output
HP->>WIP : Create/update lot balance
Operator->>QC : Inspect lot/item
QC-->>Operator : Pass / Repair / Reject
alt Pass
QC->>FG : Allow finish good confirmation
else Repair
QC->>WIP : Route to repair stage
else Reject
QC->>WIP : Record reject and repair attempt
end
```

**Diagram sources**
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)
- [schema.prisma:1526-1558](file://backend/prisma/schema.prisma#L1526-L1558)
- [schema.prisma:1560-1599](file://backend/prisma/schema.prisma#L1560-L1599)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

Concrete usage examples:
- Recording a non-final-stage production run and asserting that exactly two inventory movements are posted: consumption and output.
- Confirming a physical item as finished goods, which validates status transitions and writes audit history.

**Section sources**
- [e2e-hp-finishgood.ts:28-64](file://backend/scripts/e2e-hp-finishgood.ts#L28-L64)
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)
- [schema.prisma:1526-1558](file://backend/prisma/schema.prisma#L1526-L1558)
- [schema.prisma:1560-1599](file://backend/prisma/schema.prisma#L1560-L1599)

### Finished Goods Receipt and Reporting
Finished goods receipt integrates with inventory locations and reporting. Reports summarize finished goods by variant, calculate material consumption by basis (finished goods or production), reconcile WIP and legacy data, and provide traceability across movements, BOMs, and production runs.

Concrete usage examples:
- Running smoke tests to validate finished goods totals, warnings, sample rows, and report structure.
- Using report functions to query material consumption and reconciliation over a date range.

**Section sources**
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1482](file://backend/prisma/schema.prisma#L1409-L1482)

## Dependency Analysis
The production workflow has clear dependency boundaries:

- **BOM depends on master data**: Items, Subassemblies, Product Variants.
- **Routing depends on Divisions and Items**: Stages map to divisions and declare allowed input/output items.
- **Planning depends on BOM and Routing**: Schedules use capacities and order items; realizations aggregate per variant and per stage.
- **Execution depends on Planning, BOM, Routing, and Inventory**: Daily production links to orders, work orders, routing stages, and BOMs; it posts inventory movements and updates WIP lots.
- **Quality depends on Execution and Routing**: Inspections and rejects can route repairs back to specific stages.
- **Reporting depends on all layers**: Aggregates movements, realizations, receipts, and rejects.

```mermaid
graph LR
BOM["BOM"] --> Planning["Planning"]
Routing["Routing"] --> Planning
Planning --> Execution["Execution"]
BOM --> Execution
Routing --> Execution
Execution --> Quality["Quality"]
Execution --> Reporting["Reporting"]
Quality --> Reporting
```

**Diagram sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)
- [schema.prisma:1560-1599](file://backend/prisma/schema.prisma#L1560-L1599)

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:598-677](file://backend/prisma/schema.prisma#L598-L677)
- [schema.prisma:1148-1226](file://backend/prisma/schema.prisma#L1148-L1226)
- [schema.prisma:1560-1599](file://backend/prisma/schema.prisma#L1560-L1599)

## Performance Considerations
- **Append-only ledgers**: `InventoryMovement` and `StokItemMutasi` avoid in-place updates, improving auditability but requiring efficient indexes and aggregation queries.
- **Transaction boundaries**: Critical operations wrap multiple writes in `$transaction`, reducing race conditions and partial state.
- **Idempotency**: Production records and inventory movements use idempotency keys to prevent duplicates under concurrent retries.
- **FIFO allocation**: WIP transfer approval locks and reads lot balances in order, ensuring deterministic allocation but requiring careful handling of large lot sets.
- **BOM explosion depth**: The resolver limits recursion depth and marks incomplete explosions when child BOMs are missing, preventing runaway computation.
- **Schedule computation**: Build schedule reads capacities and manual edits; heavy planning should cache or paginate results where appropriate.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and how the system handles them:

| Issue | Symptom | Resolution |
|---|---|---|
| Duplicate production submission | Same payload submitted twice | Use `idempotencyKey`; the system returns the existing document if identical. |
| Missing material for production | `WipKurangError` during daily production | Review automatic request creation; approve or manually fulfill the request before retrying. |
| Invalid BOM update | `BomTerkunciError` when changing a referenced BOM | Create a new BOM version instead of editing the existing one. |
| Ambiguous effective BOM | `BOM_AMBIGU` during planning | Deactivate one of the overlapping effective BOMs or adjust validity dates. |
| Invalid status transition | Error when updating item status | Ensure the transition is allowed by `StatusTransition` rules and the target status is active. |
| WIP transfer already rejected | Approval fails | Do not modify rejected transfers; create a new transfer if needed. |
| Negative inventory balance | Movement posted incorrectly | Avoid bypassing inventory helpers; use approved APIs and check reversal/reconciliation reports. |

**Section sources**
- [hasilProduksiHarian.ts:1041-1097](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1041-L1097)
- [bom.ts:46-70](file://backend/src/model/bom/bom.ts#L46-L70)
- [bom.ts:262-309](file://backend/src/model/bom/bom.ts#L262-L309)
- [resolver.ts:12-25](file://backend/src/model/bom/resolver.ts#L12-L25)
- [resolver.ts:77-93](file://backend/src/model/bom/resolver.ts#L77-L93)
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)
- [wipTransfer.ts:653-759](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L759)

## Conclusion
RSV Helmet’s production workflow combines robust master data, hierarchical BOMs, global dynamic routing, planning with schedule overrides, transactional execution, and strict quality controls. The system enforces state machines for production orders and item lifecycles, prevents inconsistent inventory changes through append-only ledgers and idempotent operations, and provides reporting to connect planning, execution, and quality outcomes. When extending the system, preserve these patterns: validate state transitions, resolve effective BOMs and routings explicitly, keep inventory movements append-only, and ensure approvals and allocations are atomic.

[No sources needed since this section summarizes without analyzing specific files]