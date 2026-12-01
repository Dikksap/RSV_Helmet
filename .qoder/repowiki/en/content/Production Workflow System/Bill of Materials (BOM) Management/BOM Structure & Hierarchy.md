# BOM Structure & Hierarchy

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261027100000_add_bom_item_hierarchy/migration.sql](file://backend/prisma/migrations/20261027100000_add_bom_item_hierarchy/migration.sql)
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [bom controller](file://backend/src/controller/bom/bom.ts)
- [bom routes](file://backend/src/routes/bom.ts)
- [bom-model.test.ts](file://backend/tests/bom-model.test.ts)
- [bom-resolver.test.ts](file://backend/tests/bom-resolver.test.ts)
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
This document explains the Bill of Materials (BOM) structure and hierarchy system used by the backend. It covers:
- The hierarchical tree model with parent-child relationships and explicit level tracking.
- How BOM items can reference either physical items or subassemblies, enabling multi-level assemblies.
- The algorithm that converts flat database records into nested trees.
- Validation rules for level sequencing and invalid parent-child relationships.
- Concrete examples of complex BOM hierarchies.
- Performance characteristics and current caching behavior for large BOM trees.

## Project Structure
The BOM feature is implemented primarily in the backend:
- Database schema defines `Bom`, `BomItem`, `Subassembly`, and related models.
- Model logic handles tree construction, validation, creation, update, and cycle detection.
- Controller layer validates API input and maps errors to HTTP responses.
- Routes register authenticated endpoints under `/api/bom`.

```mermaid
graph TB
Client["Client Application"] --> Routes["BOM Routes<br/>GET /, GET /:id, POST, PUT, DELETE"]
Routes --> Controller["BOM Controller<br/>Input parsing, error mapping"]
Controller --> Model["BOM Model<br/>Tree building, validation, persistence"]
Model --> Prisma["Prisma Client"]
Prisma --> DB["MySQL Database"]
```

**Diagram sources**
- [bom routes:14-18](file://backend/src/routes/bom.ts#L14-L18)
- [bom controller:103-198](file://backend/src/controller/bom/bom.ts#L103-L198)
- [bom.ts:192-314](file://backend/src/model/bom/bom.ts#L192-L314)

**Section sources**
- [bom routes:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom controller:1-289](file://backend/src/controller/bom/bom.ts#L1-L289)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)

## Core Components
- **Bom**: Represents a versioned BOM output for either a product variant or a subassembly.
- **BomItem**: Represents a single line in a BOM, supporting both physical items and subassembly references, with explicit `level` and `parentBomItemId`.
- **Subassembly**: A reusable assembly that can be referenced by BOM items.
- **Model functions**: Tree nesting, flattening, item creation, cycle detection, listing, retrieval, creation, update, and deletion.

Key data fields:
- `BomItem.level`: Explicit depth starting at 1 for root components.
- `BomItem.parentBomItemId`: Self-referencing link to the parent component within the same BOM.
- `BomItem.itemId` or `BomItem.subassemblyId`: Exactly one must be set per item.

**Section sources**
- [schema.prisma:980-1019](file://backend/prisma/schema.prisma#L980-L1019)
- [bom.ts:96-137](file://backend/src/model/bom/bom.ts#L96-L137)

## Architecture Overview
The BOM architecture separates concerns across three layers:

```mermaid
classDiagram
class Bom {
+number id
+string kode
+string nama
+string version
+boolean isActive
+Date berlakuMulai
+Date berlakuSelesai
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
+Decimal quantity
+string unit
+Decimal scrapPercent
}
class Subassembly {
+number id
+string kode
+string nama
+number productVariantId
}
Bom "1" --> "many" BomItem : "has"
BomItem "many" --> "1" Bom : "belongs to"
BomItem "many" --> "1" BomItem : "parent via parentBomItemId"
BomItem "many" --> "1" Item : "references"
BomItem "many" --> "1" Subassembly : "references"
```

**Diagram sources**
- [schema.prisma:980-1019](file://backend/prisma/schema.prisma#L980-L1019)

**Section sources**
- [schema.prisma:980-1019](file://backend/prisma/schema.prisma#L980-L1019)

## Detailed Component Analysis

### Hierarchical Tree Model
The BOM stores components as a flat table but enforces a strict hierarchy through:
- `parentBomItemId`: Points to another `BomItem` in the same `Bom`.
- `level`: Must increase by exactly one from parent to child.
- Root nodes have `parentBomItemId = null` and `level = 1`.

Database constraints:
- Composite unique key `(bomId, id)` ensures stable identity within a BOM.
- Index on `(bomId, parentBomItemId)` supports efficient parent-to-child queries.
- Foreign key constraint links `parentBomItemId` to `(bomId, id)` with cascade delete/update.

```mermaid
flowchart TD
Start(["Load BomItem rows"]) --> BuildMap["Build map by id"]
BuildMap --> Iterate["Iterate each BomItem"]
Iterate --> IsRoot{"parentBomItemId is null?"}
IsRoot --> |Yes| CheckLevel["Validate level == 1"]
CheckLevel --> PushRoot["Push to roots array"]
IsRoot --> |No| FindParent["Find parent by parentBomItemId"]
FindParent --> ParentExists{"Parent exists and same bomId?"}
ParentExists --> |No| ErrorParent["Throw parent not found error"]
ParentExists --> |Yes| CheckChildLevel["Validate child.level == parent.level + 1"]
CheckChildLevel --> LevelValid{"Level valid?"}
LevelValid --> |No| ErrorLevel["Throw level mismatch error"]
LevelValid --> |Yes| AttachChild["Attach node to parent.children"]
AttachChild --> Next["Next node"]
PushRoot --> Next
ErrorParent --> End(["Error"])
ErrorLevel --> End
Next --> Iterate
```

**Diagram sources**
- [bom.ts:106-129](file://backend/src/model/bom/bom.ts#L106-L129)

**Section sources**
- [schema.prisma:994-1019](file://backend/prisma/schema.prisma#L994-L1019)
- [20261027100000_add_bom_item_hierarchy/migration.sql:1-13](file://backend/prisma/migrations/20261027100000_add_bom_item_hierarchy/migration.sql#L1-L13)
- [bom.ts:106-129](file://backend/src/model/bom/bom.ts#L106-L129)

### Physical Items vs Subassemblies
Each BOM item represents exactly one of:
- A physical item via `itemId`.
- A subassembly via `subassemblyId`.

Controller validation enforces this rule:
- If both are provided or neither is provided, an error is returned.
- Positive integer checks ensure referential integrity hints before persistence.

```mermaid
flowchart TD
ParseStart(["Parse BOM item"]) --> CheckQuantity["Validate quantity > 0"]
CheckQuantity --> CheckType{"Exactly one of itemId or subassemblyId?"}
CheckType --> |No| TypeError["Return error: must be exactly one"]
CheckType --> |Yes| ValidateIds["Validate positive integer ids"]
ValidateIds --> OptionalFields["Validate optional unit and scrapPercent"]
OptionalFields --> ChildrenCheck{"Has children array?"}
ChildrenCheck --> |Yes| RecurseChildren["Recursively parse children"]
ChildrenCheck --> |No| Done(["Return parsed item"])
RecurseChildren --> Done
```

**Diagram sources**
- [bom controller:46-101](file://backend/src/controller/bom/bom.ts#L46-L101)

**Section sources**
- [bom controller:46-101](file://backend/src/controller/bom/bom.ts#L46-L101)
- [schema.prisma:994-1019](file://backend/prisma/schema.prisma#L994-L1019)

### Nesting Algorithm
The nesting algorithm transforms flat `BomItem` records into a nested tree:
1. Map all items by id.
2. For each item:
   - If root (`parentBomItemId` is null), validate `level === 1` and add to roots.
   - Otherwise, find the parent in the same BOM and validate `child.level === parent.level + 1`.
   - Attach the node to `parent.children`.
3. Return the roots array.

Reading operations wrap results with `withItemTree`, which applies `nestBomItems` to the loaded items.

```mermaid
sequenceDiagram
participant API as "API Layer"
participant Model as "BOM Model"
participant DB as "Database"
API->>Model : listBoms(filter)
Model->>DB : SELECT Bom + BomItem (ordered by level, urutan, id)
DB-->>Model : Flat BomItem[]
Model->>Model : nestBomItems(items)
Model-->>API : Nested BomWithItems
```

**Diagram sources**
- [bom.ts:192-206](file://backend/src/model/bom/bom.ts#L192-L206)
- [bom.ts:106-133](file://backend/src/model/bom/bom.ts#L106-L133)

**Section sources**
- [bom.ts:106-137](file://backend/src/model/bom/bom.ts#L106-L137)

### Creation and Update Flow
Creation and update flows use transactions to ensure consistency:
- Create:
  - Assert no subassembly cycles.
  - Create `Bom`.
  - Recursively create `BomItem` nodes using `createBomItemTree`.
  - Return the created BOM with nested items.
- Update:
  - Resolve final output type (`productVariantId` or `subassemblyId`).
  - Assert no subassembly cycles.
  - Prevent updates if the BOM is already referenced by production daily results unless creating a new version.
  - Delete existing root items and recreate the tree when items change.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "BOM Controller"
participant Model as "BOM Model"
participant TX as "Transaction"
participant DB as "Database"
Client->>Controller : POST /api/bom
Controller->>Controller : Validate input
Controller->>Model : createBom(data)
Model->>Model : assertNoSubassemblyCycle()
Model->>TX : $transaction
TX->>DB : INSERT Bom
TX->>DB : INSERT BomItem recursively
TX->>DB : SELECT Bom with items
DB-->>TX : BomWithItems
TX-->>Model : BomWithItems
Model-->>Controller : BomWithItems
Controller-->>Client : 201 Created
```

**Diagram sources**
- [bom controller:150-198](file://backend/src/controller/bom/bom.ts#L150-L198)
- [bom.ts:213-233](file://backend/src/model/bom/bom.ts#L213-L233)

**Section sources**
- [bom.ts:139-163](file://backend/src/model/bom/bom.ts#L139-L163)
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)

### Cycle Detection
To prevent circular dependencies among subassemblies:
- `assertNoSubassemblyCycle` checks whether any component subassembly reaches back to the BOM’s output subassembly.
- `componentReachesOutput` performs recursive traversal across BOMs linked by subassembly references.
- Violations throw `BomSiklikusError`, mapped to client errors.

```mermaid
flowchart TD
Start(["Check cycle for OutputSubassemblyId"]) --> HasOutput{"OutputSubassemblyId exists?"}
HasOutput --> |No| Allow["Allow"]
HasOutput --> |Yes| ForEachItem["For each top-level item"]
ForEachItem --> IsSub{"item has subassemblyId?"}
IsSub --> |No| NextItem["Next item"]
IsSub --> |Yes| DirectCheck{"Directly equals OutputSubassemblyId?"}
DirectCheck --> |Yes| CycleFound["Throw cycle error"]
DirectCheck --> |No| ReachCheck["componentReachesOutput(subassemblyId, OutputSubassemblyId)"]
ReachCheck --> ReachResult{"Reachable?"}
ReachResult --> |Yes| CycleFound
ReachResult --> |No| NextItem
NextItem --> ForEachItem
Allow --> End(["OK"])
CycleFound --> End
```

**Diagram sources**
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)

**Section sources**
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)

### Validation Rules Summary
- Exactly one of `itemId` or `subassemblyId` per BOM item.
- `quantity` must be a positive number.
- `urutan` must be a positive integer when provided.
- `scrapPercent` must be between 0 and 100 when provided.
- `unit` must be non-empty string when provided.
- Root nodes must have `level === 1`.
- Child nodes must have `level === parent.level + 1`.
- Parent must exist in the same BOM.
- No subassembly cycles allowed.
- BOM cannot be updated if it is already referenced by production daily results; changes require a new version.

**Section sources**
- [bom controller:46-101](file://backend/src/controller/bom/bom.ts#L46-L101)
- [bom.ts:106-129](file://backend/src/model/bom/bom.ts#L106-L129)
- [bom.ts:262-285](file://backend/src/model/bom/bom.ts#L262-L285)

### Concrete Examples of Complex BOM Hierarchies
Example 1: Product with a subassembly containing multiple levels
- Top-level BOM for a product variant includes:
  - A physical item at level 1.
  - A subassembly at level 1.
- The subassembly BOM includes:
  - A physical item at level 1.
  - Another subassembly at level 2.
- The nested subassembly includes:
  - A physical item at level 1.

This produces a tree where:
- Root components are level 1.
- Subassembly children are deeper levels.
- Each physical item carries its own quantity and optional scrap percentage.

Example 2: Multi-level subassembly chain
- BOM A references subassembly B.
- BOM B references subassembly C.
- BOM C references only physical items.

Validation ensures:
- Levels increase correctly.
- No cycles such as BOM A referencing itself indirectly through subassemblies.

These patterns are validated by tests that assert correct persistence of levels and parent-child relationships.

**Section sources**
- [bom-model.test.ts:134-162](file://backend/tests/bom-model.test.ts#L134-L162)
- [bom-resolver.test.ts:76-132](file://backend/tests/bom-resolver.test.ts#L76-L132)

## Dependency Analysis
The BOM module depends on:
- Prisma client for database access.
- Transaction support for atomic creation and updates.
- Related models: `Item`, `Subassembly`, `ProductVariant`, `HasilProduksiHarian`.

```mermaid
graph LR
Routes["BOM Routes"] --> Controller["BOM Controller"]
Controller --> Model["BOM Model"]
Model --> Prisma["Prisma Client"]
Model --> Item["Item"]
Model --> Subassembly["Subassembly"]
Model --> HasilProduksiHarian["HasilProduksiHarian"]
```

**Diagram sources**
- [bom routes:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom controller:1-11](file://backend/src/controller/bom/bom.ts#L1-L11)
- [bom.ts:1-2](file://backend/src/model/bom/bom.ts#L1-L2)

**Section sources**
- [bom routes:1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom controller:1-11](file://backend/src/controller/bom/bom.ts#L1-L11)
- [bom.ts:1-2](file://backend/src/model/bom/bom.ts#L1-L2)

## Performance Considerations
Current implementation characteristics:
- Tree nesting runs in memory after loading flat `BomItem` rows.
- `nestBomItems` uses a map lookup by id, making attachment O(n).
- Flattening for cycle checks uses recursion over nested structures.
- Cycle detection traverses BOMs linked by subassembly references; complexity grows with the number of subassembly-linked BOMs.

Recommendations for large BOM trees:
- Cache nested BOM trees keyed by `bomId` or effective BOM identifiers.
- Invalidate cache on BOM updates or deletions.
- Consider paginated or lazy-loaded children for very deep trees.
- Precompute flattened material requirements for common scenarios.

Caching strategy:
- In-memory cache for active BOM trees during request lifetimes.
- Optional Redis-backed cache for shared instances behind multiple processes.
- TTL-based expiration for stale trees.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid parent-child relationship:
  - Symptom: Error indicating parent not found or level mismatch.
  - Cause: Incorrect `parentBomItemId` or wrong `level`.
  - Resolution: Ensure parent exists in the same BOM and child level equals parent level plus one.
- Subassembly cycle:
  - Symptom: Error indicating cyclic subassembly dependency.
  - Cause: Subassembly chain loops back to the output BOM.
  - Resolution: Remove or restructure the circular reference.
- Locked BOM update:
  - Symptom: Error indicating BOM is locked due to production usage.
  - Cause: BOM is referenced by `HasilProduksiHarian`.
  - Resolution: Create a new version instead of updating the existing one.
- Missing required field:
  - Symptom: Validation error for exactly one of `itemId` or `subassemblyId`.
  - Cause: Both or neither provided.
  - Resolution: Provide exactly one identifier per item.

**Section sources**
- [bom.ts:106-129](file://backend/src/model/bom/bom.ts#L106-L129)
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)
- [bom.ts:262-285](file://backend/src/model/bom/bom.ts#L262-L285)
- [bom controller:46-101](file://backend/src/controller/bom/bom.ts#L46-L101)

## Conclusion
The BOM hierarchy system provides a robust, validated, and versioned way to represent multi-level assemblies. It enforces strict level sequencing, prevents invalid parent-child relationships, and guards against subassembly cycles. The flat database design with explicit `level` and `parentBomItemId` enables efficient storage while allowing in-memory tree construction for presentation and processing. For large trees, caching and lazy loading strategies can improve performance without compromising correctness.