# Consumption Recording & Approval

<cite>
**Referenced Files in This Document**   
- [pemakaianMaterial.ts](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts)
- [pemakaianMaterial-model.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts)
- [pemakaian-material-routes.ts](file://backend/src/routes/pemakaian-material.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [tanggalBisnis.ts](file://backend/src/lib/tanggalBisnis.ts)
- [inventory-model.ts](file://backend/src/model/inventory/inventory.ts)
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
This document explains the material consumption recording and approval workflow used by production operators through the Pemakaian Material interface. It covers:

- How a consumption record is created from an approved material request.
- Validation rules for division-specific requests, item availability, duplicate prevention, negative quantity rejection, and stock balance verification.
- The automatic generation of consumption numbers in the `PM-YYYYMMDD-XXXX` format.
- Business date handling using the Jakarta business timezone.
- Integration with the inventory ledger and downstream processes such as WIP transfer and production usage.
- Transactional guarantees and error responses returned to clients.

The system separates HTTP routing, controller input parsing, model validation/business logic, database schema, business date utilities, and inventory movement posting.

## Project Structure
The consumption feature spans several backend layers:

| Layer | Responsibility | Key File |
|---|---|---|
| Routes | Express router, authentication, admin-only write protection | [pemakaian-material-routes.ts](file://backend/src/routes/pemakaian-material.ts) |
| Controller | Input parsing, query parameter validation, response mapping | [pemakaianMaterial.ts](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts) |
| Model | Approval checks, validation, numbering, inventory posting, list/get/update/delete operations | [pemakaianMaterial-model.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts) |
| Schema | Database models for consumption header, items, WIP links, and related entities | [schema.prisma](file://backend/prisma/schema.prisma) |
| Business Date | Jakarta business timezone and business-day helpers | [tanggalBisnis.ts](file://backend/src/lib/tanggalBisnis.ts) |
| Inventory | Division location management, stock balance checks, movement posting | [inventory-model.ts](file://backend/src/model/inventory/inventory.ts) |

```mermaid
graph TB
Client["Client App"] --> Router["Express Router<br/>pemakaian-material routes"]
Router --> Controller["Controller<br/>input parsing + response mapping"]
Controller --> Model["Model<br/>validation + business logic"]
Model --> Prisma["Prisma Client"]
Model --> Inventory["Inventory Module<br/>location + ledger"]
Model --> Tanggal["Business Date Helper<br/>Jakarta timezone"]
Prisma --> DB["Database<br/>PemakaianMaterial + related tables"]
Inventory --> DB
```

**Diagram sources**
- [pemakaian-material-routes.ts:14-21](file://backend/src/routes/pemakaian-material.ts#L14-L21)
- [pemakaianMaterial.ts:120-177](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L120-L177)
- [pemakaianMaterial-model.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [tanggalBisnis.ts:17-26](file://backend/src/lib/tanggalBisnis.ts#L17-L26)
- [inventory-model.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)

**Section sources**
- [pemakaian-material-routes.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [pemakaianMaterial.ts:1-271](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L271)
- [pemakaianMaterial-model.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [tanggalBisnis.ts:1-48](file://backend/src/lib/tanggalBisnis.ts#L1-L48)
- [inventory-model.ts:1-60](file://backend/src/model/inventory/inventory.ts#L1-L60)

## Core Components
The core components are:

1. **Routes**: Define `/api/pemakaian-material`, protect writes with admin authorization, and delegate to controller handlers.
2. **Controller**: Parses and validates request bodies and query parameters, then calls model functions.
3. **Model**: Enforces approval state, division matching, item uniqueness, quantity constraints, business date normalization, consumption number generation, and inventory ledger posting.
4. **Schema**: Defines `PemakaianMaterial`, `PemakaianMaterialItem`, and their relationships to requests, divisions, users, WIP transfers, daily production results, and inventory movements.
5. **Business Date Utility**: Normalizes dates to the Jakarta business day before persisting.
6. **Inventory Module**: Ensures a division inventory location exists, resolves warehouse source locations, and posts IN/OUT ledger entries.

**Section sources**
- [pemakaian-material-routes.ts:14-21](file://backend/src/routes/pemakaian-material.ts#L14-L21)
- [pemakaianMaterial.ts:120-177](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L120-L177)
- [pemakaianMaterial-model.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [tanggalBisnis.ts:17-26](file://backend/src/lib/tanggalBisnis.ts#L17-L26)
- [inventory-model.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)

## Architecture Overview
The end-to-end flow for creating a consumption record is:

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "Express Router"
participant Controller as "Controller"
participant Model as "Model"
participant Inventory as "Inventory Module"
participant DB as "Database"
Client->>Router : POST /api/pemakaian-material
Router->>Controller : authenticate + adminOnly
Controller->>Controller : parseBody()
Controller->>Model : createPemakaian(input, userId)
Model->>DB : validate permintaan + divisi + items
Model->>Model : generateNomor()
Model->>DB : create PemakaianMaterial + items
Model->>Inventory : ensureDivisionInventoryLocation()
Inventory->>DB : upsert division location
Model->>Inventory : receiveItemToDivision() if first receipt
Model->>Inventory : postInventoryMovementInTransaction() if usage > 0
Inventory-->>Model : success or inventory error
Model-->>Controller : saved record
Controller-->>Client : 201 + consumption record
```

**Diagram sources**
- [pemakaian-material-routes.ts:14-21](file://backend/src/routes/pemakaian-material.ts#L14-L21)
- [pemakaianMaterial.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial-model.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)
- [inventory-model.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)

## Detailed Component Analysis

### Request and Response Contract
The consumption API exposes:

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/pemakaian-material` | authenticated | List consumption records with pagination and optional filters |
| GET | `/api/pemakaian-material/stok-divisi` | authenticated | Get division stock summary for the UI |
| GET | `/api/pemakaian-material/:id` | authenticated | Get one consumption record |
| POST | `/api/pemakaian-material` | admin | Create a consumption record |
| PUT | `/api/pemakaian-material/:id` | admin | Update a manual consumption record |
| DELETE | `/api/pemakaian-material/:id` | admin | Delete a manual consumption record |

Write endpoints require admin authorization. Read endpoints only require authentication.

**Section sources**
- [pemakaian-material-routes.ts:14-21](file://backend/src/routes/pemakaian-material.ts#L14-L21)

### Input Validation Rules
The controller performs strict input validation before calling the model:

| Field | Rule | Error Behavior |
|---|---|---|
| `permintaanId` | Required, positive integer | 400 if missing or invalid |
| `divisiId` | Required, positive integer | 400 if missing or invalid |
| `tanggal` | Optional valid date; ignored if empty/null | 400 if invalid |
| `keterangan` | Optional trimmed string | Accepted as null when empty |
| `keteranganSisa` | Optional default per record | Used as fallback for item-level notes |
| `items` | Required array with at least one item | 400 if missing or empty |
| `items[].permintaanBarangItemId` | Required positive integer | 400 per item |
| `items[].jumlahSisa` | Required numeric value, non-negative | 400 if missing, invalid, or negative |
| `items[].satuan` | Optional trimmed string or null | Accepted as null when empty |

Date range queries use inclusive `YYYY-MM-DD` ranges for `dari` and `sampai`. If `dari` is after `sampai`, the request returns a 400 error.

**Section sources**
- [pemakaianMaterial.ts:26-80](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L26-L80)
- [pemakaianMaterial.ts:120-177](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L120-L177)

### Approval and Division Validation
Before saving a consumption record, the model enforces:

1. The parent material request must exist.
2. The parent request must have approval status `DISETUJUI`.
3. The requested division must exist.
4. The request’s department must match the division name (case-insensitive).
5. Each item line must reference a valid item from the same approved request.
6. Each item line must also belong to an approved request whose department matches the division.

If any of these checks fail, the controller returns either:

- `404` for missing request or division.
- `400` for invalid request/item data.
- `409` for business-state conflicts such as already-used, internal-source, or already-transferred records.

```mermaid
flowchart TD
Start(["Create Consumption"]) --> LoadRequest["Load PermintaanBarang by ID"]
LoadRequest --> RequestFound{"Request found?"}
RequestFound --> |No| NotFound["404 not found"]
RequestFound --> |Yes| CheckApproval["Check approval == DISETUJUI"]
CheckApproval --> Approved{"Approved?"}
Approved --> |No| InvalidRequest["400 invalid request"]
Approved --> |Yes| LoadDivision["Load Divisi by ID"]
LoadDivision --> DivisionFound{"Division found?"}
DivisionFound --> |No| DivisionNotFound["404 division not found"]
DivisionFound --> |Yes| MatchDepartment{"Request department matches division name?"}
MatchDepartment --> |No| DivisionMismatch["400 division mismatch"]
MatchDepartment --> |Yes| ValidateItems["Validate each item line"]
ValidateItems --> End(["Proceed to save"])
```

**Diagram sources**
- [pemakaianMaterial-model.ts:154-191](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L191)
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)

**Section sources**
- [pemakaianMaterial-model.ts:154-191](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L191)
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)

### Duplicate Item Prevention
Within a single transaction, the same `permintaanBarangItemId` cannot appear more than once. The model uses an in-memory set to detect duplicates during validation.

Error code: `PEMAKAIAN_DUPLIKAT_ITEM`.

**Section sources**
- [pemakaianMaterial-model.ts:174-180](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L174-L180)

### Negative Quantity Rejection
The controller rejects negative `jumlahSisa` values early. The model also validates that `jumlahSisa` is finite and non-negative.

Error code: `JUMLAH_PEMAKAIAN_INVALID`.

**Section sources**
- [pemakaianMaterial.ts:149-158](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L149-L158)
- [pemakaianMaterial-model.ts:192-195](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L192-L195)

### Stock Balance Verification Against Division Inventory
The model computes how much was previously received by the division for each item, called `jumlahDiterima`. This represents the running balance before this consumption record.

Rules:

- If no prior consumption record exists for the division and item, the fallback is the approved quantity from the request.
- `jumlahSisa` cannot be greater than the previous balance.
- `jumlahDipakai` is derived as `max(jumlahDiterima - jumlahSisa, 0)`.

If `jumlahSisa` exceeds the available balance, the model throws `JUMLAH_PEMAKAIAN_INVALID`.

```mermaid
flowchart TD
Start(["Per-item validation"]) --> ResolveBalance["Resolve previous division balance"]
ResolveBalance --> CheckNegative{"jumlahSisa >= 0?"}
CheckNegative --> |No| RejectNegative["Reject negative sisa"]
CheckNegative --> |Yes| CheckExceeds{"jumlahSisa <= previous balance?"}
CheckExceeds --> |No| RejectExcess["Reject excess against division stock"]
CheckExceeds --> |Yes| ComputeUsage["Compute jumlahDipakai = max(diterima - sisa, 0)"]
ComputeUsage --> SaveRow["Save item row"]
```

**Diagram sources**
- [pemakaianMaterial-model.ts:126-152](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L126-L152)
- [pemakaianMaterial-model.ts:192-213](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L192-L213)

**Section sources**
- [pemakaianMaterial-model.ts:126-152](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L126-L152)
- [pemakaianMaterial-model.ts:192-213](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L192-L213)

### Automatic Generation of Consumption Numbers
Consumption numbers follow the format `PM-YYYYMMDD-XXXX`:

- Prefix: `PM-YYYYMMDD-` based on the effective business date.
- Sequence: The last existing number with the same prefix is read, incremented, and zero-padded to four digits.
- Conflict handling: If a unique constraint violation occurs, the creation is retried inside a transaction.

Example progression:

| Existing Number | New Number |
|---|---|
| `PM-20261016-0001` | `PM-20261016-0002` |
| `PM-20261016-0009` | `PM-20261016-0010` |
| First record on a new day | `PM-20261017-0001` |

**Section sources**
- [pemakaianMaterial-model.ts:84-100](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L84-L100)
- [pemakaianMaterial-model.ts:245-258](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L258)
- [pemakaianMaterial-model.ts:344-350](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L344-L350)

### Business Date Handling
The effective date is determined as follows:

1. If the client provides a valid `tanggal`, it is used.
2. Otherwise, the current date is used.
3. Before persistence, the date is normalized to the start of the business day in the Jakarta timezone (`Asia/Jakarta`).

This ensures that consumption records are consistently grouped by business date regardless of client timezones or exact timestamps.

**Section sources**
- [pemakaianMaterial-model.ts:118-122](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L118-L122)
- [pemakaianMaterial-model.ts:245-247](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L247)
- [tanggalBisnis.ts:1-48](file://backend/src/lib/tanggalBisnis.ts#L1-L48)

### Inventory Ledger Integration
When a consumption record is created, the system posts inventory movements:

1. A division inventory location is ensured or created.
2. For the first consumption record per division and item, the system posts an IN movement from a warehouse location to the division location.
3. If `jumlahDipakai` is greater than zero, the system posts an ADJUSTMENT OUT movement from the division location.

Source warehouse location selection:

- Prefer the item’s default inventory location if it has positive stock.
- Otherwise, choose the active warehouse location with the highest total stock for the item.
- If no warehouse stock exists, the operation fails with `INSUFFICIENT_STOCK`.

```mermaid
flowchart TD
Start(["After saving consumption"]) --> EnsureLocation["Ensure division inventory location"]
EnsureLocation --> FirstReceipt{"First record for (division, item)?"}
FirstReceipt --> |Yes| FindSource["Find warehouse source location"]
FindSource --> HasStock{"Warehouse stock > 0?"}
HasStock --> |No| Insufficient["Throw INSUFFICIENT_STOCK"]
HasStock --> |Yes| PostReceive["Post receive to division"]
FirstReceipt --> |No| SkipReceive["Skip receipt posting"]
PostReceive --> CheckUsage{"jumlahDipakai > 0?"}
SkipReceive --> CheckUsage
CheckUsage --> |Yes| PostUsage["Post ADJUSTMENT OUT from division"]
CheckUsage --> |No| Done(["Done"])
PostUsage --> Done
```

**Diagram sources**
- [pemakaianMaterial-model.ts:273-331](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L273-L331)
- [inventory-model.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)

**Section sources**
- [pemakaianMaterial-model.ts:273-331](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L273-L331)
- [inventory-model.ts:32-60](file://backend/src/model/inventory/inventory.ts#L32-L60)

### Data Model Relationships
The consumption domain centers on two main tables:

| Entity | Purpose | Key Fields |
|---|---|---|
| `PemakaianMaterial` | Consumption header | `nomor`, `permintaanId`, `divisiId`, `tanggal`, `userId`, `sumber`, `keterangan` |
| `PemakaianMaterialItem` | Consumption line | `pemakaianId`, `permintaanBarangItemId`, `itemId`, `jumlahDiterima`, `jumlahDipakai`, `jumlahSisa`, `satuan`, `keteranganSisa` |

Related entities include:

- `PermintaanBarang` and `PermintaanBarangItem`: Source of approved material requests.
- `Divisi`: Target division consuming materials.
- `User`: Operator who recorded the consumption.
- `WipTransfer` and `WipTransferAlokasi`: Downstream allocation of consumption lines to WIP transfers.
- `HasilProduksiHarian` and `HasilProduksiHarianItem`: Production realization linkage.
- `InventoryMovement` and `StockBalance`: Inventory ledger and balances.

```mermaid
erDiagram
PEMAKAIAN_MATERIAL {
int id PK
string nomor UK
int permintaanId FK
int divisiId FK
datetime tanggal
int userId FK
enum sumber
text keterangan
}
PEMAKAIAN_MATERIAL_ITEM {
int id PK
int pemakaianId FK
int permintaanBarangItemId FK
int itemId FK
decimal jumlahDiterima
decimal jumlahDipakai
decimal jumlahSisa
string satuan
text keteranganSisa
}
PERMINTAAN_BARANG {
int id PK
string approval
string departemen
}
PERMINTAAN_BARANG_ITEM {
int id PK
int permintaanId FK
int itemId
decimal jumlah
decimal jumlahDisetujui
}
DIVISI {
int id PK
string nama
}
USER {
int id PK
string name
string email
string role
}
INVENTORY_MOVEMENT {
int id PK
int itemId FK
int fromLocationId
int toLocationId
decimal quantity
}
STOCK_BALANCE {
int itemId FK
int locationId FK
decimal quantity
}
PEMAKAIAN_MATERIAL ||--o{ PEMAKAIAN_MATERIAL_ITEM : "has many"
PERMINTAAN_BARANG ||--o{ PERMINTAAN_BARANG_ITEM : "has many"
PEMAKAIAN_MATERIAL }o--|| PERMINTAAN_BARANG : "links"
PEMAKAIAN_MATERIAL }o--|| DIVISI : "belongs to"
PEMAKAIAN_MATERIAL }o--|| USER : "recorded by"
PEMAKAIAN_MATERIAL_ITEM }o--|| PERMINTAAN_BARANG_ITEM : "links"
PEMAKAIAN_MATERIAL_ITEM }o--|| ITEM : "optional link"
INVENTORY_MOVEMENT }o--|| STOCK_BALANCE : "affects"
```

**Diagram sources**
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)

**Section sources**
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)

### Concrete Examples

#### Creating a Valid Consumption Record
A client sends:

```json
{
  "permintaanId": 1,
  "divisiId": 2,
  "tanggal": "2026-10-16",
  "keterangan": "Rutin produksi",
  "items": [
    {
      "permintaanBarangItemId": 10,
      "jumlahSisa": 5,
      "satuan": "pcs",
      "keteranganSisa": "Sisa stok hari ini"
    }
  ]
}
```

Expected behavior:

1. Controller validates fields and types.
2. Model loads the approved request and verifies the division matches.
3. Model resolves the previous division balance for the item.
4. Model generates a number like `PM-20261016-0003`.
5. Model saves the consumption header and item rows.
6. Model posts inventory movements if required.
7. Server returns `201 Created` with the saved record.

**Section sources**
- [pemakaianMaterial.ts:232-241](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L232-L241)
- [pemakaianMaterial-model.ts:245-341](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L341)

#### Handling Validation Errors
| Scenario | Client Input Issue | Response |
|---|---|---|
| Missing `permintaanId` | `permintaanId` is null or not a positive integer | `400` with message |
| Missing `items` | Empty or absent items array | `400` with message |
| Negative `jumlahSisa` | `jumlahSisa` is `-1` | `400` with message |
| Duplicate item line | Same `permintaanBarangItemId` twice | `409` with code `PEMAKAIAN_DUPLIKAT_ITEM` |
| Excess sisa | `jumlahSisa` exceeds division balance | `409` with code `JUMLAH_PEMAKAIAN_INVALID` |
| Unapproved request | Request approval is not `DISETUJUI` | `400` with message |
| Wrong division | Request department does not match division | `400` with message |
| No warehouse stock | Receipt posting cannot find stock | `409` with code `INSUFFICIENT_STOCK` |
| Division location inactive | Division inventory location is inactive | `409` with code `LOCATION_NOT_FOUND` |

**Section sources**
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)
- [pemakaianMaterial-model.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [pemakaianMaterial-model.ts:217-243](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L217-L243)

### Downstream Integration Points
Consumption records integrate with several downstream systems:

| Downstream Process | Linkage | Impact |
|---|---|---|
| WIP Transfer | `WipTransferAlokasi` references `pemakaianMaterialItemId` | Once allocated, the consumption record cannot be updated or deleted |
| Production Usage | `HasilProduksiPemakaian` references `pemakaianMaterialItemId` | Once linked to production output, the record is locked |
| Inventory Ledger | `InventoryMovement` and `StockBalance` | Consumption updates division stock and maintains audit trail |
| Daily Production Reports | `HasilProduksiHarian` can link to consumption | Consumption contributes to production realization reporting |

Update and delete protections:

- Manual consumption records can only be changed or deleted if they are not linked to production usage, WIP transfer allocation, or inventory ledger entries.
- Internal WIP-based consumption records cannot be edited from the manual consumption page.

**Section sources**
- [pemakaianMaterial-model.ts:442-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L502)
- [pemakaianMaterial-model.ts:504-542](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L504-L542)
- [schema.prisma:1078-1140](file://backend/prisma/schema.prisma#L1078-L1140)

## Dependency Analysis
The consumption module depends on:

- **Routes**: Provide HTTP entry points and authorization.
- **Controller**: Parse and normalize inputs.
- **Model**: Implement business rules and orchestrate database and inventory operations.
- **Prisma**: Execute transactions and queries.
- **Inventory Module**: Manage division locations and ledger postings.
- **Business Date Utility**: Normalize business dates.

```mermaid
graph LR
Routes["routes/pemakaian-material.ts"] --> Controller["controller/pemakaianMaterial/pemakaianMaterial.ts"]
Controller --> Model["model/pemakaianMaterial/pemakaianMaterial.ts"]
Model --> Inventory["model/inventory/inventory.ts"]
Model --> Tanggal["lib/tanggalBisnis.ts"]
Model --> Prisma["Prisma Client"]
Prisma --> Schema["prisma/schema.prisma"]
```

**Diagram sources**
- [pemakaian-material-routes.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [pemakaianMaterial.ts:1-20](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L20)
- [pemakaianMaterial-model.ts:1-11](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L11)
- [inventory-model.ts:1-28](file://backend/src/model/inventory/inventory.ts#L1-L28)
- [tanggalBisnis.ts:1-48](file://backend/src/lib/tanggalBisnis.ts#L1-L48)

**Section sources**
- [pemakaian-material-routes.ts:1-24](file://backend/src/routes/pemakaian-material.ts#L1-L24)
- [pemakaianMaterial.ts:1-20](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L1-L20)
- [pemakaianMaterial-model.ts:1-11](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L11)

## Performance Considerations
- Pagination is bounded: `limit` is clamped between 1 and 100.
- List queries use parallel count and fetch operations.
- Creation uses a single Prisma transaction to keep header, items, and inventory movements consistent.
- Duplicate-number retries avoid race conditions by re-executing the transaction on unique constraint conflicts.
- Division stock summaries are computed from WIP rows rather than recalculating raw ledger history per request.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

| Symptom | Likely Cause | Resolution |
|---|---|---|
| `400` with message about field type | Invalid or missing input field | Verify `permintaanId`, `divisiId`, `items`, and `jumlahSisa` types |
| `400` invalid request | Request is not approved or department mismatch | Approve the request and ensure the division matches the request department |
| `409 PEMAKAIAN_DUPLIKAT_ITEM` | Duplicate item line in one request | Remove repeated `permintaanBarangItemId` entries |
| `409 JUMLAH_PEMAKAIAN_INVALID` | Negative or excessive `jumlahSisa` | Use a non-negative `jumlahSisa` not exceeding division balance |
| `409 INSUFFICIENT_STOCK` | No warehouse stock for receipt posting | Configure item default inventory location or add warehouse stock |
| `409 LOCATION_NOT_FOUND` | Division inventory location missing or inactive | Activate or recreate the division inventory location |
| Cannot update/delete consumption | Record already linked to production, transfer, or ledger | Use reversal/correction flows instead of direct modification |

**Section sources**
- [pemakaianMaterial.ts:85-118](file://backend/src/controller/pemakaianMaterial/pemakaianMaterial.ts#L85-L118)
- [pemakaianMaterial-model.ts:442-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L502)

## Conclusion
The Pemakaian Material workflow provides a controlled, auditable path for recording material consumption. It enforces approval state, division alignment, item uniqueness, and safe quantity constraints while integrating tightly with the inventory ledger and downstream WIP and production processes. The system uses business-date normalization, deterministic consumption numbering, and transactional safety to ensure consistency across production, inventory, and reporting systems.

[No sources needed since this section summarizes without analyzing specific files]