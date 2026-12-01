# Routing Management Components

<cite>
**Referenced Files in This Document**   
- [ItemPicker.tsx](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx)
- [RoutingStageNode.tsx](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx)
- [RoutingStagePanel.tsx](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx)
- [types.ts](file://frontend/src/components/admin/RoutingProduksi/types.ts)
- [validation.ts](file://frontend/src/components/admin/RoutingProduksi/validation.ts)
- [RoutingProduksi.tsx](file://frontend/src/pages/admin/RoutingProduksi.tsx)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261025100000_add_production_routing/migration.sql](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql)
- [20261026180000_multi_item_production_routing/migration.sql](file://backend/prisma/migrations/20261026180000_multi_item_production_routing/migration.sql)
- [seed-production-flow.ts](file://backend/prisma/seed-production-flow.ts)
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
This document explains the production routing management components used to build, validate, and version dynamic production routings. The system provides:

- A visual workflow builder where stages are represented as nodes connected by dependency edges.
- Drag-and-drop canvas layout for stage positioning, while business order is controlled explicitly through move operations.
- Stage configuration through a side panel that enforces input/output item rules per division.
- Shared type definitions and validation logic for routing constraints.
- Versioned routing persistence with change tracking and impact analysis between adjacent stages.

The frontend components live under `frontend/src/components/admin/RoutingProduksi`, with the main page orchestrating state, API calls, and React Flow visualization. Backend schema and migrations define how routings and stages are stored.

## Project Structure
The routing feature is organized into focused modules:

| Area | Responsibility |
|---|---|
| `ItemPicker.tsx` | Searchable multi-select component for input and output items, with invalid-item highlighting. |
| `RoutingStageNode.tsx` | Visual node representing a single production stage, including status, summary, and ordering controls. |
| `RoutingStagePanel.tsx` | Side-panel editor for stage name, division, inputs, outputs, and validation feedback. |
| `types.ts` | Shared TypeScript types, helpers, and layout utilities for stages and items. |
| `validation.ts` | Rule engine for stage-level and global routing validation. |
| `RoutingProduksi.tsx` | Page controller managing divisions, items, routings, stages, validation, saving, and React Flow rendering. |
| Backend schema and migrations | Database model for `ProductionRouting`, `ProductionRoutingStage`, and their input/output item links. |

```mermaid
graph TB
Page["RoutingProduksi.tsx<br/>Page controller"] --> Types["types.ts<br/>Shared types and helpers"]
Page --> Validation["validation.ts<br/>Routing rules"]
Page --> Node["RoutingStageNode.tsx<br/>Visual stage node"]
Page --> Panel["RoutingStagePanel.tsx<br/>Stage editor"]
Panel --> Picker["ItemPicker.tsx<br/>Item selection UI"]
Page --> Schema["Backend schema<br/>ProductionRouting / ProductionRoutingStage"]
```

**Diagram sources**
- [RoutingProduksi.tsx:75-180](file://frontend/src/pages/admin/RoutingProduksi.tsx#L75-L180)
- [types.ts:4-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L4-L83)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [RoutingStagePanel.tsx:35-116](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L35-L116)
- [ItemPicker.tsx:19-149](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx#L19-L149)
- [schema.prisma:1327-1361](file://backend/prisma/schema.prisma#L1327-L1361)

**Section sources**
- [RoutingProduksi.tsx:75-180](file://frontend/src/pages/admin/RoutingProduksi.tsx#L75-L180)
- [types.ts:4-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L4-L83)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)
- [schema.prisma:1327-1361](file://backend/prisma/schema.prisma#L1327-L1361)

## Core Components
This section summarizes each core component’s purpose, props, behavior, and integration points.

### ItemPicker
- Purpose: Allow users to select multiple items for stage inputs or outputs.
- Key behaviors:
  - Filters items by code and name.
  - Displays selected items as removable tags.
  - Highlights invalid selections using an `invalidIds` set.
  - Provides search input and empty-state hints.
- Integration: Used inside `RoutingStagePanel` for both input and output item selection.

**Section sources**
- [ItemPicker.tsx:5-149](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx#L5-L149)

### RoutingStageNode
- Purpose: Render a single stage node in the visual workflow.
- Key behaviors:
  - Shows stage index, title, division name, input/output summaries, and issue count.
  - Exposes move-up/move-down, edit, duplicate, and delete actions via callbacks.
  - Uses React Flow handles to visually connect stages.
- Integration: Registered as a custom node type in the page’s React Flow setup.

**Section sources**
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [RoutingProduksi.tsx:56-56](file://frontend/src/pages/admin/RoutingProduksi.tsx#L56-L56)

### RoutingStagePanel
- Purpose: Edit a stage’s name, division, input items, and output items.
- Key behaviors:
  - Maintains a local draft state.
  - Computes allowed input/output items based on previous stage outputs and division membership.
  - Runs validation against all stages and shows per-stage and next-stage issues.
  - Prevents accidental close when changes are unsaved.
- Integration: Opens when a stage is edited; saves draft back to parent state.

**Section sources**
- [RoutingStagePanel.tsx:20-116](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L20-L116)
- [RoutingStagePanel.tsx:142-313](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L142-L313)

### types.ts
- Purpose: Define shared types and helpers for routing data.
- Key exports:
  - `RoutingStageForm`: Stage form shape with key, name, division, input/output IDs, and position.
  - `RoutingItem`: Lightweight item representation used across UI.
  - `StageFlowNode`: React Flow node type for stage nodes.
  - Layout helpers: `layoutPosition`, `NODE_WIDTH`, `NODE_GAP`.
  - Serialization helper: `serializeStages` for dirty-state comparison.
- Integration: Consumed by all routing components and the page controller.

**Section sources**
- [types.ts:4-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L4-L83)

### validation.ts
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
- Output: Per-stage issues, global issues, and total issue count.

**Section sources**
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

## Architecture Overview
The routing page coordinates master data loading, stage editing, validation, and persistence. It renders a React Flow canvas with custom stage nodes and a side panel editor.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "RoutingProduksi.tsx"
participant Panel as "RoutingStagePanel.tsx"
participant Picker as "ItemPicker.tsx"
participant Validator as "validation.ts"
participant API as "ERP API"
participant DB as "Database"
User->>Page : Load page
Page->>API : getDivisi(), getItems(), listProductionRoutings()
API-->>Page : Divisions, Items, Routings
Page->>Page : Build stages and item map
User->>Page : Add/Edit stage
Page->>Panel : Open stage editor
Panel->>Validator : validateRouting(stages, itemById)
Validator-->>Panel : stageIssues, globalIssues
User->>Panel : Save draft
Panel-->>Page : Apply draft
User->>Page : Save routing
Page->>Validator : validateRouting(stages, itemById)
alt Valid
Page->>API : saveProductionRouting(payload, activeRouting.id)
API->>DB : Create new version
DB-->>API : Updated routing
API-->>Page : New version info
Page->>API : Reload data
Page-->>User : Success notice
else Invalid
Page-->>User : Show validation errors
end
```

**Diagram sources**
- [RoutingProduksi.tsx:131-180](file://frontend/src/pages/admin/RoutingProduksi.tsx#L131-L180)
- [RoutingProduksi.tsx:340-379](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L379)
- [RoutingStagePanel.tsx:100-116](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L100-L116)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

## Detailed Component Analysis

### Visual Workflow Builder
The page uses React Flow to render stages as nodes and connects them with edges. Edges are computed from stage order, and mismatched dependencies are highlighted with dashed red lines.

Key behaviors:
- Nodes are created from `stages` with computed titles, division names, input/output summaries, and validation issues.
- Edges connect each stage to the next; edge color and dash style reflect whether inputs match previous outputs.
- Dragging a node updates its position but does not change business order.
- Move buttons update the stage array order and recompute positions.

```mermaid
flowchart TD
Start(["Render stages"]) --> ComputeEdges["Compute edges from stage order"]
ComputeEdges --> CheckMatch{"Inputs match previous outputs?"}
CheckMatch --> |Yes| SolidEdge["Solid gray edge"]
CheckMatch --> |No| DashedRedEdge["Dashed red edge"]
SolidEdge --> DisplayCanvas["Display React Flow canvas"]
DashedRedEdge --> DisplayCanvas
DisplayCanvas --> UserDrag["User drags node"]
UserDrag --> UpdatePosition["Update node position only"]
DisplayCanvas --> UserMove["User clicks move up/down"]
UserMove --> UpdateOrder["Reorder stages and reposition nodes"]
```

**Diagram sources**
- [RoutingProduksi.tsx:185-198](file://frontend/src/pages/admin/RoutingProduksi.tsx#L185-L198)
- [RoutingProduksi.tsx:259-294](file://frontend/src/pages/admin/RoutingProduksi.tsx#L259-L294)
- [RoutingProduksi.tsx:632-657](file://frontend/src/pages/admin/RoutingProduksi.tsx#L632-L657)

**Section sources**
- [RoutingProduksi.tsx:185-198](file://frontend/src/pages/admin/RoutingProduksi.tsx#L185-L198)
- [RoutingProduksi.tsx:259-294](file://frontend/src/pages/admin/RoutingProduksi.tsx#L259-L294)
- [RoutingProduksi.tsx:632-657](file://frontend/src/pages/admin/RoutingProduksi.tsx#L632-L657)

### Drag-and-Drop Stage Ordering
- Canvas drag: Updates only node position; business order remains unchanged.
- Explicit ordering: Move-up/move-down buttons reorder the stage array and recalculate positions.
- Duplicate and remove: Duplicate creates a copy with a suffix and opens its editor; remove asks for confirmation and shifts subsequent stages.

```mermaid
flowchart TD
Action["User action"] --> Drag["Drag node"]
Action --> Move["Click move up/down"]
Action --> Duplicate["Duplicate stage"]
Action --> Remove["Remove stage"]
Drag --> PositionOnly["Update position only"]
Move --> Reorder["Reorder stages<br/>Recalculate positions"]
Duplicate --> CopyStage["Create copy with suffix<br/>Open editor"]
Remove --> Confirm["Confirm deletion"]
Confirm --> Delete["Remove stage<br/>Shift indices"]
```

**Diagram sources**
- [RoutingProduksi.tsx:222-271](file://frontend/src/pages/admin/RoutingProduksi.tsx#L222-L271)
- [RoutingProduksi.tsx:640-644](file://frontend/src/pages/admin/RoutingProduksi.tsx#L640-L644)

**Section sources**
- [RoutingProduksi.tsx:222-271](file://frontend/src/pages/admin/RoutingProduksi.tsx#L222-L271)
- [RoutingProduksi.tsx:640-644](file://frontend/src/pages/admin/RoutingProduksi.tsx#L640-L644)

### Dependency Management Between Stages
Dependencies are enforced by matching each stage’s input items to the previous stage’s output items.

Validation rules:
- First stage inputs must belong to the selected division.
- Subsequent stage inputs must be present in the previous stage’s outputs.
- Output items must be of type SM and belong to the selected division.
- Duplicates in inputs or outputs are rejected.

```mermaid
flowchart TD
Start(["Validate stages"]) --> MinStages{"At least two stages?"}
MinStages --> |No| GlobalIssue["Add global issue"]
MinStages --> |Yes| LoopStages["Loop stages by index"]
LoopStages --> NameCheck["Check stage name and division"]
NameCheck --> InputOutputChecks["Check input/output counts and duplicates"]
InputOutputChecks --> OutputRules["Validate output items: type SM and division match"]
OutputRules --> FirstStage{"Index is first?"}
FirstStage --> |Yes| FirstInputRules["First-stage inputs must belong to division"]
FirstStage --> |No| PrevOutputs["Inputs must match previous outputs"]
FirstInputRules --> NextStage["Collect per-stage issues"]
PrevOutputs --> NextStage
NextStage --> Result["Return stageIssues, globalIssues, issueCount"]
```

**Diagram sources**
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

**Section sources**
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

### Stage Configuration Panel
The panel computes allowed items dynamically:
- For the first stage, allowed inputs are items belonging to the selected division.
- For later stages, allowed inputs are the previous stage’s outputs.
- Allowed outputs are items of type SM belonging to the selected division.
- Invalid selections are highlighted and explained.

```mermaid
flowchart TD
OpenPanel["Open stage editor"] --> Draft["Initialize draft from stage"]
Draft --> AllowedInputs["Compute allowed inputs:<br/>first stage → division items<br/>other stages → previous outputs"]
AllowedInputs --> AllowedOutputs["Compute allowed outputs:<br/>SM items of selected division"]
AllowedOutputs --> InvalidIds["Mark invalid input/output IDs"]
InvalidIds --> Validate["Run validateRouting"]
Validate --> Feedback["Show per-stage and next-stage issues"]
Feedback --> SaveDraft["Save draft to parent state"]
```

**Diagram sources**
- [RoutingStagePanel.tsx:60-116](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L60-L116)
- [RoutingStagePanel.tsx:218-255](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L218-L255)

**Section sources**
- [RoutingStagePanel.tsx:60-116](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L60-L116)
- [RoutingStagePanel.tsx:218-255](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L218-L255)

### Creating Production Routings
Typical workflow:
1. Load master data: divisions, items, existing routings.
2. Choose an existing routing or start fresh.
3. Add stages and configure each stage’s name, division, inputs, and outputs.
4. Use move controls to establish the correct production sequence.
5. Review validation messages and fix issues.
6. Save to create a new version.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "RoutingProduksi.tsx"
participant Panel as "RoutingStagePanel.tsx"
participant Validator as "validation.ts"
User->>Page : Select or create routing
Page->>Page : Initialize stages
User->>Page : Add stage
Page->>Panel : Open editor
User->>Panel : Configure name, division, inputs, outputs
Panel->>Validator : validateRouting
Validator-->>Panel : Issues
User->>Page : Move stages to correct order
User->>Page : Save
Page->>Validator : Final validation
alt Valid
Page->>Page : Persist new version
else Invalid
Page-->>User : Block save and show issues
end
```

**Diagram sources**
- [RoutingProduksi.tsx:99-129](file://frontend/src/pages/admin/RoutingProduksi.tsx#L99-L129)
- [RoutingProduksi.tsx:273-294](file://frontend/src/pages/admin/RoutingProduksi.tsx#L273-L294)
- [RoutingProduksi.tsx:340-379](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L379)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

**Section sources**
- [RoutingProduksi.tsx:99-129](file://frontend/src/pages/admin/RoutingProduksi.tsx#L99-L129)
- [RoutingProduksi.tsx:273-294](file://frontend/src/pages/admin/RoutingProduksi.tsx#L273-L294)
- [RoutingProduksi.tsx:340-379](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L379)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

### Defining Stage Sequences
- Sequence is defined by the stage array order, not by canvas layout.
- Move controls adjust the order and recalculate node positions.
- Edges visualize dependency correctness; mismatched edges indicate invalid sequences.

**Section sources**
- [RoutingProduksi.tsx:259-271](file://frontend/src/pages/admin/RoutingProduksi.tsx#L259-L271)
- [RoutingProduksi.tsx:185-198](file://frontend/src/pages/admin/RoutingProduksi.tsx#L185-L198)

### Setting Up Quality Gates
Quality gates are modeled as stages whose outputs must be valid SM items belonging to the selected division. Validation ensures:
- Output items are of type SM.
- Output items belong to the chosen division.
- Each non-final stage has at least one output.

These rules act as quality gates because downstream stages can only consume validated outputs.

**Section sources**
- [validation.ts:35-57](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L35-L57)
- [RoutingStagePanel.tsx:67-83](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L67-L83)

### Validating Routing Configurations
Validation runs whenever stages change:
- Global checks: minimum number of stages.
- Per-stage checks: name, division, input/output presence, duplicates, item type/division rules, and dependency continuity.
- UI feedback includes badges, alerts, and clickable issue entries that open the relevant stage editor.

**Section sources**
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)
- [RoutingProduksi.tsx:180-182](file://frontend/src/pages/admin/RoutingProduksi.tsx#L180-L182)
- [RoutingProduksi.tsx:494-532](file://frontend/src/pages/admin/RoutingProduksi.tsx#L494-L532)

### Routing Versioning, Change Management, and Impact Analysis
Versioning:
- Saving a routing creates a new version.
- The page displays the active version and allows switching among available routings.
- Dirty-state detection prevents accidental loss of unsaved changes.

Change management:
- Draft-based editing isolates changes until saved.
- Before-save validation blocks persistence if issues exist.
- Switching routings prompts confirmation when there are unsaved changes.

Impact analysis:
- Edge styling highlights mismatches between current stage inputs and previous stage outputs.
- Panel feedback shows issues for the next stage caused by current changes.
- Issue lists link directly to the problematic stage.

```mermaid
stateDiagram-v2
[*] --> Loaded
Loaded --> Editing : "Open stage panel"
Editing --> Saved : "Save valid routing"
Editing --> Error : "Invalid configuration"
Saved --> Loaded : "Reload data"
Loaded --> Switching : "Select different routing"
Switching --> Loaded : "Confirm switch"
Switching --> Editing : "Start editing new routing"
```

**Diagram sources**
- [RoutingProduksi.tsx:340-387](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L387)
- [RoutingProduksi.tsx:428-445](file://frontend/src/pages/admin/RoutingProduksi.tsx#L428-L445)
- [RoutingProduksi.tsx:504-532](file://frontend/src/pages/admin/RoutingProduksi.tsx#L504-L532)

**Section sources**
- [RoutingProduksi.tsx:340-387](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L387)
- [RoutingProduksi.tsx:428-445](file://frontend/src/pages/admin/RoutingProduksi.tsx#L428-L445)
- [RoutingProduksi.tsx:504-532](file://frontend/src/pages/admin/RoutingProduksi.tsx#L504-L532)

## Dependency Analysis
Frontend dependencies:
- `@xyflow/react` powers the visual graph.
- Shared types and validation are imported from the routing components directory.
- API functions fetch divisions, items, and routings, and persist new versions.

Backend dependencies:
- `ProductionRouting` stores routing metadata and version.
- `ProductionRoutingStage` stores stage sequence, division, and links to input/output items.
- Migrations evolved from single input/output item columns to separate join tables supporting multiple items per stage.

```mermaid
graph LR
Frontend["Frontend Components"] --> Types["types.ts"]
Frontend --> Validation["validation.ts"]
Frontend --> Page["RoutingProduksi.tsx"]
Page --> API["ERP API"]
API --> DB["Database"]
DB --> Schema["schema.prisma"]
Schema --> Migrations["Migrations"]
```

**Diagram sources**
- [RoutingProduksi.tsx:34-54](file://frontend/src/pages/admin/RoutingProduksi.tsx#L34-L54)
- [schema.prisma:1327-1361](file://backend/prisma/schema.prisma#L1327-L1361)
- [20261025100000_add_production_routing/migration.sql:31-54](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql#L31-L54)
- [20261026180000_multi_item_production_routing/migration.sql:1-46](file://backend/prisma/migrations/20261026180000_multi_item_production_routing/migration.sql#L1-L46)

**Section sources**
- [RoutingProduksi.tsx:34-54](file://frontend/src/pages/admin/RoutingProduksi.tsx#L34-L54)
- [schema.prisma:1327-1361](file://backend/prisma/schema.prisma#L1327-L1361)
- [20261025100000_add_production_routing/migration.sql:31-54](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql#L31-L54)
- [20261026180000_multi_item_production_routing/migration.sql:1-46](file://backend/prisma/migrations/20261026180000_multi_item_production_routing/migration.sql#L1-L46)

## Performance Considerations
- Memoization: The page memoizes item maps and validation results to avoid recomputation on every render.
- Filtering and sorting: `ItemPicker` filters and sorts items locally; keep the item list reasonable in size.
- Canvas interactions: Dragging updates only positions; business order changes are explicit and minimal.
- Validation scope: Validation runs over the current stage array; avoid unnecessary stage mutations during edits.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Save blocked with validation errors | Missing stage name, division, or invalid inputs/outputs | Fix issues shown in the alert list; click issue text to open the relevant stage. |
| Red dashed edges between stages | Current stage inputs do not match previous stage outputs | Adjust inputs to match previous outputs or reorder stages. |
| Output items marked “Tidak sesuai” | Output item is not type SM or does not belong to selected division | Select appropriate SM items for the division. |
| Cannot switch routings | Unsaved changes exist | Confirm discard or save changes before switching. |
| Loading error displayed | API call failed | Retry loading; check network and backend availability. |

**Section sources**
- [RoutingProduksi.tsx:485-532](file://frontend/src/pages/admin/RoutingProduksi.tsx#L485-L532)
- [RoutingStagePanel.tsx:258-283](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L258-L283)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

## Conclusion
The routing management components provide a robust, user-friendly interface for building and maintaining production routings. They combine a visual workflow builder with strict validation rules, ensuring that stage sequences and item dependencies remain consistent. Versioning and change management protect active routings while enabling iterative improvements. By following the documented workflows and validation rules, teams can reliably define production flows, enforce quality gates, and manage routing changes with clear impact visibility.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Example Workflows

#### Creating a Global Routing
1. Load divisions, items, and existing routings.
2. Add stages for each production step.
3. Assign a division to each stage.
4. Set inputs and outputs according to division ownership and SM type rules.
5. Order stages using move controls.
6. Save to create a new version.

**Section sources**
- [RoutingProduksi.tsx:131-180](file://frontend/src/pages/admin/RoutingProduksi.tsx#L131-L180)
- [RoutingProduksi.tsx:273-294](file://frontend/src/pages/admin/RoutingProduksi.tsx#L273-L294)
- [RoutingProduksi.tsx:340-379](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L379)

#### Defining Stage Sequences
- Use move-up/move-down to establish the correct order.
- Verify edges are solid; dashed red edges indicate dependency mismatches.

**Section sources**
- [RoutingProduksi.tsx:259-271](file://frontend/src/pages/admin/RoutingProduksi.tsx#L259-L271)
- [RoutingProduksi.tsx:185-198](file://frontend/src/pages/admin/RoutingProduksi.tsx#L185-L198)

#### Setting Up Quality Gates
- Ensure output items are SM and belong to the selected division.
- Treat each stage as a gate that must produce valid outputs for downstream consumption.

**Section sources**
- [validation.ts:35-57](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L35-L57)
- [RoutingStagePanel.tsx:67-83](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L67-L83)

#### Validating Routing Configurations
- Run validation after each edit.
- Address global and per-stage issues before saving.

**Section sources**
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)
- [RoutingProduksi.tsx:180-182](file://frontend/src/pages/admin/RoutingProduksi.tsx#L180-L182)

### Backend Data Model Summary
- `ProductionRouting`: Stores routing identity and version.
- `ProductionRoutingStage`: Stores stage sequence, division, and links to input/output items.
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

**Section sources**
- [schema.prisma:1327-1361](file://backend/prisma/schema.prisma#L1327-L1361)

### Versioning Behavior in Seed Data
Seed data demonstrates version incrementing and active routing creation, showing how multiple routings can coexist while one is active.

**Section sources**
- [seed-production-flow.ts:64-130](file://backend/prisma/seed-production-flow.ts#L64-L130)