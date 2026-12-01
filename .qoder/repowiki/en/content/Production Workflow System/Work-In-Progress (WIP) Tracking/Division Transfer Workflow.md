# Division Transfer Workflow

<cite>
**Referenced Files in This Document**
- [wipTransfer.controller.ts](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts)
- [wipTransfer.ts](file://backend/src/model/wipTransfer/wipTransfer.ts)
- [wip-transfer.ts](file://backend/src/routes/wip-transfer.ts)
- [app.ts](file://backend/src/app.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [wipTransfer.ts (frontend API)](file://frontend/src/api/wipTransfer.ts)
- [ModalTransferWip.tsx](file://frontend/src/components/produksi/ModalTransferWip.tsx)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion

## Introduction
This document explains the division transfer workflow for Work-In-Progress (WIP) items across production divisions. It covers how WIP is requested, approved, and completed; authorization and division scoping; audit requirements; conflict handling when multiple transfers target the same item; and integration with inventory systems that update stock balances per division.

The system supports:
- Creating a transfer request between two divisions.
- Approving or rejecting requests with per-item quantities.
- Enforcing routing rules so WIP moves only to valid next stages.
- Locking and allocating FIFO lots from source divisions.
- Recording inventory movements and updating StockBalance per division location.
- Providing an admin direct-add path to initialize WIP balances.

## Project Structure
The WIP transfer feature spans backend controllers, domain logic, routes, Prisma schema enums, and frontend UI/API helpers.

```mermaid
graph TB
FE_API["Frontend API<br/>frontend/src/api/wipTransfer.ts"] --> FE_MODAL["Frontend Modal<br/>frontend/src/components/produksi/ModalTransferWip.tsx"]
FE_MODAL --> BE_ROUTE["Express Router<br/>backend/src/routes/wip-transfer.ts"]
BE_ROUTE --> BE_APP["App Mount<br/>backend/src/app.ts"]
BE_ROUTE --> BE_CTRL["Controller<br/>backend/src/controller/wipTransfer/wipTransfer.controller.ts"]
BE_CTRL --> BE_MODEL["Domain Logic<br/>backend/src/model/wipTransfer/wipTransfer.ts"]
BE_MODEL --> DB["Prisma Schema & DB<br/>backend/prisma/schema.prisma"]
```

**Diagram sources**
- [wipTransfer.ts (frontend API):1-88](file://frontend/src/api/wipTransfer.ts#L1-L88)
- [ModalTransferWip.tsx:1-361](file://frontend/src/components/produksi/ModalTransferWip.tsx#L1-L361)
- [wip-transfer.ts:1-19](file://backend/src/routes/wip-transfer.ts#L1-L19)
- [app.ts:35-84](file://backend/src/app.ts#L35-L84)
- [wipTransfer.controller.ts:1-239](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L239)
- [wipTransfer.ts:1-1010](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L1010)
- [schema.prisma:806-812](file://backend/prisma/schema.prisma#L806-L812)

**Section sources**
- [wipTransfer.controller.ts:1-239](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L239)
- [wipTransfer.ts:1-1010](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L1010)
- [wip-transfer.ts:1-19](file://backend/src/routes/wip-transfer.ts#L1-L19)
- [app.ts:35-84](file://backend/src/app.ts#L35-L84)
- [schema.prisma:806-812](file://backend/prisma/schema.prisma#L806-L812)
- [wipTransfer.ts (frontend API):1-88](file://frontend/src/api/wipTransfer.ts#L1-L88)
- [ModalTransferWip.tsx:1-361](file://frontend/src/components/produksi/ModalTransferWip.tsx#L1-L361)

## Core Components
- Express router mounts WIP transfer endpoints under /api/wip-transfer and enforces authentication and role-based access for produksi/admin/gudang roles.
- Controller exposes:
  - GET stok-sumber: returns available WIP per division for a given item.
  - POST : creates a transfer request and optionally auto-approves it.
  - POST adjust: admin-only direct addition of WIP balance to a division.
- Domain model implements:
  - Direction and division resolution based on user context.
  - Item validation (active, SM type).
  - WIP availability checks and FIFO allocation.
  - Routing validation against active production routing.
  - Approval workflow with per-item approval mapping.
  - Inventory movement posting and StockBalance updates.
- Frontend provides a modal to select source division, quantity, and submit transfer or direct add operations.

Key responsibilities:
- Authorization and division scoping are enforced at controller and domain layers.
- Auditability is ensured via createdBy/approvedBy fields, timestamps, and inventory movement records.
- Conflict handling uses row-level locking and idempotency keys for inventory postings.

**Section sources**
- [wip-transfer.ts:1-19](file://backend/src/routes/wip-transfer.ts#L1-L19)
- [wipTransfer.controller.ts:15-239](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L15-L239)
- [wipTransfer.ts:15-1010](file://backend/src/model/wipTransfer/wipTransfer.ts#L15-L1010)
- [ModalTransferWip.tsx:36-361](file://frontend/src/components/produksi/ModalTransferWip.tsx#L36-L361)

## Architecture Overview
The end-to-end flow starts from the frontend modal, goes through the Express router and controller into the domain layer, which performs validations, approvals, allocations, and inventory updates.

```mermaid
sequenceDiagram
participant FE as "Frontend Modal"
participant API as "Frontend API Client"
participant ROUTE as "Express Router"
participant CTRL as "Controller"
participant MODEL as "Domain Model"
participant DB as "Database"
participant INV as "Inventory Layer"
FE->>API : fetchSumberWip(itemId)
API->>ROUTE : GET /api/wip-transfer/stok-sumber
ROUTE->>CTRL : getStokSumberWipHandler
CTRL->>DB : query PemakaianMaterialItem by itemId
DB-->>CTRL : saldo per divisi
CTRL-->>API : {item, sumber}
API-->>FE : sumber data
FE->>API : executeWipTransfer(payload)
API->>ROUTE : POST /api/wip-transfer
ROUTE->>CTRL : createWipTransferHandler
CTRL->>MODEL : createWipTransfer(input, access)
MODEL->>DB : validate divisi/item, create WipTransfer
alt autoApprove enabled
CTRL->>MODEL : approveWipTransfer(id, input, access)
MODEL->>DB : lock rows, allocate FIFO
MODEL->>INV : postInventoryMovementInTransaction(out)
MODEL->>INV : postInventoryMovementInTransaction(in)
MODEL-->>CTRL : approved transfer detail
CTRL-->>API : {ok, message}
else not autoApprove
CTRL-->>API : {ok, message}
end
API-->>FE : result
```

**Diagram sources**
- [wipTransfer.ts (frontend API):39-69](file://frontend/src/api/wipTransfer.ts#L39-L69)
- [wipTransfer.controller.ts:28-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L28-L147)
- [wipTransfer.ts:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)
- [wipTransfer.ts:1003-1009](file://backend/src/model/wipTransfer/wipTransfer.ts#L1003-L1009)
- [wipTransfer.ts:885-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L885-L973)

## Detailed Component Analysis

### Request Lifecycle and Approval Flow
- Creation:
  - The controller validates inputs and delegates to the domain function createWipTransfer.
  - The domain resolves direction and divisions based on user access, validates items, ensures source WIP sufficiency for KIRIM direction, and persists the transfer header with status MENUNGGU.
- Approval:
  - The controller can auto-approve if configured and the user has permission.
  - The domain locks the transfer row, validates approver division, applies per-item approval mapping, checks routing constraints, allocates FIFO lots, decrements source lots, creates destination lots, posts inventory movements, and sets status DISETUJUI.
- Rejection:
  - If rejected, all per-item approved quantities are cleared and status becomes DITOLAK.

```mermaid
flowchart TD
Start(["Create Transfer"]) --> Validate["Validate Inputs<br/>divisions, items, amounts"]
Validate --> ResolveDir["Resolve Direction & Divisions"]
ResolveDir --> CheckItems["Validate Items<br/>active, SM type"]
CheckItems --> CheckWip{"Direction = KIRIM?"}
CheckWip --> |Yes| EnsureWip["Ensure Source WIP Sufficient"]
CheckWip --> |No| PersistHeader["Persist WipTransfer<br/>status = MENUNGGU"]
EnsureWip --> PersistHeader
PersistHeader --> AutoApprove{"Auto-approve?"}
AutoApprove --> |Yes| ApproveFlow["Approve Flow"]
AutoApprove --> |No| EndCreated(["Return Created Request"])
ApproveFlow --> LockRow["Lock Transfer Row"]
LockRow --> CheckApprover["Check Approver Division"]
CheckApprover --> MapApproval["Map Per-Item Approved Qty"]
MapApproval --> RoutingCheck["Check Routing Constraints"]
RoutingCheck --> AllocateFIFO["Allocate FIFO Lots"]
AllocateFIFO --> UpdateSource["Decrement Source Lots"]
UpdateSource --> CreateDest["Create Destination Lots"]
CreateDest --> PostOut["Post Inventory Movement Out"]
PostOut --> PostIn["Post Inventory Movement In"]
PostIn --> SetApproved["Set Status = DISETUJUI"]
SetApproved --> EndApproved(["Return Approved Detail"])
```

**Diagram sources**
- [wipTransfer.controller.ts:87-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L87-L147)
- [wipTransfer.ts:510-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L510-L584)
- [wipTransfer.ts:653-1001](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L1001)

**Section sources**
- [wipTransfer.controller.ts:87-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L87-L147)
- [wipTransfer.ts:510-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L510-L584)
- [wipTransfer.ts:653-1001](file://backend/src/model/wipTransfer/wipTransfer.ts#L653-L1001)

### Authorization and Division Scoping
- Access object includes userId, admin flag, and divisiId.
- Non-admin users must be linked to a division; they can only create transfers from their own division or request transfers to their own division.
- Approval is restricted to the appropriate division depending on direction:
  - For MINTA, the source division approves.
  - For KIRIM, the destination division approves.
- Admins bypass division restrictions but must provide explicit divisions.

```mermaid
flowchart TD
A["User Context"] --> B{"Is Admin?"}
B --> |Yes| C["Require explicit asal/tujuan"]
B --> |No| D{"Has divisiId?"}
D --> |No| E["Reject: Account not linked to division"]
D --> |Yes| F{"Direction"}
F --> |KIRIM| G["asal must equal user's divisiId"]
F --> |MINTA| H["tujuan must equal user's divisiId"]
G --> I["Proceed"]
H --> I["Proceed"]
```

**Diagram sources**
- [wipTransfer.ts:218-307](file://backend/src/model/wipTransfer/wipTransfer.ts#L218-L307)
- [wipTransfer.ts:485-508](file://backend/src/model/wipTransfer/wipTransfer.ts#L485-L508)

**Section sources**
- [wipTransfer.ts:218-307](file://backend/src/model/wipTransfer/wipTransfer.ts#L218-L307)
- [wipTransfer.ts:485-508](file://backend/src/model/wipTransfer/wipTransfer.ts#L485-L508)

### Routing Validation and Multi-Division Coordination
- When items have active production routing, transfers are allowed only if the destination division corresponds to the next stage for that item.
- The helper checks whether the current item is an output of a stage and whether the next stage belongs to the destination division and accepts the item as input.
- This prevents arbitrary cross-division jumps and ensures multi-division coordination follows the defined routing.

```mermaid
flowchart TD
RStart["Routing Check"] --> FindStage["Find Stage where item is output"]
FindStage --> HasNext{"Next stage exists?"}
HasNext --> |No| Allow["Allow transfer (no routing constraint)"]
HasNext --> |Yes| CheckDiv["Next stage divisi == tujuan?"]
CheckDiv --> |Yes| CheckInput["Next stage input includes item?"]
CheckInput --> |Yes| Allow
CheckInput --> |No| Deny["Deny: Not next stage"]
```

**Diagram sources**
- [wipTransfer.ts:81-100](file://backend/src/model/wipTransfer/wipTransfer.ts#L81-L100)
- [wipTransfer.ts:735-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L735-L784)

**Section sources**
- [wipTransfer.ts:81-100](file://backend/src/model/wipTransfer/wipTransfer.ts#L81-L100)
- [wipTransfer.ts:735-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L735-L784)

### Conflict Resolution and Concurrency Control
- FIFO Allocation:
  - Source lots are locked using a raw SQL FOR UPDATE query ordered by date and id to ensure deterministic allocation.
  - The algorithm iterates through lots and allocates up to the requested amount, tracking any shortage.
- Idempotent Inventory Movements:
  - Each inventory movement posted during approval uses a unique idempotency key to prevent duplicate postings on retries.
- Retry on Unique Violation:
  - Transfer number generation retries up to a fixed limit to handle concurrent creation attempts.

```mermaid
flowchart TD
LStart["Lock Source Lots"] --> IterateLots["Iterate Lots FIFO"]
IterateLots --> Allocate["Allocate min(lot, sisa)"]
Allocate --> TrackShortage{"Sisa > 0?"}
TrackShortage --> |Yes| RecordShortage["Record shortage"]
TrackShortable --> |No| NextLot["Next Lot"]
NextLot --> IterateLots
RecordShortage --> EndAlloc["Allocation Complete"]
EndAlloc --> IdempotentPost["Post Inventory Movements<br/>with idempotencyKey"]
```

**Diagram sources**
- [wipTransfer.ts:636-651](file://backend/src/model/wipTransfer/wipTransfer.ts#L636-L651)
- [wipTransfer.ts:801-843](file://backend/src/model/wipTransfer/wipTransfer.ts#L801-L843)
- [wipTransfer.ts:939-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L939-L973)
- [wipTransfer.ts:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)

**Section sources**
- [wipTransfer.ts:636-651](file://backend/src/model/wipTransfer/wipTransfer.ts#L636-L651)
- [wipTransfer.ts:801-843](file://backend/src/model/wipTransfer/wipTransfer.ts#L801-L843)
- [wipTransfer.ts:939-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L939-L973)
- [wipTransfer.ts:567-584](file://backend/src/model/wipTransfer/wipTransfer.ts#L567-L584)

### Integration with Inventory Systems and Stock Balances
- Source side:
  - Decrements PemakaianMaterialItem.jumlahSisa and increments jumlahDipakai for allocated lots.
  - Posts an inventory movement out from the source division’s inventory location.
- Destination side:
  - Creates a new PemakaianMaterial record with source TRANSFER_WIP and adds item lines with received quantities.
  - Posts an inventory movement in to the destination division’s inventory location.
- StockBalance:
  - Direct add endpoint ensures StockBalance exists and updates quantity for the division location.
  - Transfer approval relies on inventory movement posting; downstream processes read StockBalance for accurate balances.

```mermaid
flowchart TD
TStart["Transfer Approved"] --> DecSource["Decrement Source Lots"]
DecSource --> MoveOut["Post Inventory Movement Out"]
MoveOut --> CreateDest["Create Destination PemakaianMaterial"]
CreateDest --> MoveIn["Post Inventory Movement In"]
MoveIn --> UpdateTransferItem["Update WipTransferItem with approved qty and lot link"]
UpdateTransferItem --> SetStatus["Set Status = DISETUJUI"]
SetStatus --> TEnd(["Complete"])
```

**Diagram sources**
- [wipTransfer.ts:856-883](file://backend/src/model/wipTransfer/wipTransfer.ts#L856-L883)
- [wipTransfer.ts:885-915](file://backend/src/model/wipTransfer/wipTransfer.ts#L885-L915)
- [wipTransfer.ts:939-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L939-L973)
- [wipTransfer.ts:975-994](file://backend/src/model/wipTransfer/wipTransfer.ts#L975-L994)
- [wipTransfer.controller.ts:182-226](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L182-L226)

**Section sources**
- [wipTransfer.ts:856-883](file://backend/src/model/wipTransfer/wipTransfer.ts#L856-L883)
- [wipTransfer.ts:885-915](file://backend/src/model/wipTransfer/wipTransfer.ts#L885-L915)
- [wipTransfer.ts:939-973](file://backend/src/model/wipTransfer/wipTransfer.ts#L939-L973)
- [wipTransfer.ts:975-994](file://backend/src/model/wipTransfer/wipTransfer.ts#L975-L994)
- [wipTransfer.controller.ts:182-226](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L182-L226)

### Examples and Scenarios

#### Example: Single-Division Transfer with Auto-Approval
- User selects a source division with sufficient WIP and submits a transfer to another division.
- Backend creates the request and immediately approves it because autoApprove is true.
- Inventory movements are posted out from source and in to destination; StockBalance reflects updated quantities.

#### Example: Multi-Division Coordination Following Routing
- An item is produced in Division A and routed to Division B then Division C.
- A transfer from A to C is blocked unless routing explicitly allows it; only A→B is permitted.
- Once at B, a transfer to C is allowed if B’s next stage outputs the item and C’s stage accepts it.

#### Example: Conflict Resolution When Multiple Transfers Target Same Item
- Two concurrent approvals attempt to allocate the same lot.
- The first transaction locks the relevant rows and successfully allocates; the second encounters shortage and reports insufficient WIP.
- Idempotency keys prevent duplicate inventory postings if the client retries.

[No sources needed since this section summarizes scenarios without analyzing specific files]

## Dependency Analysis
The following diagram shows the main dependencies among components involved in the WIP transfer workflow.

```mermaid
graph LR
FE_API["frontend/src/api/wipTransfer.ts"] --> FE_MODAL["frontend/src/components/produksi/ModalTransferWip.tsx"]
FE_MODAL --> ROUTE["backend/src/routes/wip-transfer.ts"]
ROUTE --> CTRL["backend/src/controller/wipTransfer/wipTransfer.controller.ts"]
CTRL --> MODEL["backend/src/model/wipTransfer/wipTransfer.ts"]
MODEL --> SCHEMA["backend/prisma/schema.prisma"]
```

**Diagram sources**
- [wipTransfer.ts (frontend API):1-88](file://frontend/src/api/wipTransfer.ts#L1-L88)
- [ModalTransferWip.tsx:1-361](file://frontend/src/components/produksi/ModalTransferWip.tsx#L1-L361)
- [wip-transfer.ts:1-19](file://backend/src/routes/wip-transfer.ts#L1-L19)
- [wipTransfer.controller.ts:1-239](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L239)
- [wipTransfer.ts:1-1010](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L1010)
- [schema.prisma:806-812](file://backend/prisma/schema.prisma#L806-L812)

**Section sources**
- [wipTransfer.ts (frontend API):1-88](file://frontend/src/api/wipTransfer.ts#L1-L88)
- [ModalTransferWip.tsx:1-361](file://frontend/src/components/produksi/ModalTransferWip.tsx#L1-L361)
- [wip-transfer.ts:1-19](file://backend/src/routes/wip-transfer.ts#L1-L19)
- [wipTransfer.controller.ts:1-239](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L1-L239)
- [wipTransfer.ts:1-1010](file://backend/src/model/wipTransfer/wipTransfer.ts#L1-L1010)
- [schema.prisma:806-812](file://backend/prisma/schema.prisma#L806-L812)

## Performance Considerations
- Use batched queries for item and division lookups to reduce round trips.
- Leverage index-friendly filters (itemId, divisiId) when querying PemakaianMaterialItem.
- Keep approval transactions small and focused; avoid unnecessary includes.
- Prefer server-side validation and early exits to minimize database work.
- Monitor idempotency key collisions and ensure unique keys per operation.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and resolutions:
- Insufficient WIP at source:
  - Symptom: Error code WIP_KURANG with details of missing quantities.
  - Action: Increase source WIP via production realization or use direct add for initial balances.
- Invalid direction or divisions:
  - Symptom: Errors indicating invalid direction or missing divisions.
  - Action: Ensure direction matches user context and both divisions exist.
- Routing violation:
  - Symptom: Error stating WIP can only move to the next stage per active routing.
  - Action: Verify production routing configuration and target division.
- Duplicate item in request:
  - Symptom: Error indicating duplicate items.
  - Action: Remove duplicates from the items array.
- Unauthorized approval:
  - Symptom: Access denied for approver division.
  - Action: Approve from the correct division based on direction.

**Section sources**
- [wipTransfer.controller.ts:134-147](file://backend/src/controller/wipTransfer/wipTransfer.controller.ts#L134-L147)
- [wipTransfer.ts:59-73](file://backend/src/model/wipTransfer/wipTransfer.ts#L59-L73)
- [wipTransfer.ts:325-396](file://backend/src/model/wipTransfer/wipTransfer.ts#L325-L396)
- [wipTransfer.ts:425-458](file://backend/src/model/wipTransfer/wipTransfer.ts#L425-L458)
- [wipTransfer.ts:778-784](file://backend/src/model/wipTransfer/wipTransfer.ts#L778-L784)
- [wipTransfer.ts:485-508](file://backend/src/model/wipTransfer/wipTransfer.ts#L485-L508)

## Conclusion
The division transfer workflow provides a robust mechanism for moving WIP across production divisions while enforcing authorization, routing rules, and auditability. It integrates tightly with inventory systems to maintain accurate stock balances per division, handles concurrency safely with locking and idempotency, and offers flexible workflows including auto-approval and admin direct add. By adhering to the described lifecycle and constraints, teams can coordinate multi-division production flows reliably and transparently.

[No sources needed since this section summarizes without analyzing specific files]