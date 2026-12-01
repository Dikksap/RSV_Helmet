# BOM Creation & Editing

<cite>
**Referenced Files in This Document**
- [bom.ts](file://backend/src/controller/bom/bom.ts)
- [routes/bom.ts](file://backend/src/routes/bom.ts)
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [bom.ts](file://frontend/src/api/bom.ts)
- [BomBuilder.tsx](file://frontend/src/components/admin/BOM/BomBuilder.tsx)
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
This document explains the end-to-end workflow for creating and editing Bill of Materials (BOMs). It covers:
- Backend input contracts: `CreateBomInput`, `UpdateBomInput`, and `BomItemDraft`.
- Frontend API interfaces and request/response shapes.
- The frontend `BomBuilder` component’s real-time validation, tree manipulation, blueprint management, and save flow.
- Step-by-step examples for creating new BOMs, updating existing ones, and handling version conflicts.
- Error handling for duplicate versions, code conflicts, missing references, and cyclic subassembly relationships.
- Transaction-based data consistency during BOM operations.

## Project Structure
The BOM feature spans backend controllers, model logic, routes, frontend API helpers, and a rich frontend builder UI.

```mermaid
graph TB
FE_Builder["Frontend BomBuilder<br/>Tree editor, validation, blueprint UI"]
FE_API["Frontend API helper<br/>/bom endpoints"]
BE_Route["Backend route<br/>/api/bom"]
BE_Controller["Controller<br/>create/update/delete/list"]
BE_Model["Model<br/>CreateBomInput / UpdateBomInput / BomItemDraft"]
DB["Database<br/>Prisma schema"]
FE_Builder --> FE_API
FE_API --> BE_Route
BE_Route --> BE_Controller
BE_Controller --> BE_Model
BE_Model --> DB
```

**Diagram sources**
- [BomBuilder.tsx:1-10](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L10)
- [bom.ts:102-124](file://frontend/src/api/bom.ts#L102-L124)
- [routes/bom.ts:14-18](file://backend/src/routes/bom.ts#L14-L18)
- [bom.ts:150-276](file://backend/src/controller/bom/bom.ts#L150-L276)
- [bom.ts:22-44](file://backend/src/model/bom/bom.ts#L22-L44)

**Section sources**
- [routes/bom.ts:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom.ts:150-276](file://backend/src/controller/bom/bom.ts#L150-L276)
- [bom.ts:22-44](file://backend/src/model/bom/bom.ts#L22-L44)
- [bom.ts:102-124](file://frontend/src/api/bom.ts#L102-L124)
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)

## Core Components
This section documents the core data structures used across the system.

### CreateBomInput
Used when creating a new BOM. All fields are validated by the controller before calling the model.

| Field | Type | Required | Validation & Behavior |
|---|---|---:|---|
| `kode` | `string \| null` | Optional | Must be a non-empty string if provided; trimmed before saving. |
| `nama` | `string` | Yes | Non-empty after trimming. Used as display name. |
| `version` | `string` | Yes | Non-empty after trimming. Combined with output to enforce uniqueness. |
| `isActive` | `boolean` | Optional | Defaults to active on creation when omitted. |
| `berlakuMulai` | `Date \| null` | Optional | Valid date string or null. |
| `berlakuSelesai` | `Date \| null` | Optional | Valid date string or null. |
| `productVariantId` | `number \| null` | Exactly one of this or `subassemblyId` | Positive integer when present. |
| `subassemblyId` | `number \| null` | Exactly one of this or `productVariantId` | Positive integer when present. |
| `items` | `BomItemDraft[]` | Yes | Non-empty array; each item is recursively validated. |

Key constraints:
- Exactly one output must be set: either `productVariantId` or `subassemblyId`.
- Duplicate `(output, version)` combinations are handled by the model: it updates an existing matching BOM instead of failing.
- If a unique `kode` conflicts but no matching version exists, the model may retry without `kode` to avoid code collisions.

**Section sources**
- [bom.ts:22-32](file://backend/src/model/bom/bom.ts#L22-L32)
- [bom.ts:150-198](file://backend/src/controller/bom/bom.ts#L150-L198)
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)

### UpdateBomInput
Used for partial updates. Only provided fields are applied.

| Field | Type | Required | Validation & Behavior |
|---|---|---:|---|
| `kode` | `string \| null` | Optional | Non-empty string, max 50 characters. |
| `nama` | `string` | Optional | Non-empty string. |
| `version` | `string` | Optional | Non-empty string. Changing version on referenced BOMs triggers locking behavior. |
| `isActive` | `boolean` | Optional | Boolean flag. |
| `berlakuMulai` | `Date \| null` | Optional | Valid date string or null. |
| `berlakuSelesai` | `Date \| null` | Optional | Valid date string or null. |
| `productVariantId` | `number \| null` | Optional | Positive integer when provided; must result in exactly one output. |
| `subassemblyId` | `number \| null` | Optional | Positive integer when provided; must result in exactly one output. |
| `items` | `BomItemDraft[]` | Optional | Non-empty array when provided; replaces all root items. |

Important update rules:
- At least one field or `items` must change.
- Output selection remains invariant unless explicitly changed; final state must still have exactly one output.
- Updating items or version on a BOM already referenced by production transactions throws a lock error; create a new version instead.

**Section sources**
- [bom.ts:34-44](file://backend/src/model/bom/bom.ts#L34-L44)
- [bom.ts:200-276](file://backend/src/controller/bom/bom.ts#L200-L276)
- [bom.ts:262-310](file://backend/src/model/bom/bom.ts#L262-L310)

### BomItemDraft
Defines a single BOM line and optional nested children.

| Field | Type | Required | Validation & Behavior |
|---|---|---:|---|
| `urutan` | `number \| null` | Optional | Positive integer when provided; controls sort order within siblings. |
| `itemId` | `number \| null` | Exactly one of `itemId` or `subassemblyId` | Positive integer when present. |
| `subassemblyId` | `number \| null` | Exactly one of `itemId` or `subassemblyId` | Positive integer when present. |
| `quantity` | `number` | Yes | Must be finite and greater than zero. |
| `unit` | `string \| null` | Optional | Non-empty string when provided; trimmed. |
| `scrapPercent` | `number \| null` | Optional | Percentage from 0 to 100 when provided. |
| `children` | `BomItemDraft[]` | Optional | Recursive structure for nested subassemblies. |

Validation highlights:
- Each item must reference exactly one source: a master item or a subassembly.
- Child arrays are recursively validated.
- Scrap percentage must be between 0 and 100.
- Cyclic subassembly usage is rejected at the model layer.

**Section sources**
- [bom.ts:12-20](file://backend/src/model/bom/bom.ts#L12-L20)
- [bom.ts:46-101](file://backend/src/controller/bom/bom.ts#L46-L101)
- [bom.ts:183-190](file://backend/src/model/bom/bom.ts#L183-L190)

## Architecture Overview
The BOM workflow follows a layered architecture:

```mermaid
sequenceDiagram
participant User as "User"
participant Builder as "BomBuilder"
participant Api as "Frontend API"
participant Route as "Express Route"
participant Controller as "BOM Controller"
participant Model as "BOM Model"
participant DB as "Database"
User->>Builder : Fill BOM form and click Save
Builder->>Api : POST /bom or PUT /bom/ : id
Api->>Route : HTTP request with auth headers
Route->>Controller : authorize + requirePermission("BOM_KELOLA")
Controller->>Controller : Parse and validate inputs
Controller->>Model : createBom() or updateBom()
Model->>DB : $transaction(...)
DB-->>Model : Persisted BOM + items
Model-->>Controller : Nested BOM with items
Controller-->>Api : JSON response
Api-->>Builder : Success or error message
```

**Diagram sources**
- [routes/bom.ts:14-18](file://backend/src/routes/bom.ts#L14-L18)
- [bom.ts:150-276](file://backend/src/controller/bom/bom.ts#L150-L276)
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)
- [bom.ts:102-124](file://frontend/src/api/bom.ts#L102-L124)
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)

## Detailed Component Analysis

### Backend Input Parsing and Validation
The controller parses and validates every incoming field before delegating to the model.

- Top-level fields:
  - `nama` and `version` are required strings.
  - `kode` is optional but must be non-empty when provided.
  - `isActive` must be boolean.
  - Dates are parsed and validated.
  - Exactly one output must be set: `productVariantId` or `subassemblyId`.
- Items array:
  - Must be non-empty.
  - Each item is validated recursively:
    - `quantity` must be positive.
    - Exactly one of `itemId` or `subassemblyId`.
    - `unit` must be non-empty when provided.
    - `scrapPercent` must be between 0 and 100.
    - `children` must be an array and recursively validated.

```mermaid
flowchart TD
Start(["Request Body"]) --> ValidateTop["Validate top-level fields<br/>nama, version, kode, isActive, dates"]
ValidateTop --> ValidateOutput{"Exactly one output?"}
ValidateOutput --> |No| ErrOutput["Return 400: output conflict"]
ValidateOutput --> |Yes| ValidateItems["Validate items array"]
ValidateItems --> ItemLoop{"For each item"}
ItemLoop --> ValidateQty["quantity > 0"]
ValidateQty --> ValidateSource{"Exactly one of itemId/subassemblyId"}
ValidateSource --> ValidateUnit["unit empty allowed"]
ValidateUnit --> ValidateScrap["scrapPercent 0..100"]
ValidateScrap --> HasChildren{"Has children?"}
HasChildren --> |Yes| Recurse["Recursively parse children"]
HasChildren --> |No| NextItem["Next item"]
Recurse --> NextItem
NextItem --> Done["Call model.createBom/updateBom"]
ErrOutput --> End(["Response"])
Done --> End
```

**Diagram sources**
- [bom.ts:150-198](file://backend/src/controller/bom/bom.ts#L150-L198)
- [bom.ts:46-101](file://backend/src/controller/bom/bom.ts#L46-L101)

**Section sources**
- [bom.ts:150-198](file://backend/src/controller/bom/bom.ts#L150-L198)
- [bom.ts:46-101](file://backend/src/controller/bom/bom.ts#L46-L101)

### Model Layer: Transactions, Versioning, and Cycle Detection
The model enforces business rules and ensures atomicity.

Key responsibilities:
- **Version deduplication**: When creating a BOM, if a matching `(output, version)` already exists, the model updates that existing BOM instead of creating a duplicate.
- **Code conflict fallback**: If a unique `kode` collides but no matching version exists, the model retries creation without `kode`.
- **Cycle detection**: Subassembly chains cannot reference the same output indirectly or directly.
- **Transaction safety**: Both create and update use Prisma transactions to ensure BOM header and items are persisted atomically.
- **Locking for referenced BOMs**: If a BOM is referenced by daily production results, changing its items or version throws a lock error; users must create a new version.

```mermaid
flowchart TD
Start(["Model Operation"]) --> CheckCycle["Check subassembly cycle"]
CheckCycle --> |Cycle detected| ThrowCycle["Throw BOM_SIKLIKUS"]
CheckCycle --> BeginTx["Begin transaction"]
BeginTx --> PersistHeader["Persist BOM header"]
PersistHeader --> PersistItems["Persist items tree"]
PersistItems --> QueryResult["Query full BOM with items"]
QueryResult --> ReturnResult["Return nested BOM"]
ThrowCycle --> End(["Error Response"])
ReturnResult --> End
```

**Diagram sources**
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)
- [bom.ts:262-310](file://backend/src/model/bom/bom.ts#L262-L310)
- [bom.ts:139-163](file://backend/src/model/bom/bom.ts#L139-L163)
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)

**Section sources**
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)
- [bom.ts:262-310](file://backend/src/model/bom/bom.ts#L262-L310)
- [bom.ts:139-163](file://backend/src/model/bom/bom.ts#L139-L163)
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)

### Frontend API Contract
The frontend API defines request/response types and HTTP wrappers.

- Request payloads:
  - `createBom`: includes `nama`, `version`, `isActive`, optional `kode`, dates, exactly one output, and `items`.
  - `updateBom`: allows partial updates of the same fields.
- Response shape:
  - Returns a `Bom` object with nested `items`, including related product variant or subassembly metadata.

```mermaid
classDiagram
class Bom {
+number id
+string nama
+string version
+boolean isActive
+string kode
+date berlakuMulai
+date berlakuSelesai
+number productVariantId
+number subassemblyId
+BomItem[] items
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
+BomItem[] children
}
class BomItemInput {
+number urutan
+number itemId
+number subassemblyId
+number quantity
+string unit
+number scrapPercent
+BomItemInput[] children
}
Bom "1" o-- "*" BomItem : "has"
BomItem "1" o-- "*" BomItem : "children"
```

**Diagram sources**
- [bom.ts:18-32](file://frontend/src/api/bom.ts#L18-L32)
- [bom.ts:43-58](file://frontend/src/api/bom.ts#L43-L58)
- [bom.ts:68-76](file://frontend/src/api/bom.ts#L68-L76)

**Section sources**
- [bom.ts:18-32](file://frontend/src/api/bom.ts#L18-L32)
- [bom.ts:43-58](file://frontend/src/api/bom.ts#L43-L58)
- [bom.ts:68-76](file://frontend/src/api/bom.ts#L68-L76)
- [bom.ts:102-124](file://frontend/src/api/bom.ts#L102-L124)

### Frontend BomBuilder: Real-Time Validation and Tree Manipulation
The `BomBuilder` component provides a visual tree editor for BOMs.

Core capabilities:
- **Real-time validation**:
  - Requires a non-empty version.
  - Requires selecting a product variant or subassembly output.
  - Ensures every leaf node has a master item; subassembly nodes must have a valid code.
  - Validates quantities and prevents invalid nesting.
- **Tree manipulation**:
  - Drag-and-drop reordering and nesting.
  - Inserting components from master items.
  - Replacing a component while preserving its children.
  - Expanding/collapsing levels and viewing flat summaries.
- **Blueprint management**:
  - Local blueprints saved in browser storage.
  - Database blueprints loaded from saved BOMs.
  - Bulk insert, copy, and delete operations.
- **Save flow**:
  - Builds `BomItemInput` from the tree.
  - Creates or updates subassemblies as needed.
  - Detects existing matching BOM by version and output, then calls update or create accordingly.
  - Refreshes local lists and shows user-friendly notices.

```mermaid
sequenceDiagram
participant User as "User"
participant Builder as "BomBuilder"
participant SubAPI as "Subassembly API"
participant BOMAPI as "BOM API"
User->>Builder : Click Save
Builder->>Builder : Validate version, output, nodes
Builder->>SubAPI : Ensure subassemblies exist
SubAPI-->>Builder : Subassembly list
Builder->>Builder : Build BomItemInput[]
Builder->>BOMAPI : Find matching BOM by version + output
alt Matching BOM found
Builder->>BOMAPI : updateBom(id, body)
else No match
Builder->>BOMAPI : createBom(body)
end
BOMAPI-->>Builder : Success
Builder->>Builder : Refresh saved BOMs and subassemblies
```

**Diagram sources**
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [bom.ts:102-124](file://frontend/src/api/bom.ts#L102-L124)

**Section sources**
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [BomBuilder.tsx:240-273](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L240-L273)
- [BomBuilder.tsx:348-379](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L348-L379)

## Dependency Analysis
The following diagram maps runtime dependencies among key files.

```mermaid
graph LR
A["BomBuilder.tsx"] --> B["frontend/src/api/bom.ts"]
A --> C["frontend/src/api/subassembly.ts"]
A --> D["frontend/src/api/products.ts"]
B --> E["backend/src/routes/bom.ts"]
E --> F["backend/src/controller/bom/bom.ts"]
F --> G["backend/src/model/bom/bom.ts"]
G --> H["Database via Prisma"]
```

**Diagram sources**
- [BomBuilder.tsx:1-9](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L9)
- [bom.ts:102-124](file://frontend/src/api/bom.ts#L102-L124)
- [routes/bom.ts:14-18](file://backend/src/routes/bom.ts#L14-L18)
- [bom.ts:150-276](file://backend/src/controller/bom/bom.ts#L150-L276)
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)

**Section sources**
- [BomBuilder.tsx:1-9](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L9)
- [bom.ts:102-124](file://frontend/src/api/bom.ts#L102-L124)
- [routes/bom.ts:14-18](file://backend/src/routes/bom.ts#L14-L18)
- [bom.ts:150-276](file://backend/src/controller/bom/bom.ts#L150-L276)
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)

## Performance Considerations
- **Batch loading**: The frontend loads items, products, and subassemblies concurrently to reduce initial load time.
- **Local draft persistence**: Draft state is saved to browser storage to prevent loss during navigation or refresh.
- **Tree flattening and nesting**: Backend nests database rows into hierarchical trees efficiently using maps and recursion.
- **Transaction scope**: Only necessary records are included in transactions to minimize lock duration.
- **Avoid redundant queries**: The frontend caches subassembly and BOM lists around save operations to avoid repeated network calls.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Common Errors and Resolutions
| Symptom | Likely Cause | Resolution |
|---|---|---|
| `Kombinasi output dan version BOM sudah dipakai` | Duplicate `(output, version)` combination | The backend updates the existing BOM automatically; verify the returned updated record. |
| `Output atau komponen BOM tidak ditemukan` | Invalid `itemId`, `subassemblyId`, or foreign key constraint | Ensure selected items and subassemblies exist and are active. |
| `BOM membentuk hubungan komponen yang siklikus` | Subassembly chain references itself indirectly | Remove or break the circular dependency in the tree. |
| `BOM sudah dipakai transaksi produksi sehingga tidak boleh diubah` | Attempting to change items/version on a referenced BOM | Create a new version instead of editing the locked BOM. |
| `Field 'quantity' wajib angka lebih dari 0` | Invalid quantity in items | Enter a positive number for each item. |
| `Field 'scrapPercent' harus angka 0 sampai 100` | Invalid scrap percentage | Set scrap percent between 0 and 100. |
| `Output BOM harus tepat satu: productVariantId atau subassemblyId` | Missing or duplicated output selection | Select exactly one output type. |

**Section sources**
- [bom.ts:191-197](file://backend/src/controller/bom/bom.ts#L191-L197)
- [bom.ts:267-275](file://backend/src/controller/bom/bom.ts#L267-L275)
- [bom.ts:234-259](file://backend/src/model/bom/bom.ts#L234-L259)
- [bom.ts:280-285](file://backend/src/model/bom/bom.ts#L280-L285)

### Handling Version Conflicts
When saving a BOM:
1. The frontend searches for an existing BOM with the same version and output.
2. If found, it calls `updateBom`; otherwise, it calls `createBom`.
3. If the backend detects a unique `kode` collision without a matching version, it retries creation without `kode`.
4. If a matching version exists, the backend returns the updated BOM rather than throwing a conflict.

```mermaid
flowchart TD
Start(["Save BOM"]) --> Search["Find existing BOM by version + output"]
Search --> Found{"Found?"}
Found --> |Yes| Update["updateBom(existingId, body)"]
Found --> |No| Create["createBom(body)"]
Create --> CodeConflict{"Unique kode conflict?"}
CodeConflict --> |Yes| RetryNoKode["Retry without kode"]
CodeConflict --> |No| Success["Success"]
Update --> Success
RetryNoKode --> Success
```

**Diagram sources**
- [BomBuilder.tsx:503-524](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L503-L524)
- [bom.ts:234-259](file://backend/src/model/bom/bom.ts#L234-L259)

**Section sources**
- [BomBuilder.tsx:503-524](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L503-L524)
- [bom.ts:234-259](file://backend/src/model/bom/bom.ts#L234-L259)

### Transaction-Based Consistency
Both create and update operations use database transactions:
- Create:
  - Inserts the BOM header.
  - Persists all items recursively.
  - Returns the fully nested BOM.
- Update:
  - Updates header fields selectively.
  - Replaces root items if provided.
  - Ensures changes are atomic.

If any step fails, the entire operation rolls back, preventing partial BOM states.

**Section sources**
- [bom.ts:213-233](file://backend/src/model/bom/bom.ts#L213-L233)
- [bom.ts:287-309](file://backend/src/model/bom/bom.ts#L287-L309)

## Conclusion
The BOM creation and editing workflow combines strict backend validation, transactional persistence, and a powerful frontend tree editor. Users can:
- Define materials, quantities, units, scrap percentages, and nested subassemblies.
- Manage local and database blueprints.
- Handle version conflicts gracefully through automatic update semantics.
- Avoid data inconsistencies thanks to transactional writes and cycle detection.
- Work safely with locked BOMs by creating new versions when necessary.

[No sources needed since this section summarizes without analyzing specific files]