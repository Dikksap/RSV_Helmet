# Plan Production Page

<cite>
**Referenced Files in This Document**
- [PlanProduction.tsx](file://frontend/src/pages/admin/PlanProduction.tsx)
- [CapacityTab.tsx](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx)
- [ScheduleTab.tsx](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx)
- [MaterialRequirementsTab.tsx](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx)
- [ProductionDashboardTab.tsx](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx)
- [capacityCalc.ts](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts)
- [utils.ts](file://frontend/src/components/admin/PlanProduction/utils.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)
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
The Plan Production page is the central planning workspace for production orders. It lets users create and select a production order, then plan capacity, schedule daily output across stages, calculate material requirements, and monitor progress through dashboards. The page uses a tabbed interface to separate concerns: Master data, Capacity Planning, Scheduling, Material Requirements, Summary, and Dashboard.

Key capabilities include:
- Creating, selecting, and deleting production orders.
- Editing per-stage production capacity with automatic completion date calculation.
- Viewing and adjusting an automated production schedule with conflict indicators.
- Computing material needs from active BOMs, checking inventory, and estimating producible quantities.
- Aggregating KPIs, progress tracking, and performance metrics via the dashboard.

## Project Structure
The Plan Production feature spans one page component and several focused tab components under the admin area.

```mermaid
graph TB
Page["PlanProduction.tsx"]
Tabs["Tab Navigation<br/>TABS + Routes"]
Orders["Orders Panel<br/>List + Create + Delete"]
Master["MasterTab (external)"]
Capacity["CapacityTab.tsx"]
Schedule["ScheduleTab.tsx"]
Materials["MaterialRequirementsTab.tsx"]
Dashboard["ProductionDashboardTab.tsx"]
Api["productionOrders.ts API"]
Utils["utils.ts helpers"]
Calc["capacityCalc.ts algorithms"]
Page --> Tabs
Tabs --> Orders
Tabs --> Master
Tabs --> Capacity
Tabs --> Schedule
Tabs --> Materials
Tabs --> Dashboard
Capacity --> Api
Capacity --> Utils
Capacity --> Calc
Schedule --> Api
Schedule --> Utils
Materials --> Api
Dashboard --> Api
```

**Diagram sources**
- [PlanProduction.tsx:36-48](file://frontend/src/pages/admin/PlanProduction.tsx#L36-L48)
- [PlanProduction.tsx:540-643](file://frontend/src/pages/admin/PlanProduction.tsx#L540-L643)
- [CapacityTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L12)
- [ScheduleTab.tsx:1-27](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L27)
- [MaterialRequirementsTab.tsx:1-7](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L7)
- [ProductionDashboardTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L1-L12)

**Section sources**
- [PlanProduction.tsx:271-657](file://frontend/src/pages/admin/PlanProduction.tsx#L271-L657)
- [utils.ts:7-18](file://frontend/src/components/admin/PlanProduction/utils.ts#L7-L18)

## Core Components
- PlanProduction page: orchestrates order selection, tab routing, error banners, and data reload triggers.
- CapacityTab: edits stage capacities, computes required daily capacity, and auto-calculates finish dates.
- ScheduleTab: displays automated schedule rows, supports target and allocation overrides, and shows KPIs and differences.
- MaterialRequirementsTab: calculates MRP from active BOMs, checks stock balances, and estimates maximum producible products.
- ProductionDashboardTab: aggregates order summary, schedule, and realization data into a dashboard view.

**Section sources**
- [PlanProduction.tsx:271-657](file://frontend/src/pages/admin/PlanProduction.tsx#L271-L657)
- [CapacityTab.tsx:42-365](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L42-L365)
- [ScheduleTab.tsx:142-800](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L142-L800)
- [MaterialRequirementsTab.tsx:349-743](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L349-L743)
- [ProductionDashboardTab.tsx:19-55](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L19-L55)

## Architecture Overview
The page loads order lists and details, selects an active order, and renders tabs based on URL routes. Each tab fetches its own data or reuses shared order data.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "PlanProduction.tsx"
participant Api as "productionOrders.ts"
participant Backend as "Backend API"
User->>Page : Open /admin/plan-production
Page->>Api : getProductionOrders()
Api->>Backend : GET /production-orders
Backend-->>Api : Order list
Api-->>Page : Orders
Page->>Api : getProductionOrderSummary(id)
Api->>Backend : GET /production-orders/{id}?summary=1
Backend-->>Api : Order detail
Api-->>Page : Detail
Page->>Api : getProductionCapacities(id)
Api->>Backend : GET /production-orders/{id}/capacities
Backend-->>Api : Capacities
Api-->>Page : Capacities
Page->>Page : Render selected tab
```

**Diagram sources**
- [PlanProduction.tsx:337-405](file://frontend/src/pages/admin/PlanProduction.tsx#L337-L405)
- [productionOrders.ts:68-131](file://frontend/src/api/productionOrders.ts#L68-L131)
- [productionOrders.ts:147-151](file://frontend/src/api/productionOrders.ts#L147-L151)

## Detailed Component Analysis

### CapacityTab: Capacity Calculation, Resource Allocation, Bottleneck Identification
CapacityTab manages per-stage capacity editing and planning. It:
- Loads capacities and order detail.
- Computes demand per stage using style-aware logic for decal stages.
- Calculates required daily capacity to meet deadlines.
- Auto-completes finish dates and working days when capacity or start date changes.
- Validates inputs and persists changes via replaceProductionCapacities.
- Highlights bottlenecks where weekday capacity falls below required daily need.

```mermaid
flowchart TD
Start(["Edit Mode"]) --> LoadDrafts["Load draft rows from capacities"]
LoadDrafts --> ComputeDemands["Compute demand per stage<br/>demandForStage(stage, items, totalQty)"]
ComputeDemands --> ComputeRequired["Compute requiredDaily(mulai, selesai, demand)"]
ComputeRequired --> EditInputs["User edits Kap/hari, Kap/Sabtu, Mulai, Target"]
EditInputs --> AutoCalc["calcSelesai(mulai, kapW, kapS, target)"]
AutoCalc --> UpdateFields["Update Selesai & Hari Kerja if not manually overridden"]
UpdateFields --> Validate["Validate numeric fields & dates"]
Validate --> Save["replaceProductionCapacities(orderId, drafts)"]
Save --> Reload["onChanged -> reload capacities & detail"]
Reload --> End(["Done"])
```

**Diagram sources**
- [CapacityTab.tsx:50-66](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L50-L66)
- [CapacityTab.tsx:90-111](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L90-L111)
- [CapacityTab.tsx:113-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L113-L155)
- [capacityCalc.ts:27-47](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L27-L47)
- [capacityCalc.ts:57-73](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L57-L73)
- [capacityCalc.ts:81-89](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L81-L89)

Key implementation points:
- Demand per stage: Decal Solid/Motif use style-specific sums; other stages use total order quantity.
- Required daily capacity: Uses weekday and Saturday rates to compute minimum capacity needed within the window.
- Finish date calculation: Iterates calendar days, skipping Sundays, applying Saturday half-rate, up to a safe limit.
- Bottleneck identification: Rows are highlighted when weekday capacity is less than required daily capacity.

**Section sources**
- [CapacityTab.tsx:42-365](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L42-L365)
- [capacityCalc.ts:1-90](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L1-L90)

### ScheduleTab: Production Scheduling, Timeline Visualization, Conflict Resolution
ScheduleTab displays the automated production schedule and allows targeted adjustments:
- Fetches schedule rows, order summary, and capacities.
- Groups rows by date and computes day-level status and totals.
- Shows KPI strip: production days, allocated quantity, remaining quantity.
- Displays difference panel comparing scheduled vs ordered quantities per variant.
- Supports editing targets and allocations, adding/removing allocations, exporting CSV, and printing.
- Integrates SPK navigation for division-level work orders.

```mermaid
sequenceDiagram
participant User as "User"
participant Tab as "ScheduleTab.tsx"
participant Api as "productionOrders.ts"
participant Backend as "Backend API"
User->>Tab : Open Jadwal tab
Tab->>Api : getProductionSchedule(orderId, sampai?)
Api->>Backend : GET /production-orders/{id}/schedule
Backend-->>Api : Schedule rows + meta + overrides
Tab->>Api : getProductionOrderSummary(orderId)
Api->>Backend : GET /production-orders/{id}?summary=1
Backend-->>Api : Order items
Tab->>Api : getProductionCapacities(orderId)
Api->>Backend : GET /production-orders/{id}/capacities
Backend-->>Api : Capacities
Api-->>Tab : Data
Tab->>Tab : Group by date, compute KPIs, diffs
User->>Tab : Edit target/alloc or add/remove row
Tab->>Api : saveScheduleTarget/saveScheduleAlloc
Api->>Backend : PUT schedule endpoints
Backend-->>Api : Updated values
Api-->>Tab : Reload(true)
```

**Diagram sources**
- [ScheduleTab.tsx:192-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L192-L249)
- [ScheduleTab.tsx:255-405](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L255-L405)
- [productionOrders.ts:198-224](file://frontend/src/api/productionOrders.ts#L198-L224)

Conflict resolution features:
- Difference panel highlights variants where scheduled quantity differs from order quantity.
- Status badges and row tones indicate preparation, adjustment, QC, holidays, and completed states.
- Stage stats compare scheduled totals against capacity references to spot overloads.

**Section sources**
- [ScheduleTab.tsx:142-800](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L142-L800)
- [utils.ts:91-145](file://frontend/src/components/admin/PlanProduction/utils.ts#L91-L145)

### MaterialRequirementsTab: MRP Calculations, Inventory Checking, Procurement Suggestions
MaterialRequirementsTab performs MRP-like calculations:
- Loads active BOMs and collects all referenced item IDs.
- Fetches stock balances for those items.
- Walks BOM hierarchy, handling subassemblies and scrap percentages.
- Aggregates material requirements per item and unit.
- Compares requirements with current stock to compute shortages.
- Estimates maximum producible products per variant given current stock.
- Exports results to CSV.

```mermaid
flowchart TD
Start(["Open MaterialRequirementsTab"]) --> LoadBoms["getBoms(aktif=true)"]
LoadBoms --> CollectIds["Collect item IDs from BOM tree"]
CollectIds --> LoadStock["getSaldoGudangBulk(itemIds)"]
LoadStock --> Calc["calculateRequirements(detail, boms, stock)"]
Calc --> Aggregate["Aggregate materials per itemId|unit"]
Aggregate --> Compare["Compare qty vs stock → shortage"]
Compare --> Estimate["Estimate maxProducible per product variant"]
Estimate --> Export["Export CSV"]
Export --> End(["Done"])
```

**Diagram sources**
- [MaterialRequirementsTab.tsx:365-417](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L365-L417)
- [MaterialRequirementsTab.tsx:152-318](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L152-L318)
- [MaterialRequirementsTab.tsx:494-505](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L494-L505)

Procurement suggestions:
- Shortage column indicates missing quantities.
- Missing BOMs and unresolved subassemblies are listed for remediation.
- Producible products table shows whether stock is sufficient and maximum units possible.

**Section sources**
- [MaterialRequirementsTab.tsx:152-318](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L152-L318)
- [MaterialRequirementsTab.tsx:349-743](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L349-L743)

### ProductionDashboardTab: KPIs, Progress Tracking, Performance Metrics
ProductionDashboardTab aggregates:
- Order summary (items, ringkasan).
- Schedule overview.
- Realization data (daily realized quantities and stage-by-stage progress).
It delegates visualization to a shared dashboard component while fetching and preparing data.

```mermaid
classDiagram
class ProductionDashboardTab {
+orderId : number | null
+orders : ProductionOrderListItem[]
+orderData : object
+dashRows : RealisasiRow[]
+dashTahap : RealisasiStageRow[]
+loading : boolean
+lastUpdate : string
}
class Api {
+getProductionOrderSummary(id)
+getProductionSchedule(id)
+getRealisasi(id)
}
ProductionDashboardTab --> Api : "fetches order, schedule, realisasi"
```

**Diagram sources**
- [ProductionDashboardTab.tsx:19-55](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L19-L55)
- [productionOrders.ts:127-131](file://frontend/src/api/productionOrders.ts#L127-L131)
- [productionOrders.ts:198-201](file://frontend/src/api/productionOrders.ts#L198-L201)
- [productionOrders.ts:257-260](file://frontend/src/api/productionOrders.ts#L257-L260)

**Section sources**
- [ProductionDashboardTab.tsx:19-55](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L19-L55)

## Dependency Analysis
The Plan Production page depends on:
- API layer for CRUD operations on production orders, capacities, schedules, and realization.
- Utility functions for formatting, stage mapping, and scheduling summaries.
- Pure calculation functions for capacity planning.

```mermaid
graph LR
PlanProduction["PlanProduction.tsx"] --> Api["productionOrders.ts"]
CapacityTab["CapacityTab.tsx"] --> Api
CapacityTab --> Utils["utils.ts"]
CapacityTab --> Calc["capacityCalc.ts"]
ScheduleTab["ScheduleTab.tsx"] --> Api
ScheduleTab --> Utils
MaterialRequirementsTab["MaterialRequirementsTab.tsx"] --> Api
ProductionDashboardTab["ProductionDashboardTab.tsx"] --> Api
```

**Diagram sources**
- [PlanProduction.tsx:27-48](file://frontend/src/pages/admin/PlanProduction.tsx#L27-L48)
- [CapacityTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L12)
- [ScheduleTab.tsx:1-27](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L27)
- [MaterialRequirementsTab.tsx:1-7](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L7)
- [ProductionDashboardTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L1-L12)

**Section sources**
- [productionOrders.ts:53-89](file://frontend/src/api/productionOrders.ts#L53-L89)
- [utils.ts:29-108](file://frontend/src/components/admin/PlanProduction/utils.ts#L29-L108)

## Performance Considerations
- Batched data loading: ScheduleTab loads schedule, order summary, and capacities together to reduce round-trips.
- Memoized computations: CapacityTab and MaterialRequirementsTab use useMemo to avoid recalculating demands, required daily, and MRP on every render.
- Safe iteration limits: Capacity calculation caps iterations to prevent infinite loops when targets cannot be met.
- Local grouping and aggregation: ScheduleTab groups rows by date locally to minimize recomputation.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid capacity inputs: Ensure numeric fields are non-negative and dates are valid ISO strings before saving.
- Missing BOMs: If active BOMs are not available for order items, MaterialRequirementsTab will list them; create or activate appropriate BOMs.
- Unresolved subassemblies: Subassembly references without active BOMs must be resolved to complete MRP calculations.
- Stock balance errors: If stock balances fail to load, the tab still shows material requirements but marks stock-related fields accordingly.
- Schedule conflicts: Use the difference panel to identify variants with mismatched scheduled vs ordered quantities and adjust allocations.

**Section sources**
- [CapacityTab.tsx:113-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L113-L155)
- [MaterialRequirementsTab.tsx:365-417](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L365-L417)
- [MaterialRequirementsTab.tsx:710-737](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L710-L737)
- [ScheduleTab.tsx:679-744](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L679-L744)

## Conclusion
The Plan Production page integrates capacity planning, scheduling, material requirements, and dashboarding into a cohesive workflow. CapacityTab ensures realistic timelines and identifies bottlenecks. ScheduleTab visualizes and adjusts production flow while surfacing conflicts. MaterialRequirementsTab translates BOMs into actionable procurement insights. ProductionDashboardTab consolidates operational metrics for decision-making. Together, these components enable robust production planning and execution.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Examples

#### Creating a Production Plan
- Open Plan Production and click “+ Buat Order” to create a new order.
- Select the newly created order from the dropdown.
- Navigate to Master Produksi to define order items and quantities.
- Move to Kapasitas Produksi to set per-stage capacities and review auto-calculated finish dates.
- Switch to Jadwal to view the generated schedule and adjust targets or allocations as needed.
- Review Kebutuhan Material to ensure stock sufficiency and address shortages.

**Section sources**
- [PlanProduction.tsx:486-493](file://frontend/src/pages/admin/PlanProduction.tsx#L486-L493)
- [PlanProduction.tsx:645-653](file://frontend/src/pages/admin/PlanProduction.tsx#L645-L653)

#### Adjusting Capacities
- In Kapasitas Produksi, click Edit.
- Modify Kap/hari or Kap/Sabtu for each stage.
- Change Mulai or Target; Selesai and Hari Kerja update automatically unless manually overridden.
- Save to persist changes; the system recalculates related views.

**Section sources**
- [CapacityTab.tsx:68-111](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L68-L111)
- [CapacityTab.tsx:113-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L113-L155)

#### Interpreting Planning Results
- CapacityTab: Highlighted rows indicate insufficient weekday capacity relative to required daily needs.
- ScheduleTab: Difference panel shows mismatches between ordered and scheduled quantities; status badges reflect preparation, adjustment, QC, or holiday states.
- MaterialRequirementsTab: Shortage column and “Maks. dapat dibuat” indicate procurement gaps and producibility constraints.
- ProductionDashboardTab: Aggregated KPIs and realization data provide overall progress and performance insights.

**Section sources**
- [CapacityTab.tsx:337-357](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L337-L357)
- [ScheduleTab.tsx:407-428](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L407-L428)
- [ScheduleTab.tsx:484-512](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L484-L512)
- [MaterialRequirementsTab.tsx:434-446](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L434-L446)
- [ProductionDashboardTab.tsx:26-38](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L26-L38)