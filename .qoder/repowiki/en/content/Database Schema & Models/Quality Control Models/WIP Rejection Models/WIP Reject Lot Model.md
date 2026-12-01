# WIP Reject Lot Model

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261025120000_add_simple_wip_reject_flow/migration.sql](file://backend/prisma/migrations/20261025120000_add_simple_wip_reject_flow/migration.sql)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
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
This document explains the data model and behavior of the WipRejectLot entity, which provides lot-level tracking of rejected quantities linked to material consumption records. It documents how lots are created during material consumption, how rejections are assigned to specific lots, how repair attempts consume from those lots, and how quantity reconciliation is enforced across production orders, material consumption entries, and rejection records. The goal is to make the lot lifecycle, audit trail, and aggregation mechanisms clear for both technical and non-technical readers.

## Project Structure
The WipRejectLot model lives in the Prisma schema and is used by the quality domain logic that handles WIP reject creation, repair attempts, and QC review. The controller layer exposes HTTP endpoints that delegate to the business logic.

```mermaid
graph TB
subgraph "Data Layer"
Schema["Prisma Schema<br/>WipReject, WipRejectLot,<br/>WipRejectRepairAttempt,<br/>WipRejectRepairLot,<br/>PemakaianMaterialItem"]
end
subgraph "Business Logic"
WipRejectModel["WipReject Model<br/>createWipReject()<br/>createWipRejectRepairAttempt()<br/>reviewWipRejectRepair()"]
end
subgraph "API Layer"
QualityController["Quality Controller<br/>createWipRejectHandler()<br/>createWipRejectRepairAttemptHandler()<br/>reviewWipRejectRepairHandler()"]
end
QualityController --> WipRejectModel
WipRejectModel --> Schema
```

**Diagram sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [quality.ts:148-168](file://backend/src/controller/quality/quality.ts#L148-L168)

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [quality.ts:148-168](file://backend/src/controller/quality/quality.ts#L148-L168)

## Core Components
- WipReject: Represents a high-level rejection event with total quantity, reason, repair division, and optional routing stage.
- WipRejectLot: Represents a single lot-level allocation of rejected quantity tied to a specific PemakaianMaterialItem (material consumption item).
- WipRejectRepairAttempt: Records each repair attempt, including attempted and repaired quantities, performed/reviewed users, timestamps, and optional output item.
- WipRejectRepairLot: Links a repair attempt to one or more WipRejectLot rows, recording how much of each lot was consumed by the attempt.
- PemakaianMaterialItem: The underlying material consumption lot that tracks received, used, and remaining quantities; it acts as the source of truth for physical inventory availability.

Key relationships:
- WipReject has many WipRejectLot rows.
- Each WipRejectLot references exactly one PemakaianMaterialItem.
- WipRejectRepairAttempt has many WipRejectRepairLot rows.
- Each WipRejectRepairLot references one WipRejectLot and one WipRejectRepairAttempt.

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [schema.prisma:1047-1071](file://backend/prisma/schema.prisma#L1047-L1071)

## Architecture Overview
The WIP reject flow uses lot-level granularity to ensure accurate inventory movements and auditability.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Quality Controller"
participant Model as "WipReject Model"
participant DB as "Database"
Client->>Controller : POST /wip-rejects
Controller->>Model : createWipReject(itemId, quantity, reasonId, repairDivisionId, recordedById)
Model->>DB : Lock candidate lots
Model->>DB : Compute lot balances per division location
Model->>DB : Create WipReject + WipRejectLot allocations
Model->>DB : Decrement PemakaianMaterialItem.jumlahSisa
Model->>DB : Post InventoryMovement (production -> repair)
Model-->>Controller : WipReject with lots
Controller-->>Client : 201 Created
Client->>Controller : POST /wip-rejects/ : id/attempts
Controller->>Model : createWipRejectRepairAttempt(...)
Model->>DB : Lock WipReject + candidate lots
Model->>DB : Compute available balance at repair location
Model->>DB : Create WipRejectRepairAttempt + WipRejectRepairLot allocations
Model->>DB : Post InventoryMovement (repair -> QC or next stage)
Model->>DB : Update WipReject status if complete
Model-->>Controller : Attempt with context
Controller-->>Client : 201 Created
```

**Diagram sources**
- [quality.ts:148-168](file://backend/src/controller/quality/quality.ts#L148-L168)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

## Detailed Component Analysis

### Data Model Definition
WipRejectLot is defined with:
- id: primary key
- rejectId: foreign key to WipReject
- pemakaianMaterialItemId: foreign key to PemakaianMaterialItem
- quantity: decimal quantity allocated to this lot
- Relations:
  - reject: WipReject
  - pemakaianMaterialItem: PemakaianMaterialItem
  - repairAllocations: WipRejectRepairLot[]

Constraints:
- Unique index on (rejectId, pemakaianMaterialItemId) ensures one allocation row per material consumption lot within a rejection.
- Index on pemakaianMaterialItemId supports efficient lookups when reconciling inventory movements.

```mermaid
erDiagram
WIP_REJECT {
int id PK
string number UK
int itemId FK
decimal quantity
int reasonId FK
int repairDivisionId FK
int recordedById FK
int claimedById FK
enum status
datetime createdAt
datetime claimedAt
datetime completedAt
}
WIP_REJECT_LOT {
int id PK
int rejectId FK
int pemakaianMaterialItemId FK
decimal quantity
}
PEMAKAIAN_MATERIAL_ITEM {
int id PK
int pemakaianId FK
int itemId FK
decimal jumlahDiterima
decimal jumlahDipakai
decimal jumlahSisa
string satuan
text keteranganSisa
datetime createdAt
datetime updatedAt
}
WIP_REJECT_REPAIR_ATTEMPT {
int id PK
int rejectId FK
int performedById FK
decimal quantityAttempted
decimal quantityRepaired
text notes
datetime performedAt
int reviewedById FK
datetime reviewedAt
boolean reviewApproved
text reviewNotes
int outputItemId FK
}
WIP_REJECT_REPAIR_LOT {
int id PK
int attemptId FK
int rejectLotId FK
decimal quantity
}
WIP_REJECT ||--o{ WIP_REJECT_LOT : "has many"
WIP_REJECT_LOT }o--|| PEMAKAIAN_MATERIAL_ITEM : "links to"
WIP_REJECT ||--o{ WIP_REJECT_REPAIR_ATTEMPT : "has many"
WIP_REJECT_REPAIR_ATTEMPT ||--o{ WIP_REJECT_REPAIR_LOT : "allocates"
WIP_REJECT_LOT ||--o{ WIP_REJECT_REPAIR_LOT : "consumed by"
```

**Diagram sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [schema.prisma:1047-1071](file://backend/prisma/schema.prisma#L1047-L1071)

**Section sources**
- [schema.prisma:64-76](file://backend/prisma/schema.prisma#L64-L76)
- [schema.prisma:104-115](file://backend/prisma/schema.prisma#L104-L115)
- [schema.prisma:1047-1071](file://backend/prisma/schema.prisma#L1047-L1071)

### Quantity Tracking Mechanisms
- Lot identification strategy:
  - Each WipRejectLot ties a rejection to a specific PemakaianMaterialItem, preserving traceability back to the original material consumption entry.
  - The unique constraint (rejectId, pemakaianMaterialItemId) prevents duplicate allocations for the same lot within a rejection.
- Available quantity calculation:
  - getLotBalance computes the effective balance for a lot at a given division location by summing inventory movements where the lot is referenced.
  - During reject creation, candidate lots are scanned in order of oldest consumption first, locking each row to avoid race conditions.
  - For each candidate lot, the system checks both the remaining quantity (jumlahSisa) and the computed location balance to determine available stock.
- Allocation and movement:
  - When creating a reject, the system creates multiple WipRejectLot rows if the total quantity spans several consumption lots.
  - It decrements PemakaianMaterialItem.jumlahSisa for each allocated lot and posts an InventoryMovement moving quantity from the production division location to the repair division location.
- Repair consumption:
  - During repair attempts, the system again locks candidate lots and computes available balances at the repair location.
  - It allocates repair consumption across WipRejectRepairLot rows, linking each attempt to the originating WipRejectLot rows.
  - If routed repair produces an output item, a new PemakaianMaterialItem is created for the output and an InventoryMovement records the output into the repair location.
  - If not routed, the repaired quantity is moved to the QC location and marked WAITING_QC until reviewed.

```mermaid
flowchart TD
Start(["Create Reject"]) --> Validate["Validate inputs and routing rules"]
Validate --> FindLots["Find candidate PemakaianMaterialItem lots<br/>ordered by consumption date"]
FindLots --> LockLot["Lock each candidate lot row"]
LockLot --> ComputeBalance["Compute lot balance at production location"]
ComputeBalance --> Allocate{"Enough available?"}
Allocate --> |No| NextLot["Try next lot"]
NextLot --> LockLot
Allocate --> |Yes| CreateReject["Create WipReject + WipRejectLot(s)"]
CreateReject --> Decrement["Decrement jumlahSisa on PemakaianMaterialItem"]
Decrement --> MoveInventory["Post InventoryMovement<br/>production -> repair"]
MoveInventory --> End(["Done"])
```

**Diagram sources**
- [wipReject.ts:64-84](file://backend/src/model/quality/wipReject.ts#L64-L84)
- [wipReject.ts:344-406](file://backend/src/model/quality/wipReject.ts#L344-L406)

**Section sources**
- [wipReject.ts:64-84](file://backend/src/model/quality/wipReject.ts#L64-L84)
- [wipReject.ts:344-406](file://backend/src/model/quality/wipReject.ts#L344-L406)

### Relationship Between Lots and Production Orders
- Indirect linkage:
  - WipRejectLot does not directly reference ProductionOrder. Instead, it links to PemakaianMaterialItem, which belongs to a PemakaianMaterial record that can be associated with production outputs or transfers.
  - ProductionOrder items and realizations provide planning and reporting context, while WipRejectLot provides operational traceability through material consumption lots.
- Aggregation methods:
  - Total rejected quantity per WipReject is stored at the header level and validated against the sum of WipRejectLot.quantity values.
  - Repaired quantities are aggregated from WipRejectRepairAttempt rows to compute remaining reject quantity.

```mermaid
graph LR
PO["ProductionOrder"] --> PMI["PemakaianMaterial"]
PMI --> PMIItem["PemakaianMaterialItem"]
PMIItem --> WRL["WipRejectLot"]
WRL --> WR["WipReject"]
```

**Diagram sources**
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:1047-1071](file://backend/prisma/schema.prisma#L1047-L1071)
- [schema.prisma:32-76](file://backend/prisma/schema.prisma#L32-L76)

**Section sources**
- [schema.prisma:607-629](file://backend/prisma/schema.prisma#L607-L629)
- [schema.prisma:1047-1071](file://backend/prisma/schema.prisma#L1047-L1071)
- [schema.prisma:32-76](file://backend/prisma/schema.prisma#L32-L76)

### Rejection Assignment to Lots
- Creation process:
  - The controller validates input and delegates to createWipReject.
  - The model selects eligible lots based on item identity, division, and remaining quantity.
  - It locks each candidate lot row before computing balances to prevent concurrent modifications.
  - It creates WipRejectLot rows and posts inventory movements reflecting the transfer from production to repair.
- Repair assignment:
  - createWipRejectRepairAttempt computes available balances at the repair location and allocates consumption across WipRejectRepairLot rows.
  - If routed repair yields an output item, a new PemakaianMaterialItem is created and linked to subsequent routing stages.

```mermaid
sequenceDiagram
participant API as "Quality Controller"
participant Model as "WipReject Model"
participant DB as "Database"
API->>Model : createWipReject(...)
Model->>DB : SELECT ... FOR UPDATE on candidate lots
Model->>DB : INSERT WipReject
Model->>DB : INSERT WipRejectLot[]
Model->>DB : UPDATE PemakaianMaterialItem SET jumlahSisa = jumlahSisa - qty
Model->>DB : INSERT InventoryMovement
Model-->>API : WipReject with lots
API->>Model : createWipRejectRepairAttempt(...)
Model->>DB : SELECT ... FOR UPDATE on WipReject and lots
Model->>DB : INSERT WipRejectRepairAttempt
Model->>DB : INSERT WipRejectRepairLot[]
Model->>DB : INSERT InventoryMovement (repair -> QC or next stage)
Model-->>API : Attempt with context
```

**Diagram sources**
- [quality.ts:148-168](file://backend/src/controller/quality/quality.ts#L148-L168)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

**Section sources**
- [quality.ts:148-168](file://backend/src/controller/quality/quality.ts#L148-L168)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

### Quantity Reconciliation Processes
- Reject creation reconciliation:
  - Ensures sufficient stock at the production division location by combining jumlahSisa and inventory movement balances.
  - Prevents over-allocation via row-level locking and strict validation.
- Repair reconciliation:
  - Computes available balances at the repair location for each WipRejectLot.
  - Allocates repair consumption across lots and updates inventory accordingly.
  - Moves repaired items to QC location or next routing stage depending on configuration.
- Review reconciliation:
  - QC review either approves (completing the reject if totals match) or rejects (moving items back to repair location).
  - Updates WipReject.status and timestamps accordingly.

```mermaid
flowchart TD
A["Start Reconciliation"] --> B["Sum InventoryMovements per lot/location"]
B --> C["Compare with jumlahSisa"]
C --> D{"Available >= Required?"}
D --> |No| E["Throw INSUFFICIENT_STOCK"]
D --> |Yes| F["Allocate to WipRejectLot/WipRejectRepairLot"]
F --> G["Post InventoryMovement"]
G --> H["Update WipReject status"]
H --> I["End"]
```

**Diagram sources**
- [wipReject.ts:64-84](file://backend/src/model/quality/wipReject.ts#L64-L84)
- [wipReject.ts:535-557](file://backend/src/model/quality/wipReject.ts#L535-L557)
- [wipReject.ts:725-765](file://backend/src/model/quality/wipReject.ts#L725-L765)

**Section sources**
- [wipReject.ts:64-84](file://backend/src/model/quality/wipReject.ts#L64-L84)
- [wipReject.ts:535-557](file://backend/src/model/quality/wipReject.ts#L535-L557)
- [wipReject.ts:725-765](file://backend/src/model/quality/wipReject.ts#L725-L765)

### Lot Lifecycle Management
- Creation:
  - Triggered by QC when rejecting finished goods.
  - Creates WipReject and one or more WipRejectLot rows.
  - Decrements PemakaianMaterialItem.jumlahSisa and posts inventory movement from production to repair.
- Repair:
  - Division claims the reject and performs repairs.
  - Records WipRejectRepairAttempt and WipRejectRepairLot allocations.
  - Moves repaired items to QC or next routing stage.
- QC Review:
  - Approves or rejects repair results.
  - On approval, may complete the reject if totals are satisfied.
  - On rejection, moves items back to repair location.

```mermaid
stateDiagram-v2
[*] --> OPEN
OPEN --> IN_PROGRESS : "Claimed by repair division"
IN_PROGRESS --> WAITING_QC : "Repaired and sent to QC"
WAITING_QC --> OPEN : "QC rejects repair"
WAITING_QC --> COMPLETED : "QC approves and totals met"
IN_PROGRESS --> COMPLETED : "Routed repair completes totals"
COMPLETED --> [*]
```

**Diagram sources**
- [wipReject.ts:448-467](file://backend/src/model/quality/wipReject.ts#L448-L467)
- [wipReject.ts:665-676](file://backend/src/model/quality/wipReject.ts#L665-L676)
- [wipReject.ts:755-765](file://backend/src/model/quality/wipReject.ts#L755-L765)

**Section sources**
- [wipReject.ts:448-467](file://backend/src/model/quality/wipReject.ts#L448-L467)
- [wipReject.ts:665-676](file://backend/src/model/quality/wipReject.ts#L665-L676)
- [wipReject.ts:755-765](file://backend/src/model/quality/wipReject.ts#L755-L765)

### Audit Trail Requirements
- User attribution:
  - recordedBy and claimedBy on WipReject identify who created and claimed the reject.
  - performedBy and reviewedBy on WipRejectRepairAttempt identify who performed and reviewed repairs.
- Timestamps:
  - createdAt, claimedAt, completedAt on WipReject.
  - performedAt, reviewedAt on WipRejectRepairAttempt.
- Notes:
  - Optional notes on repair attempts and QC reviews capture contextual information.
- Inventory movements:
  - Every lot-level change is accompanied by an InventoryMovement record with type, sourceType, sourceId, and reason fields, enabling full traceability.

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [wipReject.ts:374-406](file://backend/src/model/quality/wipReject.ts#L374-L406)
- [wipReject.ts:559-641](file://backend/src/model/quality/wipReject.ts#L559-L641)
- [wipReject.ts:742-765](file://backend/src/model/quality/wipReject.ts#L742-L765)

## Dependency Analysis
The WipRejectLot model depends on:
- WipReject: parent rejection record.
- PemakaianMaterialItem: source lot for material consumption.
- WipRejectRepairAttempt and WipRejectRepairLot: repair consumption allocations.
- InventoryMovement: audit trail for physical stock changes.

```mermaid
graph TB
WR["WipReject"] --> WRL["WipRejectLot"]
WRL --> PMI["PemakaianMaterialItem"]
WRA["WipRejectRepairAttempt"] --> WRAL["WipRejectRepairLot"]
WRAL --> WRL
IM["InventoryMovement"] --> WRL
IM --> WRAL
```

**Diagram sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [schema.prisma:1047-1071](file://backend/prisma/schema.prisma#L1047-L1071)

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [schema.prisma:1047-1071](file://backend/prisma/schema.prisma#L1047-L1071)

## Performance Considerations
- Row-level locking:
  - Uses SELECT ... FOR UPDATE on candidate lots to prevent race conditions during allocation.
- Batch operations:
  - Creates multiple WipRejectLot and WipRejectRepairLot rows in a single transaction to reduce round trips.
- Indexing:
  - Indexes on pemakaianMaterialItemId and composite keys support efficient queries for lot balancing and allocation.
- Balance computation:
  - Aggregates inventory movements per lot/location to compute available stock efficiently.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common errors and their causes:
- INVALID_INPUT:
  - Missing or invalid parameters such as itemId, reasonId, repairDivisionId, quantity, or outputItemId.
- REJECT_NOT_FOUND:
  - Referencing a WipReject that does not exist.
- DIVISION_NOT_FOUND:
  - Repair or QC division not configured.
- ITEM_NOT_FOUND:
  - Item not active or not a valid final routing output.
- TOPCOAT_ITEM_REQUIRED:
  - Reject must be for a final-stage output item in an active routing.
- INSUFFICIENT_STOCK:
  - Not enough available quantity at the relevant division location after considering inventory movements.
- ALREADY_REVIEWED:
  - Attempt already reviewed or reject not in WAITING_QC state.
- LOT_NOT_FOUND:
  - Output repair lot not created successfully.

Resolution steps:
- Verify input parameters and user roles.
- Ensure divisions and routing configurations are correct.
- Check inventory movements and lot balances for the relevant locations.
- Confirm that the reject is in the expected state for the operation.

**Section sources**
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-767](file://backend/src/model/quality/wipReject.ts#L687-L767)

## Conclusion
WipRejectLot provides precise lot-level tracking of rejected quantities by linking rejections to material consumption records. It ensures accurate inventory movements, enforces quantity reconciliation through robust balance calculations and locking, and maintains a comprehensive audit trail across creation, repair, and QC review phases. The design supports multiple rejection instances per lot, aggregates repair outcomes, and integrates seamlessly with production order and routing contexts through indirect relationships.

[No sources needed since this section summarizes without analyzing specific files]