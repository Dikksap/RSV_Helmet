# Status Management Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [statusBarang.ts (model)](file://backend/src/model/statusBarang/statusBarang.ts)
- [statusTransition.ts (model)](file://backend/src/model/statusTransition/statusTransition.ts)
- [statusBarang.ts (controller)](file://backend/src/controller/statusBarang/statusBarang.ts)
- [statusTransition.ts (controller)](file://backend/src/controller/statusTransition/statusTransition.ts)
- [barang.status.ts](file://backend/src/model/barang/barang.status.ts)
- [status.controller.ts](file://backend/src/controller/barang/status.controller.ts)
- [20260924000000_status_barang_dynamic/migration.sql](file://backend/prisma/migrations/20260924000000_status_barang_dynamic/migration.sql)
- [20261008090000_status_transition/migration.sql](file://backend/prisma/migrations/20261008090000_status_transition/migration.sql)
- [AGENTS.md](file://backend/AGENTS.md)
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
This document explains the dynamic status management system for barang items. It focuses on two core data models:

- **StatusBarang**: defines available statuses, including visual metadata such as color and ordering.
- **StatusTransition**: defines allowed state transitions between statuses with business rules and validation constraints.

The system enables flexible workflow management across production, quality control, and inventory operations by allowing administrators to define new statuses and transition rules without changing application code. Status changes are validated against these rules, recorded in an audit trail, and broadcast to connected clients.

## Project Structure
The status management feature spans database schema definitions, model helpers, controllers, migrations, and integration points with the barang lifecycle.

```mermaid
graph TB
subgraph "Database Schema"
S["schema.prisma"]
M1["20260924000000_status_barang_dynamic/migration.sql"]
M2["20261008090000_status_transition/migration.sql"]
end
subgraph "Model Layer"
MSB["statusBarang.ts (model)"]
MST["statusTransition.ts (model)"]
BSTAT["barang.status.ts"]
end
subgraph "Controller Layer"
CSB["statusBarang.ts (controller)"]
CST["statusTransition.ts (controller)"]
CSTATUS["status.controller.ts"]
end
S --> MSB
S --> MST
MSB --> CSB
MST --> CST
BSTAT --> CSTATUS
M1 --> S
M2 --> S
```

**Diagram sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [statusBarang.ts (model):1-38](file://backend/src/model/statusBarang/statusBarang.ts#L1-L38)
- [statusTransition.ts (model):1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)
- [statusBarang.ts (controller):1-131](file://backend/src/controller/statusBarang/statusBarang.ts#L1-L131)
- [statusTransition.ts (controller):1-57](file://backend/src/controller/statusTransition/statusTransition.ts#L1-L57)
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)
- [20260924000000_status_barang_dynamic/migration.sql:1-32](file://backend/prisma/migrations/20260924000000_status_barang_dynamic/migration.sql#L1-L32)
- [20261008090000_status_transition/migration.sql:1-23](file://backend/prisma/migrations/20261008090000_status_transition/migration.sql#L1-L23)

**Section sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [statusBarang.ts (model):1-38](file://backend/src/model/statusBarang/statusBarang.ts#L1-L38)
- [statusTransition.ts (model):1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)
- [statusBarang.ts (controller):1-131](file://backend/src/controller/statusBarang/statusBarang.ts#L1-L131)
- [statusTransition.ts (controller):1-57](file://backend/src/controller/statusTransition/statusTransition.ts#L1-L57)
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)
- [20260924000000_status_barang_dynamic/migration.sql:1-32](file://backend/prisma/migrations/20260924000000_status_barang_dynamic/migration.sql#L1-L32)
- [20261008090000_status_transition/migration.sql:1-23](file://backend/prisma/migrations/20261008090000_status_transition/migration.sql#L1-L23)

## Core Components
This section documents the primary data models and their responsibilities.

### StatusBarang Model
`StatusBarang` is the master table for all possible barang statuses. It supports:

- Unique status code (`kode`) used as a stable identifier.
- Human-readable name (`nama`).
- Visual representation via `warna`, typically a color value for UI rendering.
- Ordering through `urutan`.
- Lifecycle flag `isActive` to enable or disable a status without deleting it.
- Relationships to:
  - Current barang records referencing the active status.
  - Audit history entries recording past statuses.
  - Transition rules where the status appears as source or target.
  - Role-based visibility permissions.

Key behaviors:

- CRUD endpoints expose listing, detail retrieval, creation, update, and deletion.
- Code validation enforces uppercase alphanumeric codes starting with a letter.
- Duplicate code handling returns conflict responses.
- Deletion is blocked when referenced by existing barang or history.

**Section sources**
- [schema.prisma:467-482](file://backend/prisma/schema.prisma#L467-L482)
- [statusBarang.ts (model):1-38](file://backend/src/model/statusBarang/statusBarang.ts#L1-L38)
- [statusBarang.ts (controller):10-18](file://backend/src/controller/statusBarang/statusBarang.ts#L10-L18)
- [statusBarang.ts (controller):46-69](file://backend/src/controller/statusBarang/statusBarang.ts#L46-L69)
- [statusBarang.ts (controller):71-110](file://backend/src/controller/statusBarang/statusBarang.ts#L71-L110)
- [statusBarang.ts (controller):112-131](file://backend/src/controller/statusBarang/statusBarang.ts#L112-L131)
- [20260924000000_status_barang_dynamic/migration.sql:1-32](file://backend/prisma/migrations/20260924000000_status_barang_dynamic/migration.sql#L1-L32)

### StatusTransition Model
`StatusTransition` defines allowed transitions from one status code to another. Its main properties are:

- `fromKode`: source status code.
- `toKode`: target status code.
- A unique constraint on the pair `(fromKode, toKode)` prevents duplicate rules.
- Indexes on both columns improve lookup performance.

Business rule:

- If no transition rows exist for a given `fromKode`, transitions from that status are allowed to any target. This default-open behavior allows flexibility while still supporting explicit restrictions.

Management API:

- List all transitions.
- Replace all allowed targets for a source status in a transaction.
- Delete a single transition rule.

Validation:

- Target codes must exist in `StatusBarang`.
- Source status must exist before assigning transitions.

**Section sources**
- [schema.prisma:484-497](file://backend/prisma/schema.prisma#L484-L497)
- [statusTransition.ts (model):1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)
- [statusTransition.ts (controller):9-17](file://backend/src/controller/statusTransition/statusTransition.ts#L9-L17)
- [statusTransition.ts (controller):19-43](file://backend/src/controller/statusTransition/statusTransition.ts#L19-L43)
- [statusTransition.ts (controller):45-57](file://backend/src/controller/statusTransition/statusTransition.ts#L45-L57)
- [20261008090000_status_transition/migration.sql:1-23](file://backend/prisma/migrations/20261008090000_status_transition/migration.sql#L1-L23)

## Architecture Overview
The status system integrates three layers:

1. **Schema layer**: Defines `StatusBarang`, `StatusTransition`, and related entities like `Barang` and `RiwayatBarang`.
2. **Model layer**: Provides reusable functions for querying status masters, managing transitions, and enforcing transition rules during barang updates.
3. **Controller layer**: Exposes REST endpoints for status master management and barang status changes, including bulk operations and real-time broadcasting.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Barang Status Controller"
participant Model as "Barang Status Logic"
participant DB as "Prisma Database"
participant WS as "WebSocket Broadcast"
Client->>Controller : PATCH /api/barang/ : id/status
Controller->>Model : updateBarangStatus(id, status, keterangan)
Model->>DB : SELECT Barang FOR UPDATE
Model->>DB : Read current status and finishGoodAt
Model->>DB : Check StatusBarang exists and isActive
Model->>DB : Query allowed transitions for current status
alt Transition allowed
Model->>DB : Update Barang status
Model->>DB : Set finishGoodAt once for FINISHGOOD
Model->>DB : Append RiwayatBarang if not already recorded
Model-->>Controller : Updated barang
Controller->>WS : Broadcast status_updated event
Controller-->>Client : 200 OK with updated barang
else Transition not allowed
Model-->>Controller : Error with transition message
Controller-->>Client : 400/422 with error message
end
```

**Diagram sources**
- [status.controller.ts:10-41](file://backend/src/controller/barang/status.controller.ts#L10-L41)
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)

**Section sources**
- [status.controller.ts:10-41](file://backend/src/controller/barang/status.controller.ts#L10-L41)
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)

## Detailed Component Analysis

### StatusBarang Data Model
`StatusBarang` acts as the configuration table for status definitions. It is intentionally flexible so business processes can evolve without schema changes.

| Field | Type | Purpose | Notes |
|---|---|---|---|
| `id` | Integer | Primary key | Auto-increment |
| `kode` | String | Stable status code | Unique; used as foreign key reference |
| `nama` | String | Display name | Required |
| `warna` | String? | Visual color metadata | Optional; used by UI for status badges |
| `urutan` | Integer | Sorting order | Ascending order applied in queries |
| `isActive` | Boolean | Enable/disable status | Default true; inactive statuses rejected during status change |
| `createdAt` | DateTime | Creation timestamp | Default now |
| `updatedAt` | DateTime | Last update timestamp | Auto-updated |

Relationships:

- `Barang.status` references `StatusBarang.kode`.
- `RiwayatBarang.status` references `StatusBarang.kode`.
- `StatusTransition.fromKode` and `StatusTransition.toKode` reference `StatusBarang.kode`.
- `RoleBarangStatusPermission` controls role visibility per status.

Operational implications:

- New statuses can be added through the status master API.
- Existing statuses can be deactivated instead of deleted to preserve historical integrity.
- Color and ordering support consistent frontend presentation.

**Section sources**
- [schema.prisma:467-482](file://backend/prisma/schema.prisma#L467-L482)
- [statusBarang.ts (model):1-38](file://backend/src/model/statusBarang/statusBarang.ts#L1-L38)
- [statusBarang.ts (controller):10-18](file://backend/src/controller/statusBarang/statusBarang.ts#L10-L18)
- [20260924000000_status_barang_dynamic/migration.sql:1-32](file://backend/prisma/migrations/20260924000000_status_barang_dynamic/migration.sql#L1-L32)

### StatusTransition Data Model
`StatusTransition` encodes business rules for valid status changes.

| Field | Type | Purpose | Notes |
|---|---|---|---|
| `id` | Integer | Primary key | Auto-increment |
| `fromKode` | String | Source status code | Indexed |
| `toKode` | String | Target status code | Indexed |

Constraints:

- Unique pair `(fromKode, toKode)`.
- Foreign keys to `StatusBarang.kode`.
- Cascade delete ensures orphaned rules are removed when a status is deleted.

Default behavior:

- No row for `fromKode` means all transitions from that status are allowed.
- Explicit rows restrict transitions to only listed targets.

Management semantics:

- Setting transitions for a source replaces all previous rules for that source within a transaction.
- Passing an empty target list removes all rules for that source, restoring the default-open behavior.

**Section sources**
- [schema.prisma:484-497](file://backend/prisma/schema.prisma#L484-L497)
- [statusTransition.ts (model):9-26](file://backend/src/model/statusTransition/statusTransition.ts#L9-L26)
- [statusTransition.ts (controller):19-43](file://backend/src/controller/statusTransition/statusTransition.ts#L19-L43)
- [20261008090000_status_transition/migration.sql:1-23](file://backend/prisma/migrations/20261008090000_status_transition/migration.sql#L1-L23)

### Status Validation and Audit Trail
When a barang’s status changes, the system performs several validations and writes audit history.

```mermaid
flowchart TD
Start(["Update Barang Status"]) --> LockRow["Lock Barang Row"]
LockRow --> ReadCurrent["Read Current Status and finishGoodAt"]
ReadCurrent --> ValidateMaster["Validate Target Status Exists and Is Active"]
ValidateMaster --> Allowed{"Transition Allowed?"}
Allowed --> |No| Reject["Reject with Transition Error"]
Allowed --> |Yes| FinishGoodCheck{"Target is FINISHGOOD<br/>and Already Confirmed?"}
FinishGoodCheck --> |Yes| IdempotentReturn["Return Existing Barang with alreadyFinishGood"]
FinishGoodCheck --> |No| UpdateBarang["Update Barang Status"]
UpdateBarang --> FirstFG{"First FINISHGOOD Confirmation?"}
FirstFG --> |Yes| SetTimestamp["Set finishGoodAt Once"]
FirstFG --> |No| SkipTimestamp["Skip Timestamp Change"]
SetTimestamp --> RecordHistory["Append RiwayatBarang Unless Already Recorded"]
SkipTimestamp --> RecordHistory
RecordHistory --> Success(["Return Updated Barang"])
```

**Diagram sources**
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)
- [barang.status.ts:28-54](file://backend/src/model/barang/barang.status.ts#L28-L54)

Key behaviors:

- Concurrency safety uses a row lock to prevent duplicate history entries and inconsistent status updates.
- Target status must exist in `StatusBarang` and be active.
- Transition rules are enforced using allowed transitions; absence of rules means open transitions.
- `FINISHGOOD` has special handling:
  - `finishGoodAt` is set once and never overwritten.
  - Re-scanning `FINISHGOOD` after confirmation is idempotent.
  - History for `FINISHGOOD` is not duplicated.
- Audit trail is stored in `RiwayatBarang`.

**Section sources**
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)
- [status.controller.ts:10-41](file://backend/src/controller/barang/status.controller.ts#L10-L41)

### Integration with Business Processes
The status system supports multiple operational workflows:

- **Production**: Items start at `REGISTER`; they may move toward production stages and eventually become `FINISHGOOD` after quality confirmation.
- **Quality Control**: `FINISHGOOD` represents operational confirmation that a unit passed QC. The system treats this as a write-once timestamp rather than a generic status change.
- **Inventory Operations**: Statuses such as `OUT`, `RETUR`, and `BAD` represent movement out of normal stock, return flows, or defective units.

Authorization and scope:

- Barang endpoints require authentication and authorization.
- Reading barang data is filtered by role-based status scope.
- Changing status requires a specific permission.

**Section sources**
- [AGENTS.md:330-343](file://backend/AGENTS.md#L330-L343)
- [status.controller.ts:10-41](file://backend/src/controller/barang/status.controller.ts#L10-L41)

## Dependency Analysis
The status management components have clear dependencies:

- Controllers depend on model functions for data access and business logic.
- Barang status update logic depends on transition rules and status master data.
- Transitions depend on `StatusBarang` existence.
- Database schema provides referential integrity and indexes.

```mermaid
graph LR
CSB["statusBarang.ts (controller)"] --> MSB["statusBarang.ts (model)"]
CST["statusTransition.ts (controller)"] --> MST["statusTransition.ts (model)"]
CSTATUS["status.controller.ts"] --> BSTAT["barang.status.ts"]
BSTAT --> DB["Prisma Database"]
MSB --> DB
MST --> DB
```

**Diagram sources**
- [statusBarang.ts (controller):1-131](file://backend/src/controller/statusBarang/statusBarang.ts#L1-L131)
- [statusBarang.ts (model):1-38](file://backend/src/model/statusBarang/statusBarang.ts#L1-L38)
- [statusTransition.ts (controller):1-57](file://backend/src/controller/statusTransition/statusTransition.ts#L1-L57)
- [statusTransition.ts (model):1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)
- [status.controller.ts:1-105](file://backend/src/controller/barang/status.controller.ts#L1-L105)
- [barang.status.ts:1-197](file://backend/src/model/barang/barang.status.ts#L1-L197)

**Section sources**
- [statusBarang.ts (controller):1-131](file://backend/src/controller/statusBarang/statusBarang.ts#L1-L131)
- [statusBarang.ts (model):1-38](file://backend/src/model/statusBarang/statusBarang.ts#L1-L38)
- [statusTransition.ts (controller):1-57](file://backend/src/controller/statusTransition/statusTransition.ts#L1-L57)
- [statusTransition.ts (model):1-33](file://backend/src/model/statusTransition/statusTransition.ts#L1-L33)
- [status.controller.ts:1-105](file://backend/src/controller/barang/status.controller.ts#L1-L105)
- [barang.status.ts:1-197](file://backend/src/model/barang/barang.status.ts#L1-L197)

## Performance Considerations
- Indexes on `fromKode` and `toKode` in `StatusTransition` optimize transition lookups.
- Transactional replacement of transition rules avoids partial states.
- Row-level locking during status updates prevents race conditions in concurrent scans.
- Bulk status updates process items sequentially with individual transactions, improving reliability at the cost of throughput.
- Inactive statuses are rejected early, reducing unnecessary transition checks.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- **Duplicate status code**: Occurs when creating or updating `StatusBarang` with an existing `kode`. Resolve by choosing a unique code or updating the existing record.
- **Status not found**: Occurs when referencing a non-existent status ID or code. Ensure the status exists before assigning transitions or changing barang status.
- **Status still referenced**: Deleting a status fails if it is referenced by barang or history. Deactivate the status instead of deleting it.
- **Invalid transition**: Updating a barang to a disallowed next status returns an error describing allowed transitions. Add the required transition rule or adjust the current status.
- **Missing target status in transition**: Assigning transitions to unknown target codes returns a validation error. Create the target status first.
- **Idempotent FINISHGOOD**: Repeatedly marking a unit as `FINISHGOOD` after confirmation does not duplicate history or overwrite the confirmation timestamp.

**Section sources**
- [statusBarang.ts (controller):63-68](file://backend/src/controller/statusBarang/statusBarang.ts#L63-L68)
- [statusBarang.ts (controller):101-109](file://backend/src/controller/statusBarang/statusBarang.ts#L101-L109)
- [statusBarang.ts (controller):121-129](file://backend/src/controller/statusBarang/statusBarang.ts#L121-L129)
- [statusTransition.ts (controller):24-38](file://backend/src/controller/statusTransition/statusTransition.ts#L24-L38)
- [statusTransition.ts (controller):45-57](file://backend/src/controller/statusTransition/statusTransition.ts#L45-L57)
- [barang.status.ts:117-119](file://backend/src/model/barang/barang.status.ts#L117-L119)
- [barang.status.ts:121-128](file://backend/src/model/barang/barang.status.ts#L121-L128)

## Conclusion
The dynamic status management system separates status definitions from business logic. `StatusBarang` provides configurable status metadata, while `StatusTransition` defines flexible workflow rules. Barang status changes are validated, audited, and broadcast, enabling robust production, quality control, and inventory workflows. Administrators can extend the system by adding new statuses and transition rules without modifying core application code.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### How to Define a New Status
Steps:

1. Call the status master create endpoint with a unique uppercase code, display name, optional color, and optional order.
2. Optionally activate or deactivate the status using the update endpoint.
3. Use the status code in barang status changes once transition rules allow it.

**Section sources**
- [statusBarang.ts (controller):46-69](file://backend/src/controller/statusBarang/statusBarang.ts#L46-L69)
- [statusBarang.ts (controller):71-110](file://backend/src/controller/statusBarang/statusBarang.ts#L71-L110)

### How to Create Transition Rules
Steps:

1. Ensure both source and target statuses exist in `StatusBarang`.
2. Use the transition management endpoint to replace allowed targets for a source status.
3. Pass an empty target list to remove all rules for that source, restoring default-open transitions.
4. Delete a single rule if needed.

**Section sources**
- [statusTransition.ts (controller):19-43](file://backend/src/controller/statusTransition/statusTransition.ts#L19-L43)
- [statusTransition.ts (model):9-26](file://backend/src/model/statusTransition/statusTransition.ts#L9-L26)

### Implementing Custom Status Workflows
Approach:

- Define new statuses in `StatusBarang` with appropriate visual metadata.
- Configure `StatusTransition` rules to enforce your workflow.
- Use the barang status update endpoints to apply changes.
- Monitor `RiwayatBarang` for audit trails.
- For specialized workflows like quality confirmation, rely on the existing `FINISHGOOD` idempotency and timestamp behavior.

**Section sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)
- [status.controller.ts:10-41](file://backend/src/controller/barang/status.controller.ts#L10-L41)