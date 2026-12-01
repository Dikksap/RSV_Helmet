# Bill of Materials (BOM) Management

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [resolver.ts](file://backend/src/model/bom/resolver.ts)
- [bom controller](file://backend/src/controller/bom/bom.ts)
- [subassembly model](file://backend/src/model/subassembly/subassembly.ts)
- [subassembly controller](file://backend/src/controller/subassembly/subassembly.ts)
- [frontend BOM API client](file://frontend/src/api/bom.ts)
- [frontend BOM page](file://frontend/src/pages/admin/BOM.tsx)
- [frontend BOM builder](file://frontend/src/components/admin/BOM/BomBuilder.tsx)
- [frontend BOM tree utilities](file://frontend/src/components/admin/BOM/bomTree.ts)
- [seed production flow](file://backend/prisma/seed-production-flow.ts)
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
This document explains the Bill of Materials management system used by RSV Helmet for defining hierarchical product structures, managing subassemblies, validating BOM integrity, versioning active BOMs, and exploding material requirements for production. It covers both backend data models and logic, as well as the frontend BOM builder interface that supports real-time validation, drag-and-drop assembly editing, blueprint reuse, and database persistence.

The system supports:
- Parent-child BOM item hierarchy with explicit levels.
- Subassembly components that can themselves be defined by separate BOMs.
- Versioned, time-effective BOM selection for production planning.
- Cycle detection to prevent circular subassembly references.
- Integration points with production routing and daily production records through BOM identifiers.

## Project Structure
The BOM feature spans backend Prisma schema definitions, model services, HTTP controllers, and a React-based frontend builder.

```mermaid
graph TB
subgraph "Backend"
Schema["Prisma schema<br/>Bom, BomItem, Subassembly"]
Model["BOM model<br/>create/update/list/get"]
Resolver["Effective BOM resolver<br/>explodeVariantBom / explodeSubassemblyBom"]
Controller["BOM & Subassembly controllers"]
end
subgraph "Frontend"
ApiClient["BOM API client"]
Page["Admin BOM page"]
Builder["BomBuilder component"]
TreeUtils["bomTree utilities"]
end
Schema --> Model
Model --> Controller
Resolver --> Model
ApiClient --> Controller
Page --> Builder
Builder --> ApiClient
Builder --> TreeUtils
```

**Diagram sources**
- [schema.prisma:969-1016](file://backend/prisma/schema.prisma#L969-L1016)
- [bom.ts:192-310](file://backend/src/model/bom/bom.ts#L192-L310)
- [resolver.ts:95-274](file://backend/src/model/bom/resolver.ts#L95-L274)
- [bom controller:103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [frontend BOM API client:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [frontend BOM page:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)
- [frontend BOM builder:155-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L539)
- [frontend BOM tree utilities:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)

**Section sources**
- [schema.prisma:969-1016](file://backend/prisma/schema.prisma#L969-L1016)
- [bom.ts:192-310](file://backend/src/model/bom/bom.ts#L192-L310)
- [resolver.ts:95-274](file://backend/src/model/bom/resolver.ts#L95-L274)
- [bom controller:103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [frontend BOM API client:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [frontend BOM page:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)
- [frontend BOM builder:155-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L539)
- [frontend BOM tree utilities:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)

## Core Components
- Data model layer defines `Bom`, `BomItem`, and `Subassembly` entities with parent-child relationships and effective date ranges.
- BOM model service provides CRUD operations, cycle checks, and nested item creation.
- Effective BOM resolver selects active BOMs valid on a business date and explodes them into leaf material requirements.
- Controllers validate HTTP inputs, map errors, and expose REST endpoints.
- Frontend API client wraps fetch calls and error handling.
- Frontend builder provides interactive tree editing, validation, blueprint management, and persistence.

Key responsibilities:
- Backend enforces structural integrity, versioning rules, and production locking.
- Resolver computes theoretical material consumption per unit or per subassembly output.
- Frontend enables rapid BOM authoring with local draft persistence and live statistics.

**Section sources**
- [schema.prisma:969-1016](file://backend/prisma/schema.prisma#L969-L1016)
- [bom.ts:46-310](file://backend/src/model/bom/bom.ts#L46-L310)
- [resolver.ts:12-274](file://backend/src/model/bom/resolver.ts#L12-L274)
- [bom controller:103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [frontend BOM API client:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [frontend BOM builder:155-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L539)

## Architecture Overview
The BOM architecture separates concerns across layers:

```mermaid
sequenceDiagram
participant UI as "BomBuilder"
participant Client as "BOM API client"
participant Ctrl as "BOM controller"
participant Model as "BOM model"
participant Res as "Effective BOM resolver"
participant DB as "Database"
UI->>Client : Create/Update BOM
Client->>Ctrl : POST/PUT /api/bom
Ctrl->>Model : createBom/updateBom
Model->>DB : Persist Bom + BomItem tree
Model-->>Ctrl : Nested BOM response
Ctrl-->>Client : 201/200 JSON
Client-->>UI : Success state
UI->>Client : GET /api/bom
Client->>Ctrl : GET /api/bom
Ctrl->>Model : listBoms/getBomById
Model->>DB : Query Bom + items
Model-->>Ctrl : Flattened/nested BOM
Ctrl-->>Client : 200 JSON
Client-->>UI : Render tree
```

**Diagram sources**
- [frontend BOM builder:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [frontend BOM API client:90-125](file://frontend/src/api/bom.ts#L90-L125)
- [bom controller:103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [bom.ts:192-310](file://backend/src/model/bom/bom.ts#L192-L310)

## Detailed Component Analysis

### BOM Data Model and Hierarchy
The core entities are:
- `Bom`: Represents a versioned BOM for either a product variant or a subassembly. It includes validity dates and an active flag.
- `BomItem`: Represents a line in a BOM with parent-child links via `parentBomItemId`, explicit `level`, and optional scrap percentage. Each item is either a raw material (`itemId`) or a subassembly reference (`subassemblyId`).
- `Subassembly`: Links a master item to reusable BOM outputs and tracks usage counts.

```mermaid
erDiagram
BOM {
int id PK
string kode
string nama
string version
boolean isActive
datetime berlakuMulai
datetime berlakuSelesai
int productVariantId FK
int subassemblyId FK
}
BOM_ITEM {
int bomId FK
int id PK
int parentBomItemId FK
int level
int urutan
int itemId FK
int subassemblyId FK
decimal quantity
string unit
decimal scrapPercent
}
SUBASSEMBLY {
int id PK
int itemId FK
string kode
string nama
boolean isActive
}
BOM ||--o{ BOM_ITEM : "has many"
BOM_ITEM ||--o| BOM_ITEM : "parent -> child"
BOM_ITEM }o--|| SUBASSEMBLY : "references"
BOM }o--|| SUBASSEMBLY : "output"
```

**Diagram sources**
- [schema.prisma:969-1016](file://backend/prisma/schema.prisma#L969-L1016)

Validation and nesting:
- The model validates that root items have level 1 and children follow strict parent-child level increments.
- Items are persisted recursively with increasing levels.
- A unique constraint prevents duplicate BOM rows for the same output and version.

**Section sources**
- [schema.prisma:969-1016](file://backend/prisma/schema.prisma#L969-L1016)
- [bom.ts:106-163](file://backend/src/model/bom/bom.ts#L106-L163)
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)

### BOM Creation Workflow
The frontend builder guides users through:
1. Selecting output type: product variant or subassembly.
2. Defining top-level components and quantities.
3. Optionally attaching subassembly trees to components.
4. Validating names, quantities, units, and codes.
5. Saving locally as blueprints or persisting to the database.

On save:
- If the output is a subassembly, the builder ensures a subassembly record exists or creates it.
- It builds a nested `items` array where each node becomes either a material line or a subassembly reference with its own children.
- It calls the backend create or update endpoint based on matching version and output identity.

```mermaid
flowchart TD
Start(["Open BOM builder"]) --> ChooseOutput["Choose product variant or subassembly"]
ChooseOutput --> BuildTree["Build BOM tree with nodes"]
BuildTree --> ValidateLocal["Validate names, qty, unit, code"]
ValidateLocal --> SaveDecision{"Save locally or to database?"}
SaveDecision --> |Local| StoreBlueprint["Store blueprint in localStorage"]
SaveDecision --> |Database| PreparePayload["Prepare nested items payload"]
PreparePayload --> EnsureSubassembly["Ensure subassembly exists"]
EnsureSubassembly --> MatchVersion["Match existing BOM by version + output"]
MatchVersion --> |Found| UpdateAPI["PUT /api/bom/:id"]
MatchVersion --> |Not Found| CreateAPI["POST /api/bom"]
CreateAPI --> Refresh["Refresh saved BOMs"]
UpdateAPI --> Refresh
StoreBlueprint --> End(["Done"])
Refresh --> End
```

**Diagram sources**
- [frontend BOM builder:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [frontend BOM API client:102-125](file://frontend/src/api/bom.ts#L102-L125)
- [bom controller:150-198](file://backend/src/controller/bom/bom.ts#L150-L198)

**Section sources**
- [frontend BOM builder:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [frontend BOM API client:102-125](file://frontend/src/api/bom.ts#L102-L125)
- [bom controller:150-198](file://backend/src/controller/bom/bom.ts#L150-L198)

### BOM Validation Rules
Backend validation includes:
- Exactly one output must be set: either `productVariantId` or `subassemblyId`.
- Item lines must specify exactly one of `itemId` or `subassemblyId`.
- Quantities must be positive numbers; scrap percentages must be between 0 and 100.
- Date fields must be valid ISO-like strings.
- Duplicate output+version combinations return conflict responses.
- Circular subassembly references are rejected.
- Locked BOMs cannot be updated if they are referenced by daily production records.

Frontend validation includes:
- Every component must have a name.
- Leaf components must link to a master item.
- Subassembly nodes must include a code when they contain children.
- Subassembly codes are limited to 30 characters.
- Draft persistence uses localStorage with normalization helpers.

**Section sources**
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)
- [bom controller:25-101](file://backend/src/controller/bom/bom.ts#L25-L101)
- [bom controller:150-289](file://backend/src/controller/bom/bom.ts#L150-L289)
- [frontend BOM builder:403-416](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L403-L416)
- [frontend BOM tree utilities:82-99](file://frontend/src/components/admin/BOM/bomTree.ts#L82-L99)

### Versioning System and Change Management
Versioning is enforced at both API and resolver layers:
- Creating a BOM with an existing output+version combination updates the existing row rather than duplicating it.
- Only active BOMs within the business date range are considered effective.
- If multiple active BOMs match a date, the resolver rejects the request as ambiguous.
- Locked BOMs cannot be modified; changes require a new version.

```mermaid
flowchart TD
Input["Business date + output"] --> Query["Find active BOMs with berlakuMulai <= date <= berlakuSelesai"]
Query --> Count{"Count matches"}
Count --> |0| NotFound["Return NOT_FOUND or NOT_EFFECTIVE"]
Count --> |1| Pick["Pick single effective BOM"]
Count --> |>1| Ambiguous["Return AMBIGUOUS error"]
Pick --> Use["Use for explosion and reporting"]
```

**Diagram sources**
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)
- [bom.ts:262-310](file://backend/src/model/bom/bom.ts#L262-L310)

**Section sources**
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)

### Material Consumption Explosion
The resolver explodes a BOM into leaf material requirements:
- It walks the BOM tree, multiplying quantities by parent quantities and scrap percentages.
- For each component:
  - If it references a subassembly, it resolves the effective child BOM and recurses.
  - If the child BOM is missing or not effective, it marks the explosion incomplete but does not fabricate leaf quantities.
  - If it references a raw item, it aggregates totals by item ID.
- The result includes the effective BOM identifier, version, sorted leaf lines, and an incomplete flag.

```mermaid
flowchart TD
Start(["Explode BOM"]) --> LoadBom["Load effective BOM for output"]
LoadBom --> Walk["Walk children by parentBomItemId"]
Walk --> Type{"Component type"}
Type --> |Raw item| Aggregate["Aggregate leaf quantity"]
Type --> |Subassembly| ResolveChild["Resolve child effective BOM"]
ResolveChild --> CycleCheck{"Cycle detected?"}
CycleCheck --> |Yes| Error["Throw BOM_SIKLIKUS"]
CycleCheck --> |No| Recurse["Recurse with factor * quantity"]
Recurse --> MarkIncomplete{"Child BOM missing/not effective?"}
MarkIncomplete --> |Yes| Incomplete["Mark incomplete"]
MarkIncomplete --> |No| Continue["Continue walk"]
Aggregate --> Continue
Continue --> Done(["Return lines + incomplete flag"])
```

**Diagram sources**
- [resolver.ts:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [resolver.ts:224-274](file://backend/src/model/bom/resolver.ts#L224-L274)

**Section sources**
- [resolver.ts:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [resolver.ts:224-274](file://backend/src/model/bom/resolver.ts#L224-L274)

### Integration with Production Routing and Material Consumption Tracking
Production routing and daily production records integrate with BOMs through:
- Daily production records store the BOM identifier used at posting time, enabling reproducible historical material needs.
- Seed scripts configure sample BOMs for product variants and global production routings.
- Traceability queries can report materials per unit along with the BOM version used.

```mermaid
graph LR
BOM["Bom (id, version)"] --> HP["HasilProduksiHarian (bomId)"]
HP --> Trace["Traceability report"]
Seed["Seed script"] --> BOM
Seed --> Routing["Global ProductionRouting"]
```

**Diagram sources**
- [schema.prisma:1162-1182](file://backend/prisma/schema.prisma#L1162-L1182)
- [seed-production-flow.ts:133-177](file://backend/prisma/seed-production-flow.ts#L133-L177)

**Section sources**
- [schema.prisma:1162-1182](file://backend/prisma/schema.prisma#L1162-L1182)
- [seed-production-flow.ts:133-177](file://backend/prisma/seed-production-flow.ts#L133-L177)

### Frontend BOM Builder Interface
The builder provides:
- Local draft persistence using localStorage.
- Drag-and-drop reordering and placement of nodes, items, and blueprints.
- Real-time statistics including total cost, row count, distinct kinds, and flat aggregation.
- Blueprint management for reusable sub-trees.
- Database synchronization for saving BOMs and subassemblies.

Key behaviors:
- Nodes represent either raw materials or subassemblies.
- Unit cost is computed recursively for assemblies or taken from leaf costs.
- Flat aggregation groups leaf items by code and unit.
- Saving triggers subassembly creation when needed and then persists the BOM.

```mermaid
classDiagram
class BomNode {
+string id
+number? itemId
+string kode
+string nama
+string unit
+number qty
+number cost
+BomNode[] kids
}
class BomBuilder {
+Draft draft
+SavedBom[] savedBoms
+saveToDatabase()
+loadBlueprint(bp)
+insertSelectedBlueprints()
}
class BOMApiClient {
+getBoms(params)
+getBom(id)
+createBom(body)
+updateBom(id, body)
+deleteBom(id)
}
BomBuilder --> BomNode : "uses"
BomBuilder --> BOMApiClient : "calls"
```

**Diagram sources**
- [frontend BOM tree utilities:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [frontend BOM builder:155-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L539)
- [frontend BOM API client:78-125](file://frontend/src/api/bom.ts#L78-L125)

**Section sources**
- [frontend BOM builder:155-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L539)
- [frontend BOM tree utilities:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [frontend BOM API client:78-125](file://frontend/src/api/bom.ts#L78-L125)

### Concrete Examples of Complex BOMs
Examples from the seed script show how BOMs are created programmatically:
- A BOM is upserted per product variant with a fixed version and active flag.
- BOM items are deleted and recreated to define the required structure.
- Global production routings are configured alongside BOMs to support multi-stage manufacturing.

These patterns demonstrate:
- Linking BOMs to product variants.
- Defining direct material lines.
- Coordinating BOMs with production routing stages.

**Section sources**
- [seed-production-flow.ts:133-177](file://backend/prisma/seed-production-flow.ts#L133-L177)

## Dependency Analysis
The BOM module depends on:
- Prisma schema for relational integrity.
- Subassembly model and controller for reusable component definitions.
- Frontend API client for network communication.
- Frontend builder for user interaction and local state.

```mermaid
graph TB
Schema["schema.prisma"]
SubModel["subassembly model"]
SubController["subassembly controller"]
BOMModel["bom model"]
BOMResolver["bom resolver"]
BOMController["bom controller"]
ApiClient["frontend api/bom.ts"]
Builder["frontend BomBuilder.tsx"]
Schema --> BOMModel
Schema --> SubModel
SubModel --> SubController
BOMModel --> BOMController
BOMResolver --> BOMModel
ApiClient --> BOMController
Builder --> ApiClient
```

**Diagram sources**
- [schema.prisma:969-1016](file://backend/prisma/schema.prisma#L969-L1016)
- [subassembly model:1-87](file://backend/src/model/subassembly/subassembly.ts#L1-L87)
- [subassembly controller:1-167](file://backend/src/controller/subassembly/subassembly.ts#L1-L167)
- [bom.ts:192-310](file://backend/src/model/bom/bom.ts#L192-L310)
- [resolver.ts:95-274](file://backend/src/model/bom/resolver.ts#L95-L274)
- [bom controller:103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [frontend BOM API client:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [frontend BOM builder:155-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L539)

**Section sources**
- [schema.prisma:969-1016](file://backend/prisma/schema.prisma#L969-L1016)
- [subassembly model:1-87](file://backend/src/model/subassembly/subassembly.ts#L1-L87)
- [subassembly controller:1-167](file://backend/src/controller/subassembly/subassembly.ts#L1-L167)
- [bom.ts:192-310](file://backend/src/model/bom/bom.ts#L192-L310)
- [resolver.ts:95-274](file://backend/src/model/bom/resolver.ts#L95-L274)
- [bom controller:103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [frontend BOM API client:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [frontend BOM builder:155-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L539)

## Performance Considerations
- Depth limit: The resolver caps recursion depth to avoid excessive traversal.
- Aggregation: Leaf material totals are aggregated in memory using a map keyed by item ID.
- Sorting: Final leaf lines are sorted by item code for stable reporting.
- Frontend statistics: Cost and row calculations traverse the tree; large hierarchies benefit from limiting displayed levels and using memoized computations.
- Caching strategy:
  - No explicit server-side cache is implemented for BOM resolution; effective BOM selection relies on database queries filtered by active flags and date ranges.
  - Frontend caches loaded items, products, and subassemblies in component state and persists drafts locally.
  - For large BOM hierarchies, consider adding application-level caching for resolved explosions keyed by output ID, quantity, and business date.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate output+version: The backend returns a conflict response; adjust the version or update the existing BOM.
- Missing or invalid foreign keys: The backend maps Prisma constraint errors to user-friendly messages.
- Circular subassembly references: Both creation and explosion detect cycles and reject requests.
- Locked BOM updates: If a BOM is referenced by daily production records, updates are blocked; create a new version instead.
- Ambiguous effective BOM: Multiple active BOMs match the business date; deactivate one to resolve ambiguity.
- Frontend validation failures: Ensure every component has a name, leaf components link to master items, and subassembly nodes include codes when they contain children.

**Section sources**
- [bom controller:191-198](file://backend/src/controller/bom/bom.ts#L191-L198)
- [bom controller:267-275](file://backend/src/controller/bom/bom.ts#L267-L275)
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)
- [resolver.ts:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [frontend BOM builder:403-416](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L403-L416)

## Conclusion
The RSV Helmet BOM management system provides a robust foundation for hierarchical product definitions, subassembly reuse, versioned and time-effective BOM selection, and safe material explosion. The frontend builder streamlines authoring with real-time validation and blueprint reuse, while the backend enforces critical integrity constraints such as cycle detection, locked BOM protection, and unambiguous effective selection. Integration points with production routing and daily production records ensure traceability and reproducibility of material consumption.

[No sources needed since this section summarizes without analyzing specific files]