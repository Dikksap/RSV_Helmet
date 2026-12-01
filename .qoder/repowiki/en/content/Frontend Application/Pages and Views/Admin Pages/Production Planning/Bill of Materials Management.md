# Bill of Materials Management

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [bom.ts (model)](file://backend/src/model/bom/bom.ts)
- [resolver.ts](file://backend/src/model/bom/resolver.ts)
- [bom.ts (controller)](file://backend/src/controller/bom/bom.ts)
- [bom.ts (routes)](file://backend/src/routes/bom.ts)
- [bom.ts (frontend API)](file://frontend/src/api/bom.ts)
- [BOM.tsx (page)](file://frontend/src/pages/admin/BOM.tsx)
- [BomBuilder.tsx](file://frontend/src/components/admin/BOM/BomBuilder.tsx)
- [bomTree.ts](file://frontend/src/components/admin/BOM/bomTree.ts)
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
This document explains the Bill of Materials management system implemented in the project. It covers:
- Hierarchical BOM structure with parent-child relationships, component nesting, and version control.
- The frontend BomBuilder drag-and-drop interface, validation rules, and cost calculations.
- Backend BOM model operations including CRUD, recursive queries, and material rollup calculations.
- The resolver utilities for effective BOM selection by business date, tree explosion, dependency resolution, and circular reference detection.
- Practical examples for creating complex BOM structures, managing revisions, and calculating total costs.

The system supports two kinds of BOM outputs:
- Product variants: finished goods defined by a product variant.
- Subassemblies: semi-finished components that can themselves be composed from other items or subassemblies.

## Project Structure
The BOM feature spans database schema, backend model and controller, Express routes, and a React frontend page with a builder component and tree utilities.

```mermaid
graph TB
subgraph "Frontend"
Page["admin/BOM.tsx"]
Builder["components/admin/BOM/BomBuilder.tsx"]
Tree["components/admin/BOM/bomTree.ts"]
Api["api/bom.ts"]
end
subgraph "Backend"
Routes["src/routes/bom.ts"]
Controller["src/controller/bom/bom.ts"]
Model["src/model/bom/bom.ts"]
Resolver["src/model/bom/resolver.ts"]
Schema["prisma/schema.prisma"]
end
Page --> Builder
Builder --> Api
Builder --> Tree
Api --> Routes
Routes --> Controller
Controller --> Model
Model --> Resolver
Model --> Schema
Resolver --> Schema
```

**Diagram sources**
- [BOM.tsx:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)
- [BomBuilder.tsx:1-12](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L12)
- [bomTree.ts:1-19](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L19)
- [bom.ts (frontend API):1-12](file://frontend/src/api/bom.ts#L1-L12)
- [bom.ts (routes):1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom.ts (controller):1-12](file://backend/src/controller/bom/bom.ts#L1-L12)
- [bom.ts (model):1-10](file://backend/src/model/bom/bom.ts#L1-L10)
- [resolver.ts:1-11](file://backend/src/model/bom/resolver.ts#L1-L11)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)

**Section sources**
- [BOM.tsx:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)
- [bom.ts (routes):1-21](file://backend/src/routes/bom.ts#L1-L21)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)

## Core Components
- Database models: `Subassembly`, `Bom`, and `BomItem` define hierarchical BOMs with optional time validity and unique versioning per output.
- Model layer: `bom.ts` provides list/get/create/update/delete operations, nested item building, cycle prevention, and locking behavior when BOMs are used in production records.
- Resolver layer: `resolver.ts` selects effective BOM versions based on business date, explodes BOM trees into leaf material requirements, and detects cycles during explosion.
- Controller layer: `bom.ts` validates HTTP inputs, maps errors to user-friendly messages, and enforces permissions via routes.
- Frontend API: `api/bom.ts` defines request helpers and TypeScript interfaces for BOMs, items, and parameters.
- Frontend UI: `BomBuilder.tsx` implements a drag-and-drop tree editor, blueprint management, validation, cost aggregation, and persistence to the backend.
- Tree utilities: `bomTree.ts` provides node traversal, flattening, depth calculation, row counting, and unit cost computation.

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [bom.ts (model):1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)
- [bom.ts (controller):1-289](file://backend/src/controller/bom/bom.ts#L1-L289)
- [bom.ts (frontend API):1-125](file://frontend/src/api/bom.ts#L1-L125)
- [BomBuilder.tsx:1-120](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L120)
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)

## Architecture Overview
The BOM architecture separates concerns across layers:
- Routes enforce authentication and authorization.
- Controllers validate and transform requests.
- Models implement domain logic, including hierarchy creation and cycle checks.
- Resolvers provide reusable algorithms for effective BOM selection and explosion.
- Frontend exposes an interactive builder and persists changes through the API.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "BOM.tsx"
participant Builder as "BomBuilder.tsx"
participant Api as "api/bom.ts"
participant Routes as "routes/bom.ts"
participant Controller as "controller/bom/bom.ts"
participant Model as "model/bom/bom.ts"
participant Resolver as "model/bom/resolver.ts"
participant DB as "Database"
User->>Page : Open BOM page
Page->>Builder : Render BomBuilder
Builder->>Api : getBoms()
Api->>Routes : GET /bom
Routes->>Controller : listBomsHandler()
Controller->>Model : listBoms(filter)
Model->>DB : Query BOM + items
DB-->>Model : Rows
Model-->>Controller : Nested BOMs
Controller-->>Api : JSON
Api-->>Builder : BOM list
User->>Builder : Save draft BOM
Builder->>Api : createBom()/updateBom()
Api->>Routes : POST/PUT /bom
Routes->>Controller : createBomHandler()/updateBomHandler()
Controller->>Model : createBom()/updateBom()
Model->>Resolver : Cycle check (optional)
Model->>DB : Persist BOM + items
DB-->>Model : Success
Model-->>Controller : Saved BOM
Controller-->>Api : JSON
Api-->>Builder : Confirmation
```

**Diagram sources**
- [bom.ts (routes):11-18](file://backend/src/routes/bom.ts#L11-L18)
- [bom.ts (controller):103-198](file://backend/src/controller/bom/bom.ts#L103-L198)
- [bom.ts (model):192-260](file://backend/src/model/bom/bom.ts#L192-L260)
- [resolver.ts:95-109](file://backend/src/model/bom/resolver.ts#L95-L109)

## Detailed Component Analysis

### Database Schema and Version Control
Key entities:
- `Subassembly`: Represents a named assembly that may map to an item and/or product variant.
- `Bom`: Defines a versioned BOM for either a product variant or a subassembly. Supports active flag and validity dates.
- `BomItem`: Hierarchical component with parent-child links, level, ordering, quantity, unit, and scrap percentage.

Version control constraints:
- Unique combinations of `(productVariantId, version)` and `(subassemblyId, version)` ensure multiple versions per output.
- Validity window fields allow selecting the correct version at a given business date.

```mermaid
erDiagram
SUBASSEMBLY {
int id PK
string kode UK
string nama
int itemId
int productVariantId
boolean isActive
}
BOM {
int id PK
string kode UK
string nama
string version
boolean isActive
datetime berlakuMulai
datetime berlakuSelesai
int productVariantId
int subassemblyId
}
BOM_ITEM {
int id PK
int bomId FK
int parentBomItemId
int level
int urutan
int itemId
int subassemblyId
decimal quantity
string unit
decimal scrapPercent
}
SUBASSEMBLY ||--o{ BOM : "output"
BOM ||--o{ BOM_ITEM : "has"
BOM_ITEM ||--o| BOM_ITEM : "parent-child"
BOM_ITEM }o--|| ITEM : "material"
BOM_ITEM }o--|| SUBASSEMBLY : "component"
```

**Diagram sources**
- [schema.prisma:950-1019](file://backend/prisma/schema.prisma#L950-L1019)

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)

### BOM Model Layer: CRUD, Hierarchy, and Locking
Responsibilities:
- List and retrieve BOMs with nested items.
- Create and update BOMs recursively, preserving hierarchy levels.
- Prevent circular references between subassemblies and their ancestors.
- Lock updates when a BOM is referenced by daily production records; force new versions instead of mutating history.

Important behaviors:
- `createBom` and `updateBom` flatten items to detect cycles before persisting.
- If a BOM has been used in production, attempts to change items or version throw a locked error.
- Duplicate version handling returns existing BOM for update when the same output/version already exists.

```mermaid
flowchart TD
Start(["Create/Update BOM"]) --> Flatten["Flatten items to array"]
Flatten --> CycleCheck{"Cycle detected?"}
CycleCheck --> |Yes| ThrowCycle["Throw cycle error"]
CycleCheck --> |No| CheckLock{"Used in production<br/>and changing items/version?"}
CheckLock --> |Yes| ThrowLocked["Throw locked error"]
CheckLock --> |No| Persist["Persist BOM + items"]
Persist --> Return["Return nested BOM"]
```

**Diagram sources**
- [bom.ts (model):139-190](file://backend/src/model/bom/bom.ts#L139-L190)
- [bom.ts (model):213-310](file://backend/src/model/bom/bom.ts#L213-L310)

**Section sources**
- [bom.ts (model):106-190](file://backend/src/model/bom/bom.ts#L106-L190)
- [bom.ts (model):213-310](file://backend/src/model/bom/bom.ts#L213-L310)

### Resolver Layer: Effective BOM Selection and Explosion
Responsibilities:
- Select the effective BOM for a product variant or subassembly at a specific business date, enforcing active status and validity windows.
- Explode BOM trees into leaf material lines, aggregating quantities with scrap percentages.
- Detect cycles during explosion using ancestor tracking.
- Mark explosions as incomplete if child BOMs are missing or not effective.

Key functions:
- `resolveEffectiveBomForVariant` and `resolveEffectiveBomForSubassembly`.
- `explodeVariantBom` and `explodeSubassemblyBom`.

```mermaid
flowchart TD
Entry(["Explode BOM"]) --> Pick["Pick effective BOM by date"]
Pick --> Walk["Walk children by parent-child map"]
Walk --> Type{"Component type"}
Type --> |Material| Aggregate["Aggregate leaf totals"]
Type --> |Subassembly| ResolveChild["Resolve child BOM"]
ResolveChild --> AncestorCheck{"Ancestor contains child?"}
AncestorCheck --> |Yes| CycleError["Throw cycle error"]
AncestorCheck --> |No| Recurse["Recurse with depth limit"]
Recurse --> Aggregate
Aggregate --> Done(["Return lines + incomplete flag"])
```

**Diagram sources**
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [resolver.ts:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [resolver.ts:225-274](file://backend/src/model/bom/resolver.ts#L225-L274)

**Section sources**
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)

### Controller Layer: Validation and Error Mapping
Responsibilities:
- Parse and validate query parameters and request bodies.
- Enforce business rules such as exactly one output type per BOM.
- Map Prisma and domain errors to consistent HTTP responses.

Validation highlights:
- Positive integer IDs, non-negative decimals, valid dates.
- Item must have exactly one of `itemId` or `subassemblyId`.
- Children must be arrays; scrap percent must be within 0–100.

**Section sources**
- [bom.ts (controller):13-101](file://backend/src/controller/bom/bom.ts#L13-L101)
- [bom.ts (controller):103-289](file://backend/src/controller/bom/bom.ts#L103-L289)

### Frontend API Layer
Responsibilities:
- Define TypeScript interfaces for BOMs, items, subassemblies, and parameters.
- Provide fetch wrappers with authentication headers and error handling.
- Expose methods for listing, getting, creating, updating, and deleting BOMs.

**Section sources**
- [bom.ts (frontend API):1-125](file://frontend/src/api/bom.ts#L1-L125)

### Frontend BomBuilder: Drag-and-Drop Interface, Validation, and Cost Calculations
Responsibilities:
- Load saved BOMs and local blueprints.
- Render a hierarchical table with drag handles, drop zones, and inline editing.
- Validate nodes before saving: required names, positive quantities, master item linkage, and subassembly code length.
- Compute unit cost recursively for assemblies and aggregate total cost.
- Persist drafts to localStorage and save final BOMs to the backend.

Key features:
- Drag-and-drop reordering and nesting with before/after/in placement.
- Blueprint management: local and database-backed templates.
- CSV export of tree rows with computed costs.
- Auto-create or reuse subassemblies when saving BOMs.

```mermaid
flowchart TD
Start(["Render BomBuilder"]) --> LoadData["Load items, variants, subassemblies, saved BOMs"]
LoadData --> RenderTree["Render hierarchical rows"]
RenderTree --> DragDrop["Handle drag-and-drop"]
DragDrop --> EditFields["Edit name, qty, unit, cost"]
EditFields --> Stats["Compute stats: rows, depth, flat totals, sumTree"]
Stats --> Validate["Validate nodes before save"]
Validate --> SaveLocal["Save draft to localStorage"]
Validate --> SaveDb["Create/Update BOM via API"]
SaveDb --> Refresh["Refresh saved BOMs and subassemblies"]
```

**Diagram sources**
- [BomBuilder.tsx:155-217](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L217)
- [BomBuilder.tsx:326-333](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L326-L333)
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)

**Section sources**
- [BomBuilder.tsx:1-120](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L120)
- [BomBuilder.tsx:326-333](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L326-L333)
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)

### Frontend bomTree Utilities
Responsibilities:
- Node ID generation and formatting.
- Recursive unit cost calculation: assembly cost equals sum of child quantities times child unit costs; leaf cost equals entered unit cost.
- Summing total tree cost.
- Counting rows and computing depth.
- Flattening tree into aggregated leaf rows keyed by code and unit.
- Cloning, finding, replacing, and normalizing nodes.

Complexity notes:
- Unit cost and sum tree traverse each node once: O(N).
- Flatten aggregates leaves: O(N).
- Find node searches recursively: worst-case O(N).

**Section sources**
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)

## Dependency Analysis
High-level dependencies:
- Routes depend on controller handlers and middleware.
- Controllers depend on model functions and custom errors.
- Model depends on Prisma client and resolver utilities.
- Frontend pages depend on builder components and API clients.
- Builder depends on tree utilities for traversal and cost calculations.

```mermaid
graph LR
Routes["routes/bom.ts"] --> Controller["controller/bom/bom.ts"]
Controller --> Model["model/bom/bom.ts"]
Model --> Resolver["model/bom/resolver.ts"]
Model --> Schema["prisma/schema.prisma"]
Page["pages/admin/BOM.tsx"] --> Builder["components/admin/BOM/BomBuilder.tsx"]
Builder --> Api["api/bom.ts"]
Builder --> Tree["components/admin/BOM/bomTree.ts"]
```

**Diagram sources**
- [bom.ts (routes):1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom.ts (controller):1-12](file://backend/src/controller/bom/bom.ts#L1-L12)
- [bom.ts (model):1-10](file://backend/src/model/bom/bom.ts#L1-L10)
- [resolver.ts:1-11](file://backend/src/model/bom/resolver.ts#L1-L11)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [BOM.tsx:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)
- [BomBuilder.tsx:1-12](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L12)
- [bomTree.ts:1-19](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L19)

**Section sources**
- [bom.ts (routes):1-21](file://backend/src/routes/bom.ts#L1-L21)
- [bom.ts (controller):1-12](file://backend/src/controller/bom/bom.ts#L1-L12)
- [bom.ts (model):1-10](file://backend/src/model/bom/bom.ts#L1-L10)
- [resolver.ts:1-11](file://backend/src/model/bom/resolver.ts#L1-L11)
- [BOM.tsx:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)
- [BomBuilder.tsx:1-12](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L12)
- [bomTree.ts:1-19](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L19)

## Performance Considerations
- BOM explosion uses a maximum depth guard to prevent excessive recursion.
- Aggregation of leaf materials uses a map keyed by code and unit to avoid repeated lookups.
- Scrolling large hierarchies benefits from collapsing deeper levels; the builder tracks depth and allows limiting visible levels.
- Cost computations are linear in the number of nodes; keep tree sizes reasonable and avoid deeply nested assemblies where possible.
- Database queries include only necessary relations to reduce payload size.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Circular reference in BOM:
  - Occurs when a subassembly indirectly references itself through its components.
  - Backend throws a cycle error during create/update and during explosion.
  - Fix by removing or restructuring the cyclic component chain.
- Locked BOM updates:
  - When a BOM is referenced by daily production records, it cannot be modified; create a new version instead.
  - Update attempts return a locked error.
- Missing or inactive BOM for date:
  - Effective BOM selection requires active status and validity window covering the business date.
  - If none match, a “not effective” error is thrown; if no BOM exists at all, a “not found” error is thrown.
- Ambiguous effective BOM:
  - Multiple active BOMs matching the same output and date cause ambiguity; deactivate one.
- Frontend validation failures:
  - Empty names, non-positive quantities, missing master item linkage, or invalid subassembly codes will block saving.
  - Ensure every leaf has a linked item and every assembly has a valid code and children.

**Section sources**
- [bom.ts (model):46-70](file://backend/src/model/bom/bom.ts#L46-L70)
- [bom.ts (model):183-190](file://backend/src/model/bom/bom.ts#L183-L190)
- [bom.ts (model):278-285](file://backend/src/model/bom/bom.ts#L278-L285)
- [resolver.ts:66-93](file://backend/src/model/bom/resolver.ts#L66-L93)
- [resolver.ts:145-171](file://backend/src/model/bom/resolver.ts#L145-L171)
- [BomBuilder.tsx:403-416](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L403-L416)

## Conclusion
The BOM management system provides a robust, versioned, hierarchical structure for both finished products and subassemblies. The backend enforces integrity through uniqueness constraints, cycle detection, and locking of historical BOMs. The resolver enables accurate material requirement planning by selecting effective versions and exploding trees safely. The frontend offers an intuitive drag-and-drop builder with validation, cost aggregation, and blueprint management. Together, these components support complex manufacturing workflows while maintaining traceability and data integrity.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Examples

#### Creating a Complex BOM Structure
Steps:
- Choose output type: product variant or subassembly.
- Add top-level components; nest subassemblies under assemblies.
- Set quantities and units; optionally set scrap percentages.
- Validate nodes; save locally as a blueprint or persist to the database.
- For subassemblies, the builder auto-creates or reuses subassembly records.

References:
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [bom.ts (model):139-163](file://backend/src/model/bom/bom.ts#L139-L163)

#### Managing Revisions
- Use the version field to maintain multiple revisions per output.
- The backend enforces unique versions per product variant or subassembly.
- If a BOM is used in production, modifications require a new version rather than in-place edits.

References:
- [schema.prisma:969-992](file://backend/prisma/schema.prisma#L969-L992)
- [bom.ts (model):278-285](file://backend/src/model/bom/bom.ts#L278-L285)

#### Calculating Total Costs
- Leaf nodes carry unit cost; assemblies compute unit cost as the sum of child quantities times child unit costs.
- Total cost equals the sum over all root nodes of quantity times unit cost.
- The builder displays per-row subtotal and overall sum.

References:
- [bomTree.ts:24-31](file://frontend/src/components/admin/BOM/bomTree.ts#L24-L31)
- [BomBuilder.tsx:326-333](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L326-L333)