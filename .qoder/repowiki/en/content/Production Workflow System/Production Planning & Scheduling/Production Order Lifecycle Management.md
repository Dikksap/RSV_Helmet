# Production Order Lifecycle Management

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [production-order.ts](file://backend/src/model/production-order/production-order.ts)
- [production-order controller](file://backend/src/controller/production-order/production-order.ts)
- [production-orders routes](file://backend/src/routes/production-orders.ts)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [statusTransition model](file://backend/src/model/statusTransition/statusTransition.ts)
- [statusTransition controller](file://backend/src/controller/statusTransition/statusTransition.ts)
- [migration 20261029110000_production_order_lifecycle](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql)
- [seed-production-order.ts](file://backend/prisma/seed-production-order.ts)
- [websocket socket](file://backend/src/websocket/socket.ts)
- [API documentation](file://backend/dokumentasi-api.md)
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
This document explains the production order lifecycle management system implemented in the backend. It covers the data model, API surface, scheduling engine, status transition configuration, and operational workflows for creating, planning, scheduling, executing, completing, and cancelling production orders. It also documents validation rules, capacity-based scheduling, schedule overrides, real-time notification behavior, error handling, rollback mechanisms through database transactions, and audit trail considerations.

The system models a production order as a header with multiple variant items, per-stage capacity inputs, automatic schedule generation, manual schedule overrides, daily realization entries, and stage-level realization aggregates. Status transitions are configurable through a master status-transition table, while production order creation and updates currently accept status values directly through the API.

## Project Structure
The production order domain is primarily implemented under:
- Data model and enums in the Prisma schema.
- Business logic in the production-order model layer.
- HTTP endpoints in the production-order controller and routes.
- Automatic scheduling logic in the schedule model.
- Configurable status transitions in the statusTransition model and controller.
- Real-time notifications via WebSocket.

```mermaid
graph TB
Client["Client / Frontend"] --> Routes["Production Orders Routes"]
Routes --> Controller["Production Order Controller"]
Controller --> Model["Production Order Model"]
Controller --> ScheduleModel["Schedule Engine"]
Model --> DB["Prisma Database"]
ScheduleModel --> DB
Controller --> WS["WebSocket Broadcast"]
```

**Diagram sources**
- [production-orders routes:25-39](file://backend/src/routes/production-orders.ts#L25-L39)
- [production-order controller:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order model:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)
- [schedule.ts:202-210](file://backend/src/model/production-order/schedule.ts#L202-L210)
- [websocket socket:143-144](file://backend/src/websocket/socket.ts#L143-L144)

**Section sources**
- [production-orders routes:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [production-order controller:1-422](file://backend/src/controller/production-order/production-order.ts#L1-L422)
- [production-order model:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)

## Core Components
- ProductionOrder and ProductionOrderItem define the order header and line items.
- ProductionCapacity stores per-stage capacity inputs such as weekday capacity, Saturday capacity, start/end dates, working days, total capacity, notes, and sequence.
- ProductionRealization and ProductionRealizationStage store daily realized quantities and stage-level aggregates.
- ProductionScheduleTargetEdit and ProductionScheduleAllocEdit store manual schedule overrides for stage targets and variant allocations.
- StatusBarang and StatusTransition define configurable status codes and allowed transitions.
- The schedule engine computes automatic production schedules based on capacity, workday rules, fixed preparation/QC days, and manual overrides.

Key responsibilities:
- Order CRUD and item management: create, read, update, delete orders and items; recalculate totals.
- Capacity management: replace all capacities per order.
- Scheduling: build schedule rows, detail queues, and metadata; apply manual overrides.
- Realization: save daily realized quantities and stage aggregates.
- Status transition configuration: list, set, and delete allowed transitions.

**Section sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [production-order model:79-162](file://backend/src/model/production-order/production-order.ts#L79-L162)
- [production-order model:184-213](file://backend/src/model/production-order/production-order.ts#L184-L213)
- [production-order model:280-340](file://backend/src/model/production-order/production-order.ts#L280-L340)
- [production-order model:355-442](file://backend/src/model/production-order/production-order.ts#L355-L442)
- [statusTransition model:1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)

## Architecture Overview
The production order lifecycle flows through REST endpoints that validate input, delegate to business logic, persist changes through Prisma transactions where needed, and optionally broadcast events. The schedule endpoint composes automatic scheduling with manual overrides and returns both summary rows and detailed stage take queues.

```mermaid
sequenceDiagram
participant UI as "Frontend"
participant Router as "Routes"
participant Ctrl as "Controller"
participant Mod as "Model"
participant Sched as "Schedule Engine"
participant DB as "Database"
participant WS as "WebSocket"
UI->>Router : POST /api/production-orders
Router->>Ctrl : createOrderHandler
Ctrl->>Ctrl : validate nomor, periode, status, items
Ctrl->>Mod : createOrder
Mod->>DB : insert ProductionOrder + items + default capacities
DB-->>Mod : created order
Mod-->>Ctrl : order with items
Ctrl-->>UI : 201 Created
UI->>Router : GET /api/production-orders/ : id/schedule
Router->>Ctrl : getScheduleHandler
Ctrl->>Mod : getOrderById
Ctrl->>Sched : buildSchedule(items, capacities, prepDays, qcDays, akhirBulan, mulaiProduksi, overrides)
Sched-->>Ctrl : rows, meta, rincian
Ctrl-->>UI : 200 JSON schedule
```

**Diagram sources**
- [production-orders routes:27-35](file://backend/src/routes/production-orders.ts#L27-L35)
- [production-order controller:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order controller:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [production-order model:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)
- [schedule.ts:202-210](file://backend/src/model/production-order/schedule.ts#L202-L210)

## Detailed Component Analysis

### Production Order State Machine
The production order status enum includes:
- DRAFT
- RELEASED
- IN_PROGRESS
- COMPLETED
- CLOSED
- BATAL

The migration normalizes legacy statuses AKTIF and SELESAI into IN_PROGRESS and COMPLETED respectively.

Important distinction:
- The production order status field accepts these values directly through the API.
- The general status transition mechanism uses StatusBarang and StatusTransition for configurable transitions, but it is not enforced by the production order controller at write time.

Valid conceptual transitions include:
- DRAFT → RELEASED
- RELEASED → IN_PROGRESS
- IN_PROGRESS → COMPLETED
- COMPLETED → CLOSED
- Any state → BATAL (cancellation)

```mermaid
stateDiagram-v2
[*] --> DRAFT
DRAFT --> RELEASED : "Release order"
RELEASED --> IN_PROGRESS : "Start production"
IN_PROGRESS --> COMPLETED : "Finish production"
COMPLETED --> CLOSED : "Close order"
DRAFT --> BATAL : "Cancel"
RELEASED --> BATAL : "Cancel"
IN_PROGRESS --> BATAL : "Cancel"
COMPLETED --> BATAL : "Cancel"
CLOSED --> BATAL : "Cancel"
```

**Diagram sources**
- [schema.prisma:598-605](file://backend/prisma/schema.prisma#L598-L605)
- [migration 20261029110000_production_order_lifecycle:1-8](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql#L1-L8)

Business rules and constraints:
- Status must be one of the defined values when creating or updating an order.
- No explicit server-side transition guard enforces only valid transitions during PUT status updates.
- The general status transition configuration exists for StatusBarang, not for ProductionOrder status writes.

Operational guidance:
- Treat DRAFT as editable planning state.
- Use RELEASED to indicate the order is approved and ready for scheduling.
- Use IN_PROGRESS for active production.
- Use COMPLETED when production output meets requirements.
- Use CLOSED after administrative closure.
- Use BATAL for cancellations at any non-terminal point.

**Section sources**
- [schema.prisma:598-605](file://backend/prisma/schema.prisma#L598-L605)
- [migration 20261029110000_production_order_lifecycle:1-8](file://backend/prisma/migrations/20261029110000_production_order_lifecycle/migration.sql#L1-L8)
- [production-order controller:34-35](file://backend/src/controller/production-order/production-order.ts#L34-L35)
- [production-order controller:84-85](file://backend/src/controller/production-order/production-order.ts#L84-L85)
- [production-order controller:108-109](file://backend/src/controller/production-order/production-order.ts#L108-L109)

### Order Creation Process
Order creation validates:
- nomor must be a non-empty string.
- periode must be a non-empty string.
- status must be one of the allowed values.
- items must be an array of objects with valid variantId, qty, and optional priority.
- mulaiProduksi must be a valid date or null.

On success:
- A ProductionOrder row is created.
- Total quantity is computed from items.
- Default capacity stages are inserted automatically.
- Items are created with variantId, qty, and priority.

Validation errors return 400 responses. Duplicate nomor returns 409.

```mermaid
flowchart TD
Start(["Create Order Request"]) --> ValidateFields["Validate nomor, periode, status, items, mulaiProduksi"]
ValidateFields --> Valid{"All fields valid?"}
Valid --> |No| Return400["Return 400 Bad Request"]
Valid --> |Yes| CreateOrder["Insert ProductionOrder + items + default capacities"]
CreateOrder --> DuplicateCheck{"Duplicate nomor?"}
DuplicateCheck --> |Yes| Return409["Return 409 Conflict"]
DuplicateCheck --> |No| Return201["Return 201 Created with order"]
```

**Diagram sources**
- [production-order controller:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order model:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)

**Section sources**
- [production-order controller:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order model:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)

### BOM Requirement Validation and Material Availability Checks
The current production order API does not perform Bill of Materials validation or material availability checks during order creation. The order model creates orders and items without referencing BOMs or inventory balances.

Related capabilities exist elsewhere in the system:
- BOM and routing configuration are modeled and seeded separately.
- Inventory movements and stock balances are maintained through other domains.
- Production realization and daily production records track output and consumption indirectly through separate processes.

Recommendation:
- Add explicit BOM requirement validation before releasing an order.
- Add material availability checks against stock balances or reservations.
- Integrate with the inventory movement and WIP flow helpers to ensure consistency.

**Section sources**
- [production-order model:79-102](file://backend/src/model/production-order/production-order.ts#L79-L102)
- [API documentation:508-523](file://backend/dokumentasi-api.md#L508-L523)

### Capacity and Scheduling
Capacity inputs are stored per order and per stage. The schedule engine:
- Computes demand per stage, including style-specific demand for decal stages.
- Applies workday rules: weekdays have full hours, Saturdays reduced hours, Sundays zero hours.
- Respects fixed preparation and QC/Packing days.
- Honors manual target overrides per stage per day.
- Honors manual allocation overrides per variant per day.
- Produces schedule rows and detailed stage take queues.
- Supports optional month-end tail rows for adjustment and final QC/Packing.

```mermaid
flowchart TD
Input["Items + Capacities + Overrides"] --> Demand["Compute stage demand"]
Demand --> Anchors["Apply group anchors and effective start dates"]
Anchors --> Loop["Iterate calendar days"]
Loop --> WorkHours["Compute working hours and fixed days"]
WorkHours --> Targets["Apply pinned targets and auto targets"]
Targets --> Allocation["Allocate variant takes per stage queue"]
Allocation --> Rows["Build schedule rows and details"]
Rows --> Tail["Append month-end tail if requested"]
Tail --> Output["Return rows, meta, rincian"]
```

**Diagram sources**
- [schedule.ts:202-210](file://backend/src/model/production-order/schedule.ts#L202-L210)
- [schedule.ts:239-257](file://backend/src/model/production-order/schedule.ts#L239-L257)
- [schedule.ts:339-343](file://backend/src/model/production-order/schedule.ts#L339-L343)
- [schedule.ts:351-405](file://backend/src/model/production-order/schedule.ts#L351-L405)
- [schedule.ts:433-505](file://backend/src/model/production-order/schedule.ts#L433-L505)
- [schedule.ts:524-565](file://backend/src/model/production-order/schedule.ts#L524-L565)

**Section sources**
- [production-order model:184-213](file://backend/src/model/production-order/production-order.ts#L184-L213)
- [production-order controller:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)

### Order Modifications
Order modifications include:
- Updating order header fields: nomor, periode, label, status, mulaiProduksi.
- Adding, updating, and deleting order items.
- Replacing all capacity entries for an order.
- Saving schedule target overrides and variant allocation overrides.
- Saving daily realization entries and stage aggregates.

Total quantity synchronization:
- When adding or deleting an item, the model recalculates totalQty by summing item quantities.
- Direct updates to the order header do not recompute totals from items.

```mermaid
sequenceDiagram
participant UI as "Frontend"
participant Ctrl as "Controller"
participant Mod as "Model"
participant DB as "Database"
UI->>Ctrl : PUT /production-orders/ : id/items/ : itemId
Ctrl->>Ctrl : validate qty/priority
Ctrl->>Mod : updateOrderItem
Mod->>DB : update item
Mod->>DB : syncTotal(orderId)
DB-->>Mod : updated item
Mod-->>Ctrl : updated item
Ctrl-->>UI : 200 OK
```

**Diagram sources**
- [production-order controller:272-290](file://backend/src/controller/production-order/production-order.ts#L272-L290)
- [production-order model:145-162](file://backend/src/model/production-order/production-order.ts#L145-L162)

**Section sources**
- [production-order controller:103-123](file://backend/src/controller/production-order/production-order.ts#L103-L123)
- [production-order controller:137-151](file://backend/src/controller/production-order/production-order.ts#L137-L151)
- [production-order controller:272-303](file://backend/src/controller/production-order/production-order.ts#L272-L303)
- [production-order model:104-162](file://backend/src/model/production-order/production-order.ts#L104-L162)

### Order Cancellations
Cancellation is represented by setting the order status to BATAL. The API accepts BATAL as a valid status value for both creation and updates. There is no dedicated cancellation endpoint or additional approval workflow enforced by the controller.

Operational guidance:
- Set status to BATAL when cancelling an order.
- Record cancellation reason externally if required.
- Ensure downstream processes respect cancelled orders.

**Section sources**
- [schema.prisma:598-605](file://backend/prisma/schema.prisma#L598-L605)
- [production-order controller:84-85](file://backend/src/controller/production-order/production-order.ts#L84-L85)
- [production-order controller:108-109](file://backend/src/controller/production-order/production-order.ts#L108-L109)

### Integration with Inventory Systems
The production order API does not directly integrate with inventory reservation or material consumption during order creation. Inventory integration is handled by other domains:
- Inventory movements and stock balances are maintained through inventory-related models and helpers.
- Production realization tracks output and rejects.
- Daily production records and routing flows manage WIP and material usage through separate APIs.

Recommendation:
- Add inventory reservation steps when transitioning from RELEASED to IN_PROGRESS.
- Consume materials through the established inventory movement helpers.
- Emit real-time events when inventory impacts occur.

**Section sources**
- [API documentation:480-505](file://backend/dokumentasi-api.md#L480-L505)
- [websocket socket:143-144](file://backend/src/websocket/socket.ts#L143-L144)

### Notification System
The WebSocket implementation provides a broadcast mechanism for real-time events. Production order controllers do not currently emit WebSocket events. Other domains such as product, variant, barang generation, and status updates do broadcast events.

Implication:
- Clients should poll production order endpoints for status changes unless event emission is added.
- Future enhancements can add event emission for order lifecycle transitions.

**Section sources**
- [API documentation:486-505](file://backend/dokumentasi-api.md#L486-L505)
- [websocket socket:126-144](file://backend/src/websocket/socket.ts#L126-L144)

### Error Handling and Rollback Mechanisms
Error handling patterns:
- Invalid input returns 400 with descriptive messages.
- Not found returns 404.
- Duplicate nomor returns 409.
- Internal errors return 500.

Rollback mechanisms:
- Capacity replacement uses a database transaction to delete existing capacities and insert new ones atomically.
- Realization saves use transactions to clear and recreate daily realization rows.
- Schedule allocation override validation prevents allocating more than the master item quantity.

```mermaid
flowchart TD
Request["Update Capacity"] --> FindOrder["Find order"]
FindOrder --> Found{"Order exists?"}
Found --> |No| NotFound["Throw P2025"]
Found --> |Yes| Transaction["Start transaction"]
Transaction --> DeleteOld["Delete existing capacities"]
DeleteOld --> InsertNew["Insert new capacities"]
InsertNew --> Commit["Commit transaction"]
Commit --> Success["Return updated capacities"]
```

**Diagram sources**
- [production-order model:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [production-order model:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order model:418-435](file://backend/src/model/production-order/production-order.ts#L418-L435)

**Section sources**
- [production-order controller:97-100](file://backend/src/controller/production-order/production-order.ts#L97-L100)
- [production-order controller:118-122](file://backend/src/controller/production-order/production-order.ts#L118-L122)
- [production-order controller:145-150](file://backend/src/controller/production-order/production-order.ts#L145-L150)
- [production-order model:188-213](file://backend/src/model/production-order/production-order.ts#L188-L213)
- [production-order model:280-298](file://backend/src/model/production-order/production-order.ts#L280-L298)
- [production-order model:418-435](file://backend/src/model/production-order/production-order.ts#L418-L435)

### Audit Trail Maintenance
Audit trails are present for item status history through RiwayatBarang and related status models. Production order operations do not explicitly append audit rows in the analyzed code paths.

Recommendation:
- Append audit entries for order creation, status transitions, major modifications, and cancellations.
- Include user identity, timestamp, previous state, new state, and reason where applicable.
- Link audit entries to order number and relevant downstream documents.

**Section sources**
- [schema.prisma:555-569](file://backend/prisma/schema.prisma#L555-L569)

### Programmatic Examples
Creating an order programmatically:
- Send a POST request to the production orders endpoint with nomor, periode, optional label, optional status, optional mulaiProduksi, and an array of items containing variantId, qty, and optional priority.
- On success, receive the created order with items and default capacities.

Updating an order:
- Send a PUT request to the order endpoint with fields to update.
- Validate status values and date formats.

Adding an item:
- Send a POST request to the order items endpoint with variantId, qty, and optional priority.

Saving schedule overrides:
- Save target overrides per stage per day.
- Save allocation overrides per variant per day with set or add mode.

Saving realization:
- Save daily realized quantities per variant.
- Optionally save stage-level realization aggregates.

These examples correspond to the documented endpoints and validation logic.

**Section sources**
- [production-orders routes:25-39](file://backend/src/routes/production-orders.ts#L25-L39)
- [production-order controller:77-101](file://backend/src/controller/production-order/production-order.ts#L77-L101)
- [production-order controller:137-151](file://backend/src/controller/production-order/production-order.ts#L137-L151)
- [production-order controller:382-421](file://backend/src/controller/production-order/production-order.ts#L382-L421)
- [production-order controller:341-380](file://backend/src/controller/production-order/production-order.ts#L341-L380)

### UI-Based Examples
The frontend integrates with production order endpoints through API modules. Typical UI workflows include:
- Creating orders through a form that maps to the POST endpoint.
- Editing order headers and items through PUT and item endpoints.
- Viewing generated schedules through the schedule endpoint.
- Editing schedule targets and allocations through the schedule override endpoints.
- Recording daily realization through the realization endpoint.

The exact UI components are not analyzed here, but the API contracts described above define the expected payloads and responses.

**Section sources**
- [production-orders routes:25-39](file://backend/src/routes/production-orders.ts#L25-L39)
- [production-order controller:195-253](file://backend/src/controller/production-order/production-order.ts#L195-L253)

## Dependency Analysis
The production order subsystem depends on:
- Prisma client for database access.
- Express router for HTTP routing.
- Authentication and authorization middleware.
- Schedule engine for automatic planning.
- Status transition configuration for general status rules.
- WebSocket broadcast infrastructure for real-time events.

```mermaid
graph LR
Routes["Routes"] --> Controller["Controller"]
Controller --> Model["Model"]
Controller --> Schedule["Schedule Engine"]
Controller --> Auth["Auth Middleware"]
Model --> Prisma["Prisma Client"]
Controller --> WS["WebSocket"]
```

**Diagram sources**
- [production-orders routes:1-23](file://backend/src/routes/production-orders.ts#L1-L23)
- [production-order controller:1-33](file://backend/src/controller/production-order/production-order.ts#L1-L33)
- [production-order model:1-2](file://backend/src/model/production-order/production-order.ts#L1-L2)
- [websocket socket:143-144](file://backend/src/websocket/socket.ts#L143-L144)

**Section sources**
- [production-orders routes:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [production-order controller:1-422](file://backend/src/controller/production-order/production-order.ts#L1-L422)
- [production-order model:1-443](file://backend/src/model/production-order/production-order.ts#L1-L443)
- [websocket socket:126-144](file://backend/src/websocket/socket.ts#L126-L144)

## Performance Considerations
- Schedule building iterates calendar days with guards to prevent infinite loops.
- Stage queues allocate takes per day using small lists.
- Override maps reduce lookup complexity for pinned targets and allocations.
- Database transactions minimize partial writes for capacity and realization updates.
- Total quantity recalculation scans items per order; consider caching if orders grow large.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues:
- Invalid status value: verify status is one of the allowed values.
- Duplicate order nomor: change nomor or handle conflict response.
- Missing order or item: verify IDs and existence before mutation.
- Schedule allocation exceeds master quantity: adjust allocation overrides.
- Date format errors: ensure YYYY-MM-DD or valid ISO date strings.

Recovery steps:
- For capacity updates, retry after correcting invalid fields; the transaction ensures atomicity.
- For realization saves, resubmit corrected items and tanggal.
- For schedule overrides, remove or correct conflicting pins and allocations.

**Section sources**
- [production-order controller:84-85](file://backend/src/controller/production-order/production-order.ts#L84-L85)
- [production-order controller:97-100](file://backend/src/controller/production-order/production-order.ts#L97-L100)
- [production-order controller:118-122](file://backend/src/controller/production-order/production-order.ts#L118-L122)
- [production-order controller:145-150](file://backend/src/controller/production-order/production-order.ts#L145-L150)
- [production-order controller:415-421](file://backend/src/controller/production-order/production-order.ts#L415-L421)

## Conclusion
The production order lifecycle management system provides a solid foundation for order creation, capacity-driven scheduling, manual schedule overrides, daily realization tracking, and configurable status transitions. While the current implementation does not enforce strict state transition rules at the production order controller level or perform BOM and inventory validation during order creation, it offers clear extension points for those capabilities. Future enhancements should add explicit transition guards, BOM requirement validation, material availability checks, inventory reservation integration, real-time event emission for order lifecycle changes, and comprehensive audit trail logging.

[No sources needed since this section summarizes without analyzing specific files]