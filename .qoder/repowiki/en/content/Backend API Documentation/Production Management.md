# Production Management

<cite>
**Referenced Files in This Document**
- [production-orders.ts](file://backend/src/routes/production-orders.ts)
- [production-order.ts](file://backend/src/controller/production-order/production-order.ts)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [bom.ts](file://backend/src/routes/bom.ts)
- [bom.ts](file://backend/src/controller/bom/bom.ts)
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [resolver.ts](file://backend/src/model/bom/resolver.ts)
- [pemakaian-material.ts](file://backend/src/routes/pemakaian-material.ts)
- [pemakaianMaterial.ts](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts)
- [pemakaianMaterial.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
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
This document describes the production management APIs that cover the complete manufacturing lifecycle: creating and scheduling production orders, planning capacity and material requirements, recording material consumption, managing Bill of Materials with hierarchical subassemblies and versioning, and integrating with inventory and quality control systems. It also documents status transition concepts and provides practical planning scenarios, allocation strategies, and validation rules.

## Project Structure
The production management feature is implemented as a set of Express routes, controllers, domain models, and Prisma schema entities:

- Routes define HTTP endpoints for production orders, BOMs, and material consumption.
- Controllers validate requests and delegate to domain models.
- Models implement business logic such as schedule building, BOM explosion, and transactional writes.
- The Prisma schema defines core entities including production orders, capacities, realizations, BOMs, subassemblies, and material consumption.

```mermaid
graph TB
Client["Client Application"] --> RoutesPO["Production Orders Routes"]
Client --> RoutesBOM["BOM Routes"]
Client --> RoutesMat["Material Consumption Routes"]
RoutesPO --> CtrlPO["Production Order Controller"]
CtrlPO --> ModelPO["Production Order Model"]
ModelPO --> Schedule["Schedule Builder"]
ModelPO --> DB[("Database")]
RoutesBOM --> CtrlBOM["BOM Controller"]
CtrlBOM --> ModelBOM["BOM Model"]
ModelBOM --> ResolverBOM["BOM Resolver"]
ModelBOM --> DB
RoutesMat --> CtrlMat["Material Consumption Controller"]
CtrlMat --> ModelMat["Material Consumption Model"]
ModelMat --> DB
```

**Diagram sources**
- [production-orders.ts:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [production-order.ts:1-422](file://backend/src/controller/production-order/production-order.ts#L1-L422)
- [production-order.ts:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)
- [bom.ts:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom.ts:1-289](file://backend/src/controller/bom/bom.ts#L1-L289)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)
- [pemakaian-material.ts:1-100](file://backend/src/routes/pemakaian-material.ts#L1-L100)
- [pemakaianMaterial.ts:1-200](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L200)
- [pemakaianMaterial.ts:1-200](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L200)

**Section sources**
- [production-orders.ts:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [bom.ts:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [pemakaian-material.ts:1-100](file://backend/src/routes/pemakaian-material.ts#L1-L100)
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)

## Core Components
- Production Order API: Create, update, delete orders; manage order items; plan capacity; generate schedules; record daily realization by item and stage.
- BOM API: List, create, update, delete BOMs with hierarchical components, versioning, effective date windows, and cycle detection.
- Material Consumption API: Record raw material usage against production orders and link to inventory movements.
- Subassembly Management: Define reusable assemblies referenced from BOMs and expand them during material requirement calculations.
- Status Transition Concepts: Manage workflow progression through defined states and transitions.

**Section sources**
- [production-order.ts:1-422](file://backend/src/controller/production-order/production-order.ts#L1-L422)
- [production-order.ts:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [bom.ts:1-289](file://backend/src/controller/bom/bom.ts#L1-L289)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)
- [pemakaian-material.ts:1-100](file://backend/src/routes/pemakaian-material.ts#L1-L100)
- [pemakaianMaterial.ts:1-200](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L200)
- [pemakaianMaterial.ts:1-200](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L200)

## Architecture Overview
The system separates HTTP routing, request validation, domain logic, and data persistence. Scheduling is computed on demand using pure functions, while BOM explosion resolves effective versions at a given business date.

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "Routes"
participant Ctrl as "Controller"
participant M as "Model"
participant S as "Schedule Builder"
participant DB as "Database"
C->>R : GET /api/production-orders/ : id/schedule
R->>Ctrl : getScheduleHandler()
Ctrl->>M : getOrderById()
M->>DB : query ProductionOrder + Items
DB-->>M : order + items
Ctrl->>M : getCapacities()
M->>DB : query ProductionCapacity
DB-->>M : capacities
Ctrl->>S : buildSchedule(items, capacities, overrides)
S-->>Ctrl : rows, meta, rincian
Ctrl-->>C : {order, rows, rincian, meta, overrides}
```

**Diagram sources**
- [production-orders.ts:35-37](file://backend/src/routes/production-orders.ts#L35-L37)
- [production-order.ts:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts:184-213](file://backend/src/model/production-order/production-order.ts#L184-L213)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)

## Detailed Component Analysis

### Production Order Endpoints
Endpoints support full order lifecycle: creation, item management, capacity planning, schedule generation, and daily realization recording.

- List orders: GET `/api/production-orders`
- Get order detail or summary: GET `/api/production-orders/:id` (query `summary=1`)
- Create order: POST `/api/production-orders`
- Update order: PUT `/api/production-orders/:id`
- Delete order: DELETE `/api/production-orders/:id`
- Add order item: POST `/api/production-orders/:id/items`
- Update order item: PUT `/api/production-orders/:id/items/:itemId`
- Delete order item: DELETE `/api/production-orders/:id/items/:itemId`
- Read capacities: GET `/api/production-orders/:id/capacities`
- Replace capacities: PUT `/api/production-orders/:id/capacities`
- Generate schedule: GET `/api/production-orders/:id/schedule`
  - Query options:
    - `prep`: comma-separated dates for preparation days
    - `qc`: comma-separated dates for QC & packing days
    - `sampai`: end-of-month cutoff date
- Save schedule target override: PUT `/api/production-orders/:id/schedule/targets`
- Save schedule allocation override: PUT `/api/production-orders/:id/schedule/allocs`
- Read realization: GET `/api/production-orders/:id/realisasi`
  - Query options: `awal`, `akhir` (YYYY-MM-DD)
- Save realization: PUT `/api/production-orders/:id/realisasi`

Validation and behavior highlights:
- Order status must be one of DRAFT, RELEASED, IN_PROGRESS, COMPLETED, CLOSED, BATAL.
- Item fields require positive integer variantId, non-negative qty, and optional non-negative priority.
- Capacity entries require valid stage names and numeric fields; dates are validated when present.
- Schedule builder uses capacity, order items, prep/QC fixed days, and manual overrides to produce daily rows and per-stage take details.
- Realization supports both per-item and per-stage records; dates are normalized to local day boundaries.

```mermaid
flowchart TD
Start(["Create Order"]) --> Validate["Validate nomor, periode, label, status, items, mulaiProduksi"]
Validate --> Valid{"Valid?"}
Valid --> |No| Err400["Return 400 error"]
Valid --> |Yes| Persist["Persist ProductionOrder + Items + Default Capacities"]
Persist --> Success["Return 201 created order"]
Err400 --> End(["End"])
Success --> End
```

**Diagram sources**
- [production-order.ts:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order.ts:79-101](file://backend/src/model/production-order/production-order.ts#L79-L101)

**Section sources**
- [production-orders.ts:25-39](file://backend/src/routes/production-orders.ts#L25-L39)
- [production-order.ts:34-48](file://backend/src/controller/production-order/production-order.ts#L34-L48)
- [production-order.ts:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order.ts:153-193](file://backend/src/controller/production-order/production-order.ts#L153-L193)
- [production-order.ts:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order.ts:318-380](file://backend/src/controller/production-order/production-order.ts#L318-L380)
- [production-order.ts:382-421](file://backend/src/controller/production-order/production-order.ts#L382-L421)
- [production-order.ts:79-101](file://backend/src/model/production-order/production-order.ts#L79-L101)
- [production-order.ts:184-213](file://backend/src/model/production-order/production-order.ts#L184-L213)
- [production-order.ts:240-298](file://backend/src/model/production-order/production-order.ts#L240-L298)
- [production-order.ts:322-340](file://backend/src/model/production-order/production-order.ts#L322-L340)
- [production-order.ts:372-442](file://backend/src/model/production-order/production-order.ts#L372-L442)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)

### Bill of Materials (BOM) Management
BOM endpoints provide CRUD operations for hierarchical component structures with versioning and effective date windows.

- List BOMs: GET `/api/boms`
  - Query filters: `q`, `aktif`, `outputType`, `productVariantId`, `subassemblyId`, `version`
- Get BOM detail: GET `/api/boms/:id`
- Create BOM: POST `/api/boms`
- Update BOM: PUT `/api/boms/:id`
- Delete BOM: DELETE `/api/boms/:id`

Key behaviors:
- Each BOM has an output type: either product variant or subassembly.
- Items can reference an item or a subassembly, with quantity, unit, scrap percent, and nested children.
- Versioning allows multiple active versions; effective selection respects isActive and berlakuMulai/berlakuSelesai.
- Cycle detection prevents subassembly references that form loops back to the output.
- Locked BOMs cannot be updated if they are already used in production transactions; changes require a new version.

```mermaid
classDiagram
class Bom {
+number id
+string kode
+string nama
+string version
+boolean isActive
+date berlakuMulai
+date berlakuSelesai
+number productVariantId
+number subassemblyId
}
class BomItem {
+number id
+number bomId
+number parentBomItemId
+number level
+number urutan
+number itemId
+number subassemblyId
+number quantity
+string unit
+number scrapPercent
}
Bom "1" --> "many" BomItem : "has"
```

**Diagram sources**
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)

**Section sources**
- [bom.ts:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom.ts:103-198](file://backend/src/controller/bom/bom.ts#L103-L198)
- [bom.ts:200-289](file://backend/src/controller/bom/bom.ts#L200-L289)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)

### Material Consumption Recording
Material consumption endpoints allow recording raw material usage against production orders and linking to inventory movements.

- Route file: `/api/pemakaian-material`
- Controller and model files implement validation, persistence, and integration with inventory balances.

Typical operations include:
- Creating consumption records tied to a production order and item.
- Aggregating consumption by date and stage.
- Ensuring consistency with available stock and production context.

Note: Specific endpoint paths and payloads are implemented in the route and controller files; consult those files for exact method signatures and response shapes.

**Section sources**
- [pemakaian-material.ts:1-100](file://backend/src/routes/pemakaian-material.ts#L1-L100)
- [pemakaianMaterial.ts:1-200](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L200)
- [pemakaianMaterial.ts:1-200](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L200)

### Subassembly Management
Subassemblies enable complex product structures by allowing BOMs to reference reusable assemblies. They are managed alongside BOMs and expanded during material requirement calculations.

- Subassembly entities are linked to items and referenced by BOM items.
- BOM resolver expands subassemblies recursively, respecting effective versions and detecting cycles.

**Section sources**
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)

### Status Transition APIs
Status transitions govern workflow progression across production entities. While specific transition endpoints are not detailed here, the system includes status master data and transition definitions that constrain allowed state changes.

- Status master and transitions are modeled to enforce valid moves between states.
- Integration points with production orders and work orders use these constraints to ensure consistent lifecycle progression.

**Section sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)

## Dependency Analysis
The following diagram shows how routes, controllers, models, and the database interact across production management features.

```mermaid
graph LR
PO_Routes["routes/production-orders.ts"] --> PO_Ctrl["controller/production-order/production-order.ts"]
PO_Ctrl --> PO_Model["model/production-order/production-order.ts"]
PO_Model --> Sched["model/production-order/schedule.ts"]
PO_Model --> DB[("prisma/schema.prisma")]
BOM_Routes["routes/bom.ts"] --> BOM_Ctrl["controller/bom/bom.ts"]
BOM_Ctrl --> BOM_Model["model/bom/bom.ts"]
BOM_Model --> BOM_Resolver["model/bom/resolver.ts"]
BOM_Model --> DB
Mat_Routes["routes/pemakaian-material.ts"] --> Mat_Ctrl["controller/pemakaianMaterial/pemakaianMaterial.ts"]
Mat_Ctrl --> Mat_Model["model/pemakaianMaterial/pemakaianMaterial.ts"]
Mat_Model --> DB
```

**Diagram sources**
- [production-orders.ts:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [production-order.ts:1-422](file://backend/src/controller/production-order/production-order.ts#L1-L422)
- [production-order.ts:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)
- [bom.ts:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom.ts:1-289](file://backend/src/controller/bom/bom.ts#L1-L289)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)
- [pemakaian-material.ts:1-100](file://backend/src/routes/pemakaian-material.ts#L1-L100)
- [pemakaianMaterial.ts:1-200](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L200)
- [pemakaianMaterial.ts:1-200](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L200)
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)

**Section sources**
- [production-orders.ts:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [bom.ts:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [pemakaian-material.ts:1-100](file://backend/src/routes/pemakaian-material.ts#L1-L100)
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)

## Performance Considerations
- Schedule computation is pure and runs in memory; it iterates over working days up to guard limits to avoid infinite loops.
- BOM explosion is recursive with depth limits and ancestor tracking to prevent cycles and excessive traversal.
- Database queries use indexed fields (e.g., orderId, tanggal, variantId) to optimize retrieval for schedules and realizations.
- Transactions are used for batch updates like replacing capacities and saving realizations to maintain consistency.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- Duplicate production order number: Occurs when creating or updating orders with an existing nomor. Use a unique nomor or handle conflict responses.
- Variant not found in order: Attempting to allocate or save realization for a variant not included in the order. Add the variant to the order first.
- Invalid schedule parameters: Ensure prep/qc dates are valid YYYY-MM-DD strings and stages match expected values.
- BOM cycle detected: A subassembly references itself directly or indirectly. Restructure BOM hierarchy to remove cycles.
- Locked BOM update: Trying to modify a BOM already used in production transactions. Create a new version instead.
- Ambiguous effective BOM: Multiple active BOMs apply to the same output on the same date. Deactivate one or adjust validity windows.

**Section sources**
- [production-order.ts:97-121](file://backend/src/controller/production-order/production-order.ts#L97-L121)
- [production-order.ts:375-380](file://backend/src/controller/production-order/production-order.ts#L375-L380)
- [bom.ts:191-197](file://backend/src/controller/bom/bom.ts#L191-L197)
- [bom.ts:267-275](file://backend/src/controller/bom/bom.ts#L267-L275)
- [resolver.ts:66-93](file://backend/src/model/bom/resolver.ts#L66-L93)

## Conclusion
The production management system provides robust APIs for end-to-end manufacturing workflows. Production orders integrate capacity planning and dynamic scheduling, while BOMs support hierarchical structures with versioning and effective-date resolution. Material consumption ties production activity to inventory, and status transitions enforce disciplined workflow progression. Together, these components enable reliable production planning, execution, and traceability.

[No sources needed since this section summarizes without analyzing specific files]