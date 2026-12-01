# Production Planning Components

<cite>
**Referenced Files in This Document**
- [CapacityTab.tsx](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx)
- [CreateOrderModal.tsx](file://frontend/src/components/admin/PlanProduction/CreateOrderModal.tsx)
- [EditableCell.tsx](file://frontend/src/components/admin/PlanProduction/EditableCell.tsx)
- [KpiStrip.tsx](file://frontend/src/components/admin/PlanProduction/KpiStrip.tsx)
- [MasterTab.tsx](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx)
- [MaterialRequirementsTab.tsx](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx)
- [OrderImportModal.tsx](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx)
- [ProductionDashboardTab.tsx](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx)
- [ScheduleTab.tsx](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx)
- [SummaryTab.tsx](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx)
- [capacityCalc.ts](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts)
- [utils.ts](file://frontend/src/components/admin/PlanProduction/utils.ts)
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
This document explains the production planning and scheduling components used to create, plan, allocate, and monitor manufacturing orders. It covers capacity analysis, order creation, inline editing, performance metrics, master data management, material requirements (BOM), bulk imports, overview dashboards, timeline scheduling, and consolidated summaries. It also documents the capacity calculation logic and shared utilities.

The goal is to help users:
- Create production plans with realistic capacity constraints.
- Allocate resources across stages and dates.
- Import orders in bulk from CSV/XLSX.
- Calculate material requirements using active BOMs and inventory.
- Generate schedules that respect workdays, Saturday rates, and Sunday holidays.
- Run what-if scenarios by adjusting capacities, windows, and targets.

## Project Structure
The PlanProduction feature is organized as a set of React components under a single folder, plus two pure utility modules for calculations and formatting.

```mermaid
graph TB
subgraph "PlanProduction UI"
CT["CapacityTab"]
CM["CreateOrderModal"]
EC["EditableCell"]
KS["KpiStrip"]
MT["MasterTab"]
MRT["MaterialRequirementsTab"]
OIM["OrderImportModal"]
PDT["ProductionDashboardTab"]
ST["ScheduleTab"]
SUM["SummaryTab"]
end
subgraph "Logic"
CC["capacityCalc.ts"]
UT["utils.ts"]
end
CT --> CC
CT --> UT
ST --> UT
ST --> KS
SUM --> UT
SUM --> CC
MRT --> UT
MT --> OIM
MT --> EC
ST --> EC
ST --> KS
PDT --> ST
```

**Diagram sources**
- [CapacityTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L12)
- [ScheduleTab.tsx:1-27](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L27)
- [SummaryTab.tsx:1-10](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L1-L10)
- [MaterialRequirementsTab.tsx:1-6](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L6)
- [MasterTab.tsx:1-15](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L1-L15)
- [ProductionDashboardTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L1-L12)

**Section sources**
- [CapacityTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L12)
- [ScheduleTab.tsx:1-27](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L27)
- [SummaryTab.tsx:1-10](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L1-L10)
- [MaterialRequirementsTab.tsx:1-6](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L6)
- [MasterTab.tsx:1-15](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L1-L15)
- [ProductionDashboardTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L1-L12)

## Core Components
- CapacityTab: Analyzes and edits per-stage capacity windows, target demands, and auto-calculated completion dates and working days. Supports global start date application and validation.
- CreateOrderModal: Creates new production orders with nomor, periode, label, and status.
- EditableCell: Reusable inline editor for table cells with numeric validation, Enter/blur commit, and Escape cancel.
- KpiStrip: Displays key metrics in a responsive grid with optional color tones.
- MasterTab: Manages production order items (variants, quantities, priorities), header fields, status, import/export, and summary aggregation.
- MaterialRequirementsTab: Calculates material needs from active BOMs, compares with stock, and estimates producible products.
- OrderImportModal: Bulk imports order items from CSV/XLSX with template download, parsing, validation, and progress reporting.
- ProductionDashboardTab: Aggregates order summary, schedule, and realization into a dashboard view.
- ScheduleTab: Timeline management for production allocation across stages and dates, with KPIs, difference checks, SPK navigation, and CSV export.
- SummaryTab: Consolidated view of stage ranges, capacities, demand gaps, and cumulative curve.

**Section sources**
- [CapacityTab.tsx:42-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L42-L155)
- [CreateOrderModal.tsx:14-51](file://frontend/src/components/admin/PlanProduction/CreateOrderModal.tsx#L14-L51)
- [EditableCell.tsx:11-50](file://frontend/src/components/admin/PlanProduction/EditableCell.tsx#L11-L50)
- [KpiStrip.tsx:14-26](file://frontend/src/components/admin/PlanProduction/KpiStrip.tsx#L14-L26)
- [MasterTab.tsx:26-102](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L26-L102)
- [MaterialRequirementsTab.tsx:349-432](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L349-L432)
- [OrderImportModal.tsx:66-113](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L66-L113)
- [ProductionDashboardTab.tsx:19-38](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L19-L38)
- [ScheduleTab.tsx:142-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L142-L249)
- [SummaryTab.tsx:34-63](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L34-L63)

## Architecture Overview
The system composes UI tabs around shared APIs and pure calculation utilities.

```mermaid
sequenceDiagram
participant User as "User"
participant UI as "PlanProduction Tabs"
participant API as "productionOrders API"
participant BOM as "BOM & Stock APIs"
participant Calc as "capacityCalc.ts"
participant Utils as "utils.ts"
User->>UI : Open Production Dashboard
UI->>API : getProductionOrderSummary(orderId)
UI->>API : getProductionSchedule(orderId)
UI->>API : getRealisasi(orderId)
API-->>UI : summary, schedule, realisasi
UI->>Utils : summarizeSchedule(rows)
UI->>Calc : requiredDaily(mulai, selesai, target)
Calc-->>UI : RequiredDaily
UI->>BOM : getBoms(aktif=true)
BOM-->>UI : active BOMs
UI->>BOM : getSaldoGudangBulk(itemIds)
BOM-->>UI : stock balances
UI-->>User : Render tabs with computed insights
```

**Diagram sources**
- [ProductionDashboardTab.tsx:26-38](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L26-L38)
- [ScheduleTab.tsx:192-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L192-L249)
- [SummaryTab.tsx:43-63](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L43-L63)
- [MaterialRequirementsTab.tsx:365-417](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L365-L417)
- [capacityCalc.ts:57-73](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L57-L73)
- [utils.ts:119-145](file://frontend/src/components/admin/PlanProduction/utils.ts#L119-L145)

## Detailed Component Analysis

### CapacityTab
Purpose:
- Compute per-stage demand based on order items and style filters.
- Show required daily capacity to meet deadlines within configured windows.
- Allow editing weekday capacity, Saturday capacity, start/end dates, target, notes, and override auto-computed fields.
- Apply a global production start date across all stages.

Key behaviors:
- Demand per stage uses total order quantity except decal stages which use style-filtered totals.
- Auto-calculation computes finish date and working days when capacity or target changes; manual overrides are supported.
- Validation ensures numeric fields and valid ISO dates before saving.
- Saving replaces stage capacities via API and refreshes parent state.

```mermaid
flowchart TD
Start(["Edit Mode"]) --> Patch["Patch Draft Row<br/>Update auto fields if needed"]
Patch --> Validate["Validate All Rows<br/>Numeric ≥ 0, Valid Dates"]
Validate --> |Invalid| Error["Show Error Message"]
Validate --> |Valid| Save["replaceProductionCapacities()"]
Save --> Success["Exit Edit Mode, Clear Errors, Refresh"]
Error --> End(["End"])
Success --> End
```

**Diagram sources**
- [CapacityTab.tsx:68-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L68-L155)

**Section sources**
- [CapacityTab.tsx:50-66](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L50-L66)
- [CapacityTab.tsx:68-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L68-L155)
- [capacityCalc.ts:27-47](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L27-L47)
- [capacityCalc.ts:80-89](file://frontend/src/components/admin/PlanProduction/capacityCalc.ts#L80-L89)

### CreateOrderModal
Purpose:
- Create a new production order with required nomor and periode, optional label, and selectable status.

Validation and flow:
- Validates presence of nomor and periode.
- Submits to backend and returns created order id to caller.
- Disables close-on-Esc while busy to prevent accidental dismissal.

```mermaid
sequenceDiagram
participant User as "User"
participant Modal as "CreateOrderModal"
participant API as "createOrder()"
User->>Modal : Fill Nomor, Periode, Label, Status
Modal->>Modal : Validate required fields
Modal->>API : Submit order payload
API-->>Modal : Created order {id}
Modal-->>User : Close modal and notify parent
```

**Diagram sources**
- [CreateOrderModal.tsx:31-51](file://frontend/src/components/admin/PlanProduction/CreateOrderModal.tsx#L31-L51)

**Section sources**
- [CreateOrderModal.tsx:14-51](file://frontend/src/components/admin/PlanProduction/CreateOrderModal.tsx#L14-L51)

### EditableCell
Purpose:
- Provide consistent inline editing behavior for numeric and text values.

Behavior:
- Click to edit; Enter or blur commits; Escape cancels.
- Numeric mode validates non-negative integers.
- Shows inline errors and disables input during save.

```mermaid
flowchart TD
Click["Click Cell"] --> Edit["Open Input"]
Edit --> Commit{"Enter/Blur?"}
Commit --> |Yes| Validate["Validate Numeric?"]
Validate --> |OK| Save["onSave(raw)"]
Validate --> |Fail| ShowError["Show Error"]
Save --> Exit["Close Editor"]
Commit --> |No| Cancel["Escape -> Cancel"]
Cancel --> Exit
```

**Diagram sources**
- [EditableCell.tsx:30-50](file://frontend/src/components/admin/PlanProduction/EditableCell.tsx#L30-L50)

**Section sources**
- [EditableCell.tsx:11-50](file://frontend/src/components/admin/PlanProduction/EditableCell.tsx#L11-L50)

### KpiStrip
Purpose:
- Display a set of KPI cards with labels, formatted values, and optional tone colors.

Usage:
- Consumed by ScheduleTab and SummaryTab to show production hours, allocated vs remaining, and other metrics.

**Section sources**
- [KpiStrip.tsx:1-26](file://frontend/src/components/admin/PlanProduction/KpiStrip.tsx#L1-L26)

### MasterTab
Purpose:
- Manage production order header fields (nomor, periode, label), status, and item list (variant, qty, priority).
- Support adding items, removing single or multiple items, exporting/importing master data, and computing summary percentages.

Key flows:
- Inline editing of qty/priority updates local state and recomputes ringkasan.
- Add item validates variant selection, qty, and priority before calling API.
- Bulk delete supports confirmation and partial failure reporting.
- Integrates OrderImportModal for bulk imports.

```mermaid
sequenceDiagram
participant User as "User"
participant Tab as "MasterTab"
participant API as "productionOrders API"
participant Import as "OrderImportModal"
User->>Tab : Edit Header / Status
Tab->>API : updateOrder(...)
API-->>Tab : Updated order
User->>Tab : Add Item
Tab->>API : addOrderItem(variantId, qty, priority)
API-->>Tab : Created item
User->>Tab : Delete Items (single/bulk)
Tab->>API : deleteOrderItem(...)
API-->>Tab : Deleted
User->>Tab : Open Import
Tab->>Import : Open modal
Import->>API : addOrderItem(...) per row
Import-->>Tab : onImported()
```

**Diagram sources**
- [MasterTab.tsx:85-127](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L85-L127)
- [MasterTab.tsx:166-201](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L166-L201)
- [MasterTab.tsx:516-523](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L516-L523)

**Section sources**
- [MasterTab.tsx:26-102](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L26-L102)
- [MasterTab.tsx:166-201](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L166-L201)
- [MasterTab.tsx:231-268](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L231-L268)
- [MasterTab.tsx:516-523](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L516-L523)

### MaterialRequirementsTab
Purpose:
- Calculate material requirements from active BOMs for each order item.
- Compare requirements with current stock balances.
- Estimate maximum producible units per product variant based on limiting materials.
- Report missing BOMs and unresolved subassemblies.

Algorithm highlights:
- Recursively walks BOM items, handling nested subassemblies and scrap percentages.
- Aggregates material requirements by item ID and unit.
- Computes max producible by dividing available stock by per-unit requirement.

```mermaid
flowchart TD
Load["Load Active BOMs + Stock"] --> Calc["calculateRequirements(detail, boms, stock)"]
Calc --> Walk["Walk BOM Items<br/>Handle children/subassembly/scrap"]
Walk --> Aggregate["Aggregate Materials by itemId|unit"]
Aggregate --> Compare["Compare with Stock<br/>Compute shortage"]
Compare --> Producible["Estimate Max Producible per Variant"]
Producible --> Output["Render Tables + Alerts"]
```

**Diagram sources**
- [MaterialRequirementsTab.tsx:152-318](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L152-L318)
- [MaterialRequirementsTab.tsx:349-432](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L349-L432)

**Section sources**
- [MaterialRequirementsTab.tsx:152-318](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L152-L318)
- [MaterialRequirementsTab.tsx:349-432](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L349-L432)

### OrderImportModal
Purpose:
- Accept CSV/XLSX files to bulk import production order items.
- Support two formats:
  - Staff format: item,size,stok,priority
  - Code format: kode_variant,qty,priority
- Validate rows against known variants and duplicates, then call API per row.

Flow:
- Parse file content (CSV parser or XLSX sheet).
- Normalize headers and detect mode.
- Build parsed rows with errors.
- Progress bar during import and result summary.

```mermaid
sequenceDiagram
participant User as "User"
participant Modal as "OrderImportModal"
participant Parser as "CSV/XLSX Parser"
participant API as "addOrderItem()"
User->>Modal : Select File
Modal->>Parser : Parse headers + rows
Parser-->>Modal : Headers, Rows
Modal->>Modal : Normalize headers, build rows, validate
User->>Modal : Confirm Import
loop For each valid row
Modal->>API : addOrderItem(variantId, qty, priority)
API-->>Modal : Success/Failure
end
Modal-->>User : Result summary + progress
```

**Diagram sources**
- [OrderImportModal.tsx:140-212](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L140-L212)
- [OrderImportModal.tsx:214-279](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L214-L279)

**Section sources**
- [OrderImportModal.tsx:66-113](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L66-L113)
- [OrderImportModal.tsx:140-212](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L140-L212)
- [OrderImportModal.tsx:214-279](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L214-L279)

### ProductionDashboardTab
Purpose:
- Fetch and display production order summary, schedule, and realization data.
- Delegate rendering to an existing dashboard component.

Data loading:
- Concurrently loads summary, schedule, and realisasi.
- Passes results down to DashboardTab.

**Section sources**
- [ProductionDashboardTab.tsx:19-38](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L19-L38)

### ScheduleTab
Purpose:
- Visualize and manage production schedule across stages and dates.
- Show KPIs, batok estimation, differences between ordered and scheduled quantities, and stage capacity comparisons.
- Allow adding/removing allocations, editing targets, and navigating to SPK pages.

Key features:
- Loads schedule, order details, and capacities.
- Tracks overrides for targets and allocations.
- Computes day groups, statuses, and stage stats.
- Exports schedule to CSV.

```mermaid
sequenceDiagram
participant User as "User"
participant Tab as "ScheduleTab"
participant API as "productionOrders API"
User->>Tab : Open tab
Tab->>API : getProductionSchedule(orderId, sampai?)
Tab->>API : getProductionOrderSummary(orderId)
Tab->>API : getProductionCapacities(orderId)
API-->>Tab : rows, rincian, meta, overrides, caps
User->>Tab : Edit cell / Add allocation / Remove allocation
Tab->>API : saveScheduleTarget/saveScheduleAlloc
API-->>Tab : Updated data
Tab->>Tab : reload(silent)
```

**Diagram sources**
- [ScheduleTab.tsx:192-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L192-L249)
- [ScheduleTab.tsx:255-272](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L255-L272)
- [ScheduleTab.tsx:288-358](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L288-L358)

**Section sources**
- [ScheduleTab.tsx:142-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L142-L249)
- [ScheduleTab.tsx:407-428](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L407-L428)
- [ScheduleTab.tsx:533-566](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L533-L566)

### SummaryTab
Purpose:
- Provide a consolidated view of stage time ranges, capacities, demand gaps, and cumulative production curve.
- Export summary to CSV.

Computation:
- Summarizes schedule rows into stages and allocations.
- Computes demand per stage and required daily capacity using windows.
- Builds cumulative curve from schedule rows.

**Section sources**
- [SummaryTab.tsx:34-63](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L34-L63)
- [SummaryTab.tsx:65-119](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L65-L119)
- [SummaryTab.tsx:121-130](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L121-L130)

## Dependency Analysis
High-level dependencies among components and utilities:

```mermaid
graph LR
CapacityTab --> capacityCalc
CapacityTab --> utils
ScheduleTab --> utils
ScheduleTab --> KpiStrip
SummaryTab --> utils
SummaryTab --> capacityCalc
MaterialRequirementsTab --> utils
MasterTab --> OrderImportModal
MasterTab --> EditableCell
ProductionDashboardTab --> ScheduleTab
```

**Diagram sources**
- [CapacityTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L12)
- [ScheduleTab.tsx:1-27](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L27)
- [SummaryTab.tsx:1-10](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L1-L10)
- [MaterialRequirementsTab.tsx:1-6](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L6)
- [MasterTab.tsx:1-15](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L1-L15)
- [ProductionDashboardTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L1-L12)

**Section sources**
- [CapacityTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L1-L12)
- [ScheduleTab.tsx:1-27](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L1-L27)
- [SummaryTab.tsx:1-10](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L1-L10)
- [MaterialRequirementsTab.tsx:1-6](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L1-L6)
- [MasterTab.tsx:1-15](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L1-L15)
- [ProductionDashboardTab.tsx:1-12](file://frontend/src/components/admin/PlanProduction/ProductionDashboardTab.tsx#L1-L12)

## Performance Considerations
- Prefer memoization for derived data:
  - Use useMemo for demand maps, required daily calculations, grouped items, and aggregated schedule summaries.
- Batch operations:
  - MaterialRequirementsTab batches stock balance requests by collecting all item IDs from BOMs.
  - OrderImportModal processes rows sequentially but reports progress incrementally.
- Avoid unnecessary refetches:
  - ScheduleTab reloads silently after mutations to minimize flicker.
- UI responsiveness:
  - EditableCell defers network calls until commit and disables inputs during saves.
  - CapacityTab validates locally before sending batch updates.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid capacity inputs:
  - Ensure weekday and Saturday capacities are non-negative integers; ensure start and end dates are valid ISO strings.
  - Check error messages displayed in CapacityTab.
- Missing or incomplete BOMs:
  - MaterialRequirementsTab will alert when active BOMs are missing for order items or when subassemblies have no active BOM.
- Stock balance load failures:
  - If stock balances fail to load, MaterialRequirementsTab shows a warning and disables stock-based estimations.
- Import validation errors:
  - OrderImportModal lists per-row errors such as unknown variant, duplicate entries, or invalid numeric fields.
- Schedule allocation conflicts:
  - ScheduleTab displays differences between ordered and scheduled quantities; adjust allocations to match order totals.

**Section sources**
- [CapacityTab.tsx:113-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L113-L155)
- [MaterialRequirementsTab.tsx:365-432](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L365-L432)
- [OrderImportModal.tsx:214-279](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L214-L279)
- [ScheduleTab.tsx:484-512](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L484-L512)

## Conclusion
These components provide a cohesive production planning workflow:
- Define orders and master data.
- Plan capacity and compute material needs.
- Allocate production across stages and dates.
- Monitor progress and generate summaries.
By leveraging capacity calculations, BOM-driven requirements, and robust validation, teams can optimize resource usage, handle constraints, and run what-if scenarios effectively.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Examples and How-To Guides

#### Creating a Production Plan
Steps:
1. Use CreateOrderModal to create a new order with nomor, periode, label, and status.
2. In MasterTab, add items (variants) with quantities and priorities.
3. In CapacityTab, configure per-stage capacity windows and targets; apply a global start date if needed.
4. In MaterialRequirementsTab, verify material needs and stock availability.
5. In ScheduleTab, allocate production across dates and stages; review KPIs and differences.
6. In SummaryTab, review consolidated stage ranges, capacities, and cumulative curve.

**Section sources**
- [CreateOrderModal.tsx:31-51](file://frontend/src/components/admin/PlanProduction/CreateOrderModal.tsx#L31-L51)
- [MasterTab.tsx:166-201](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L166-L201)
- [CapacityTab.tsx:68-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L68-L155)
- [MaterialRequirementsTab.tsx:349-432](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L349-L432)
- [ScheduleTab.tsx:192-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L192-L249)
- [SummaryTab.tsx:34-63](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L34-L63)

#### Allocating Resources
- In ScheduleTab, add allocations per date and variant; remove allocations by confirming deletion.
- Edit stage targets directly in the schedule grid; changes persist via API and trigger a silent reload.
- Use KPI strip to track allocated vs remaining quantities and production days.

**Section sources**
- [ScheduleTab.tsx:255-358](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L255-L358)
- [ScheduleTab.tsx:407-428](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L407-L428)

#### Importing Orders
- Download the template from OrderImportModal.
- Prepare CSV/XLSX in either staff format (item,size,stok,priority) or code format (kode_variant,qty,priority).
- Upload the file, review parsed rows and errors, then import.
- The modal reports success/failure counts and detailed reasons for failures.

**Section sources**
- [OrderImportModal.tsx:115-138](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L115-L138)
- [OrderImportModal.tsx:140-212](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L140-L212)
- [OrderImportModal.tsx:214-279](file://frontend/src/components/admin/PlanProduction/OrderImportModal.tsx#L214-L279)

#### Calculating Material Requirements
- Ensure active BOMs exist for all order items; resolve missing BOMs and subassemblies.
- Review material requirements, stock balances, and shortages.
- Use “Maximum producible” estimates to understand constraints per variant.

**Section sources**
- [MaterialRequirementsTab.tsx:152-318](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L152-L318)
- [MaterialRequirementsTab.tsx:349-432](file://frontend/src/components/admin/PlanProduction/MaterialRequirementsTab.tsx#L349-L432)

#### Generating Schedules
- Set a “Sampai” date to limit the schedule horizon; leave empty for automatic extension.
- Adjust stage capacities and windows in CapacityTab to reflect realistic throughput.
- Verify schedule alignment with order totals using the difference panel.
- Export schedule to CSV for offline review.

**Section sources**
- [ScheduleTab.tsx:192-249](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L192-L249)
- [ScheduleTab.tsx:679-744](file://frontend/src/components/admin/PlanProduction/ScheduleTab.tsx#L679-L744)

### What-If Scenario Planning
- Adjust CapacityTab weekday/Saturday capacities and target demands to simulate different throughput levels.
- Change window dates (mulai/selesai) to see how required daily capacity changes.
- Modify order quantities in MasterTab and observe impacts on material requirements and schedule allocations.
- Use SummaryTab’s gap analysis to identify stages where capacity falls short of required daily throughput.

**Section sources**
- [CapacityTab.tsx:50-66](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L50-L66)
- [SummaryTab.tsx:80-105](file://frontend/src/components/admin/PlanProduction/SummaryTab.tsx#L80-L105)