# BOM Validation & Versioning

<cite>
**Referenced Files in This Document**
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [resolver.ts](file://backend/src/model/bom/resolver.ts)
- [bom controller](file://backend/src/controller/bom/bom.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [BOM subassembly migration](file://backend/prisma/migrations/20261015174923_add_bom_subassembly/migration.sql)
- [BOM item hierarchy migration](file://backend/prisma/migrations/20261027100000_add_bom_item_hierarchy/migration.sql)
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
10. [Appendices](#appendices)

## Introduction
This document explains the Bill of Materials (BOM) validation rules and versioning system used by the application. It focuses on:
- Unique version per output, where an output is either a product variant or a subassembly.
- Active/inactive status management through `isActive`.
- Effective date ranges using `berlakuMulai` and `berlakuSelesai`.
- Locking behavior that prevents modification of BOMs already used in production transactions, throwing `BomTerkunciError`.
- Automatic version conflict resolution when duplicate versions are detected.
- Integrity checks for BOM structure validity, including level validation and parent-child relationship verification.
- Practical version management scenarios and best practices for maintaining BOM history.

## Project Structure
The BOM feature spans three main layers:
- Controller layer: validates HTTP input, maps errors to user-friendly responses, and delegates business logic to the model.
- Model layer: enforces domain rules such as uniqueness, locking, cycle detection, and tree integrity.
- Resolver layer: selects the effective BOM at a given business date and explodes it into leaf material requirements.

```mermaid
graph TB
Client["Client / Admin UI"] --> Controller["BOM Controller<br/>Input validation + error mapping"]
Controller --> Model["BOM Model<br/>create/update/list/delete + integrity rules"]
Model --> Resolver["BOM Resolver<br/>effective selection + explosion"]
Model --> DB["Database<br/>Prisma schema + constraints"]
Resolver --> DB
```

**Diagram sources**
- [bom controller:150-198](file://backend/src/controller/bom/bom.ts#L150-L198)
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [schema.prisma:969-1019](file://backend/prisma/schema.prisma#L969-L1019)

**Section sources**
- [bom controller:1-289](file://backend/src/controller/bom/bom.ts#L1-L289)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)
- [schema.prisma:950-1019](file://backend/prisma/schema.prisma#L950-L1019)

## Core Components
- **BOM entity**: Represents a versioned recipe for an output. An output is identified by exactly one of:
  - `productVariantId`: finished product variant.
  - `subassemblyId`: reusable subassembly.
- **Version field**: A string identifier for the revision. The combination of output plus version must be unique.
- **Active flag**: `isActive` controls whether a version can be selected as effective.
- **Effective dates**:
  - `berlakuMulai`: start of validity.
  - `berlakuSelesai`: end of validity.
- **BOM items**: Hierarchical components with optional children, quantity, unit, scrap percentage, and optional ordering.
- **Locking rule**: If a BOM has been referenced by daily production results, its structure or version cannot be changed; a new version must be created instead.

Key data model highlights:
- `Bom.productVariantId` and `Bom.subassemblyId` are mutually exclusive outputs.
- Unique constraints enforce `(productVariantId, version)` and `(subassemblyId, version)`.
- `BomItem.level` and `BomItem.parentBomItemId` define the component hierarchy.

**Section sources**
- [schema.prisma:969-1019](file://backend/prisma/schema.prisma#L969-L1019)
- [BOM subassembly migration:17-37](file://backend/prisma/migrations/20261015174923_add_bom_subassembly/migration.sql#L17-L37)
- [BOM item hierarchy migration:1-13](file://backend/prisma/migrations/20261027100000_add_bom_item_hierarchy/migration.sql#L1-L13)

## Architecture Overview
The BOM workflow combines creation/update validation with runtime selection and explosion.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "BOM Controller"
participant Model as "BOM Model"
participant Resolver as "BOM Resolver"
participant DB as "Database"
Client->>Controller : POST /bom (create) or PUT /bom/ : id (update)
Controller->>Controller : Validate fields, dates, items
Controller->>Model : createBom() or updateBom()
Model->>DB : Check uniqueness + references
Model->>Model : Assert no subassembly cycles
Model->>Model : Validate BOM tree levels and parents
Model->>DB : Persist BOM + items
Model-->>Controller : Return BOM with nested items
Client->>Resolver : explodeVariantBom() or explodeSubassemblyBom()
Resolver->>DB : Find active BOM valid at business date
Resolver->>Resolver : Resolve effective BOM (no ambiguity)
Resolver->>DB : Recursively resolve child subassemblies
Resolver-->>Client : Leaf material lines + incomplete flag
```

**Diagram sources**
- [bom controller:150-198](file://backend/src/controller/bom/bom.ts#L150-L198)
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)
- [resolver.ts:95-109](file://backend/src/model/bom/resolver.ts#L95-L109)
- [resolver.ts:225-274](file://backend/src/model/bom/resolver.ts#L225-L274)

## Detailed Component Analysis

### BOM Uniqueness and Output Rules
A BOM must target exactly one output:
- Either `productVariantId` is set.
- Or `subassemblyId` is set.
Both cannot be null or both set simultaneously.

Uniqueness is enforced at the database level:
- `(productVariantId, version)` must be unique.
- `(subassemblyId, version)` must be unique.

When creating a BOM:
- If the requested output+version already exists, the system does not silently fail; it updates the existing BOM record.
- If a code collision occurs but the output+version is free, the code is cleared and the operation retries.

```mermaid
flowchart TD
Start(["Create BOM"]) --> CheckOutput["Exactly one output?<br/>productVariantId XOR subassemblyId"]
CheckOutput --> |No| ErrorOutput["Return validation error"]
CheckOutput --> |Yes| TryInsert["Attempt insert with version"]
TryInsert --> Conflict{"Duplicate output+version?"}
Conflict --> |No| Success["Persist BOM + items"]
Conflict --> |Yes| UpdateExisting["Update existing BOM record"]
UpdateExisting --> CodeCollision{"Code also duplicated?"}
CodeCollision --> |Yes| ClearCode["Clear kode and retry create"]
CodeCollision --> |No| ReturnUpdated["Return updated BOM"]
ClearCode --> RetryCreate["Retry create without kode"]
RetryCreate --> Success
```

**Diagram sources**
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)
- [schema.prisma:987-991](file://backend/prisma/schema.prisma#L987-L991)

**Section sources**
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)
- [schema.prisma:969-991](file://backend/prisma/schema.prisma#L969-L991)

### Active Status and Effective Date Range Management
Only BOMs that are:
- Active (`isActive = true`)
- Valid at the business date

are considered effective. Effectiveness is determined by:
- `berlakuMulai` is null or less than or equal to the business date.
- `berlakuSelesai` is null or greater than or equal to the business date.

If multiple BOMs satisfy these conditions for the same output and date, the resolver rejects the request as ambiguous rather than picking one silently.

```mermaid
flowchart TD
InputDate["Business date"] --> Query["Find BOMs for output"]
Query --> FilterActive["Filter isActive = true"]
FilterActive --> FilterStart["berlakuMulai is null OR berlakuMulai <= date"]
FilterStart --> FilterEnd["berlakuSelesai is null OR berlakuSelesai >= date"]
FilterEnd --> Count{"Count matching BOMs"}
Count --> |0| NotFound["Not found or not effective"]
Count --> |1| PickOne["Pick single effective BOM"]
Count --> |>1| Ambiguous["Reject as ambiguous"]
```

**Diagram sources**
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)

**Section sources**
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)

### Locking Rule and BomTerkunciError
A BOM becomes locked if it has been referenced by daily production results. When locked:
- Changing BOM items is forbidden.
- Changing the BOM version is forbidden.
- Attempting either change throws `BomTerkunciError`.

The intended workflow is to keep historical BOMs immutable and create a new version for changes.

```mermaid
flowchart TD
UpdateRequest["Update BOM"] --> CheckReferences["Check daily production references"]
CheckReferences --> HasRefs{"Has references?"}
HasRefs --> |No| AllowUpdate["Allow update"]
HasRefs --> |Yes| ChangeItemsOrVersion{"Changing items or version?"}
ChangeItemsOrVersion --> |No| AllowMetadata["Allow metadata-only update"]
ChangeItemsOrVersion --> |Yes| ThrowLocked["Throw BomTerkunciError"]
```

**Diagram sources**
- [bom.ts:278-285](file://backend/src/model/bom/bom.ts#L278-L285)

**Section sources**
- [bom.ts:278-285](file://backend/src/model/bom/bom.ts#L278-L285)

### Automatic Version Increment Behavior and Duplicate Resolution
There is no automatic numeric increment of the version string. Instead:
- The version is provided by the caller.
- If the requested output+version already exists, the system updates the existing record rather than inserting a duplicate.
- If a unique code collision occurs while the output+version is free, the code is removed and the create operation retries.

This means “automatic increment” is better understood as “conflict resolution”: duplicate versions are merged into the existing record, not auto-incremented.

```mermaid
flowchart TD
Request["Create/Update with version"] --> UniqueCheck["Database unique constraint"]
UniqueCheck --> Duplicate{"Duplicate output+version?"}
Duplicate --> |No| CreateSuccess["Create succeeds"]
Duplicate --> |Yes| UpdatePath["Update existing BOM"]
UpdatePath --> CodeIssue{"Code also duplicated?"}
CodeIssue --> |Yes| RemoveCode["Remove kode and retry create"]
CodeIssue --> |No| ReturnUpdated["Return updated BOM"]
RemoveCode --> Retry["Retry create without kode"]
Retry --> CreateSuccess
```

**Diagram sources**
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)

**Section sources**
- [bom.ts:213-260](file://backend/src/model/bom/bom.ts#L213-L260)

### BOM Structure Integrity Checks
The model validates BOM item trees during creation and update:
- Root items must have `level = 1`.
- Child items must have `level = parent.level + 1`.
- Each child’s `parentBomItemId` must exist in the same BOM.
- Subassembly usage must not form cycles.

These checks ensure that the BOM tree is well-formed before persistence.

```mermaid
flowchart TD
Items["BOM items"] --> Nest["Build parent-child tree"]
Nest --> RootCheck{"Root level == 1?"}
RootCheck --> |No| LevelError["Invalid root level"]
RootCheck --> |Yes| ParentCheck["Parent exists in same BOM"]
ParentCheck --> |No| ParentError["Parent not found"]
ParentCheck --> |Yes| LevelChildCheck{"Child level == parent.level + 1?"}
LevelChildCheck --> |No| ChildLevelError["Invalid child level"]
LevelChildCheck --> |Yes| CycleCheck["Check subassembly cycles"]
CycleCheck --> |Cycle| CycleError["BOM_SIKLIKUS"]
CycleCheck --> |No| Accept["Accept tree"]
```

**Diagram sources**
- [bom.ts:106-129](file://backend/src/model/bom/bom.ts#L106-L129)
- [bom.ts:183-190](file://backend/src/model/bom/bom.ts#L183-L190)

**Section sources**
- [bom.ts:106-129](file://backend/src/model/bom/bom.ts#L106-L129)
- [bom.ts:183-190](file://backend/src/model/bom/bom.ts#L183-L190)

### BOM Explosion and Incomplete Handling
The resolver explodes a BOM into leaf material requirements:
- It resolves the effective BOM for the business date.
- It recursively expands subassemblies.
- It tracks ancestors to detect cycles during explosion.
- If a child BOM is missing or not effective, the explosion marks the result as incomplete rather than fabricating quantities.

```mermaid
flowchart TD
StartExplosion["Explode BOM for output"] --> ResolveEffective["Resolve effective BOM"]
ResolveEffective --> WalkChildren["Walk BOM items"]
WalkChildren --> IsLeaf{"Component is leaf item?"}
IsLeaf --> |Yes| Accumulate["Accumulate leaf quantity"]
IsLeaf --> |No| IsSubassembly{"Component is subassembly?"}
IsSubassembly --> |Yes| ResolveChild["Resolve child BOM"]
ResolveChild --> CycleCheck{"Cycle detected?"}
CycleCheck --> |Yes| ThrowCycle["Throw BOM_SIKLIKUS"]
CycleCheck --> |No| Recurse["Recurse into child"]
IsSubassembly --> |No| MarkIncomplete["Mark incomplete"]
Recurse --> Accumulate
Accumulate --> Done["Return lines + incomplete flag"]
```

**Diagram sources**
- [resolver.ts:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [resolver.ts:225-274](file://backend/src/model/bom/resolver.ts#L225-L274)

**Section sources**
- [resolver.ts:115-222](file://backend/src/model/bom/resolver.ts#L115-L222)
- [resolver.ts:225-274](file://backend/src/model/bom/resolver.ts#L225-L274)

## Dependency Analysis
The BOM subsystem depends on:
- Prisma schema constraints for uniqueness and referential integrity.
- Daily production results to determine lock state.
- Subassembly definitions to support recursive BOM expansion.

```mermaid
graph LR
Schema["Schema Constraints<br/>unique(output, version)"] --> Model["BOM Model"]
Production["Daily Production Results"] --> Model
Subassembly["Subassembly Master"] --> Resolver
Model --> Resolver
Controller["BOM Controller"] --> Model
Controller --> Resolver
```

**Diagram sources**
- [schema.prisma:969-1019](file://backend/prisma/schema.prisma#L969-L1019)
- [bom.ts:278-285](file://backend/src/model/bom/bom.ts#L278-L285)
- [resolver.ts:95-109](file://backend/src/model/bom/resolver.ts#L95-L109)

**Section sources**
- [schema.prisma:969-1019](file://backend/prisma/schema.prisma#L969-L1019)
- [bom.ts:278-285](file://backend/src/model/bom/bom.ts#L278-L285)
- [resolver.ts:95-109](file://backend/src/model/bom/resolver.ts#L95-L109)

## Performance Considerations
- BOM explosion uses recursion with a maximum depth guard to avoid excessive traversal.
- Effective BOM selection queries filter by active status and effective date range, then order by descending version and ID to pick the latest effective candidate.
- Tree nesting and flattening operations run in memory after fetching BOM items.
- Avoid updating locked BOMs; prefer creating new versions to preserve history and reduce complex reconciliation.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their meanings:
- **Duplicate output and version**: The requested combination of output and version already exists. The system will update the existing record rather than create a duplicate.
- **BOM not found**: No BOM matches the requested ID or effective query.
- **BOM not effective**: A BOM exists for the output but is not active or not valid at the business date.
- **Ambiguous BOM**: Multiple active and effective BOMs match the output and date; disable one or adjust effective dates.
- **BOM forms a cyclic component relationship**: A subassembly indirectly references itself through its own BOM components.
- **BOM locked**: The BOM has been used in production; do not modify items or version. Create a new version instead.
- **Invalid BOM structure**: Root level mismatch, invalid child level, or missing parent reference.

Recommended actions:
- For duplicates, review existing versions and decide whether to update the existing record or use a different version string.
- For effective date conflicts, adjust `berlakuMulai` and `berlakuSelesai` so only one BOM is effective for the target date.
- For locked BOMs, create a new version with a new version string and update downstream processes to use the new version.
- For structural errors, fix the BOM tree so roots are level 1 and each child’s level equals parent level plus one.

**Section sources**
- [bom controller:191-197](file://backend/src/controller/bom/bom.ts#L191-L197)
- [bom controller:267-275](file://backend/src/controller/bom/bom.ts#L267-L275)
- [resolver.ts:12-25](file://backend/src/model/bom/resolver.ts#L12-L25)
- [bom.ts:46-70](file://backend/src/model/bom/bom.ts#L46-L70)

## Conclusion
The BOM system enforces strong versioning and integrity rules:
- Versions are unique per output.
- Only active BOMs within effective date ranges are considered effective.
- Locked BOMs cannot be modified; changes require a new version.
- Duplicate version conflicts are resolved by updating the existing record.
- BOM trees are validated for correct levels and parent-child relationships.
- Explosion logic safely handles missing or inactive child BOMs by marking results incomplete.

Best practices:
- Treat BOM versions as immutable once used in production.
- Use meaningful version strings to communicate change intent.
- Manage effective dates carefully to avoid ambiguity.
- Keep BOM structures clean and hierarchical.
- Monitor explosion results for incomplete flags and resolve missing or inactive child BOMs promptly.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Version Management Scenarios
- **Scenario 1: Initial BOM creation**
  - Provide a unique output and version.
  - Set `isActive` appropriately.
  - Optionally set `berlakuMulai` and `berlakuSelesai`.
  - Define BOM items with valid levels and parents.

- **Scenario 2: Updating an existing BOM**
  - If the output+version already exists, the system updates the existing record.
  - If the BOM is locked, throw `BomTerkunciError`; create a new version instead.

- **Scenario 3: Effective date transition**
  - Deactivate old version or set `berlakuSelesai`.
  - Activate new version and set `berlakuMulai`.
  - Ensure only one effective BOM exists for the target date.

- **Scenario 4: Fixing structural errors**
  - Correct root level to 1.
  - Ensure child levels follow parent level plus one.
  - Verify all parent references exist within the same BOM.

**Section sources**
- [bom.ts:213-310](file://backend/src/model/bom/bom.ts#L213-L310)
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)