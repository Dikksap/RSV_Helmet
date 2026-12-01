# BOM Management Components

<cite>
**Referenced Files in This Document**
- [BomBuilder.tsx](file://frontend/src/components/admin/BOM/BomBuilder.tsx)
- [bomTree.ts](file://frontend/src/components/admin/BOM/bomTree.ts)
- [bom.ts (model)](file://backend/src/model/bom/bom.ts)
- [resolver.ts](file://backend/src/model/bom/resolver.ts)
- [bom.ts (controller)](file://backend/src/controller/bom/bom.ts)
- [routes/bom.ts](file://backend/src/routes/bom.ts)
- [api/bom.ts](file://frontend/src/api/bom.ts)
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
This document explains the Bill of Materials management components used to design, validate, persist, and explode hierarchical BOM structures. It focuses on:
- The frontend `BomBuilder` component for interactive tree editing, drag-and-drop placement, nested subassembly relationships, and blueprint management.
- The `bomTree` utility functions for tree traversal, validation helpers, cost aggregation, flattening, and normalization.
- Backend model and resolver logic for persistence, cycle detection, effective BOM selection by business date, and theoretical material explosion.
- API integration between the frontend and backend, including state patterns, draft persistence, and real-time refresh behavior.

## Project Structure
The BOM feature spans both frontend and backend layers:

```mermaid
graph TB
subgraph "Frontend"
BB["BomBuilder.tsx"]
BT["bomTree.ts"]
API["api/bom.ts"]
end
subgraph "Backend"
RT["routes/bom.ts"]
CT["controller/bom/bom.ts"]
MD["model/bom/bom.ts"]
RV["model/bom/resolver.ts"]
end
BB --> BT
BB --> API
API --> RT
RT --> CT
CT --> MD
CT --> RV
```

**Diagram sources**
- [BomBuilder.tsx:1-9](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L9)
- [bomTree.ts:1-10](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L10)
- [api/bom.ts:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [routes/bom.ts:11-18](file://backend/src/routes/bom.ts#L11-L18)
- [bom.ts (controller):1-11](file://backend/src/controller/bom/bom.ts#L1-L11)
- [bom.ts (model):1-32](file://backend/src/model/bom/bom.ts#L1-L32)
- [resolver.ts:1-44](file://backend/src/model/bom/resolver.ts#L1-L44)

**Section sources**
- [BomBuilder.tsx:1-9](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L9)
- [bomTree.ts:1-10](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L10)
- [api/bom.ts:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [routes/bom.ts:11-18](file://backend/src/routes/bom.ts#L11-L18)
- [bom.ts (controller):1-11](file://backend/src/controller/bom/bom.ts#L1-L11)
- [bom.ts (model):1-32](file://backend/src/model/bom/bom.ts#L1-L32)
- [resolver.ts:1-44](file://backend/src/model/bom/resolver.ts#L1-L44)

## Core Components
- `BomBuilder`: React component that manages draft BOM trees, local blueprints, database blueprints, item/subassembly/product variant selection, drag-and-drop reordering, validation, saving, and statistics.
- `bomTree`: Pure utilities for BOM node structure, cost calculation, flattening, cloning, searching, and normalization.
- Backend `bom` model: Persistence layer for creating, updating, listing, and deleting BOMs; includes hierarchy nesting, cycle prevention, and locking rules.
- Backend `resolver`: Effective BOM resolution by business date, recursive explosion with scrap handling, and incomplete/expansion diagnostics.
- Backend controller and routes: HTTP endpoints with input validation, authorization, and error mapping.
- Frontend API client: Typed request wrapper for BOM CRUD operations.

**Section sources**
- [BomBuilder.tsx:155-217](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L217)
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [bom.ts (model):192-315](file://backend/src/model/bom/bom.ts#L192-L315)
- [resolver.ts:95-275](file://backend/src/model/bom/resolver.ts#L95-L275)
- [bom.ts (controller):103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [routes/bom.ts:11-18](file://backend/src/routes/bom.ts#L11-L18)
- [api/bom.ts:78-125](file://frontend/src/api/bom.ts#L78-L125)

## Architecture Overview
The system follows a layered architecture:
- UI layer (`BomBuilder`) builds and edits a local tree representation.
- Utilities (`bomTree`) provide immutable-like transformations and metrics.
- API client serializes draft data into backend payloads.
- Routes enforce authentication and permissions.
- Controller validates inputs and delegates to model.
- Model persists hierarchies and enforces integrity constraints.
- Resolver computes effective BOMs and explodes them into leaf requirements.

```mermaid
sequenceDiagram
participant User as "User"
participant UI as "BomBuilder.tsx"
participant Utils as "bomTree.ts"
participant Client as "api/bom.ts"
participant Routes as "routes/bom.ts"
participant Ctrl as "controller/bom/bom.ts"
participant Model as "model/bom/bom.ts"
participant DB as "Database"
User->>UI : Edit tree, set output, add items
UI->>Utils : Validate, compute stats, clone nodes
UI->>Client : createBom/updateBom(items, output)
Client->>Routes : POST/PUT /api/bom
Routes->>Ctrl : authorize + requirePermission("BOM_KELOLA")
Ctrl->>Model : createBom/updateBom(parsed)
Model->>DB : transactional insert/update
DB-->>Model : persisted BOM with items
Model-->>Ctrl : BOM with nested items
Ctrl-->>Routes : JSON response
Routes-->>Client : JSON response
Client-->>UI : Updated BOM list or detail
UI->>UI : Refresh saved blueprints
```

**Diagram sources**
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [bomTree.ts:24-57](file://frontend/src/components/admin/BOM/bomTree.ts#L24-L57)
- [api/bom.ts:90-125](file://frontend/src/api/bom.ts#L90-L125)
- [routes/bom.ts:11-18](file://backend/src/routes/bom.ts#L11-L18)
- [bom.ts (controller):150-198](file://backend/src/controller/bom/bom.ts#L150-L198)
- [bom.ts (model):213-260](file://backend/src/model/bom/bom.ts#L213-L260)

## Detailed Component Analysis

### BomBuilder Component
Responsibilities:
- Draft state management with localStorage persistence.
- Loading saved BOMs from backend and converting them to editable tree nodes.
- Managing product variants, subassemblies, and master items.
- Drag-and-drop support for moving nodes, inserting items/blueprints, and placing before/after/in.
- Validation of nodes before saving to database.
- Building nested BOM payloads, creating or updating subassemblies, and upserting BOM versions.
- Blueprint management (local and database-backed), bulk insertion/deletion, and CSV export.

Key behaviors:
- Tree conversion from backend BOMs uses ancestor tracking to avoid cycles during load.
- Node replacement preserves child structure while swapping master item references.
- Drag payload supports three kinds: node move, item copy, blueprint copy.
- Drop zone is computed by row position: top third = before, bottom third = after, middle = in.
- Saving flow validates required fields, ensures positive quantities, checks subassembly code length, and recursively validates children.
- Database save creates missing subassemblies when needed, then creates or updates BOM based on matching version and output.

```mermaid
flowchart TD
Start(["Save BOM"]) --> CheckOutput["Validate output type<br/>product or subassembly"]
CheckOutput --> |Invalid| ErrorOutput["Show error"]
CheckOutput --> |Valid| ValidateNodes["Recursive node validation"]
ValidateNodes --> |Error| ValidationError["Show validation error"]
ValidateNodes --> |Valid| BuildItems["Build nested items payload"]
BuildItems --> EnsureSubassemblies["Create or reuse subassemblies"]
EnsureSubassemblies --> UpsertBom["Upsert BOM by version + output"]
UpsertBom --> Refresh["Refresh saved BOMs and subassemblies"]
Refresh --> Done(["Done"])
ErrorOutput --> Done
ValidationError --> Done
```

**Diagram sources**
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)

Drag-and-drop mechanics:
- Nodes are draggable via a grip handle.
- Drop zones highlight visually and prevent invalid placements (e.g., dropping a node into its own descendants).
- Blueprint items can be dragged into the tree to insert their cloned nodes.
- Master items can be dragged to append new leaf nodes.

State patterns:
- Draft state is deeply cloned before mutation to ensure predictable updates.
- Local storage key persists draft across sessions.
- Saved BOMs are refreshed after successful save operations.

Real-time updates:
- After saving, the component refreshes saved BOMs and subassemblies to reflect changes immediately.
- Notice messages inform users about success or partial failures.

Examples:
- Creating a complex BOM: select product variant as output, add multiple levels of subassemblies, assign master items at leaves, set quantities and units, then save.
- Handling parent-child relationships: use drag-and-drop to nest subassemblies under parents; replace leaf items while preserving children.
- Managing material hierarchies: define codes for subassemblies, ensure uniqueness, and rely on backend cycle detection to prevent circular dependencies.

**Section sources**
- [BomBuilder.tsx:60-109](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L60-L109)
- [BomBuilder.tsx:111-145](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L111-L145)
- [BomBuilder.tsx:155-217](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L217)
- [BomBuilder.tsx:275-379](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L275-L379)
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [BomBuilder.tsx:628-764](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L628-L764)

### bomTree Utility Functions
Purpose:
- Define the `BomNode` structure used throughout the builder.
- Provide pure functions for cost computation, summation, counting, depth calculation, flattening, cloning, searching, replacing, and normalization.

Complexity highlights:
- `unitCost`: Recursive sum over children; O(N) where N is number of nodes in subtree.
- `sumTree`: Aggregates total cost across root nodes; O(N).
- `countRows`: Counts all rows including nested; O(N).
- `depthOf`: Computes maximum depth; O(N).
- `flatten`: Produces aggregated flat rows keyed by code+unit; O(N).
- `cloneNodes`: Deep clones with new IDs; O(N).
- `findNode`: Linear search across siblings and recursion; worst-case O(N).
- `normalizeNodes`: Sanitizes and reconstructs nodes; O(N).

Usage examples:
- Cost display: Use `unitCost` for subassembly rows and `n.qty * unitCost(n)` for subtotal.
- Statistics: Combine `flatten`, `sumTree`, and `countRows` to show totals, unique materials, and row counts.
- Safety: Always normalize loaded nodes to ensure valid types and defaults.

**Section sources**
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)

### Backend BOM Model
Responsibilities:
- Define filters, draft item shapes, and input types for creation and updates.
- Nest flat BOM item records into hierarchical trees.
- Create and update BOMs within transactions.
- Detect and prevent cyclic subassembly relationships.
- Lock BOMs referenced by daily production results to preserve historical needs.

Key algorithms:
- `nestBomItems`: Builds parent-child links using `parentBomItemId` and level checks.
- `createBomItemTree`: Recursively inserts items with correct levels.
- `componentReachesOutput`: Walks BOM graph to detect if a component reaches the output.
- `assertNoSubassemblyCycle`: Throws explicit cycle errors.
- `listBoms`/`getBomById`: Returns BOMs with nested items and related metadata.
- `createBom`/`updateBom`: Enforce uniqueness, cycle checks, locking, and transactional persistence.

Error handling:
- Custom errors: `BomTidakDitemukanError`, `BomSiklikusError`, `BomTerkunciError`.
- Prisma constraint mapping for duplicate keys and foreign key violations.

**Section sources**
- [bom.ts (model):4-44](file://backend/src/model/bom/bom.ts#L4-L44)
- [bom.ts (model):106-137](file://backend/src/model/bom/bom.ts#L106-L137)
- [bom.ts (model):139-190](file://backend/src/model/bom/bom.ts#L139-L190)
- [bom.ts (model):192-315](file://backend/src/model/bom/bom.ts#L192-L315)

### Backend BOM Resolver
Responsibilities:
- Resolve effective BOM by business date, honoring `isActive`, `berlakuMulai`, and `berlakuSelesai`.
- Reject ambiguous selections when multiple effective BOMs match.
- Explode BOMs into leaf material requirements with scrap percentage handling.
- Track incomplete expansions when child BOMs are missing or not effective.

Key behaviors:
- `effectiveWhere`: Filters active and date-valid BOMs.
- `pickEffective`: Selects one effective BOM or throws specific errors.
- `explodeVariantBom`/`explodeSubassemblyBom`: Compute theoretical needs per unit quantity.
- Cycle detection during explosion using ancestor tracking.

**Section sources**
- [resolver.ts:1-44](file://backend/src/model/bom/resolver.ts#L1-L44)
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [resolver.ts:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [resolver.ts:224-275](file://backend/src/model/bom/resolver.ts#L224-L275)

### Backend Controller and Routes
Responsibilities:
- Parse and validate query parameters and request bodies.
- Map domain errors to HTTP status codes.
- Protect write endpoints with authentication and permission checks.

Validation highlights:
- Strict parsing for IDs, decimals, dates, and nested items.
- Ensures exactly one of `itemId` or `subassemblyId` per item.
- Validates `scrapPercent` range and `quantity` positivity.

Authorization:
- All BOM endpoints require authentication.
- Write endpoints require permission `BOM_KELOLA`.

**Section sources**
- [bom.ts (controller):13-101](file://backend/src/controller/bom/bom.ts#L13-L101)
- [bom.ts (controller):103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [routes/bom.ts:11-18](file://backend/src/routes/bom.ts#L11-L18)

### Frontend API Client
Responsibilities:
- Centralized fetch wrapper with auth headers and login redirection on 401.
- Typed interfaces for BOM, items, and inputs.
- Methods for listing, getting, creating, updating, and deleting BOMs.

Integration points:
- Uses environment variable for API base URL.
- Encodes query parameters for filtering.
- Throws user-friendly errors derived from server responses.

**Section sources**
- [api/bom.ts:1-125](file://frontend/src/api/bom.ts#L1-L125)

## Dependency Analysis
Component relationships:

```mermaid
classDiagram
class BomBuilder {
+draft
+savedBoms
+items
+subassemblies
+variants
+place()
+saveToDatabase()
+loadBlueprint()
+insertSelectedBlueprints()
}
class BomTree {
+nid()
+rp()
+unitCost()
+sumTree()
+countRows()
+depthOf()
+flatten()
+cloneNodes()
+findNode()
+replaceNodeItem()
+normalizeNodes()
}
class ApiBom {
+getBoms()
+getBom()
+createBom()
+updateBom()
+deleteBom()
}
class RoutesBom {
+GET /
+GET / : id
+POST /
+PUT / : id
+DELETE / : id
}
class ControllerBom {
+listBomsHandler()
+getBomDetail()
+createBomHandler()
+updateBomHandler()
+deleteBomHandler()
}
class ModelBom {
+listBoms()
+getBomById()
+createBom()
+updateBom()
+deleteBom()
}
class ResolverBom {
+resolveEffectiveBomForVariant()
+resolveEffectiveBomForSubassembly()
+explodeVariantBom()
+explodeSubassemblyBom()
}
BomBuilder --> BomTree : "uses"
BomBuilder --> ApiBom : "calls"
ApiBom --> RoutesBom : "HTTP"
RoutesBom --> ControllerBom : "delegates"
ControllerBom --> ModelBom : "persists"
ControllerBom --> ResolverBom : "validates/explodes"
```

**Diagram sources**
- [BomBuilder.tsx:155-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L539)
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [api/bom.ts:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [routes/bom.ts:11-18](file://backend/src/routes/bom.ts#L11-L18)
- [bom.ts (controller):103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [bom.ts (model):192-315](file://backend/src/model/bom/bom.ts#L192-L315)
- [resolver.ts:95-275](file://backend/src/model/bom/resolver.ts#L95-L275)

Coupling and cohesion:
- `BomBuilder` depends on `bomTree` for pure operations and on `api/bom.ts` for network calls.
- Backend controller isolates HTTP concerns from model logic.
- Resolver encapsulates effective selection and explosion, decoupled from persistence.

Potential circular dependencies:
- Frontend does not import backend modules directly; only through typed API contracts.
- Backend model and resolver are separate concerns; resolver does not depend on persistence beyond Prisma transaction client.

External dependencies:
- Prisma for database access.
- Express router and middleware for routing and authorization.
- Browser APIs for clipboard and drag-and-drop.

**Section sources**
- [BomBuilder.tsx:1-9](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L9)
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [api/bom.ts:78-125](file://frontend/src/api/bom.ts#L78-L125)
- [routes/bom.ts:11-18](file://backend/src/routes/bom.ts#L11-L18)
- [bom.ts (controller):103-289](file://backend/src/controller/bom/bom.ts#L103-L289)
- [bom.ts (model):192-315](file://backend/src/model/bom/bom.ts#L192-L315)
- [resolver.ts:95-275](file://backend/src/model/bom/resolver.ts#L95-L275)

## Performance Considerations
- Large BOM trees:
  - Avoid deep recursion without limits in UI computations; consider virtualization for very large lists.
  - Use memoization for expensive computations like flattened aggregates and statistics.
  - Limit displayed levels with `maxLevel` to reduce rendering overhead.
- Network efficiency:
  - Batch loads for items, products, and subassemblies.
  - Refresh saved BOMs only after successful mutations.
- Backend optimization:
  - Transactional writes minimize inconsistent states.
  - Nested item queries include necessary relations but should be scoped to active/versioned BOMs.
  - Resolver caps recursion depth to prevent excessive expansion.

Optimization strategies:
- Debounce search inputs for items and variants.
- Cache normalized nodes locally to avoid repeated normalization.
- Precompute costs and totals incrementally on node changes.
- Use pagination or lazy loading for large blueprint lists.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Empty BOM: Save requires at least one node; add items or blueprints first.
- Missing output selection: Choose product variant or subassembly item before saving.
- Invalid node data: Ensure names are non-empty, quantities are positive, and leaf nodes link to master items.
- Subassembly code conflicts: Backend enforces uniqueness; update existing subassembly or adjust code.
- Cyclic dependencies: Backend rejects BOMs forming cycles; break the loop by removing or restructuring subassembly references.
- Locked BOMs: If a BOM is referenced by daily production, modifications must be done via new versions.
- Clipboard unavailable: Copy-to-CSV requires HTTPS or localhost context.

Error mappings:
- Duplicate version/output combination returns conflict.
- Foreign key violations indicate missing items or outputs.
- Ambiguous effective BOMs require deactivating conflicting versions.

**Section sources**
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [bom.ts (controller):191-197](file://backend/src/controller/bom/bom.ts#L191-L197)
- [bom.ts (controller):267-275](file://backend/src/controller/bom/bom.ts#L267-L275)
- [resolver.ts:77-93](file://backend/src/model/bom/resolver.ts#L77-L93)

## Conclusion
The BOM management system combines an interactive frontend builder with robust backend validation and explosion logic. The `BomBuilder` component enables intuitive hierarchical editing with drag-and-drop and blueprint reuse, while `bomTree` provides reliable tree utilities. Backend layers enforce data integrity, versioning, and effective BOM selection, ensuring accurate theoretical material requirements. For large-scale usage, apply performance optimizations such as level limiting, memoization, and efficient network calls.

[No sources needed since this section summarizes without analyzing specific files]