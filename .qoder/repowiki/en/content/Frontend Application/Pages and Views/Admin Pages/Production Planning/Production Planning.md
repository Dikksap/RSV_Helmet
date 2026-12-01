# Production Planning

<cite>
**Referenced Files in This Document**
- [CapacityTab.tsx](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx)
- [ScheduleTab.tsx](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx)
- [MaterialRequirementsTab.tsx](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx)
- [ProductionDashboardTab.tsx](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx)
- [capacityCalc.ts](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts)
- [BomBuilder.tsx](file://frontend/src/components/admin/BOM/BomBuilder.tsx)
- [bomTree.ts](file://frontend/src/components/admin/BOM/bomTree.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [schedule.ts](file://backend/src/model/production-order/schedule.ts)
- [bom.ts](file://backend/src/model/bom/bom.ts)
- [validation.ts](file://frontend/src/components/admin/RoutingProduksi/validation.ts)
- [RoutingStagePanel.tsx](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx)
- [types.ts](file://frontend/src/components/admin/RoutingProduksi/types.ts)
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
This document explains the production planning features in the RSV Helmet admin interface. It focuses on:
- PlanProduction: capacity planning, schedule allocation, material requirements calculation, and production dashboard visualization.
- BOM management: hierarchical structure building, component relationships, and version control.
- RoutingProduksi (Production Routing): stage definition, workflow configuration, and routing validation.
It also documents the complex calculations for capacity planning, material requirement planning, and scheduling algorithms, and provides practical examples for creating production plans, defining BOM structures, and configuring production routings with proper validation rules.

## Project Structure
The production planning domain spans frontend components under `frontend/src/components/admin`, backend models under `backend/src/model`, and database schema under `backend/prisma`.

```mermaid
graph TB
subgraph "Frontend Admin"
PP["PlanProduction<br/>Capacity / Schedule / MRP / Dashboard"]
BOM["BOM Builder<br/>Hierarchical BOM editor"]
ROUTE["RoutingProduksi<br/>Stage workflow editor"]
end
subgraph "Backend Models"
SCHED["Production Order Schedule<br/>buildSchedule()"]
BOM_MODEL["BOM Model<br/>create/update/list"]
QUAL_ROUTING["Quality Routing<br/>routing.ts"]
end
subgraph "Database"
PRISMA["Prisma Schema<br/>ProductionOrder / Capacity / Realization / BOM / Routing"]
end
PP --> SCHED
PP --> BOM_MODEL
ROUTE --> QUAL_ROUTING
BOM --> BOM_MODEL
SCHED --> PRISMA
BOM_MODEL --> PRISMA
QUAL_ROUTING --> PRISMA
```

**Diagram sources**
- [ScheduleTab.tsx:1-800](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L800)
- [capacityCalc.ts:1-90](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L1-L90)
- [MaterialRequirementsTab.tsx:1-743](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L743)
- [BomBuilder.tsx:1-800](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L800)
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)

**Section sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)

## Core Components
- PlanProduction Capacity tab: edits per-stage capacity, computes required daily capacity, auto-calculates finish date and working days, and updates order start date.
- PlanProduction Schedule tab: displays automatic schedule, supports manual target and allocation overrides, CSV export, and SPK navigation.
- PlanProduction Material Requirements tab: calculates material needs from active BOMs, compares with stock, and estimates producible products.
- PlanProduction Dashboard tab: aggregates order summary, schedule, and realization data into a unified view.
- BOM Builder: interactive tree editor for product/subassembly BOMs, blueprint management, and persistence to database with versioning.
- RoutingProduksi: visual stage editor with validation rules ensuring correct input/output flow across divisions.

**Section sources**
- [CapacityTab.tsx:1-365](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L365)
- [ScheduleTab.tsx:1-800](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L800)
- [MaterialRequirementsTab.tsx:1-743](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L743)
- [ProductionDashboardTab.tsx:1-55](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L1-L55)
- [BomBuilder.tsx:1-800](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L800)
- [RoutingStagePanel.tsx:1-313](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L1-L313)

## Architecture Overview
The production planning system integrates frontend UI logic with backend scheduling and BOM models, backed by Prisma-managed tables.

```mermaid
sequenceDiagram
participant User as "Admin User"
participant Frontend as "PlanProduction UI"
participant Backend as "API / Models"
participant DB as "Prisma Database"
User->>Frontend : Open PlanProduction
Frontend->>Backend : GET ProductionOrderSummary
Backend->>DB : Query ProductionOrder + items
DB-->>Backend : Order data
Backend-->>Frontend : Summary
User->>Frontend : Edit Capacity
Frontend->>Backend : PUT replaceProductionCapacities
Backend->>DB : Upsert ProductionCapacity
DB-->>Backend : OK
Backend-->>Frontend : Updated capacities
User->>Frontend : View Schedule
Frontend->>Backend : GET ProductionSchedule
Backend->>Backend : buildSchedule(items, capacities, overrides)
Backend-->>Frontend : rows, meta, rincian
User->>Frontend : Calculate Material Requirements
Frontend->>Backend : GET BOMs
Backend->>DB : Query Bom + BomItem
DB-->>Backend : BOM tree
Backend-->>Frontend : Active BOMs
Frontend->>Frontend : calculateRequirements(detail, boms, stock)
```

**Diagram sources**
- [CapacityTab.tsx:1-365](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L365)
- [ScheduleTab.tsx:1-800](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L800)
- [MaterialRequirementsTab.tsx:1-743](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L743)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)
- [bom.ts:192-315](file://backend/src/model/bom/bom.ts#L192-L315)
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)

## Detailed Component Analysis

### PlanProduction Capacity Planning
The Capacity tab manages per-stage capacity inputs, validates numeric fields and dates, computes required daily capacity based on demand and window, and auto-calculates finish date and working days. It also allows updating the global order start date.

Key behaviors:
- Demand per stage is derived from order items; decal stages follow style-specific sums.
- Required daily capacity uses weekday and Saturday rates, skipping Sundays.
- Auto fields: finish date and working days update when capacity or start/target changes; manual override is supported.
- Save replaces all capacities atomically and recalculates total capacity from master data.

```mermaid
flowchart TD
Start(["Open Capacity Tab"]) --> LoadData["Load capacities and order summary"]
LoadData --> ComputeDemand["Compute demand per stage"]
ComputeDemand --> RequiredDaily["Compute required daily capacity"]
RequiredDaily --> EditMode{"Edit mode?"}
EditMode --> |No| DisplayView["Display read-only table"]
EditMode --> |Yes| DraftInputs["Create draft rows"]
DraftInputs --> ValidateInput["Validate numbers and dates"]
ValidateInput --> SaveCapacities["Save replaced capacities"]
SaveCapacities --> UpdateStart["Update order start date if changed"]
UpdateStart --> Reload["Reload data and refresh"]
DisplayView --> End(["Done"])
Reload --> End
```

**Diagram sources**
- [CapacityTab.tsx:50-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L50-L155)
- [capacityCalc.ts:27-73](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L27-L73)

**Section sources**
- [CapacityTab.tsx:1-365](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L365)
- [capacityCalc.ts:1-90](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L1-L90)

### PlanProduction Schedule Allocation
The Schedule tab renders an automatic production schedule, supports manual target and allocation overrides, and exports CSV. It groups stages into three sequential groups and respects fixed preparation/QC days.

Key behaviors:
- Automatic schedule built by backend algorithm using capacities, order items, and overrides.
- Manual overrides:
  - Target overrides pin daily stage targets.
  - Allocation overrides pin variant quantities per day.
- Alokasi per day is rounded to dus multiples; distribution follows priority and size order.
- Stage take detail supports SPK division views.

```mermaid
sequenceDiagram
participant UI as "ScheduleTab"
participant API as "Production Orders API"
participant Model as "buildSchedule()"
participant DB as "Overrides Storage"
UI->>API : GET schedule(orderId, sampai?)
API->>Model : buildSchedule(items, capacities, prepDays, qcDays, overrides)
Model->>Model : Group stages, compute demands
Model->>Model : Allocate takes per day
Model->>DB : Read overrides (targets, allocs)
DB-->>Model : Overrides
Model-->>API : rows, meta, rincian
API-->>UI : Schedule data
UI->>API : saveScheduleTarget/saveScheduleAlloc
API->>DB : Persist overrides
```

**Diagram sources**
- [ScheduleTab.tsx:192-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L192-L249)
- [schedule.ts:202-654](file://backend/src/model/production-order/schedule.ts#L202-L654)

**Section sources**
- [ScheduleTab.tsx:1-800](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L800)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)

### PlanProduction Material Requirements Calculation
The Material Requirements tab calculates material needs from active BOMs, compares with current stock, and estimates maximum producible products per variant.

Key behaviors:
- Loads active BOMs and collects item IDs to fetch stock balances.
- Walks BOM hierarchy, resolves subassemblies, applies scrap percentages, and aggregates material requirements.
- Detects missing BOMs and unresolved subassemblies.
- Computes max producible quantity per product variant based on available stock and unit compatibility.

```mermaid
flowchart TD
StartMRP(["Open Material Requirements"]) --> LoadBOMs["Load active BOMs"]
LoadBOMs --> CollectItems["Collect item IDs from BOM tree"]
CollectItems --> LoadStock["Bulk load stock balances"]
LoadStock --> CalcReq["calculateRequirements(detail, boms, stock)"]
CalcReq --> AggregateMaterials["Aggregate materials with scrap"]
AggregateMaterials --> CompareStock["Compare qty vs stock"]
CompareStock --> Producible["Estimate max producible per variant"]
Producible --> ExportCSV["Export CSV"]
ExportCSV --> EndMRP(["Done"])
```

**Diagram sources**
- [MaterialRequirementsTab.tsx:152-318](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L152-L318)
- [MaterialRequirementsTab.tsx:349-446](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L349-L446)

**Section sources**
- [MaterialRequirementsTab.tsx:1-743](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L743)

### PlanProduction Dashboard Visualization
The Dashboard tab aggregates order summary, schedule, and realization data to provide a unified production overview.

Key behaviors:
- Fetches order summary, schedule, and realisasi concurrently.
- Passes data to a shared dashboard component for visualization.

```mermaid
sequenceDiagram
participant UI as "ProductionDashboardTab"
participant API as "Production Orders API"
participant Dash as "DashboardTab"
UI->>API : getProductionOrderSummary(orderId)
UI->>API : getProductionSchedule(orderId)
UI->>API : getRealisasi(orderId)
API-->>UI : summary, schedule, realisasi
UI->>Dash : Render dashboard with aggregated data
```

**Diagram sources**
- [ProductionDashboardTab.tsx:19-52](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L19-L52)

**Section sources**
- [ProductionDashboardTab.tsx:1-55](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L1-L55)

### BOM Management and Hierarchical Structure Building
The BOM Builder enables creation and editing of hierarchical BOMs for products and subassemblies, with blueprint management and database persistence.

Key behaviors:
- Tree-based editor with drag-and-drop, level coloring, cost aggregation, and row counting.
- Supports product variants and subassembly outputs.
- Validates nodes (names, quantities, item links, subassembly codes).
- Persists BOMs with version control; detects cycles and locked BOMs.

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
+SavedBlueprint[] savedBoms
+saveToDatabase()
+validateNodes(nodes)
+cloneNodes(nodes)
}
class BOMModel {
+listBoms(filter)
+createBom(data)
+updateBom(id, data)
+deleteBom(id)
}
BomBuilder --> BomNode : "manipulates"
BomBuilder --> BOMModel : "persists"
```

**Diagram sources**
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [bom.ts:192-315](file://backend/src/model/bom/bom.ts#L192-L315)

**Section sources**
- [BomBuilder.tsx:1-800](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L800)
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)

### Production Routing (RoutingProduksi)
The RoutingProduksi editor defines production stages, assigns divisions, and configures input/output item flows with validation.

Key behaviors:
- Each stage has name, division, input items, and output items.
- Validation ensures:
  - Minimum two stages.
  - First stage inputs must belong to selected division.
  - Non-last stages require at least one output item.
  - Output items must be of type SM and belong to the selected division.
  - Input items of non-first stages must match previous stage outputs.
- Panel shows per-stage issues and next-stage impact warnings.

```mermaid
flowchart TD
StartRoute(["Open Routing Editor"]) --> DefineStages["Define stages with division"]
DefineStages --> AssignInputs["Assign input items"]
AssignInputs --> AssignOutputs["Assign output items"]
AssignOutputs --> Validate["validateRouting(stages, itemById)"]
Validate --> Issues{"Issues found?"}
Issues --> |Yes| FixIssues["Fix stage and global issues"]
Issues --> |No| SaveRouting["Save routing"]
FixIssues --> Validate
SaveRouting --> EndRoute(["Done"])
```

**Diagram sources**
- [RoutingStagePanel.tsx:100-116](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L100-L116)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)

**Section sources**
- [RoutingStagePanel.tsx:1-313](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L1-L313)
- [validation.ts:1-88](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L1-L88)
- [types.ts:1-84](file://frontend/src/components/admin/RoutingProduksi/types.ts#L1-L84)

## Dependency Analysis
- Frontend PlanProduction depends on:
  - Capacity calculations (`capacityCalc.ts`) for finish date and required daily capacity.
  - Schedule generation via backend `buildSchedule` and overrides storage.
  - BOM model for material requirements and stock comparison.
- Backend models depend on Prisma schema for entities like ProductionOrder, ProductionCapacity, ProductionRealization, Bom, and ProductionRoutingStage.
- RoutingProduksi depends on item master data and division assignments to validate stage flows.

```mermaid
graph LR
CapTab["CapacityTab.tsx"] --> CapCalc["capacityCalc.ts"]
SchedTab["ScheduleTab.tsx"] --> SchedModel["schedule.ts"]
MatReq["MaterialRequirementsTab.tsx"] --> BOMModel["bom.ts"]
BOMBuilder["BomBuilder.tsx"] --> BOMModel
RoutePanel["RoutingStagePanel.tsx"] --> Validation["validation.ts"]
SchedModel --> Schema["schema.prisma"]
BOMModel --> Schema
```

**Diagram sources**
- [CapacityTab.tsx:1-365](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L365)
- [capacityCalc.ts:1-90](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L1-L90)
- [ScheduleTab.tsx:1-800](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L800)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)
- [MaterialRequirementsTab.tsx:1-743](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L743)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)
- [BomBuilder.tsx:1-800](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L800)
- [RoutingStagePanel.tsx:1-313](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L1-L313)
- [validation.ts:1-88](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L1-L88)
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)

**Section sources**
- [schema.prisma:598-786](file://backend/prisma/schema.prisma#L598-L786)
- [schedule.ts:1-679](file://backend/src/model/production-order/schedule.ts#L1-L679)
- [bom.ts:1-315](file://backend/src/model/bom/bom.ts#L1-L315)

## Performance Considerations
- Capacity calculation is O(n) over calendar days with a guard limit to prevent infinite loops.
- Schedule building iterates up to a maximum number of days with guards against stalls; allocations are grouped and sorted efficiently.
- Material requirements walk BOM trees once per order item, aggregating materials and detecting cycles; stock lookup is bulked to reduce API calls.
- BOM builder flattens and summarizes trees for statistics; cloning and normalization ensure safe local edits.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid capacity inputs: Ensure numeric values are non-negative and dates are valid ISO strings.
- Missing BOMs for order items: Create active BOMs for each product variant before calculating material requirements.
- Unresolved subassemblies: Link subassembly references to active BOMs or create missing subassembly BOMs.
- Routing validation errors: Ensure minimum two stages, assign division, select valid input/output items, and maintain flow consistency between stages.
- Locked BOM updates: If a BOM is referenced by production transactions, create a new version instead of editing the existing one.

**Section sources**
- [CapacityTab.tsx:113-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L113-L155)
- [MaterialRequirementsTab.tsx:152-318](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L152-L318)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)
- [bom.ts:262-315](file://backend/src/model/bom/bom.ts#L262-L315)

## Conclusion
The RSV Helmet production planning system provides robust tools for capacity planning, schedule allocation, material requirements calculation, and production routing configuration. The frontend components integrate seamlessly with backend scheduling and BOM models, while the Prisma schema ensures consistent data structures. Proper validation and version control mechanisms help maintain data integrity and support complex manufacturing workflows.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Examples

#### Creating a Production Plan
- Set order items and periods.
- Configure capacities per stage (weekday/Saturday rates, start/end dates).
- Review automatic schedule and adjust targets or allocations as needed.
- Monitor dashboard for progress and realization.

**Section sources**
- [CapacityTab.tsx:68-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L68-L155)
- [ScheduleTab.tsx:192-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L192-L249)

#### Defining BOM Structures
- Choose output type (product variant or subassembly).
- Build hierarchical tree with components and subassemblies.
- Validate node properties (names, quantities, item links).
- Save to database with version control; handle cycle detection and locking.

**Section sources**
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [bomTree.ts:1-99](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L99)
- [bom.ts:213-315](file://backend/src/model/bom/bom.ts#L213-L315)

#### Configuring Production Routings
- Add at least two stages and assign divisions.
- Select input items (first stage must belong to division; later stages must match previous outputs).
- Select output items (must be type SM and belong to division).
- Resolve validation issues before saving.

**Section sources**
- [RoutingStagePanel.tsx:100-116](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L100-L116)
- [validation.ts:9-87](file://frontend/src/components/admin/RoutingProduksi/validation.ts#L9-L87)