# Stage Transitions & State Management

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261008090000_status_transition/migration.sql](file://backend/prisma/migrations/20261008090000_status_transition/migration.sql)
- [20260925000000_split_stage_buffing_basecoat_perakitan/migration.sql](file://backend/prisma/migrations/20260925000000_split_stage_buffing_basecoat_perakitan/migration.sql)
- [statusTransition.ts (controller)](file://backend/src/controller/statusTransition/statusTransition.ts)
- [statusTransition.ts (model)](file://backend/src/model/statusTransition/statusTransition.ts)
- [statusTransition route](file://backend/src/routes/statusTransition.ts)
- [barang.status.ts](file://backend/src/model/barang/barang.status.ts)
- [status.controller.ts](file://backend/src/controller/barang/status.controller.ts)
- [helpers.ts](file://backend/src/controller/barang/helpers.ts)
- [socket.ts](file://backend/src/websocket/socket.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [add-perakitan-routing.ts](file://backend/scripts/add-perakitan-routing.ts)
- [test-perakitan-e2e.ts](file://backend/scripts/test-perakitan-e2e.ts)
- [e2e-hp-finishgood.ts](file://backend/scripts/e2e-hp-finishgood.ts)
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
This document explains how Work-In-Progress items move through production stages and how their final unit status is managed. It covers:
- The state machine for item status transitions, including validation rules and audit history.
- The production routing model that defines stage sequences such as buffing → base coat → decal → top coat → perakitan → qc.
- Approval requirements for WIP transfers between divisions.
- Audit trail generation for status changes.
- Real-time updates via WebSocket when items change stages or statuses.
- Integration with quality control checkpoints where the FINISHGOOD status represents a QC pass.

The goal is to make the transition workflow, constraints, error handling, and real-time notification behavior clear for both technical and non-technical readers.

## Project Structure
The relevant backend implementation is organized into:
- Data models and migrations under `prisma`.
- Controllers handling HTTP endpoints.
- Model layers implementing business logic.
- Routes wiring controllers to middleware.
- WebSocket layer broadcasting events.
- Scripts and tests demonstrating end-to-end flows.

```mermaid
graph TB
subgraph "Data Layer"
Schema["Prisma schema<br/>models + enums"]
MigrationStatus["Status transition migration"]
MigrationSplit["Stage split migration"]
end
subgraph "API Layer"
StatusController["Status controller"]
StatusModel["Status model"]
RoutingModel["Routing model"]
StatusRoute["Status transition routes"]
end
subgraph "Realtime Layer"
Socket["WebSocket + Redis pub/sub"]
end
Schema --> StatusModel
MigrationStatus --> StatusModel
MigrationSplit --> RoutingModel
StatusRoute --> StatusController
StatusController --> StatusModel
StatusController --> Socket
RoutingModel --> StatusController
```

**Diagram sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [20261008090000_status_transition/migration.sql:1-24](file://backend/prisma/migrations/20261008090000_status_transition/migration.sql#L1-L24)
- [20260925000000_split_stage_buffing_basecoat_perakitan/migration.sql:1-33](file://backend/prisma/migrations/20260925000000_split_stage_buffing_basecoat_perakitan/migration.sql#L1-L33)
- [status.controller.ts:1-105](file://backend/src/controller/barang/status.controller.ts#L1-L105)
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

**Section sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [status.controller.ts:1-105](file://backend/src/controller/barang/status.controller.ts#L1-L105)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

## Core Components
- **Item status state machine**: Implemented by the status model and controller. It validates allowed transitions using the `StatusTransition` table and writes an audit record per change.
- **Production routing**: Defines ordered stages and input/output items for each division. It supports versioned active routings and includes stages like BUFFING, BASE COAT, DECAL SOLID/MOTIF, TOP COAT, PERAKITAN, and QC.
- **WIP transfer approval**: WIP movement between divisions requires approval before consumption is considered outgoing from the source division.
- **Audit trail**: Every status update creates a `RiwayatBarang` record; FINISHGOOD has special idempotent behavior and a write-once timestamp.
- **Real-time notifications**: Successful status updates broadcast a `barang.status_updated` event over WebSocket via Redis pub/sub.

**Section sources**
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)
- [barang.status.ts:89-170](file://backend/src/model/barang/barang.status.ts#L89-L170)
- [routing.ts:52-170](file://backend/src/model/quality/routing.ts#L52-L170)
- [status.controller.ts:10-40](file://backend/src/controller/barang/status.controller.ts#L10-L40)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

## Architecture Overview
The system separates concerns across data, API, and realtime layers:
- Data layer stores master status definitions, allowed transitions, and audit history.
- API layer enforces validation, performs transactions, and emits events.
- Realtime layer uses Redis to fan out events to connected clients.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Status route"
participant Controller as "Status controller"
participant Model as "Status model"
participant DB as "Database"
participant WS as "WebSocket + Redis"
Client->>Route : PATCH /api/barang/ : id { status }
Route->>Controller : updateStatusBarangHandler()
Controller->>Model : updateBarangStatus(id, newStatus)
Model->>DB : validate status + allowed transition
DB-->>Model : Barang + StatusBarang
Model->>DB : update Barang.status + RiwayatBarang
Model-->>Controller : updated Barang
Controller->>WS : broadcast("barang.status_updated")
WS-->>Client : live event payload
Controller-->>Client : 200 OK + updated Barang
```

**Diagram sources**
- [status.controller.ts:10-40](file://backend/src/controller/barang/status.controller.ts#L10-L40)
- [barang.status.ts:89-170](file://backend/src/model/barang/barang.status.ts#L89-L170)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

## Detailed Component Analysis

### Item Status State Machine
The item status state machine controls how a physical unit moves through lifecycle states such as REGISTER, FINISHGOOD, RETUR, OUT, and BAD.

Key behaviors:
- Allowed transitions are defined by `StatusTransition.fromKode` and `toKode`. If no rule exists for a source status, all destinations are allowed.
- Transition validation occurs inside a transaction with row-level locking to prevent concurrent duplicate histories.
- FINISHGOOD is treated specially: it records a one-time `finishGoodAt` timestamp and avoids duplicating the first FINISHGOOD history entry.
- Bulk operations return success/failure lists and still broadcast events for successful updates.

```mermaid
flowchart TD
Start(["Update status"]) --> ValidateInput["Validate target status"]
ValidateInput --> LockRow["Lock Barang row"]
LockRow --> CheckMaster["Check StatusBarang isActive"]
CheckMaster --> CheckAllowed{"Is transition allowed?"}
CheckAllowed --> |No| Error["Throw transition error"]
CheckAllowed --> |Yes| IsFinishGood{"Target is FINISHGOOD?"}
IsFinishGood --> |Yes| IdempotentCheck["Check already recorded + timestamp"]
IsFinishGood --> |No| UpdateStatus["Update Barang.status"]
IdempotentCheck --> UpdateStatus
UpdateStatus --> WriteHistory["Write RiwayatBarang if needed"]
WriteHistory --> Broadcast["Broadcast status_updated event"]
Broadcast --> End(["Return updated Barang"])
Error --> End
```

**Diagram sources**
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)
- [barang.status.ts:89-170](file://backend/src/model/barang/barang.status.ts#L89-L170)

**Section sources**
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)
- [barang.status.ts:89-170](file://backend/src/model/barang/barang.status.ts#L89-L170)
- [status.controller.ts:10-40](file://backend/src/controller/barang/status.controller.ts#L10-L40)

### Status Transition Rules and Administration
Administrators can manage allowed transitions:
- GET returns all configured transitions.
- PUT replaces allowed destinations for a given source status. An empty list means “allow all”.
- DELETE removes a specific transition.

Validation ensures:
- Target codes exist in `StatusBarang`.
- Source code exists.
- Requests are normalized to uppercase.

```mermaid
classDiagram
class StatusBarang {
+string kode
+string nama
+boolean isActive
}
class StatusTransition {
+string fromKode
+string toKode
}
class StatusTransitionController {
+getTransitionsHandler()
+setTransitionsHandler()
+deleteTransitionHandler()
}
class StatusTransitionModel {
+getAllTransitions()
+setTransitionsForFrom(fromKode, toKodes)
+deleteTransition(fromKode, toKode)
}
StatusTransition --> StatusBarang : "fromKode"
StatusTransition --> StatusBarang : "toKode"
StatusTransitionController --> StatusTransitionModel : "uses"
```

**Diagram sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [statusTransition.ts (controller):1-57](file://backend/src/controller/statusTransition/statusTransition.ts#L1-L57)
- [statusTransition.ts (model):1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)

**Section sources**
- [statusTransition.ts (controller):1-57](file://backend/src/controller/statusTransition/statusTransition.ts#L1-L57)
- [statusTransition.ts (model):1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)
- [statusTransition route:1-16](file://backend/src/routes/statusTransition.ts#L1-L16)
- [20261008090000_status_transition/migration.sql:1-24](file://backend/prisma/migrations/20261008090000_status_transition/migration.sql#L1-L24)

### Production Routing and Stage Flow
Production routing defines the sequence of manufacturing stages and the items consumed and produced at each stage. Stages include:
- BUFFING
- BASE COAT
- DECAL SOLID
- DECAL MOTIF
- TOP COAT
- PERAKITAN
- QC

A historical migration split combined stages into separate lines and assigned ordering. Scripts add PERAKITAN as a final stage after TOP COUT outputs.

```mermaid
flowchart LR
Raw["Raw material"] --> Buffing["BUFFING"]
Buffing --> BaseCoat["BASE COAT"]
BaseCoat --> DecalSolid["DECAL SOLID"]
BaseCoat --> DecalMotif["DECAL MOTIF"]
DecalSolid --> TopCoat["TOP COAT"]
DecalMotif --> TopCoat
TopCoat --> Perakitan["PERAKITAN"]
Perakitan --> QC["QC"]
QC --> FG["FINISHED GOODS"]
```

**Diagram sources**
- [20260925000000_split_stage_buffing_basecoat_perakitan/migration.sql:1-33](file://backend/prisma/migrations/20260925000000_split_stage_buffing_basecoat_perakitan/migration.sql#L1-L33)
- [add-perakitan-routing.ts:1-46](file://backend/scripts/add-perakitan-routing.ts#L1-L46)
- [routing.ts:52-170](file://backend/src/model/quality/routing.ts#L52-L170)

**Section sources**
- [20260925000000_split_stage_buffing_basecoat_perakitan/migration.sql:1-33](file://backend/prisma/migrations/20260925000000_split_stage_buffing_basecoat_perakitan/migration.sql#L1-L33)
- [add-perakitan-routing.ts:1-46](file://backend/scripts/add-perakitan-routing.ts#L1-L46)
- [routing.ts:52-170](file://backend/src/model/quality/routing.ts#L52-L170)

### WIP Transfer Approval and Division Movement
WIP movement between divisions is tracked through approved transfers. Only approved allocations reduce the source division’s balance and increase the destination’s availability. Tests demonstrate creating a draft transfer, approving it, and then proceeding to downstream stages.

```mermaid
sequenceDiagram
participant Source as "Source Division"
participant Approver as "Approver"
participant Destination as "Destination Division"
participant System as "System"
Source->>System : Create WIP transfer draft
Approver->>System : Approve transfer
System->>Source : Deduct allocated quantity on approval date
System->>Destination : Make quantity available
Destination->>System : Use WIP in next stage
```

**Diagram sources**
- [wip.ts:47-254](file://backend/src/model/wip/wip.ts#L47-L254)
- [e2e-hp-finishgood.ts:103-122](file://backend/scripts/e2e-hp-finishgood.ts#L103-L122)

**Section sources**
- [wip.ts:47-254](file://backend/src/model/wip/wip.ts#L47-L254)
- [e2e-hp-finishgood.ts:103-122](file://backend/scripts/e2e-hp-finishgood.ts#L103-L122)

### Quality Control Checkpoint and FINISHGOOD Semantics
QC is represented by the FINISHGOOD status. The model treats this as an operational confirmation that the unit passed QC:
- First FINISHGOOD sets `finishGoodAt` once.
- Repeated scans do not create duplicate history entries.
- Tests assert idempotency and stable timestamps.

```mermaid
flowchart TD
Scan["Scan QR code"] --> CheckFG{"Already FINISHGOOD?"}
CheckFG --> |Yes| ReturnIdempotent["Return alreadyFinishGood flag"]
CheckFG --> |No| SetTimestamp["Set finishGoodAt once"]
SetTimestamp --> WriteHistory["Write single FINISHGOOD history"]
WriteHistory --> Success["Return updated Barang"]
ReturnIdempotent --> Success
```

**Diagram sources**
- [barang.status.ts:89-170](file://backend/src/model/barang/barang.status.ts#L89-L170)
- [test-perakitan-e2e.ts:137-146](file://backend/scripts/test-perakitan-e2e.ts#L137-L146)
- [e2e-hp-finishgood.ts:169-189](file://backend/scripts/e2e-hp-finishgood.ts#L169-L189)

**Section sources**
- [barang.status.ts:89-170](file://backend/src/model/barang/barang.status.ts#L89-L170)
- [test-perakitan-e2e.ts:137-146](file://backend/scripts/test-perakitan-e2e.ts#L137-L146)
- [e2e-hp-finishgood.ts:169-189](file://backend/scripts/e2e-hp-finishgood.ts#L169-L189)

### Real-Time Updates via WebSocket
When a status update succeeds, the controller broadcasts a `barang.status_updated` event. The WebSocket layer persists a notification and publishes it to Redis; subscribed instances forward the message to all connected clients.

```mermaid
sequenceDiagram
participant Controller as "Status controller"
participant Socket as "broadcast()"
participant Redis as "Redis channel"
participant Clients as "WebSocket clients"
Controller->>Socket : broadcast({ type : "barang.status_updated", data })
Socket->>Clients : send JSON event
Socket->>Redis : publish(event)
Redis-->>Clients : deliver event
```

**Diagram sources**
- [status.controller.ts:30-34](file://backend/src/controller/barang/status.controller.ts#L30-L34)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

**Section sources**
- [status.controller.ts:30-34](file://backend/src/controller/barang/status.controller.ts#L30-L34)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

## Dependency Analysis
- Controllers depend on model functions for validation and persistence.
- Models depend on Prisma client and database tables.
- WebSocket depends on Redis for cross-instance event distribution.
- Routing model depends on production routing tables and stage definitions.

```mermaid
graph TB
StatusController["Status controller"] --> StatusModel["Status model"]
StatusController --> Socket["WebSocket broadcast"]
StatusModel --> Prisma["Prisma client"]
RoutingModel["Routing model"] --> Prisma
Socket --> Redis["Redis pub/sub"]
```

**Diagram sources**
- [status.controller.ts:1-105](file://backend/src/controller/barang/status.controller.ts#L1-L105)
- [barang.status.ts:1-197](file://backend/src/model/barang/barang.status.ts#L1-L197)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [socket.ts:1-192](file://backend/src/websocket/socket.ts#L1-L192)

**Section sources**
- [status.controller.ts:1-105](file://backend/src/controller/barang/status.controller.ts#L1-L105)
- [barang.status.ts:1-197](file://backend/src/model/barang/barang.status.ts#L1-L197)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [socket.ts:1-192](file://backend/src/websocket/socket.ts#L1-L192)

## Performance Considerations
- Transactional updates with row locking avoid race conditions during concurrent status changes.
- Bulk status updates process many items while collecting failures without aborting the entire batch.
- WebSocket broadcasting leverages Redis to scale across multiple server instances.
- Routing replacement creates a new version rather than mutating in place, preserving reproducibility of past transactions.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid status value: Ensure the status exists and is active. The helper validates against `StatusBarang`.
- Disallowed transition: Check `StatusTransition` configuration for the current status. If none is configured, all destinations are allowed.
- Duplicate FINISHGOOD scan: Expected behavior; the system returns an idempotent result and does not duplicate history.
- WebSocket not receiving updates: Verify Redis connectivity and that the broadcast function is called after successful status updates.

**Section sources**
- [helpers.ts:20-34](file://backend/src/controller/barang/helpers.ts#L20-L34)
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)
- [e2e-hp-finishgood.ts:169-189](file://backend/scripts/e2e-hp-finishgood.ts#L169-L189)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

## Conclusion
The system manages WIP stage transitions through two complementary mechanisms:
- A configurable status state machine for individual units, with strict validation, audit trails, and special handling for QC completion.
- A versioned production routing model defining ordered stages and item transformations across divisions.

Together with WIP transfer approvals and WebSocket-based real-time notifications, these components provide a robust, auditable, and responsive production workflow. Administrators can adjust allowed transitions and routing configurations to adapt to changing processes while maintaining consistency and traceability.