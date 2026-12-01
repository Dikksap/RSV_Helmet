# Subassembly Management

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [bom.controller.ts](file://backend/src/controller/bom/bom.ts)
- [subassembly.model.ts](file://backend/src/model/subassembly/subassembly.ts)
- [subassembly.controller.ts](file://backend/src/controller/subassembly/subassembly.ts)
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
This document explains how subassemblies are managed within the BOM system and how they enable modular, reusable product structures. A subassembly is a named, versioned BOM output that can be referenced by other BOMs through the `subassemblyId` field. The system enforces a cycle detection rule so that a subassembly cannot reference itself directly or indirectly. This ensures stable, acyclic BOM hierarchies suitable for production planning, material requirements, and traceability.

## Project Structure
The subassembly feature spans database schema definitions, model logic, and API controllers:

- Database schema defines `Subassembly`, `Bom`, and `BomItem` relationships.
- Model layer implements validation, tree building, and cycle detection.
- Controller layer handles request parsing, input validation, and HTTP responses.

```mermaid
graph TB
Client["Client Application"] --> BOMController["BOM Controller"]
Client --> SubassemblyController["Subassembly Controller"]
BOMController --> BOMModel["BOM Model"]
SubassemblyController --> SubassemblyModel["Subassembly Model"]
BOMModel --> Prisma["Prisma Client"]
SubassemblyModel --> Prisma
Prisma --> DB["Database"]
```

**Diagram sources**
- [bom.controller.ts:103-197](file://backend/src/controller/bom/bom.ts#L103-L197)
- [bom.controller.ts:200-275](file://backend/src/controller/bom/bom.ts#L200-L275)
- [subassembly.controller.ts:48-95](file://backend/src/controller/subassembly/subassembly.ts#L48-L95)
- [subassembly.controller.ts:98-156](file://backend/src/controller/subassembly/subassembly.ts#L98-L156)
- [bom.ts:192-314](file://backend/src/model/bom/bom.ts#L192-L314)
- [subassembly.model.ts:50-85](file://backend/src/model/subassembly/subassembly.ts#L50-L85)

**Section sources**
- [bom.controller.ts:1-289](file://backend/src/controller/bom/bom.ts#L1-L289)
- [subassembly.controller.ts:1-167](file://backend/src/controller/subassembly/subassembly.ts#L1-L167)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [subassembly.model.ts:1-87](file://backend/src/model/subassembly/subassembly.ts#L1-L87)

## Core Components
- **Subassembly**: A reusable BOM output identified by `id`, `kode`, `nama`, optional `itemId`, and optional `productVariantId`. It represents a logical assembly that can be reused across multiple products.
- **BOM**: Represents either a finished product or a subassembly. The output type is determined by exactly one of `productVariantId` (finished product) or `subassemblyId` (reusable subassembly).
- **BomItem**: A component inside a BOM. Each item references either an `itemId` (raw material or part) or a `subassemblyId` (nested reusable assembly). Items form a hierarchical tree via `parentBomItemId` and `level`.

Key data relationships:
- `Bom.subassemblyId` links a BOM to its owning `Subassembly`.
- `BomItem.subassemblyId` links a BOM component to a reusable subassembly.
- `Subassembly.id` is referenced by both `Bom.subassemblyId` and `BomItem.subassemblyId`.

```mermaid
erDiagram
SUBASSEMBLY {
int id PK
string kode UK
string nama
int itemId
int productVariantId
}
BOM {
int id PK
string kode
string nama
string version
boolean isActive
int productVariantId
int subassemblyId FK
}
BOM_ITEM {
int id PK
int bomId FK
int parentBomItemId
int level
int itemId
int subassemblyId FK
decimal quantity
string unit
decimal scrapPercent
}
ITEM {
int id PK
string kode
string nama
string unit
}
PRODUCT_VARIANT {
int id PK
string kodeVariant
}
SUBASSEMBLY ||--o{ BOM : "output"
BOM ||--o{ BOM_ITEM : "contains"
ITEM ||--o{ BOM_ITEM : "component"
PRODUCT_VARIANT ||--o{ BOM : "product output"
SUBASSEMBLY ||--o{ BOM_ITEM : "component"
```

**Diagram sources**
- [schema.prisma:970-1020](file://backend/prisma/schema.prisma#L970-L1020)

**Section sources**
- [schema.prisma:970-1020](file://backend/prisma/schema.prisma#L970-L1020)
- [bom.ts:12-44](file://backend/src/model/bom/bom.ts#L12-L44)
- [bom.ts:72-104](file://backend/src/model/bom/bom.ts#L72-L104)

## Architecture Overview
The subassembly workflow integrates controller validation with model-level business rules:

1. Clients create or update BOMs with items that may reference subassemblies.
2. Controllers parse and validate inputs, ensuring each BOM item has exactly one of `itemId` or `subassemblyId`.
3. Models flatten the item tree and run cycle detection before persisting changes.
4. If no cycle exists, the BOM and its items are persisted; otherwise, a cycle error is returned.

```mermaid
sequenceDiagram
participant Client as "Client"
participant BOMCtrl as "BOM Controller"
participant BOMModel as "BOM Model"
participant DB as "Database"
Client->>BOMCtrl : POST /api/bom
BOMCtrl->>BOMCtrl : Parse and validate payload
BOMCtrl->>BOMModel : createBom(data)
BOMModel->>BOMModel : assertNoSubassemblyCycle()
BOMModel->>DB : Persist BOM and items
DB-->>BOMModel : Success
BOMModel-->>BOMCtrl : Created BOM with nested items
BOMCtrl-->>Client : 201 Created
```

**Diagram sources**
- [bom.controller.ts:150-197](file://backend/src/controller/bom/bom.ts#L150-L197)
- [bom.ts:213-233](file://backend/src/model/bom/bom.ts#L213-L233)

**Section sources**
- [bom.controller.ts:150-197](file://backend/src/controller/bom/bom.ts#L150-L197)
- [bom.ts:213-233](file://backend/src/model/bom/bom.ts#L213-L233)

## Detailed Component Analysis

### Subassembly Definition and Lifecycle
Subassemblies are first-class entities that can be created, updated, listed, and deleted. They can optionally link to a master `Item` and/or a `ProductVariant`. Listing subassemblies also synchronizes entries from active items whose codes or types indicate subassembly usage.

Key responsibilities:
- Synchronize subassemblies from master items.
- Provide CRUD operations for subassemblies.
- Return counts of usage in BOM outputs and BOM components.

```mermaid
flowchart TD
Start(["Subassembly Request"]) --> Validate["Validate Input"]
Validate --> Exists{"Existing Code?"}
Exists --> |Yes| Conflict["Return Conflict"]
Exists --> |No| Create["Create Subassembly"]
Create --> Response["Return Created Subassembly"]
```

**Diagram sources**
- [subassembly.controller.ts:85-95](file://backend/src/controller/subassembly/subassembly.ts#L85-L95)
- [subassembly.model.ts:67-75](file://backend/src/model/subassembly/subassembly.ts#L67-L75)

**Section sources**
- [subassembly.controller.ts:48-95](file://backend/src/controller/subassembly/subassembly.ts#L48-L95)
- [subassembly.model.ts:17-48](file://backend/src/model/subassembly/subassembly.ts#L17-L48)
- [subassembly.model.ts:50-85](file://backend/src/model/subassembly/subassembly.ts#L50-L85)

### BOM Item Tree and Reusability
A BOM item can reference either:
- An `itemId`: a raw material or component.
- A `subassemblyId`: a reusable subassembly.

The controller enforces mutual exclusivity: each BOM item must have exactly one of these fields. The model flattens the nested item structure to support cycle checks and persistence.

```mermaid
classDiagram
class BomItemDraft {
+number urutan
+number itemId
+number subassemblyId
+number quantity
+string unit
+number scrapPercent
+BomItemDraft[] children
}
class BomWithItems {
+items BomItemNode[]
}
class BomItemNode {
+number id
+number bomId
+number parentBomItemId
+number level
+BomItemNode[] children
}
BomWithItems --> BomItemNode : "contains"
BomItemNode --> BomItemNode : "children"
```

**Diagram sources**
- [bom.ts:12-20](file://backend/src/model/bom/bom.ts#L12-L20)
- [bom.ts:96-104](file://backend/src/model/bom/bom.ts#L96-L104)

**Section sources**
- [bom.controller.ts:46-101](file://backend/src/controller/bom/bom.ts#L46-L101)
- [bom.ts:106-137](file://backend/src/model/bom/bom.ts#L106-L137)

### Cycle Detection Algorithm
The system prevents circular dependencies where a subassembly references itself directly or indirectly. Two core functions implement this:

- `assertNoSubassemblyCycle(OutputSubassemblyId, items)`: Ensures none of the BOM’s components lead back to the same output subassembly.
- `componentReachesOutput(sourceId, outputId, visited)`: Recursively traverses all BOMs that use `sourceId` as a subassembly and checks whether any path reaches `outputId`.

Algorithm behavior:
- If a component’s `subassemblyId` equals the target output subassembly, a cycle is detected.
- Otherwise, the function recursively explores deeper levels using a `visited` set to avoid infinite loops.
- If any reachable subassembly leads back to the original output, the algorithm throws a cycle error.

```mermaid
flowchart TD
Start(["Assert No Cycle"]) --> CheckTarget["Check Output Subassembly Id"]
CheckTarget --> HasTarget{"Has Target?"}
HasTarget --> |No| EndValid["Valid: No Cycle"]
HasTarget --> |Yes| IterateItems["Iterate BOM Items"]
IterateItems --> ForEachItem["For Each Item"]
ForEachItem --> SkipNull{"Item Has SubassemblyId?"}
SkipNull --> |No| NextItem["Next Item"]
SkipNull --> |Yes| DirectMatch{"Direct Match With Target?"}
DirectMatch --> |Yes| ThrowCycle["Throw Cycle Error"]
DirectMatch --> |No| ReachCheck["componentReachesOutput(subassemblyId, target)"]
ReachCheck --> ReachResult{"Reaches Target?"}
ReachResult --> |Yes| ThrowCycle
ReachResult --> |No| NextItem
NextItem --> MoreItems{"More Items?"}
MoreItems --> |Yes| ForEachItem
MoreItems --> |No| EndValid
```

**Diagram sources**
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)

**Section sources**
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)

### Valid and Invalid Subassembly Hierarchies
Valid examples:
- Product A uses Subassembly X.
- Subassembly X uses Subassembly Y.
- Subassembly Y uses raw materials only.

Invalid examples:
- Subassembly X references itself directly.
- Subassembly X references Subassembly Y, which references Subassembly Z, which references Subassembly X.

These invalid cases trigger `BomSiklikusError`, returning a cycle-related HTTP error.

**Section sources**
- [bom.ts:54-60](file://backend/src/model/bom/bom.ts#L54-L60)
- [bom.controller.ts:191-196](file://backend/src/controller/bom/bom.ts#L191-L196)
- [bom.controller.ts:267-274](file://backend/src/controller/bom/bom.ts#L267-L274)

## Dependency Analysis
Subassembly management depends on several layers:

- Controllers depend on models for business logic.
- Models depend on Prisma for database access.
- BOM creation/update depends on subassembly existence and acyclic relationships.
- Subassembly listing depends on synchronization with master items.

```mermaid
graph LR
BOMCtrl["BOM Controller"] --> BOMModel["BOM Model"]
SubassemblyCtrl["Subassembly Controller"] --> SubassemblyModel["Subassembly Model"]
BOMModel --> Prisma["Prisma Client"]
SubassemblyModel --> Prisma
Prisma --> Schema["Schema Definitions"]
```

**Diagram sources**
- [bom.controller.ts:1-11](file://backend/src/controller/bom/bom.ts#L1-L11)
- [subassembly.controller.ts:1-2](file://backend/src/controller/subassembly/subassembly.ts#L1-L2)
- [bom.ts:1-2](file://backend/src/model/bom/bom.ts#L1-L2)
- [subassembly.model.ts:1](file://backend/src/model/subassembly/subassembly.ts#L1)

**Section sources**
- [bom.controller.ts:1-11](file://backend/src/controller/bom/bom.ts#L1-L11)
- [subassembly.controller.ts:1-2](file://backend/src/controller/subassembly/subassembly.ts#L1-L2)
- [bom.ts:1-2](file://backend/src/model/bom/bom.ts#L1-L2)
- [subassembly.model.ts:1](file://backend/src/model/subassembly/subassembly.ts#L1)

## Performance Considerations
- Cycle detection performs recursive traversal over BOMs referencing a given subassembly. Deep or wide hierarchies can increase query and recursion costs.
- Flattening nested items before cycle checks avoids repeated tree reconstruction but still requires full traversal.
- Indexes on `subassemblyId` in `Bom` and `BomItem` improve lookup performance during cycle checks.
- Caching frequently accessed subassembly trees could reduce repeated queries, though it adds cache invalidation complexity.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- **Circular dependency error**: Occurs when a subassembly references itself directly or indirectly. Review the BOM hierarchy and remove or restructure cyclic references.
- **Missing output or component**: Occurs when `productVariantId`, `subassemblyId`, `itemId`, or `subassemblyId` in items refer to non-existent records. Ensure referenced entities exist before creating or updating BOMs.
- **Locked BOM**: Occurs when attempting to modify a BOM already used in daily production records. Create a new version instead of overwriting the existing one.
- **Duplicate code conflict**: Occurs when creating or updating subassemblies with duplicate codes. Choose a unique code or update the existing record.

**Section sources**
- [bom.ts:46-70](file://backend/src/model/bom/bom.ts#L46-L70)
- [bom.controller.ts:191-196](file://backend/src/controller/bom/bom.ts#L191-L196)
- [bom.controller.ts:267-274](file://backend/src/controller/bom/bom.ts#L267-L274)
- [subassembly.controller.ts:91-94](file://backend/src/controller/subassembly/subassembly.ts#L91-L94)
- [subassembly.controller.ts:138-142](file://backend/src/controller/subassembly/subassembly.ts#L138-L142)

## Conclusion
Subassemblies provide a powerful mechanism for modular BOM design and reuse across products. By linking BOM outputs to subassemblies through `subassemblyId` and enforcing strict cycle detection, the system maintains stable, hierarchical product structures. Controllers ensure robust input validation, while models enforce business rules such as acyclicity and tree integrity. Together, these components enable scalable, maintainable BOM management suitable for complex manufacturing environments.

[No sources needed since this section summarizes without analyzing specific files]