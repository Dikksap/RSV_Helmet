# Supporting Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [divisi.ts](file://backend/src/model/divisi/divisi.ts)
- [karyawan.ts](file://backend/src/model/karyawan/karyawan.ts)
- [permintaanBarang.ts](file://backend/src/model/permintaanBarang/permintaanBarang.ts)
- [pemakaianMaterial.ts](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts)
- [hasilProduksiHarian.ts](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts)
- [produksiHarian.ts](file://backend/src/model/produksiHarian/produksiHarian.ts)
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
This document explains the supporting data models that underpin division-based production, employee management, material requests, material consumption, and daily production reporting. The focus is on:

- **Divisi**: production divisions and their relationships with users, items, employees, and reports.
- **Karyawan**: employees assigned to divisions.
- **PermintaanBarang**: material request workflow with approval, stock movement, and automatic request generation from production.
- **PemakaianMaterial**: division-level material consumption tracking with inventory ledger updates.
- **HasilProduksiHarian** and **ProduksiHarian**: daily production reporting models for routing-driven production and legacy BOM-driven production.

The goal is to make these models understandable for both technical readers and business users who need to understand how divisions, materials, approvals, and production records interact.

## Project Structure
The supporting models are defined in the Prisma schema and implemented through backend model modules. Each model has a corresponding TypeScript module that encapsulates validation, transaction handling, and integration with inventory and WIP systems.

```mermaid
graph TB
Schema["Prisma Schema<br/>backend/prisma/schema.prisma"]
DivisiModel["Division Model<br/>backend/src/model/divisi/divisi.ts"]
KaryawanModel["Employee Model<br/>backend/src/model/karyawan/karyawan.ts"]
PermintaanModel["Material Request Model<br/>backend/src/model/permintaanBarang/permintaanBarang.ts"]
PemakaianModel["Material Consumption Model<br/>backend/src/model/pemakaianMaterial/pemakaianMaterial.ts"]
HasilProduksiModel["Daily Production Result Model<br/>backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts"]
ProduksiHarianModel["Legacy Daily Production Model<br/>backend/src/model/produksiHarian/produksiHarian.ts"]
Schema --> DivisiModel
Schema --> KaryawanModel
Schema --> PermintaanModel
Schema --> PemakaianModel
Schema --> HasilProduksiModel
Schema --> ProduksiHarianModel
```

**Diagram sources**
- [schema.prisma:253-291](file://backend/prisma/schema.prisma#L253-L291)
- [schema.prisma:891-942](file://backend/prisma/schema.prisma#L891-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1154-1210](file://backend/prisma/schema.prisma#L1154-L1210)
- [schema.prisma:1234-1270](file://backend/prisma/schema.prisma#L1234-L1270)
- [divisi.ts:1-28](file://backend/src/model/divisi/divisi.ts#L1-L28)
- [karyawan.ts:1-28](file://backend/src/model/karyawan/karyawan.ts#L1-L28)
- [permintaanBarang.ts:1-734](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L1-L734)
- [pemakaianMaterial.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [hasilProduksiHarian.ts:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)
- [produksiHarian.ts:1-668](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L668)

**Section sources**
- [schema.prisma:253-291](file://backend/prisma/schema.prisma#L253-L291)
- [schema.prisma:891-942](file://backend/prisma/schema.prisma#L891-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1154-1210](file://backend/prisma/schema.prisma#L1154-L1210)
- [schema.prisma:1234-1270](file://backend/prisma/schema.prisma#L1234-L1270)

## Core Components
This section summarizes the core supporting entities and their responsibilities.

| Entity | Purpose | Key Relationships | Important Behaviors |
|---|---|---|---|
| `Divisi` | Represents a production line or department such as buffing, base coat, decal, top coat, assembly, or QC. | Users, Items, Employees, Material Requests, Material Consumption, Daily Production Results, Legacy Production, WIP transfers, inventory locations, quality defects, repair assignments, routing stages. | Acts as the primary organizational unit for production scope, employee grouping, and report aggregation. |
| `Karyawan` | Employee master record within a division. | Optional division via `divisiId`. | Used for HR-like organization; not directly tied to authentication but useful for production context. |
| `User` | System user with role and optional division assignment. | Optional division via `divisiId`; many relations across inventory, quality, WIP, and reports. | Approval authority depends on role; admin and warehouse roles can approve material requests. |
| `Item` | Master item representing raw materials, components, or semi-finished goods. | Optional division via `divisiId`; default inventory location; linked to requests, consumption, stock movements, BOMs, and production outputs. | Division ownership helps determine approver and source logic. |
| `PermintaanBarang` | Material request header with approval state and source type. | Requester division, approver division, item lines, consumption records. | Supports manual and automatic creation from production; approval moves stock into target warehouse. |
| `PermintaanBarangItem` | Line item for a requested material. | Parent request, optional master item, consumption lines. | Tracks requested quantity, decision status, and approved quantity. |
| `PemakaianMaterial` | Division-level material consumption or receipt record. | Request (optional), division, user, production result (optional), WIP transfer (optional). | Posts inventory movements for first receipt and usage; tracks running balance per division. |
| `PemakaianMaterialItem` | Detail line for a consumed or received material. | Parent consumption, request line (optional), item (optional), production detail (optional), WIP transfer allocation (optional). | Stores received, used, and remaining quantities; links to inventory ledger. |
| `HasilProduksiHarian` | Canonical daily production result entry. | Division, production order/work order/routing stage/BOM, item details, consumption linkages. | Validates routing, creates WIP receipts, generates finished units, and may auto-create material requests when WIP is insufficient. |
| `HasilProduksiHarianItem` | Detail line for input, output, or consumption in a production result. | Parent production result, item or product variant, consumption linkage. | Supports MASUK, KELUAR, and HASIL types; variant outputs convert to `Barang` units at final stage. |
| `ProduksiHarian` | Legacy daily production entry for BOM-driven output posting. | Division, destination location, user, item lines. | Posting is disabled by default; kept for historical reporting and options. |
| `ProduksiHarianItem` | Detail line for material input or output in legacy production. | Parent production, item, source location. | Consumes source stock and posts output to destination location when enabled. |

**Section sources**
- [schema.prisma:121-164](file://backend/prisma/schema.prisma#L121-L164)
- [schema.prisma:253-330](file://backend/prisma/schema.prisma#L253-L330)
- [schema.prisma:891-942](file://backend/prisma/schema.prisma#L891-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1154-1210](file://backend/prisma/schema.prisma#L1154-L1210)
- [schema.prisma:1234-1270](file://backend/prisma/schema.prisma#L1234-L1270)

## Architecture Overview
The supporting models form a pipeline from organizational setup to production execution and reporting:

1. **Organizational Setup**: `Divisi` and `Karyawan` define production structure. `User` may be assigned to a division.
2. **Master Data**: `Item` represents materials and components, optionally owned by a division.
3. **Material Request**: `PermintaanBarang` captures demand, resolves requester/approver divisions, and supports approval workflows.
4. **Consumption Tracking**: `PemakaianMaterial` records what a division receives and uses, updating division-level inventory balances.
5. **Production Reporting**: `HasilProduksiHarian` is the canonical production recording path, integrating routing, WIP, and finished goods. `ProduksiHarian` remains available for legacy scenarios.

```mermaid
graph TB
Divisi["Divisi"]
Karyawan["Karyawan"]
User["User"]
Item["Item"]
Permintaan["PermintaanBarang"]
PermintaanItem["PermintaanBarangItem"]
Pemakaian["PemakaianMaterial"]
PemakaianItem["PemakaianMaterialItem"]
HasilProduksi["HasilProduksiHarian"]
HasilProduksiItem["HasilProduksiHarianItem"]
ProduksiHarian["ProduksiHarian"]
ProduksiHarianItem["ProduksiHarianItem"]
Divisi --> Karyawan
Divisi --> User
Divisi --> Item
Divisi --> Permintaan
Divisi --> Pemakaian
Divisi --> HasilProduksi
Divisi --> ProduksiHarian
Permintaan --> PermintaanItem
Permintaan --> Pemakaian
Item --> PermintaanItem
Item --> PemakaianItem
HasilProduksi --> HasilProduksiItem
HasilProduksi --> Pemakaian
ProduksiHarian --> ProduksiHarianItem
```

**Diagram sources**
- [schema.prisma:253-291](file://backend/prisma/schema.prisma#L253-L291)
- [schema.prisma:891-942](file://backend/prisma/schema.prisma#L891-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1154-1210](file://backend/prisma/schema.prisma#L1154-L1210)
- [schema.prisma:1234-1270](file://backend/prisma/schema.prisma#L1234-L1270)

## Detailed Component Analysis

### Divisi Model
`Divisi` is the central organizational entity for production. It groups employees, owns items, hosts users, and participates in material requests, consumption, production results, and legacy production records.

Key aspects:
- Unique division name.
- One-to-many relationships with employees, items, users, material requests, consumption, daily production results, and legacy production.
- Participation in WIP transfers, inventory locations, quality defects, repair assignments, and routing stages.

```mermaid
classDiagram
class Divisi {
+int id
+string nama
+DateTime createdAt
+DateTime updatedAt
}
class Karyawan {
+int id
+string nama
+string jabatan
+int? divisiId
}
class User {
+int id
+string name
+string email
+string role
+int? divisiId
}
class Item {
+int id
+string kode
+string nama
+int? divisiId
}
class PermintaanBarang {
+int id
+string noPermintaan
+string departemen
+int? divisiPemintaId
+int? divisiApproverId
}
class PemakaianMaterial {
+int id
+string nomor
+int divisiId
}
class HasilProduksiHarian {
+int id
+string nomor
+int divisiId
}
class ProduksiHarian {
+int id
+string nomor
+int divisiId
}
Divisi "1" --> "many" Karyawan : "has employees"
Divisi "1" --> "many" User : "assigned users"
Divisi "1" --> "many" Item : "owns items"
Divisi "1" --> "many" PermintaanBarang : "requester/approver"
Divisi "1" --> "many" PemakaianMaterial : "consumption owner"
Divisi "1" --> "many" HasilProduksiHarian : "daily production"
Divisi "1" --> "many" ProduksiHarian : "legacy production"
```

**Diagram sources**
- [schema.prisma:253-291](file://backend/prisma/schema.prisma#L253-L291)
- [schema.prisma:121-164](file://backend/prisma/schema.prisma#L121-L164)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:891-942](file://backend/prisma/schema.prisma#L891-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1154-1210](file://backend/prisma/schema.prisma#L1154-L1210)
- [schema.prisma:1234-1270](file://backend/prisma/schema.prisma#L1234-L1270)

Implementation highlights:
- Division listing includes employee counts.
- Division retrieval includes ordered employees.
- CRUD operations are straightforward and scoped to division metadata.

**Section sources**
- [schema.prisma:266-291](file://backend/prisma/schema.prisma#L266-L291)
- [divisi.ts:1-28](file://backend/src/model/divisi/divisi.ts#L1-L28)

### Karyawan Model
`Karyawan` stores employee information and optionally associates an employee with a division.

Key aspects:
- Employee name and job title.
- Optional division assignment.
- Simple CRUD operations with division inclusion.

```mermaid
classDiagram
class Karyawan {
+int id
+string nama
+string jabatan
+int? divisiId
}
class Divisi {
+int id
+string nama
}
Karyawan --> Divisi : "optional division"
```

**Diagram sources**
- [schema.prisma:253-264](file://backend/prisma/schema.prisma#L253-L264)

Implementation highlights:
- Employee listing includes division identifiers and names.
- Employee retrieval includes division details.
- Creation and update support optional division assignment.

**Section sources**
- [schema.prisma:253-264](file://backend/prisma/schema.prisma#L253-L264)
- [karyawan.ts:1-28](file://backend/src/model/karyawan/karyawan.ts#L1-L28)

### PermintaanBarang Model
`PermintaanBarang` manages material requests with approval workflows, automatic request reuse, and inventory movement integration.

Key aspects:
- Header fields include request number, date, department, requester name, purpose, priority, required date, reason, approval state, source type, and automatic key.
- Two division references: requester division and approver division.
- Item lines track requested quantity, optional master item mapping, decision status, and approved quantity.
- Approval is restricted to admin or warehouse roles.
- Approval moves stock from warehouse sources to the target warehouse and updates item decision status.
- Automatic requests can be reused when generated from production shortages.

```mermaid
flowchart TD
Start(["Create or Update Request"]) --> ValidateInput["Validate Input<br/>Date, Department, Items, Source"]
ValidateInput --> ResolveDivisions["Resolve Requester Division<br/>and Approver Division"]
ResolveDivisions --> GenerateNumber["Generate Request Number"]
GenerateNumber --> CreateRecord["Create Request Record"]
CreateRecord --> ApprovalFlow{"Approval Action?"}
ApprovalFlow --> |Cancel| CancelApproval["Cancel Approval<br/>Reverse Stock Movements"]
ApprovalFlow --> |Approve| ApproveRequest["Approve Request<br/>Validate Target Warehouse"]
ApproveRequest --> CheckItems["Check Master Items<br/>and Approved Quantities"]
CheckItems --> MoveStock["Move Stock from Sources<br/>to Target Warehouse"]
MoveStock --> UpdateStatus["Update Decision Status<br/>and Approval State"]
CancelApproval --> End(["End"])
UpdateStatus --> End
```

**Diagram sources**
- [permintaanBarang.ts:177-263](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L177-L263)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)

Important behaviors:
- Request numbers use a date-based prefix with sequential numbering.
- Automatic requests reuse existing unapproved records when an `autoKey` matches.
- Approval validates that only admin or warehouse roles can approve.
- Stock movement uses idempotency keys and inventory movement tracking.
- Cancellation reverses previously approved stock movements.

**Section sources**
- [schema.prisma:891-942](file://backend/prisma/schema.prisma#L891-L942)
- [permintaanBarang.ts:1-734](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L1-L734)

### PemakaianMaterial Model
`PemakaianMaterial` tracks material consumption at the division level and integrates with inventory ledgers.

Key aspects:
- Header includes consumption number, optional request link, division, date, user, source type, optional production result link, optional WIP transfer link, and notes.
- Item lines store received, used, and remaining quantities, plus optional unit and notes.
- First receipt per division-item pair posts inventory movement from a warehouse source to the division location.
- Manual usage posts adjustment movements from the division location.
- Division stock view derives from WIP rows, showing received, entered, used, and remaining balances.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Consumption as "PemakaianMaterial Service"
participant DB as "Database"
participant Inventory as "Inventory Ledger"
Client->>Consumption : "Create Consumption Record"
Consumption->>DB : "Validate Request and Division"
Consumption->>DB : "Load Request Lines"
Consumption->>DB : "Compute Previous Balance"
Consumption->>DB : "Create Consumption Header and Lines"
Consumption->>Inventory : "Post First Receipt if Needed"
Consumption->>Inventory : "Post Usage Adjustment if Needed"
Inventory-->>Consumption : "Movement Recorded"
Consumption-->>Client : "Consumption Record with Details"
```

**Diagram sources**
- [pemakaianMaterial.ts:154-215](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L154-L215)
- [pemakaianMaterial.ts:245-342](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L245-L342)

Important behaviors:
- Consumption requires an approved request and matching division.
- Duplicate request lines in one transaction are rejected.
- Remaining quantity cannot exceed current division balance.
- Updates and deletions are blocked once ledger entries exist.
- Consumption linked to production or WIP transfer cannot be modified or deleted from the warehouse page.

**Section sources**
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [pemakaianMaterial.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)

### HasilProduksiHarian Model
`HasilProduksiHarian` is the canonical daily production result model. It validates routing, manages WIP, generates finished goods, and can automatically create material requests when WIP is insufficient.

Key aspects:
- Header includes production number, date, division, optional order/work order/routing stage/BOM, idempotency key, and notes.
- Item details support input, output, and consumption types.
- Routing resolution ensures inputs and outputs match an active production routing stage.
- Variant outputs at the final stage generate `Barang` units and post inventory movements.
- WIP shortage triggers automatic material requests with suggestions for SM items.

```mermaid
flowchart TD
Start(["Submit Daily Production"]) --> ValidateInput["Validate Inputs<br/>Division, Work Order, Routing, Items"]
ValidateInput --> ResolveRouting["Resolve Active Routing Stage"]
ResolveRouting --> CheckWip["Check WIP Availability"]
CheckWip --> WipOk{"WIP Sufficient?"}
WipOk --> |Yes| CreateResult["Create HasilProduksiHarian Record"]
WipOk --> |No| AutoRequest["Auto-Create Material Request"]
CreateResult --> PostWip["Post WIP Receipts"]
PostWip --> FinalStage{"Final Stage with Variant Output?"}
FinalStage --> |Yes| GenerateUnits["Generate Barang Units"]
FinalStage --> |No| End(["End"])
GenerateUnits --> End
AutoRequest --> End
```

**Diagram sources**
- [hasilProduksiHarian.ts:233-372](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L233-L372)
- [hasilProduksiHarian.ts:424-489](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L424-L489)
- [hasilProduksiHarian.ts:491-621](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L491-L621)
- [hasilProduksiHarian.ts:623-651](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L623-L651)

Important behaviors:
- Idempotency key prevents duplicate production documents.
- Routing must match the division and active stage.
- Variant output is allowed only at the final routing stage.
- WIP shortage error includes suggestion data for SM items requiring transfer from the owning division.

**Section sources**
- [schema.prisma:1154-1210](file://backend/prisma/schema.prisma#L1154-L1210)
- [hasilProduksiHarian.ts:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)

### ProduksiHarian Model
`ProduksiHarian` is a legacy daily production model that consumes BOM-defined materials from source locations and posts output to a destination warehouse. Posting is disabled by default and should not be used as the canonical production path.

Key aspects:
- Header includes production number, date, division, destination location, user, and notes.
- Item lines distinguish material inputs and output.
- BOM flattening calculates required materials, including scrap percentages.
- Destination and source locations are validated against warehouse rules.
- When enabled, it consumes source stock and posts output inventory movement.

```mermaid
flowchart TD
Start(["Create Legacy Production"]) --> CheckEnv["Check Environment Flag"]
CheckEnv --> Enabled{"Posting Enabled?"}
Enabled --> |No| Block["Block Posting<br/>Use HasilProduksiHarian"]
Enabled --> |Yes| ValidateInput["Validate Division, Output, Quantity, Bahan"]
ValidateInput --> FlattenBom["Flatten BOM for Output"]
FlattenBom --> ValidateLocations["Validate Source and Destination Locations"]
ValidateLocations --> ConsumeMaterials["Consume Source Materials"]
ConsumeMaterials --> PostOutput["Post Output Movement"]
PostOutput --> End(["End"])
Block --> End
```

**Diagram sources**
- [produksiHarian.ts:472-619](file://backend/src/model/produksiHarian/produksiHarian.ts#L472-L619)

Important behaviors:
- Posting is disabled unless `PRODUKSI_HARIAN_POSTING=true`.
- BOM flattening supports nested subassemblies and scrap.
- Warehouse type and allowed item types are enforced.
- Historical reading and options endpoints remain available.

**Section sources**
- [schema.prisma:1234-1270](file://backend/prisma/schema.prisma#L1234-L1270)
- [produksiHarian.ts:1-668](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L668)

## Dependency Analysis
The supporting models have clear dependency directions:

- `Divisi` is a foundational entity referenced by most other models.
- `PermintaanBarang` depends on `Divisi`, `Item`, and `StokItem` for approval and stock validation.
- `PemakaianMaterial` depends on `PermintaanBarang`, `Divisi`, `Wip`, and `Inventory`.
- `HasilProduksiHarian` depends on `Divisi`, `Item`, `Bom`, `Wip`, `Inventory`, and `PermintaanBarang`.
- `ProduksiHarian` depends on `Divisi`, `Item`, `Bom`, `Subassembly`, and `Inventory`.

```mermaid
graph LR
Divisi --> Permintaan
Divisi --> Pemakaian
Divisi --> HasilProduksi
Divisi --> ProduksiHarian
Item --> Permintaan
Item --> Pemakaian
Item --> HasilProduksi
Item --> ProduksiHarian
Permintaan --> Pemakaian
HasilProduksi --> Pemakaian
BOM["BOM / Subassembly"] --> HasilProduksi
BOM --> ProduksiHarian
Inventory["Inventory Ledger"] --> Permintaan
Inventory --> Pemakaian
Inventory --> HasilProduksi
Inventory --> ProduksiHarian
```

**Diagram sources**
- [schema.prisma:253-291](file://backend/prisma/schema.prisma#L253-L291)
- [schema.prisma:891-942](file://backend/prisma/schema.prisma#L891-L942)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)
- [schema.prisma:1154-1210](file://backend/prisma/schema.prisma#L1154-L1210)
- [schema.prisma:1234-1270](file://backend/prisma/schema.prisma#L1234-L1270)

**Section sources**
- [permintaanBarang.ts:1-734](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L1-L734)
- [pemakaianMaterial.ts:1-543](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L1-L543)
- [hasilProduksiHarian.ts:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)
- [produksiHarian.ts:1-668](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L668)

## Performance Considerations
- Use pagination for list endpoints to avoid large result sets.
- Prefer indexed queries for date ranges, division filters, and approval states.
- Avoid unnecessary joins; include only required relations.
- Use idempotency keys for approval, consumption, and production operations to prevent duplicate side effects.
- Lock critical rows during approval and production transactions to prevent race conditions.
- Batch stock operations where possible to reduce database round trips.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their causes:

| Issue | Likely Cause | Resolution |
|---|---|---|
| Cannot approve a material request | User role is not admin or warehouse | Ensure the actor has admin or warehouse role before approving. |
| Approval fails because target warehouse is missing | No valid warehouse selected | Select an active warehouse location as the target. |
| Approval fails because item lacks master mapping | Request line does not reference a master item | Map the free-text request line to a master item. |
| Consumption fails because request is not approved | Request approval state is not approved | Approve the request before recording consumption. |
| Consumption fails because remaining exceeds division balance | Incorrect remaining quantity input | Recalculate remaining based on previous division balance. |
| Consumption cannot be updated or deleted | Ledger already exists or item used in production/WIP | Use reversal or correction flows instead of direct modification. |
| Daily production fails routing validation | Input/output items do not match active routing stage | Provide correct routing stage or adjust routing configuration. |
| Daily production fails because variant output is not at final stage | Variant output recorded at intermediate stage | Move variant output to the final routing stage. |
| Legacy production posting is blocked | Environment flag disabled | Enable `PRODUKSI_HARIAN_POSTING=true` only if legacy posting is intentionally required. |

**Section sources**
- [permintaanBarang.ts:49-111](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L49-L111)
- [permintaanBarang.ts:348-362](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L348-L362)
- [pemakaianMaterial.ts:64-82](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L64-L82)
- [pemakaianMaterial.ts:442-502](file://backend/src/model/pemakaianMaterial/pemakaianMaterial.ts#L442-L502)
- [hasilProduksiHarian.ts:49-102](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L49-L102)
- [produksiHarian.ts:36-43](file://backend/src/model/produksiHarian/produksiHarian.ts#L36-L43)
- [produksiHarian.ts:472-481](file://backend/src/model/produksiHarian/produksiHarian.ts#L472-L481)

## Conclusion
The supporting models provide a robust foundation for division-based production management:

- `Divisi` and `Karyawan` establish organizational structure.
- `PermintaanBarang` formalizes material demand and approval, integrating stock movement.
- `PemakaianMaterial` tracks division-level consumption and maintains accurate inventory ledgers.
- `HasilProduksiHarian` is the canonical production reporting model, enforcing routing, WIP integrity, and finished goods generation.
- `ProduksiHarian` remains available for legacy scenarios but is disabled by default.

Together, these models enable controlled workflows for material requests, division stock impacts, and reliable daily production reporting.

[No sources needed since this section summarizes without analyzing specific files]