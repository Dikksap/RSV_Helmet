# Work-In-Progress (WIP) Tracking

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [wipTransfer.ts](file://backend/src/model/wipTransfer/wipTransfer.ts)
- [wipTransfer.controller.ts](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts)
- [socket.ts](file://backend/src/websocket/socket.ts)
- [api/index.ts](file://backend/api/index.ts)
- [seed-production-flow.ts](file://backend/prisma/seed-production-flow.ts)
- [e2e-hp-finishgood.ts](file://backend/scripts/e2e-hp-finishgood.ts)
- [AGENTS.md](file://backend/AGENTS.md)
- [dokumentasi-api.md](file://backend/dokumentasi-api.md)
- [todolist.md](file://todolist.md)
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
This document explains the Work-In-Progress tracking system implemented in the RSV Helmet backend. It focuses on how WIP items move between production divisions, how state transitions are validated and approved, how rejections and repairs are tracked, and how real-time updates are broadcast through WebSocket. The system combines a dynamic status model for individual finished goods with a division-level WIP ledger that tracks material consumption, transfer requests, approvals, FIFO lot allocation, and inventory movements.

The WIP tracking design is intentionally audit-oriented: transfers create append-like records, approval decisions are recorded with users and timestamps, and inventory movements provide a reconcilable trail across source and destination divisions. Quality control, repair, stocktake, and routing constraints are integrated into the same data model so that traceability can be reconstructed from database entities rather than relying only on UI state.

## Project Structure
The WIP tracking logic lives primarily in the backend:

- **Data model**: Prisma schema defines WIP-related enums, transfer documents, quality inspection lines, defects, stocktake lines, and related master entities such as `Item`, `Divisi`, `User`, and `PemakaianMaterial`.
- **Business logic**: `src/model/wipTransfer/wipTransfer.ts` implements creation, validation, approval, routing checks, FIFO allocation, and inventory movement posting.
- **API layer**: `src/controller/wipTransfer/wipTransfer.controller.ts` exposes endpoints for checking available WIP sources, creating transfers, and optionally auto-approving them.
- **Real-time layer**: `src/websocket/socket.ts` provides a Redis-backed WebSocket broadcast mechanism used by other parts of the application to push live events.
- **Entry point**: `api/index.ts` initializes the HTTP server and WebSocket when not running under Vercel.
- **Examples and tests**: Seed scripts and E2E scripts demonstrate realistic transfer flows between production stages.

```mermaid
graph TB
Client["Client App"] --> API["Express API<br/>wipTransfer.controller.ts"]
API --> Model["WIP Transfer Logic<br/>wipTransfer.ts"]
Model --> DB["Prisma / MySQL<br/>schema.prisma"]
API --> WS["WebSocket Broadcast<br/>socket.ts"]
WS --> Redis["Redis Pub/Sub"]
WS --> Clients["Local WebSocket Clients"]
```

**Diagram sources**
- [wipTransfer.controller.ts:87-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L87-L147)
- [wipTransfer.ts:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)
- [api/index.ts:10-20](file://backend/api/index.ts#L10-L20)

**Section sources**
- [schema.prisma:806-821](file://backend/prisma/schema.prisma#L806-L821)
- [schema.prisma:1078-1106](file://backend/prisma/schema.prisma#L1078-L1106)
- [wipTransfer.controller.ts:24-81](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L24-L81)
- [wipTransfer.controller.ts:87-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L87-L147)
- [socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)
- [api/index.ts:10-20](file://backend/api/index.ts#L10-L20)

## Core Components
The WIP tracking system is composed of several coordinated components:

| Component | Responsibility | Key Implementation |
|---|---|---|
| WIP transfer document | Represents a request to move WIP between divisions, including direction, dates, requester, approver, and line items. | `WipTransfer` model and `createWipTransfer` function. |
| Approval workflow | Validates who may approve, enforces allowed statuses, rejects locked or invalid approvals, and records approval metadata. | `approveInTx`, `perluBolehApprove`, and approval map builder. |
| Routing validation | Ensures WIP moves only to the next production stage defined by active routing. | `isAllowedProductionStageTransfer` and routing lookup during approval. |
| FIFO lot allocation | Allocates source WIP lots oldest-first while locking rows to prevent race conditions. | `lockWipRowsFifo`, FIFO loop, and `updateMany` with balance guard. |
| Inventory movement | Posts paired source-out and destination-in movements for audit and balance reconciliation. | `postInventoryMovementInTransaction` with idempotency keys. |
| Real-time event broadcasting | Publishes domain events via Redis and broadcasts to local WebSocket clients. | `broadcast` and `initializeWebSocket`. |
| Example flows | Demonstrates realistic transfer sequences between production stages. | Seed script and E2E script. |

**Section sources**
- [schema.prisma:806-821](file://backend/prisma/schema.prisma#L806-L821)
- [schema.prisma:1078-1106](file://backend/prisma/schema.prisma#L1078-L1106)
- [wipTransfer.ts:81-100](file://backend/src/model/wipTransfer/wipTransfer.ts#L81-L100)
- [wipTransfer.ts:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [wipTransfer.ts:653-700](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L700)
- [wipTransfer.ts:800-883](file://backend/src/model/wipTransfer/wipTransfer.ts#L800-L883)
- [wipTransfer.ts:930-994](file://backend/src/model/wipTransfer/wipTransfer.ts#L930-L994)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

## Architecture Overview
The WIP architecture separates concerns between API handling, business rules, data persistence, and real-time notifications:

1. **API handler** validates request shape, extracts user access context, and delegates to the WIP transfer model.
2. **Model layer** performs domain validation, routing checks, FIFO allocation, and atomic transactional writes.
3. **Database layer** stores transfer headers, line items, approvals, and inventory movements.
4. **WebSocket layer** publishes events after successful operations and broadcasts them to connected clients.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "wipTransfer.controller.ts"
participant Model as "wipTransfer.ts"
participant DB as "Prisma / MySQL"
participant WS as "socket.ts"
Client->>Controller : POST /api/wip-transfer
Controller->>Controller : getAccess()
Controller->>Model : createWipTransfer(input, access)
Model->>DB : validate divisi, item, WIP availability
DB-->>Model : validation result
Model->>DB : create WipTransfer header + items
Model-->>Controller : WipTransferDetail
alt autoApprove enabled
Controller->>Model : approveWipTransfer(id, approval, access)
Model->>DB : lock transfer row
Model->>DB : check routing and FIFO allocation
Model->>DB : post source and destination inventory movements
Model-->>Controller : approved WipTransferDetail
end
Controller-->>Client : 201 response
```

**Diagram sources**
- [wipTransfer.controller.ts:87-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L87-L147)
- [wipTransfer.ts:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [wipTransfer.ts:653-700](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L700)
- [wipTransfer.ts:800-883](file://backend/src/model/wipTransfer/wipTransfer.ts#L800-L883)
- [wipTransfer.ts:930-994](file://backend/src/model/wipTransfer/wipTransfer.ts#L930-L994)

## Detailed Component Analysis

### WIP State Machine Patterns
The WIP system uses two complementary state concepts:

- **Dynamic product status**: Individual finished goods (`Barang`) carry a dynamic status code referenced by `StatusBarang`. Transitions are governed by `StatusTransition`, which allows configurable from-to pairs.
- **WIP transfer lifecycle**: A transfer document starts as `MENUNGGU`, then becomes `DISETUJUI` or `DITOLAK`. Once rejected, it is locked and cannot be changed.

```mermaid
stateDiagram-v2
[*] --> MENUNGGU : "createWipTransfer"
MENUNGGU --> DISETUJUI : "approveWipTransfer(status=DISETUJUI)"
MENUNGGU --> DITOLAK : "approveWipTransfer(status=DITOLAK)"
DITOLAK --> [*] : "locked"
```

**Diagram sources**
- [schema.prisma:806-821](file://backend/prisma/schema.prisma#L806-L821)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [wipTransfer.ts:682-699](file://backend/src/model/wipTransfer/wipTransfer.ts#L682-L699)

Key behaviors:

- Creation sets status to `MENUNGGU`.
- Approval accepts only `DISETUJUI` or `DITOLAK`.
- Rejection clears approved quantities and locks the document.
- Already approved transfers return existing detail without reprocessing.
- Already rejected transfers throw a locked-transfer error.

**Section sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:806-821](file://backend/prisma/schema.prisma#L806-L821)
- [wipTransfer.ts:682-699](file://backend/src/model/wipTransfer/wipTransfer.ts#L682-L699)

### Stage Transition Workflow and Validation Rules
A WIP transfer is not merely a warehouse movement; it is also constrained by active production routing. When approving a transfer:

1. The system loads active routings where the source division produces output items matching the requested WIP.
2. For each routed item, it verifies that the target division corresponds to the next stage’s input items.
3. If an item belongs to routing but the target division is not the next stage, the approval fails with a routing-invalid error.
4. Items not associated with routing are allowed to move more freely, subject to other validations.

```mermaid
flowchart TD
Start["Approval Request"] --> LoadRouting["Load Active Routing Stages"]
LoadRouting --> CheckRouted{"Item Has Routing?"}
CheckRouted --> |No| AllowFree["Allow Non-Routed Transfer"]
CheckRouted --> |Yes| NextStage{"Target Division Is Next Stage?"}
NextStage --> |Yes| Allocate["Allocate FIFO Lots"]
NextStage --> |No| RejectRouting["Reject With Routing Error"]
Allocate --> PostMovements["Post Source and Destination Movements"]
PostMovements --> Approve["Set Status DISETUJUI"]
AllowFree --> Allocate
RejectRouting --> End["End"]
Approve --> End
```

**Diagram sources**
- [wipTransfer.ts:734-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L734-L784)
- [wipTransfer.ts:800-883](file://backend/src/model/wipTransfer/wipTransfer.ts#L800-L883)
- [wipTransfer.ts:930-994](file://backend/src/model/wipTransfer/wipTransfer.ts#L930-L994)

Validation rules include:

- Direction must be `KIRIM` or `MINTA`.
- Admins can explicitly set source and target divisions; non-admins are scoped to their assigned division.
- Source and target divisions cannot be the same.
- At least one item must be included.
- Duplicate items in a single transfer are rejected.
- Only active items of type `SM` are allowed.
- Quantity must be a positive integer.
- For `KIRIM`, source WIP must be sufficient at creation time.
- Approval quantity must be zero or less than or equal to requested quantity.
- Only the correct division may approve based on transfer direction.

**Section sources**
- [wipTransfer.ts:218-307](file://backend/src/model/wipTransfer/wipTransfer.ts#L218-L307)
- [wipTransfer.ts:325-396](file://backend/src/model/wipTransfer/wipTransfer.ts#L325-L396)
- [wipTransfer.ts:425-458](file://backend/src/model/wipTransfer/wipTransfer.ts#L425-L458)
- [wipTransfer.ts:485-508](file://backend/src/model/wipTransfer/wipTransfer.ts#L485-L508)
- [wipTransfer.ts:586-634](file://backend/src/model/wipTransfer/wipTransfer.ts#L586-L634)
- [wipTransfer.ts:734-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L734-L784)

### Division Transfer System
The division transfer system models WIP as division-scoped material lots. Instead of moving physical units directly, the system:

- Creates a transfer document with requested items and quantities.
- Optionally approves the transfer immediately if the caller has authority and `autoApprove` is enabled.
- Allocates source WIP lots using FIFO order.
- Creates a new incoming WIP lot at the destination division.
- Records paired inventory movements for audit and balance reconciliation.

```mermaid
classDiagram
class WipTransfer {
+number nomor
+date tanggal
+division divisiAsalId
+division divisiTujuanId
+direction arah
+status status
+user userId
+user approvedById
+datetime approvedAt
}
class WipTransferItem {
+number itemId
+number jumlah
+string satuan
+number jumlahDisetujui
+pemakaianMaterialItemId pemakaianMaterialItemId
}
class PemakaianMaterialItem {
+number itemId
+decimal jumlahDiterima
+decimal jumlahDipakai
+decimal jumlahSisa
+division divisiId
}
class InventoryMovement {
+itemId
+locationId
+type
+quantity
+idempotencyKey
+sourceType
+sourceId
}
WipTransfer "1" --> "*" WipTransferItem
WipTransferItem --> PemakaianMaterialItem : "approved lot link"
PemakaianMaterialItem --> InventoryMovement : "paired movements"
```

**Diagram sources**
- [schema.prisma:1078-1106](file://backend/prisma/schema.prisma#L1078-L1106)
- [wipTransfer.ts:885-915](file://backend/src/model/wipTransfer/wipTransfer.ts#L885-L915)
- [wipTransfer.ts:930-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L930-L973)

Concrete example flow:

- A seed helper creates a draft transfer from one production division to another.
- It then approves the transfer with full quantities.
- An E2E test demonstrates transferring a decal item from one stage to another before final production output.

**Section sources**
- [seed-production-flow.ts:179-208](file://backend/prisma/seed-production-flow.ts#L179-L208)
- [e2e-hp-finishgood.ts:103-122](file://backend/scripts/e2e-hp-finishgood.ts#L103-L122)

### Handling Rejections and Repairs
Rejections are tracked separately from transfer rejections. The system includes:

- `WipReject`: records defect quantity, reason, recording user, claimant, repair division, repair stage, and lifecycle timestamps.
- `WipRejectLot`: links rejection lots to consumed material lots.
- `WipRejectRepairAttempt`: records repair attempts, performed and reviewed users, quantities attempted and repaired, notes, and optional output item.
- `QualityInspectionLine`: tracks inspected, passed, repaired, and rejected quantities per inspection line, with links to WIP lots, individual items, routing, and variants.

```mermaid
flowchart TD
Defect["Defect Detected"] --> RecordReject["Record WipReject"]
RecordReject --> AssignRepair["Assign Repair Division / Stage"]
AssignRepair --> AttemptRepair["Perform Repair Attempt"]
AttemptRepair --> ReviewRepair["Review Repair Attempt"]
ReviewRepair --> |Approved| OutputItem["Create Output Item"]
ReviewRepair --> |Rejected| RetryRepair["Retry Repair"]
OutputItem --> QC["Quality Inspection Line"]
RetryRepair --> AttemptRepair
```

**Diagram sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [schema.prisma:1582-1595](file://backend/prisma/schema.prisma#L1582-L1595)

### Real-Time Updates via WebSocket
The WebSocket implementation provides a simple pub/sub channel:

- Clients connect to the WebSocket endpoint.
- The server sends a connection confirmation message.
- Controllers call `broadcast` after successful operations.
- Events are published to Redis channel `product-events`.
- A subscriber receives messages and broadcasts them to all local WebSocket clients.

Important limitations:

- WebSocket connections are not authenticated.
- In Vercel deployments, WebSocket initialization is skipped.
- The current event list includes product, variant, barang, and generated-barang events; WIP transfer-specific events are not part of the default event list shown in the documentation.

```mermaid
sequenceDiagram
participant Controller as "Controller"
participant WS as "socket.ts"
participant Redis as "Redis"
participant Client as "WebSocket Client"
Controller->>WS : broadcast(event)
WS->>Redis : publish(product-events, payload)
Redis-->>WS : message(channel, payload)
WS->>Client : send(payload)
```

**Diagram sources**
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)
- [socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)
- [api/index.ts:10-20](file://backend/api/index.ts#L10-L20)

**Section sources**
- [socket.ts:1-192](file://backend/src/websocket/socket.ts#L1-L192)
- [api/index.ts:10-20](file://backend/api/index.ts#L10-L20)
- [AGENTS.md:394-402](file://backend/AGENTS.md#L394-L402)
- [dokumentasi-api.md:486-504](file://backend/dokumentasi-api.md#L486-L504)

### Audit Trail and Traceability
Auditability is central to the WIP design:

- Transfer documents record creator, approver, direction, date, and notes.
- Approved items link to specific source and destination WIP lots.
- FIFO allocation preserves lot lineage.
- Inventory movements use idempotency keys and source identifiers to avoid duplicate postings.
- Quality inspections and defects link to WIP lots, individual items, divisions, and routing.
- Stocktake discrepancies are recorded with reasons and posted as adjustment movements.

```mermaid
flowchart TD
Create["Create Transfer"] --> Approve["Approve Transfer"]
Approve --> Allocate["Allocate FIFO Lot"]
Allocate --> MoveOut["Source Inventory Movement"]
Allocate --> MoveIn["Destination Inventory Movement"]
MoveOut --> AuditTrail["Append-Only Ledger"]
MoveIn --> AuditTrail
AuditTrail --> Report["Traceability Reports"]
```

**Diagram sources**
- [wipTransfer.ts:922-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L922-L973)
- [schema.prisma:1543-1558](file://backend/prisma/schema.prisma#L1543-L1558)
- [schema.prisma:1560-1595](file://backend/prisma/schema.prisma#L1560-L1595)

**Section sources**
- [schema.prisma:1078-1106](file://backend/prisma/schema.prisma#L1078-L1106)
- [wipTransfer.ts:922-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L922-L973)
- [todolist.md:35-48](file://todolist.md#L35-L48)

### Integration with Quality Control Checkpoints and Inspection Points
Quality control integrates with WIP through inspection lines and defect records:

- Inspection lines can reference a WIP lot (`pemakaianMaterialItemId`), an individual item (`barangId`), a production routing, and a product variant.
- Quantities are split into passed, repaired, and rejected amounts.
- Defects record where they were found, origin division, and repair division.
- Repair attempts and outputs can eventually feed back into production or inspection.

```mermaid
erDiagram
WIP_LOT {
number id PK
number itemId
decimal jumlahSisa
}
QUALITY_INSPECTION_LINE {
number id PK
number inspectionId FK
number pemakaianMaterialItemId FK
number barangId FK
number productionRoutingId FK
number productVariantId FK
decimal inspectedQuantity
decimal passedQuantity
decimal repairQuantity
decimal rejectedQuantity
}
QUALITY_DEFECT {
number id PK
number inspectionLineId FK
text description
decimal quantity
number foundAtDivisionId FK
number originDivisionId FK
number repairDivisionId FK
}
WIP_LOT ||--o{ QUALITY_INSPECTION_LINE : "can be inspected"
QUALITY_INSPECTION_LINE ||--o{ QUALITY_DEFECT : "can have defects"
```

**Diagram sources**
- [schema.prisma:1582-1595](file://backend/prisma/schema.prisma#L1582-L1595)
- [schema.prisma:103-114](file://backend/prisma/schema.prisma#L103-L114)

**Section sources**
- [schema.prisma:1560-1595](file://backend/prisma/schema.prisma#L1560-L1595)
- [schema.prisma:103-114](file://backend/prisma/schema.prisma#L103-L114)

## Dependency Analysis
The WIP transfer module depends on several core subsystems:

- **Prisma client**: Used for all database reads and writes.
- **Inventory subsystem**: Provides division location resolution and movement posting.
- **Stock item locking**: Prevents concurrent modification of item balances.
- **Business date utility**: Normalizes business dates for numbering and timestamps.
- **Production routing**: Constrains valid transfer targets.
- **WebSocket and Redis**: Provide real-time event distribution.

```mermaid
graph LR
Controller["wipTransfer.controller.ts"] --> Model["wipTransfer.ts"]
Model --> Prisma["Prisma Client"]
Model --> Inventory["inventory.ts"]
Model --> StockLock["stokItem.js lockItem"]
Model --> DateUtil["tanggalBisnis.js"]
Model --> Routing["productionRouting"]
Controller --> WS["socket.ts"]
WS --> Redis["Redis"]
```

**Diagram sources**
- [wipTransfer.controller.ts:1-22](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L22)
- [wipTransfer.ts:1-13](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L13)
- [socket.ts:1-10](file://backend/src/websocket/socket.ts#L1-L10)

**Section sources**
- [wipTransfer.controller.ts:1-22](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L22)
- [wipTransfer.ts:1-13](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L13)
- [socket.ts:1-10](file://backend/src/websocket/socket.ts#L1-L10)

## Performance Considerations
- **FIFO allocation**: Uses ordered raw SQL with `FOR UPDATE` to lock source WIP lots deterministically. This reduces race conditions but increases lock contention under high concurrency.
- **Batched updates**: Approved items are processed in sorted order, and destination movements are posted per item. Large transfers should be monitored for transaction size.
- **Idempotency keys**: Inventory movements use deterministic idempotency keys to prevent duplicate postings on retries.
- **Redis pub/sub**: Broadcasting is lightweight, but WebSocket clients are stored in memory per process; multi-process deployments require careful scaling considerations.
- **Vercel limitation**: WebSocket initialization is disabled in Vercel, so real-time features should not be assumed in serverless deployments.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their likely causes:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Transfer creation fails with insufficient WIP | Source division lacks enough `jumlahSisa` for requested items. | Reduce requested quantity or add WIP through production or direct adjustment. |
| Approval fails with routing error | Target division is not the next stage in active routing. | Adjust target division or update routing configuration. |
| Approval fails with access denied | Caller is not the authorized division for the transfer direction. | Use the correct division or admin account. |
| Transfer is locked after rejection | Rejected transfers cannot be modified. | Create a new transfer or adjust downstream processes. |
| WebSocket not receiving events | Running on Vercel or missing Redis configuration. | Verify deployment environment and Redis connectivity. |
| Duplicate movement risk avoided | Idempotency key collision or retry behavior. | Inspect source ID and idempotency key generation. |

**Section sources**
- [wipTransfer.ts:425-458](file://backend/src/model/wipTransfer/wipTransfer.ts#L425-L458)
- [wipTransfer.ts:682-699](file://backend/src/model/wipTransfer/wipTransfer.ts#L682-L699)
- [wipTransfer.ts:734-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L734-L784)
- [wipTransfer.ts:838-883](file://backend/src/model/wipTransfer/wipTransfer.ts#L838-L883)
- [AGENTS.md:394-402](file://backend/AGENTS.md#L394-L402)
- [dokumentasi-api.md:486-504](file://backend/dokumentasi-api.md#L486-L504)

## Conclusion
The WIP tracking system in this repository provides a robust foundation for moving work between production divisions while preserving auditability, routing compliance, and quality traceability. Its strongest characteristics are:

- Clear separation between transfer documents, approval workflows, and inventory movements.
- Strong validation around direction, division scope, item eligibility, and routing.
- FIFO-based lot allocation with deterministic locking and idempotent movement posting.
- Integrated quality inspection, defect, and repair models that connect WIP lots to regulatory-grade traceability.
- Real-time event broadcasting through WebSocket and Redis, with explicit platform limitations.

For future enhancements, consider adding WIP-specific WebSocket events, expanding automated routing enforcement for all transfer paths, and consolidating WIP balance reconciliation rules into a single authoritative query surface. These changes would improve operational visibility while maintaining the audit trail required for compliance.

[No sources needed since this section summarizes without analyzing specific files]