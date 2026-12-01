# Production Routing Configuration

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [seed-production-flow.ts](file://backend/prisma/seed-production-flow.ts)
- [add-perakitan-routing.ts](file://backend/scripts/add-perakitan-routing.ts)
- [migration.sql](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql)
- [RoutingStageNode.tsx](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx)
- [RoutingStagePanel.tsx](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx)
- [ItemPicker.tsx](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx)
- [types.ts](file://frontend/src/components/admin/RoutingProduksi/types.ts)
- [validation.ts](file://frontend/src/components/admin/RoutingProduksi/validation.ts)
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
This document explains the Production Routing configuration system used to define, visualize, and validate production workflows. It covers:
- The visual routing builder with stage definition, workflow configuration, and dependency mapping between stages.
- The `RoutingStageNode` component for displaying stage properties, validation status, and editing actions.
- The `RoutingStagePanel` for editing stage parameters, input/output item selection, and validation feedback.
- The validation system that enforces routing integrity, including minimum stages, required names, division ownership, output type constraints, and input-output chaining.
- Examples for creating routings, configuring quality gates through database relations, and handling routing variations across product types.

The system is implemented as a frontend editor backed by Prisma models for persistent routing definitions, stages, and their input/output item relationships.

## Project Structure
The Production Routing feature spans backend data modeling and frontend UI components:
- Backend schema defines routing entities, stages, and item links.
- Seed scripts populate example routings for solid and motif production flows.
- Migration files add routing-related database constraints and foreign keys.
- Frontend components provide a visual flow editor, stage panel, item picker, shared types, and validation logic.

```mermaid
graph TB
subgraph "Backend Data Model"
PR["ProductionRouting"]
PS["ProductionRoutingStage"]
PSI["ProductionRoutingStageInput"]
PSO["ProductionRoutingStageOutput"]
DIV["Divisi"]
ITM["Item"]
QIL["QualityInspectionLine"]
end
subgraph "Frontend Editor"
RSN["RoutingStageNode"]
RSP["RoutingStagePanel"]
IPK["ItemPicker"]
TYP["types.ts"]
VAL["validation.ts"]
end
PR --> PS
PS --> PSI
PS --> PSO
PS --> DIV
PSI --> ITM
PSO --> ITM
PR --> QIL
RSP --> VAL
RSP --> IPK
RSN --> TYP
RSP --> TYP
```

**Diagram sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [schema.prisma:1597-1616](file://backend/prisma/schema.prisma#L1597-L1616)
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [RoutingStagePanel.tsx:35-312](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L35-L312)
- [ItemPicker.tsx:19-149](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx#L19-L149)
- [types.ts:6-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L6-L83)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

**Section sources**
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)
- [seed-production-flow.ts:96-130](file://backend/prisma/seed-production-flow.ts#L96-L130)
- [add-perakitan-routing.ts:1-46](file://backend/scripts/add-perakitan-routing.ts#L1-L46)
- [migration.sql:54-60](file://backend/prisma/migrations/20261025100000_add_production_routing/migration.sql#L54-L60)
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [RoutingStagePanel.tsx:35-312](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L35-L312)
- [ItemPicker.tsx:19-149](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx#L19-L149)
- [types.ts:6-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L6-L83)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

## Core Components
- **RoutingStageNode**: Visual node representing a single production stage. It shows stage name, division, input/output items, validation issues, and controls for moving, editing, duplicating, and removing stages.
- **RoutingStagePanel**: Side panel for editing a stage’s name, assigned division, input items, and output items. It computes allowed inputs/outputs based on previous stage outputs or first-stage rules, highlights invalid selections, and displays per-stage and next-stage validation issues.
- **ItemPicker**: Reusable multi-select component for choosing input/output items with search, selection badges, invalid-item highlighting, and clear-selection support.
- **types.ts**: Shared TypeScript types for stage forms, draft state, node data, layout helpers, and serialization utilities.
- **validation.ts**: Validation engine producing per-stage issues, global issues, and total issue counts. It enforces minimum stages, required fields, duplication checks, output type constraints, division ownership, and input-output chaining.

**Section sources**
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [RoutingStagePanel.tsx:35-312](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L35-L312)
- [ItemPicker.tsx:19-149](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx#L19-L149)
- [types.ts:6-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L6-L83)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

## Architecture Overview
The Production Routing architecture connects frontend editing to backend persistence:
- Frontend editor builds a sequence of stages with typed inputs and outputs.
- Validation runs locally to ensure business rules before saving.
- Backend stores routings, stages, and item mappings via Prisma models.
- Quality inspection lines can be linked to a routing to enforce quality gates at specific points.

```mermaid
sequenceDiagram
participant User as "User"
participant Panel as "RoutingStagePanel"
participant Validator as "validation.ts"
participant Node as "RoutingStageNode"
participant DB as "Prisma Models"
User->>Panel : Edit stage name, division, inputs, outputs
Panel->>Validator : validateRouting(stages, itemById)
Validator-->>Panel : {stageIssues, globalIssues, issueCount}
Panel-->>Node : Update node data (issues, inputs, outputs)
User->>Panel : Save changes
Panel->>DB : Persist routing/stage/item mappings
DB-->>Panel : Success
Panel-->>User : Confirmation and updated graph
```

**Diagram sources**
- [RoutingStagePanel.tsx:100-110](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L100-L110)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

## Detailed Component Analysis

### RoutingStageNode Component
`RoutingStageNode` renders a stage card with:
- Stage index, title, and division name.
- Input and output item summaries with empty-state messages.
- Validation badge showing either “complete” or number of issues.
- Controls to move up/down, edit, duplicate, and remove the stage.
- Handles for connecting nodes visually.

Key behaviors:
- Disables move buttons at first and last positions.
- Propagates click events to avoid interfering with canvas interactions.
- Displays truncated item labels and additional item count when more than two are present.

```mermaid
classDiagram
class RoutingStageNode {
+data.stageKey
+data.index
+data.total
+data.title
+data.divisionName
+data.inputs
+data.outputs
+data.issues
+onEdit(key)
+onDuplicate(key)
+onRemove(key)
+onMove(key, offset)
}
```

**Diagram sources**
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [types.ts:29-44](file://frontend/src/components/admin/RoutingProduksi/types.ts#L29-L44)

**Section sources**
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [types.ts:29-44](file://frontend/src/components/admin/RoutingProduksi/types.ts#L29-L44)

### RoutingStagePanel Component
`RoutingStagePanel` provides an editable form for a single stage:
- Draft state mirrors the current stage plus user edits.
- Computes allowed input IDs:
  - First stage: items belonging to the selected division.
  - Subsequent stages: outputs from the previous stage.
- Computes allowed output IDs: items marked as “SM” and belonging to the selected division.
- Highlights invalid selections and shows contextual hints.
- Runs validation against the staged list with the draft applied.
- Shows per-stage issues and new issues introduced for the next stage.
- Prevents accidental close if there are unsaved changes.

```mermaid
flowchart TD
Start(["Open Panel"]) --> InitDraft["Initialize draft from stage"]
InitDraft --> ComputeAllowed["Compute allowed input/output IDs"]
ComputeAllowed --> ValidateDraft["Run validateRouting with draft"]
ValidateDraft --> ShowIssues["Display per-stage and next-stage issues"]
ShowIssues --> UserActions{"User edits?"}
UserActions --> |Yes| UpdateDraft["Update draft fields"]
UpdateDraft --> ComputeAllowed
UserActions --> |No| CloseCheck{"Close requested?"}
CloseCheck --> |Dirty| Confirm["Confirm discard changes"]
Confirm --> |Cancel| ShowIssues
Confirm --> |OK| Close(["Close Panel"])
CloseCheck --> |Save| SaveDraft["Call onSave(draft)"]
SaveDraft --> Close
```

**Diagram sources**
- [RoutingStagePanel.tsx:46-116](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L46-L116)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

**Section sources**
- [RoutingStagePanel.tsx:35-312](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L35-L312)
- [types.ts:6-27](file://frontend/src/components/admin/RoutingProduksi/types.ts#L6-L27)

### ItemPicker Component
`ItemPicker` supports:
- Search by code or name.
- Multi-select with badges for selected items.
- Clear selection button.
- Invalid-item highlighting based on provided invalid IDs.
- Empty-state hints when no items match or none are selected.

It integrates tightly with `RoutingStagePanel` to manage input/output selections.

**Section sources**
- [ItemPicker.tsx:19-149](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx#L19-L149)

### Types and Utilities
Shared types define:
- `RoutingStageForm`: key, stage name, division ID, input/output item IDs, position.
- `RoutingItem`: normalized item representation with optional unit and division info.
- `RoutingStageDraft`: subset of form fields for editing.
- `RoutingStageNodeData` and `StageFlowNode`: node data shape for the flow editor.
- Layout helpers: fixed node width/gap and position calculation.
- Serialization utility for stable JSON representation of stages.

**Section sources**
- [types.ts:6-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L6-L83)

### Validation System
The validation engine ensures routing integrity:
- Minimum two stages required.
- Stage name must be non-empty and within length limits.
- Division must be selected.
- At least one input item required; non-last stages require at least one output item.
- No duplicate input or output items.
- Output items must be of type “SM”.
- Output items must belong to the selected division.
- First-stage input items must belong to the selected division.
- Non-first-stage input items must be outputs of the previous stage.

It returns:
- Per-stage issues keyed by stage key.
- Global issues affecting the entire routing.
- Total issue count for quick status checks.

```mermaid
flowchart TD
VStart(["validateRouting(stages, itemById)"]) --> CheckMin["Check minimum stages"]
CheckMin --> ForEachStage["For each stage"]
ForEachStage --> NameRules["Validate stage name and length"]
NameRules --> DivisionRule["Validate division selection"]
DivisionRule --> InputRules["Validate input items presence and uniqueness"]
InputRules --> OutputRules["Validate output items presence, uniqueness, type, and division"]
OutputRules --> ChainRules["Validate input-output chain"]
ChainRules --> CollectIssues["Collect stageIssues and globalIssues"]
CollectIssues --> VEnd(["Return {stageIssues, globalIssues, issueCount}"])
```

**Diagram sources**
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

**Section sources**
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

## Dependency Analysis
The following diagram maps dependencies among core components and data models:

```mermaid
graph LR
RSP["RoutingStagePanel.tsx"] --> VAL["validation.ts"]
RSP --> IPK["ItemPicker.tsx"]
RSP --> TYP["types.ts"]
RSN["RoutingStageNode.tsx"] --> TYP
IPK --> TYP
VAL --> TYP
subgraph "Backend Schema"
PR["ProductionRouting"]
PS["ProductionRoutingStage"]
PSI["ProductionRoutingStageInput"]
PSO["ProductionRoutingStageOutput"]
DIV["Divisi"]
ITM["Item"]
QIL["QualityInspectionLine"]
end
PR --> PS
PS --> PSI
PS --> PSO
PS --> DIV
PSI --> ITM
PSO --> ITM
PR --> QIL
```

**Diagram sources**
- [RoutingStagePanel.tsx:35-312](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L35-L312)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)
- [ItemPicker.tsx:19-149](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx#L19-L149)
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [types.ts:6-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L6-L83)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

**Section sources**
- [RoutingStagePanel.tsx:35-312](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L35-L312)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)
- [ItemPicker.tsx:19-149](file://frontend/src/components/admin/RoutingProduksi/ItemPicker.tsx#L19-L149)
- [RoutingStageNode.tsx:50-174](file://frontend/src/components/admin/RoutingProduksi/RoutingStageNode.tsx#L50-L174)
- [types.ts:6-83](file://frontend/src/components/admin/RoutingProduksi/types.ts#L6-L83)
- [schema.prisma:1305-1361](file://backend/prisma/schema.prisma#L1305-L1361)

## Performance Considerations
- Local validation runs on every draft change; keep the stage list small to avoid unnecessary recomputation.
- Use memoization where possible (already present in the panel for base validation).
- Avoid heavy operations inside render loops; rely on computed sets for allowed and invalid IDs.
- When persisting, batch updates for stages and item mappings to reduce database round-trips.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing stage name or exceeding length limit: Provide a concise stage name under 80 characters.
- Division not selected: Assign a valid production division to the stage.
- No input items: Select at least one input item; for the first stage, ensure items belong to the chosen division.
- Missing output items: For non-final stages, select at least one output item; ensure they are of type “SM” and belong to the division.
- Duplicate items: Remove duplicates from input or output lists.
- Broken input-output chain: Ensure non-first-stage inputs are outputs of the previous stage.
- Next-stage issues: Adjust current stage outputs so downstream stages receive valid inputs.

**Section sources**
- [validation.ts:16-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L16-L87)
- [RoutingStagePanel.tsx:208-283](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L208-L283)

## Conclusion
The Production Routing configuration system combines a visual stage editor with robust local validation and a well-defined backend schema. Users can create routings by defining ordered stages, assigning divisions, and linking input/output items while receiving immediate feedback on validity. Quality gates can be associated with routings through inspection line relations, enabling controlled quality checkpoints. The design supports variations across product types by allowing flexible item assignments and division-based constraints.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Example: Creating a Production Routing
Steps:
1. Add at least two stages.
2. For the first stage, assign a division and select input items belonging to that division.
3. For intermediate stages, select outputs from the previous stage as inputs and choose SM-type outputs for the current division.
4. For the final stage, optionally leave output items empty if the process directly produces product variants.
5. Resolve all validation issues shown in the panel and node badges.
6. Save changes to persist the routing.

**Section sources**
- [validation.ts:16-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L16-L87)
- [RoutingStagePanel.tsx:218-256](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L218-L256)

### Example: Configuring Quality Gates
- Link quality inspection lines to a routing to mark inspection points tied to the active routing version.
- Use the routing’s active flag to control which routing applies to inspections and work orders.

**Section sources**
- [schema.prisma:1305-1316](file://backend/prisma/schema.prisma#L1305-L1316)
- [schema.prisma:1597-1616](file://backend/prisma/schema.prisma#L1597-L1616)

### Example: Handling Routing Variations for Different Product Types
- Define separate routings for different product families or styles.
- Use seed scripts to populate example routings for distinct flows (e.g., solid vs motif).
- Maintain consistent stage naming and division assignments to simplify downstream scheduling and reporting.

**Section sources**
- [seed-production-flow.ts:96-130](file://backend/prisma/seed-production-flow.ts#L96-L130)
- [add-perakitan-routing.ts:10-42](file://backend/scripts/add-perakitan-routing.ts#L10-L42)