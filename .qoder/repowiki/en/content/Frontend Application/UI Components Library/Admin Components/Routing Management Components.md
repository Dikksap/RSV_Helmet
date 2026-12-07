# Routing Management Components

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261025100000_add_production_routing/migration.sql](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql)
- [20261026180000_multi_item_production_routing/migration.sql](file://backend/prisma/migrations/20261026180000_multi_item_production_routing/migration.sql)
- [20261026170000_dynamic_production_routing/migration.sql](file://backend/prisma/migrations/20261026170000_dynamic_production_routing/migration.sql)
- [backup_before_removal.sql](file://backend/backup_before_removal.sql)
</cite>

## Update Summary
**Changes Made**
- Updated document to reflect that production routing management components have been removed from the frontend
- Removed all references to deleted frontend components (ItemPicker, RoutingStageNode, RoutingStagePanel, types.ts, validation.ts)
- Updated project structure section to indicate missing frontend files
- Revised architecture overview to focus on backend schema and migrations only
- Updated dependency analysis to remove frontend component dependencies
- Maintained backend database schema documentation as it remains relevant for understanding the eliminated feature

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
This document previously covered production routing management components including item pickers, stage nodes, stage panels, and validation utilities. However, these components have been removed as part of the elimination of the production workflow system. The frontend components under `frontend/src/components/admin/RoutingProduksi` no longer exist, along with the main page controller at `frontend/src/pages/admin/RoutingProduksi.tsx`.

The backend database schema and migrations remain as historical records of the eliminated feature, showing how production routings and stages were designed to be stored. This document now serves as a reference for the removed functionality while documenting the remaining backend data structures.

## Project Structure
The routing feature was originally organized into focused modules, but all frontend components have been removed:

| Area | Status | Responsibility |
|---|---|---|
| `ItemPicker.tsx` | **REMOVED** | Was a searchable multi-select component for input and output items, with invalid-item highlighting. |
| `RoutingStageNode.tsx` | **REMOVED** | Was a visual node representing a single production stage, including status, summary, and ordering controls. |
| `RoutingStagePanel.tsx` | **REMOVED** | Was a side-panel editor for stage name, division, inputs, outputs, and validation feedback. |
| `types.ts` | **REMOVED** | Was shared TypeScript types, helpers, and layout utilities for stages and items. |
| `validation.ts` | **REMOVED** | Was rule engine for stage-level and global routing validation. |
| `RoutingProduksi.tsx` | **REMOVED** | Was the page controller managing divisions, items, routings, stages, validation, saving, and React Flow rendering. |
| Backend schema and migrations | **REMAINING** | Database model for `ProductionRouting`, `ProductionRoutingStage`, and their input/output item links. |

```mermaid
graph TB
Page["RoutingProduksi.tsx<br/>[REMOVED]"] --> Types["types.ts<br/>[REMOVED]"]
Page --> Validation["validation.ts<br/>[REMOVED]"]
Page --> Node["RoutingStageNode.tsx<br/>[REMOVED]"]
Page --> Panel["RoutingStagePanel.tsx<br/>[REMOVED]"]
Panel --> Picker["ItemPicker.tsx<br/>[REMOVED]"]
Page --> Schema["Backend schema<br/>ProductionRouting / ProductionRoutingStage"]
```

**Diagram sources**
- [schema.prisma:1327-1361](file://backend/prisma/schema.prisma#L1327-L1361)

## Core Components
All core frontend components have been removed from the codebase. The following sections document what existed historically:

### ItemPicker
**Status: REMOVED**
- Purpose: Allow users to select multiple items for stage inputs or outputs.
- Key behaviors:
  - Filters items by code and name.
  - Displays selected items as removable tags.
  - Highlights invalid selections using an `invalidIds` set.
  - Provides search input and empty-state hints.
- Integration: Used inside `RoutingStagePanel` for both input and output item selection.

### RoutingStageNode
**Status: REMOVED**
- Purpose: Render a single stage node in the visual workflow.
- Key behaviors:
  - Shows stage index, title, division name, input/output summaries, and issue count.
  - Exposes move-up/move-down, edit, duplicate, and delete actions via callbacks.
  - Uses React Flow handles to visually connect stages.
- Integration: Registered as a custom node type in the page's React Flow setup.

### RoutingStagePanel
**Status: REMOVED**
- Purpose: Edit a stage's name, division, input items, and output items.
- Key behaviors:
  - Maintains a local draft state.
  - Computes allowed input/output items based on previous stage outputs and division membership.
  - Runs validation against all stages and shows per-stage and next-stage issues.
  - Prevents accidental close when changes are unsaved.
- Integration: Opens when a stage is edited; saves draft back to parent state.

### types.ts
**Status: REMOVED**
- Purpose: Define shared types and helpers for routing data.
- Key exports:
  - `RoutingStageForm`: Stage form shape with key, name, division, input/output IDs, and position.
  - `RoutingItem`: Lightweight item representation used across UI.
  - `StageFlowNode`: React Flow node type for stage nodes.
  - Layout helpers: `layoutPosition`, `NODE_WIDTH`, `NODE_GAP`.
  - Serialization helper: `serializeStages` for dirty-state comparison.

### validation.ts
**Status: REMOVED**
- Purpose: Validate routing configurations.
- Rules enforced:
  - Minimum two stages.
  - Stage name required and length-limited.
  - Division required.
  - Input and output duplicates not allowed.
  - Non-last stages require at least one output.
  - Output items must be of type SM and belong to the selected division.
  - First-stage inputs must belong to the selected division.
  - Non-first-stage inputs must match previous stage outputs.

## Architecture Overview
The routing page coordination has been completely removed. The frontend components that managed master data loading, stage editing, validation, and persistence no longer exist. Only the backend database schema remains as a record of the eliminated feature.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "RoutingProduksi.tsx<br/>[REMOVED]"
participant Panel as "RoutingStagePanel.tsx<br/>[REMOVED]"
participant Picker as "ItemPicker.tsx<br/>[REMOVED]"
participant Validator as "validation.ts<br/>[REMOVED]"
participant API as "ERP API"
participant DB as "Database"
Note over User,DB : All frontend components have been removed<br/>Only backend schema remains
```

## Detailed Component Analysis

### Visual Workflow Builder
**Status: REMOVED**
The page previously used React Flow to render stages as nodes and connect them with edges. Edges were computed from stage order, and mismatched dependencies were highlighted with dashed red lines.

Key behaviors that no longer exist:
- Nodes were created from `stages` with computed titles, division names, input/output summaries, and validation issues.
- Edges connected each stage to the next; edge color and dash style reflected whether inputs match previous outputs.
- Dragging a node updated its position but did not change business order.
- Move buttons updated the stage array order and recomputed positions.

### Drag-and-Drop Stage Ordering
**Status: REMOVED**
Canvas drag operations that updated only node position while keeping business order unchanged have been removed. Explicit ordering through move-up/move-down buttons no longer exists.

### Dependency Management Between Stages
**Status: REMOVED**
Validation rules that enforced matching each stage's input items to the previous stage's output items have been removed from the frontend.

### Stage Configuration Panel
**Status: REMOVED**
The panel that computed allowed items dynamically has been removed. It previously calculated:
- For the first stage, allowed inputs were items belonging to the selected division.
- For later stages, allowed inputs were the previous stage's outputs.
- Allowed outputs were items of type SM belonging to the selected division.

### Creating Production Routings
**Status: REMOVED**
The typical workflow for creating production routings no longer exists:
1. Load master data: divisions, items, existing routings.
2. Choose an existing routing or start fresh.
3. Add stages and configure each stage's name, division, inputs, and outputs.
4. Use move controls to establish the correct production sequence.
5. Review validation messages and fix issues.
6. Save to create a new version.

### Defining Stage Sequences
**Status: REMOVED**
Sequence definition through stage array ordering and move controls has been removed.

### Setting Up Quality Gates
**Status: REMOVED**
Quality gate modeling through stage outputs validation has been removed.

### Validating Routing Configurations
**Status: REMOVED**
Validation that ran whenever stages changed has been removed from the frontend.

### Routing Versioning, Change Management, and Impact Analysis
**Status: REMOVED**
Versioning, change management, and impact analysis features have been removed from the frontend interface.

## Dependency Analysis
Frontend dependencies have been completely removed:
- `@xyflow/react` integration for visual graph rendering no longer exists.
- Shared types and validation imports from the routing components directory have been removed.
- API functions for fetching divisions, items, and routings are no longer present in the frontend.

Backend dependencies remain as historical records:
- `ProductionRouting` stored routing metadata and version.
- `ProductionRoutingStage` stored stage sequence, division, and links to input/output items.
- Migrations evolved from single input/output item columns to separate join tables supporting multiple items per stage.

```mermaid
graph LR
Frontend["Frontend Components<br/>[ALL REMOVED]"] --> Types["types.ts<br/>[REMOVED]"]
Frontend --> Validation["validation.ts<br/>[REMOVED]"]
Frontend --> Page["RoutingProduksi.tsx<br/>[REMOVED]"]
Page --> API["ERP API"]
API --> DB["Database"]
DB --> Schema["schema.prisma"]
Schema --> Migrations["Migrations"]
```

**Diagram sources**
- [schema.prisma:1327-1361](file://backend/prisma/schema.prisma#L1327-L1361)

## Performance Considerations
Performance considerations for the removed components:
- Memoization: The page previously memoized item maps and validation results to avoid recomputation on every render.
- Filtering and sorting: `ItemPicker` filtered and sorted items locally; keep the item list reasonable in size.
- Canvas interactions: Dragging updated only positions; business order changes were explicit and minimal.
- Validation scope: Validation ran over the current stage array; avoid unnecessary stage mutations during edits.

## Troubleshooting Guide
Common issues that no longer apply since the components have been removed:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Save blocked with validation errors | Missing stage name, division, or invalid inputs/outputs | Component no longer exists - routing management has been removed |
| Red dashed edges between stages | Current stage inputs do not match previous stage outputs | Component no longer exists - routing management has been removed |
| Output items marked "Tidak sesuai" | Output item is not type SM or does not belong to selected division | Component no longer exists - routing management has been removed |
| Cannot switch routings | Unsaved changes exist | Component no longer exists - routing management has been removed |
| Loading error displayed | API call failed | Component no longer exists - routing management has been removed |

## Conclusion
The routing management components have been completely removed from the frontend as part of the elimination of the production workflow system. All user-facing components including item pickers, stage nodes, stage panels, and validation utilities are no longer present in the codebase. The backend database schema and migrations remain as historical records showing how production routings and stages were designed to be stored, but there is no active frontend implementation for managing these routings.

## Appendices

### Backend Data Model Summary
The backend database schema remains as a record of the eliminated feature:
- `ProductionRouting`: Stored routing identity and version.
- `ProductionRoutingStage`: Stored stage sequence, division, and links to input/output items.
- `ProductionRoutingStageInput` and `ProductionRoutingStageOutput`: Join tables for multiple items per stage.

```mermaid
erDiagram
PRODUCTION_ROUTING {
int id PK
int version
boolean isActive
}
PRODUCTION_ROUTING_STAGE {
int id PK
int routingId FK
string stage
int sequence
int divisiId FK
}
PRODUCTION_ROUTING_STAGE_INPUT {
int id PK
int routingStageId FK
int itemId FK
}
PRODUCTION_ROUTING_STAGE_OUTPUT {
int id PK
int routingStageId FK
int itemId FK
}
ITEM {
int id PK
string kode
string nama
string unit
int divisiId
string jenis
}
PRODUCTION_ROUTING ||--o{ PRODUCTION_ROUTING_STAGE : "has many stages"
PRODUCTION_ROUTING_STAGE ||--o{ PRODUCTION_ROUTING_STAGE_INPUT : "has many inputs"
PRODUCTION_ROUTING_STAGE ||--o{ PRODUCTION_ROUTING_STAGE_OUTPUT : "has many outputs"
ITEM ||--o{ PRODUCTION_ROUTING_STAGE_INPUT : "referenced by"
ITEM ||--o{ PRODUCTION_ROUTING_STAGE_OUTPUT : "referenced by"
```

**Diagram sources**
- [schema.prisma:1327-1361](file://backend/prisma/schema.prisma#L1327-L1361)

### Migration History
The database migrations show the evolution of the routing schema before the feature was eliminated:

1. Initial creation with single input/output item columns
2. Dynamic routing updates
3. Multi-item support with separate join tables
4. Final cleanup removing single-item columns

**Section sources**
- [20261025100000_add_production_routing/migration.sql:31-54](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql#L31-L54)
- [20261026180000_multi_item_production_routing/migration.sql:1-46](file://backend/prisma/migrations/20261026180000_multi_item_production_routing/migration.sql#L1-L46)
- [20261026170000_dynamic_production_routing/migration.sql:1-3](file://backend/prisma/migrations/20261026170000_dynamic_production_routing/migration.sql#L1-L3)