# Production Workflow System

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [resolver.ts](file://backend/src/model/bom/resolver.ts)
- [barang.status.ts](file://backend/src/model/barang/barang.status.ts)
- [PRD.md](file://.agents/PRD.md)
</cite>

## Update Summary
**Changes Made**
- Removed all references to the 'Catatan Produksi Harian' (Daily Production Notes) module and related production planning, scheduling, material consumption tracking, quality control, and daily production recording functionality
- Updated architecture diagrams to reflect the streamlined scope without daily production modules
- Revised component analysis to focus on core BOM, routing, and item management features that remain in the application
- Removed examples and code references from deleted modules including hasilProduksiHarian, wipTransfer, and production order controllers
- Simplified dependency analysis to reflect current application boundaries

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
This document explains the streamlined production workflow system in RSV Helmet, focusing on the remaining core functionality after the removal of the Daily Production Notes module. The system now centers around Bill of Materials definition, dynamic routing, and item lifecycle management with status transitions. It focuses on how the codebase models state machines for item status transitions and how global routing stages are resolved.

The system is built around append-only ledger tables (`InventoryMovement`, `StokItemMutasi`), transactional model functions, and explicit state transitions enforced by database constraints and business logic.

## Project Structure
The production workflow now spans a reduced set of backend modules:

- **Master data**: Items, Product Variants, Divisions, Inventory Locations, Statuses.
- **BOM layer**: Hierarchical BOMs with subassemblies, versioning, effective-date resolution, and cycle detection.
- **Routing layer**: Global active routings with ordered stages, input/output items, and division ownership.
- **Item lifecycle**: Status transitions and audit history for physical items.

```mermaid
graph TB
Master["Master Data<br/>Items, Variants, Divisions"] --> BOM["BOM Layer<br/>Hierarchical & Effective"]
Master --> Routing["Routing Layer<br/>Global Active Stages"]
BOM --> ItemLifecycle["Item Lifecycle<br/>Status Transitions"]
Routing --> ItemLifecycle
```

**Diagram sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Core Components
The streamlined production workflow is composed of these core components:

| Component | Responsibility | Key Models / Functions |
|---|---|---|
| BOM Definition | Define hierarchical product structures with subassemblies, versions, validity windows, scrap, and hierarchy validation. | `Bom`, `BomItem`, `Subassembly`, `createBom`, `updateBom`, `explodeVariantBom`, `explodeSubassemblyBom` |
| Dynamic Routing | Define global active production stages with sequence, division ownership, and multi-input/multi-output mapping. | `ProductionRouting`, `ProductionRoutingStage`, `ProductionRoutingStageInput`, `ProductionRoutingStageOutput` |
| Item Lifecycle | Enforce allowed status transitions and audit history for physical items. | `Barang`, `StatusBarang`, `RiwayatBarang`, `updateBarangStatus` |

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Architecture Overview
The streamlined production workflow follows a simplified layered architecture:

1. **Master data** defines what can be produced and where it moves.
2. **BOM + routing** define theoretical requirements and physical flow.
3. **Item lifecycle** enforces status transitions and maintains audit history.

```mermaid
sequenceDiagram
participant Planner as "Planner"
participant BOMAPI as "BOM API"
participant Model as "Model Layer"
participant DB as "Database"
Planner->>BOMAPI : Create/update BOM
BOMAPI->>Model : createBom()
Model->>DB : Insert BOM + items
Planner->>BOMAPI : GET effective BOM
BOMAPI->>Model : resolveEffectiveBom()
Model->>DB : Query active BOMs
Model-->>BOMAPI : Resolved BOM lines
```

**Diagram sources**
- [bom.ts:139-163](file://backend/src/model/bom/bom.ts#L139-L163)
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)

## Detailed Component Analysis

### Bill of Materials (BOM)
The BOM supports hierarchical definitions where an output can be either a final product variant or a subassembly. Each BOM has a version, optional validity window, and a tree of components that may reference raw items or other subassemblies.

Key behaviors:
- **Hierarchy validation**: Parent-child relationships must match declared levels within the same BOM.
- **Cycle detection**: Subassembly chains cannot recursively reference their own output.
- **Versioning and locking**: If a BOM is referenced by production transactions, direct updates are blocked; changes require a new version.
- **Effective BOM resolution**: For planning and reporting, only active BOMs valid at the business date are selected. Ambiguity is rejected rather than silently choosing one.
- **Explosion**: The resolver expands subassemblies recursively, applies scrap percentages, and reports incomplete expansions when child BOMs are missing or not effective.

```mermaid
flowchart TD
Start(["Create/Update BOM"]) --> ValidateHierarchy["Validate parent-child levels"]
ValidateHierarchy --> CheckCycle{"Subassembly cycle?"}
CheckCycle --> |Yes| RejectCycle["Reject with BOM_SIKLIKUS"]
CheckCycle --> |No| PersistBOM["Persist BOM header"]
PersistBOM --> PersistTree["Persist BOM item tree"]
PersistTree --> ResolveEffective["Resolve effective BOM by date"]
ResolveEffective --> Explode["Explode to leaf materials"]
Explode --> Incomplete{"Missing child BOM?"}
Incomplete --> |Yes| MarkIncomplete["Mark explosion incomplete"]
Incomplete --> |No| ReturnLines["Return sorted leaf lines"]
```

**Diagram sources**
- [bom.ts:139-163](file://backend/src/model/bom/bom.ts#L139-L163)
- [bom.ts:165-190](file://backend/src/model/bom/bom.ts#L165-L190)
- [bom.ts:213-259](file://backend/src/model/bom/bom.ts#L213-L259)
- [bom.ts:262-309](file://backend/src/model/bom/bom.ts#L262-L309)
- [resolver.ts:56-93](file://backend/src/model/bom/resolver.ts#L56-L93)
- [resolver.ts:115-221](file://backend/src/model/bom/resolver.ts#L115-L221)
- [resolver.ts:225-274](file://backend/src/model/bom/resolver.ts#L225-L274)

Concrete usage examples:
- Creating a BOM for a product variant or subassembly with nested children and scrap.
- Updating a BOM safely: if referenced by production, the system forces a new version instead of mutating historical requirements.
- Resolving the effective BOM for a given business date and exploding it into leaf material requirements.

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [resolver.ts:1-275](file://backend/src/model/bom/resolver.ts#L1-L275)

### Dynamic Routing System
Routing defines the physical flow of production across divisions. The current implementation uses a single active global routing with multiple stages. Each stage has:
- A sequence number.
- A division responsible for the stage.
- Multiple allowed input items.
- Multiple allowed output items.

```mermaid
classDiagram
class ProductionRouting {
+id
+version
+isActive
+stages[]
}
class ProductionRoutingStage {
+id
+routingId
+stage
+sequence
+divisiId
+inputItems[]
+outputItems[]
}
class ProductionRoutingStageInput {
+id
+routingStageId
+itemId
}
class ProductionRoutingStageOutput {
+id
+routingStageId
+itemId
}
ProductionRouting "1" --> "*" ProductionRoutingStage : "has stages"
ProductionRoutingStage "1" --> "*" ProductionRoutingStageInput : "accepts inputs"
ProductionRoutingStage "1" --> "*" ProductionRoutingStageOutput : "produces outputs"
```

**Diagram sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

Concrete usage examples:
- Seeding a global routing with multiple branches and assigning each stage to a division.
- Adding a final assembly stage whose inputs come from the previous stage's outputs.
- Validating WIP transfers against active routing so that only items allowed as outputs of a source division can move forward.

**Section sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

### Item Lifecycle and Status Management
Physical items are modeled by `Barang`, which carries a dynamic status and history. The item lifecycle enforces allowed status transitions and maintains comprehensive audit trails.

Key behaviors:
- **Status validation**: All status transitions are validated against predefined rules.
- **Audit history**: Every status change is recorded with timestamps and user information.
- **Dynamic states**: Items can have different statuses based on their production context.

```mermaid
stateDiagram-v2
[*] --> CREATED
CREATED --> IN_PROGRESS : "start production"
IN_PROGRESS --> COMPLETED : "finish production"
COMPLETED --> CLOSED : "finalize"
CREATED --> CANCELLED : "cancel"
IN_PROGRESS --> CANCELLED : "cancel"
COMPLETED --> CANCELLED : "cancel"
```

**Diagram sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)

Concrete usage examples:
- Recording status transitions for physical items during production.
- Validating that transitions follow allowed paths defined by status transition rules.
- Maintaining complete audit history for compliance and traceability.

**Section sources**
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)

## Dependency Analysis
The streamlined production workflow has clear dependency boundaries:

- **BOM depends on master data**: Items, Subassemblies, Product Variants.
- **Routing depends on Divisions and Items**: Stages map to divisions and declare allowed input/output items.
- **Item lifecycle depends on master data and status transitions**: Physical items inherit properties from master data and follow status transition rules.

```mermaid
graph LR
BOM["BOM"] --> ItemLifecycle["Item Lifecycle"]
Routing["Routing"] --> ItemLifecycle
Master["Master Data"] --> BOM
Master["Master Data"] --> Routing
Master["Master Data"] --> ItemLifecycle
```

**Diagram sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:32-115](file://backend/prisma/schema.prisma#L32-L115)

## Performance Considerations
- **Append-only ledgers**: `InventoryMovement` and `StokItemMutasi` avoid in-place updates, improving auditability but requiring efficient indexes and aggregation queries.
- **Transaction boundaries**: Critical operations wrap multiple writes in `$transaction`, reducing race conditions and partial state.
- **BOM explosion depth**: The resolver limits recursion depth and marks incomplete explosions when child BOMs are missing, preventing runaway computation.

## Troubleshooting Guide
Common issues and how the system handles them:

| Issue | Symptom | Resolution |
|---|---|---|
| Missing material for production | `WipKurangError` during daily production | Review automatic request creation; approve or manually fulfill the request before retrying. |
| Invalid BOM update | `BomTerkunciError` when changing a referenced BOM | Create a new BOM version instead of editing the existing one. |
| Ambiguous effective BOM | `BOM_AMBIGU` during planning | Deactivate one of the overlapping effective BOMs or adjust validity dates. |
| Invalid status transition | Error when updating item status | Ensure the transition is allowed by `StatusTransition` rules and the target status is active. |
| Negative inventory balance | Movement posted incorrectly | Avoid bypassing inventory helpers; use approved APIs and check reversal/reconciliation reports. |

**Section sources**
- [bom.ts:46-70](file://backend/src/model/bom/bom.ts#L46-L70)
- [bom.ts:262-309](file://backend/src/model/bom/bom.ts#L262-L309)
- [resolver.ts:12-25](file://backend/src/model/bom/resolver.ts#L12-L25)
- [resolver.ts:77-93](file://backend/src/model/bom/resolver.ts#L77-L93)
- [barang.status.ts:89-171](file://backend/src/model/barang/barang.status.ts#L89-L171)

## Conclusion
RSV Helmet's streamlined production workflow focuses on robust master data management, hierarchical BOMs, global dynamic routing, and strict item lifecycle controls. The system enforces state machines for item status transitions, prevents inconsistent inventory changes through append-only ledgers, and provides clear separation between BOM definition, routing configuration, and item management. When extending the system, preserve these patterns: validate state transitions, resolve effective BOMs and routings explicitly, keep inventory movements append-only, and ensure approvals and allocations are atomic.