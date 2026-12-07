# Admin Components

<cite>
**Referenced Files in This Document**
- [BOM.tsx](file://frontend/src/pages/admin/BOM.tsx)
- [BomBuilder.tsx](file://frontend/src/components/admin/BOM/BomBuilder.tsx)
- [bomTree.ts](file://frontend/src/components/admin/BOM/bomTree.ts)
- [DaftarBarang.tsx](file://frontend/src/pages/admin/DaftarBarang.tsx)
- [FilterSection.tsx](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx)
- [barangFilters.ts](file://frontend/src/lib/barangFilters.ts)
- [useBarangFilters.ts](file://frontend/src/lib/useBarangFilters.ts)
- [BarangTable.tsx](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx)
- [DaftarPermintaan.tsx](file://frontend/src/pages/admin/DaftarPermintaan.tsx)
- [approval.ts](file://frontend/src/components/admin/DaftarPermintaan/approval.ts)
- [LaporanProduksi.tsx](file://frontend/src/pages/admin/LaporanProduksi.tsx)
- [LaporanProduksiContent.tsx](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx)
- [PemakaianMaterial.tsx](file://frontend/src/pages/admin/PemakaianMaterial.tsx)
- [index.ts](file://frontend/src/components/admin/PemakaianMaterial/index.ts)
- [PlanProduction.tsx](file://frontend/src/pages/admin/PlanProduction.tsx)
- [utils.ts](file://frontend/src/components/admin/PlanProduction/utils.ts)
- [RealisasiProduksi.tsx](file://frontend/src/pages/admin/RealisasiProduksi.tsx)
- [utils.ts](file://frontend/src/components/admin/RealisasiProduksi/utils.ts)
- [RoutingProduksi.tsx](file://frontend/src/pages/admin/RoutingProduksi.tsx)
- [types.ts](file://frontend/src/components/admin/RoutingProduksi/types.ts)
- [VariantProduk.tsx](file://frontend/src/pages/admin/VariantProduk.tsx)
</cite>

## Update Summary
**Changes Made**
- Updated Product Listing (DaftarBarang) section to reflect comprehensive filter management system
- Added new sections for centralized state management and debounced search functionality
- Enhanced filter utilities and patching mechanisms documentation
- Updated architecture diagrams to show integrated filtering interface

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
This document explains the admin-specific UI components of the RSV Helmet system. It covers BOM management, product listing, request management, production reports, material consumption tracking, production planning, production realization, routing management, and variant management. The focus is on component hierarchies, business logic integration, data flow patterns, form handling, table implementations, modal dialogs, filtering mechanisms, complex workflows, and state management patterns.

## Project Structure
The admin interface is organized by feature under `frontend/src/pages/admin` with shared presentation and logic components under `frontend/src/components/admin`. Each page acts as a container that composes domain-specific subcomponents, manages local state, calls API modules, and renders modals, tables, filters, and tabs.

```mermaid
graph TB
Page_BOM["Page: BOM"] --> Comp_BOM["Component: BomBuilder"]
Page_Barang["Page: Daftar Barang"] --> Filter_Section["Component: FilterSection"]
Page_Barang --> Table_Barang["Component: BarangTable"]
Page_Permintaan["Page: Daftar Permintaan"] --> ApprovalLogic["Logic: approval.ts"]
Page_Laporan["Page: Laporan Produksi"] --> Content_Laporan["Component: LaporanProduksiContent"]
Page_Material["Page: Pemakaian Material"] --> Index_Material["Exports: PemakaianMaterial index"]
Page_Plan["Page: Plan Production"] --> Utils_Plan["Utils: PlanProduction utils"]
Page_Realisasi["Page: Realisasi Produksi"] --> Utils_Realisasi["Utils: Realisasi utils"]
Page_Routing["Page: Routing Produksi"] --> Types_Routing["Types: Routing types"]
Page_Variant["Page: Variant Produk"] --> Types_Variant["Types: Variant types"]
```

**Diagram sources**
- [BOM.tsx:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)
- [BomBuilder.tsx:1-10](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L1-L10)
- [DaftarBarang.tsx:1-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L1-L45)
- [FilterSection.tsx:1-45](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L45)
- [BarangTable.tsx:1-40](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L40)
- [DaftarPermintaan.tsx:1-48](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L1-L48)
- [approval.ts:1-46](file://frontend/src/components/admin/DaftarPermintaan/approval.ts#L1-L46)
- [LaporanProduksi.tsx:1-21](file://frontend/src/pages/admin/LaporanProduksi.tsx#L1-L21)
- [LaporanProduksiContent.tsx:1-26](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L1-L26)
- [PemakaianMaterial.tsx:1-36](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L1-L36)
- [index.ts:1-10](file://frontend/src/components/admin/PemakaianMaterial/index.ts#L1-L10)
- [PlanProduction.tsx:1-49](file://frontend/src/pages/admin/PlanProduction.tsx#L1-L49)
- [utils.ts:1-18](file://frontend/src/components/admin/PlanProduction/utils.ts#L1-L18)
- [RealisasiProduksi.tsx:1-11](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L1-L11)
- [utils.ts:1-23](file://frontend/src/components/admin/RealisasiProduksi/utils.ts#L1-L23)
- [RoutingProduksi.tsx:1-55](file://frontend/src/pages/admin/RoutingProduksi.tsx#L1-L55)
- [types.ts:1-27](file://frontend/src/components/admin/RoutingProduksi/types.ts#L1-L27)
- [VariantProduk.tsx:1-25](file://frontend/src/pages/admin/VariantProduk.tsx#L1-L25)

**Section sources**
- [BOM.tsx:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)
- [DaftarBarang.tsx:1-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L1-L45)
- [DaftarPermintaan.tsx:1-48](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L1-L48)
- [LaporanProduksi.tsx:1-21](file://frontend/src/pages/admin/LaporanProduksi.tsx#L1-L21)
- [PemakaianMaterial.tsx:1-36](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L1-L36)
- [PlanProduction.tsx:1-49](file://frontend/src/pages/admin/PlanProduction.tsx#L1-L49)
- [RealisasiProduksi.tsx:1-11](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L1-L11)
- [RoutingProduksi.tsx:1-55](file://frontend/src/pages/admin/RoutingProduksi.tsx#L1-L55)
- [VariantProduk.tsx:1-25](file://frontend/src/pages/admin/VariantProduk.tsx#L1-L25)

## Core Components
- BOM Management (BomBuilder): Builds hierarchical Bill of Materials for products or subassemblies, supports drag-and-drop composition, blueprint reuse, validation, and persistence to the backend.
- Product Listing (DaftarBarang): Full CRUD and mutation workflow for finished goods with comprehensive filter management system including centralized state management, debounced search, and improved filter patching utilities. Search functionality is now integrated into the broader filtering interface.
- Request Management (DaftarPermintaan): Approvals workflow for material requests with role-based permissions, detail drawer, CSV export, and grouped summaries.
- Production Reports (LaporanProduksi): Multi-tab reporting for finished goods, material consumption, traceability, and reconciliation with period and master-data filters.
- Material Consumption (PemakaianMaterial): Tracks material usage per division, integrates approved requests, WIP stock board, create/edit/delete transactions, and CSV exports.
- Production Planning (PlanProduction): Order-centric planning dashboard with master items, schedule, capacity, summary, and material requirements.
- Production Realization (RealisasiProduksi): Daily input of realized output, stage progress, and report views across selected orders and date ranges.
- Routing Management (RoutingProduksi): Visual flow editor for global production routing stages with validation, versioning, and list/canvas modes.
- Variant Management (VariantProduk): Master data management for products and variants with filtering, import, and nested CRUD flows.

**Section sources**
- [BomBuilder.tsx:155-217](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L217)
- [DaftarBarang.tsx:250-323](file://frontend/src/pages/admin/DaftarBarang.tsx#L250-L323)
- [DaftarPermintaan.tsx:574-663](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L574-L663)
- [LaporanProduksiContent.tsx:30-84](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L30-L84)
- [PemakaianMaterial.tsx:65-150](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L65-L150)
- [PlanProduction.tsx:271-356](file://frontend/src/pages/admin/PlanProduction.tsx#L271-L356)
- [RealisasiProduksi.tsx:15-50](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L15-L50)
- [RoutingProduksi.tsx:75-161](file://frontend/src/pages/admin/RoutingProduksi.tsx#L75-L161)
- [VariantProduk.tsx:42-84](file://frontend/src/pages/admin/VariantProduk.tsx#L42-L84)

## Architecture Overview
Admin pages follow a consistent pattern:
- Page-level state holds lists, filters, pagination, and modal states.
- Data fetching uses typed API modules; errors are normalized and displayed.
- Subcomponents render presentational concerns (tables, filters, modals).
- Business rules are encapsulated in small utilities or dedicated logic files.
- Complex editors (BOM, Routing) maintain draft trees and validate before saving.

```mermaid
sequenceDiagram
participant User as "Admin User"
participant Page as "Admin Page"
participant API as "API Module"
participant Store as "Local State"
participant Modal as "Modal Dialog"
User->>Page : Open page
Page->>Store : Initialize filters/pagination
Page->>API : Fetch master + filtered data
API-->>Page : Response data
Page->>Store : Update rows, totals, errors
User->>Page : Interact (filter/create/edit)
Page->>Modal : Open dialog if needed
Modal->>API : Submit payload
API-->>Modal : Success/error
Modal-->>Page : Close + notify
Page->>Store : Refresh list/summary
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### BOM Management (BomBuilder)
BomBuilder implements a hierarchical tree editor for Bills of Materials. It supports:
- Draft persistence via local storage.
- Loading saved blueprints from database and local drafts.
- Drag-and-drop reordering and nesting of nodes.
- Validation of node names, quantities, item links, and subassembly codes.
- Saving either product BOMs or subassembly BOMs, creating subassemblies when needed.
- Statistics such as total quantity, row count, and flat material aggregation.

```mermaid
flowchart TD
Start(["Open BomBuilder"]) --> LoadDraft["Load draft from localStorage"]
LoadDraft --> LoadMaster["Fetch items, products, subassemblies, BOMs"]
LoadMaster --> BuildBlueprints["Build blueprint entries"]
BuildBlueprints --> EditTree["Edit tree: add/drag/rename/set qty/unit/cost"]
EditTree --> Validate["Validate nodes and output selection"]
Validate --> |Valid| SaveToDB["Create/update subassembly and BOM"]
Validate --> |Invalid| ShowErrors["Show validation messages"]
SaveToDB --> Refresh["Refresh saved BOMs and subassemblies"]
Refresh --> End(["Done"])
```

**Diagram sources**
- [BomBuilder.tsx:111-145](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L111-L145)
- [BomBuilder.tsx:192-217](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L192-L217)
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)

Key implementation highlights:
- Tree normalization and traversal helpers are provided by bomTree utilities.
- Node replacement preserves child hierarchy while swapping leaf items.
- Blueprint insertion supports both local and database-sourced blueprints.
- Save flow constructs nested BOM items, creates missing subassemblies, and updates or creates BOM records.

**Section sources**
- [BomBuilder.tsx:155-217](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L155-L217)
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [bomTree.ts:1-20](file://frontend/src/components/admin/BOM/bomTree.ts#L1-L20)

### Product Listing (DaftarBarang)
DaftarBarang provides comprehensive product listing and management with an advanced filter management system:

**Updated** The component now features a comprehensive filter management system with centralized state management, debounced search, and improved filter patching utilities. Search functionality has been integrated into the broader filtering interface rather than operating as a separate feature.

Key features include:
- **Centralized Filter State Management**: Uses `useBarangFilters` hook for unified filter state with automatic debouncing
- **Comprehensive Filter Interface**: Collapsible filter panel with status, variant, style/color/size, warehouse, date range, return history, and packing flags
- **Debounced Search**: 400ms debounced search integrated into the main filter interface
- **Smart Filter Patching**: Intelligent field relationship handling (e.g., warehouse vs no-warehouse, group vs no-group)
- **Active Filter Chips**: Visual representation of active filters with individual clear buttons
- **Filter Count Badge**: Shows number of active filters in the filter button
- **Server-Side Filtering**: Efficient API calls with combined search and filter parameters

```mermaid
sequenceDiagram
participant User as "Admin User"
participant Page as "DaftarBarang"
participant FilterHook as "useBarangFilters"
participant FilterSection as "FilterSection"
participant API as "Barang API"
participant Socket as "LiveSocket"
participant Modal as "Modals"
User->>Page : Apply filters/search
Page->>FilterHook : patchFilters()
FilterHook->>FilterHook : Debounce search (400ms)
FilterHook->>Page : listParams updated
Page->>API : getBarangPage(listParams)
API-->>Page : Rows + meta
Page->>Page : Render table + summary
FilterSection->>Page : Active filter chips display
Socket-->>Page : Event "barang.*"
Page->>API : Debounced refresh
User->>Page : Open create/edit/mutasi
Page->>Modal : Show form/modal
Modal->>API : createBarang/updateBarang/catatMutasi
API-->>Modal : Success
Modal-->>Page : Close + toast
Page->>API : Refresh summary + list
```

**Diagram sources**
- [DaftarBarang.tsx:320-343](file://frontend/src/pages/admin/DaftarBarang.tsx#L320-L343)
- [DaftarBarang.tsx:396-423](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L423)
- [DaftarBarang.tsx:430-445](file://frontend/src/pages/admin/DaftarBarang.tsx#L430-L445)
- [DaftarBarang.tsx:659-756](file://frontend/src/pages/admin/DaftarBarang.tsx#L659-L756)
- [FilterSection.tsx:91-104](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L91-L104)

Table implementation details:
- BarangTable supports density toggle, column visibility, copy-to-clipboard, mobile cards, desktop table, selection, and action buttons.
- Status badges and return flags provide quick visual cues.

**Section sources**
- [DaftarBarang.tsx:250-323](file://frontend/src/pages/admin/DaftarBarang.tsx#L250-L323)
- [DaftarBarang.tsx:396-423](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L423)
- [FilterSection.tsx:1-324](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L324)
- [barangFilters.ts:30-51](file://frontend/src/lib/barangFilters.ts#L30-L51)
- [useBarangFilters.ts:1-28](file://frontend/src/lib/useBarangFilters.ts#L1-L28)
- [BarangTable.tsx:96-175](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L96-L175)
- [BarangTable.tsx:491-644](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L491-L644)

### Request Management (DaftarPermintaan)
DaftarPermintaan manages material requests with approvals:
- Loads requests filtered by approval status and approver division.
- Displays statistics, search, and CSV export modes (summary, detail, vendor).
- Detail drawer shows record metadata, items, approval status, and actions.
- Approval decision modal enforces role-based rules and item mapping checks.
- Deletion is blocked for approved requests.

```mermaid
flowchart TD
A["Load requests"] --> B{"Approval status"}
B --> |Belum Disetujui| C["Show approve button"]
B --> |Disetujui| D["Show cancel approval"]
C --> E["Open KeputusanApprovalModal"]
E --> F{"Validation"}
F --> |OK| G["setApprovalPermintaan"]
F --> |Error| H["Show error message"]
G --> I["Reload list + flash notice"]
D --> J["Cancel approval"]
J --> I
```

**Diagram sources**
- [DaftarPermintaan.tsx:620-663](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L620-L663)
- [DaftarPermintaan.tsx:739-771](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L739-L771)
- [approval.ts:19-45](file://frontend/src/components/admin/DaftarPermintaan/approval.ts#L19-L45)

**Section sources**
- [DaftarPermintaan.tsx:574-663](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L574-L663)
- [approval.ts:1-46](file://frontend/src/components/admin/DaftarPermintaan/approval.ts#L1-L46)

### Production Reports (LaporanProduksi)
LaporanProduksi provides multi-tab reporting:
- Tabs: Finished Goods, Material Consumption, Traceability, Reconciliation.
- Period filter and master data filters (products, variants, divisions, items).
- For traceability tab, status filter applies only to current status; other tabs use time-based basis.
- Loads master data once and shares it across tabs.

```mermaid
classDiagram
class LaporanProduksiContent {
+state : LaporanFiltersState
+products : Product[]
+variants : VariantProdukRow[]
+divisions : Divisi[]
+items : Item[]
+filters : computed
+onChange(patch)
}
class PeriodFilter
class FinishedGoodsTab
class MaterialConsumptionTab
class TraceabilityTab
class ReconciliationTab
LaporanProduksiContent --> PeriodFilter : "renders"
LaporanProduksiContent --> FinishedGoodsTab : "tab=fg"
LaporanProduksiContent --> MaterialConsumptionTab : "tab=konsumsi"
LaporanProduksiContent --> TraceabilityTab : "tab=trace"
LaporanProduksiContent --> ReconciliationTab : "tab=rekonsiliasi"
```

**Diagram sources**
- [LaporanProduksiContent.tsx:30-84](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L30-L84)
- [LaporanProduksiContent.tsx:103-131](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L103-L131)

**Section sources**
- [LaporanProduksi.tsx:1-21](file://frontend/src/pages/admin/LaporanProduksi.tsx#L1-L21)
- [LaporanProduksiContent.tsx:30-84](file://frontend/src/components/admin/LaporanProduksi/LaporanProduksiContent.tsx#L30-L84)

### Material Consumption Tracking (PemakaianMaterial)
PemakaianMaterial tracks material usage per division:
- Loads approved requests, divisions, usage records, and WIP stock per division.
- Client-side instant search filter over documents, divisions, and request numbers.
- Summary KPIs: total transactions, active divisions, materials recorded, WIP balance/items.
- Tabs: transaction history and WIP stock board.
- Modals: create/edit usage, detail view, delete confirmation.
- Export CSV in summary and detail modes.

```mermaid
sequenceDiagram
participant User as "Operator"
participant Page as "PemakaianMaterial"
participant API as "PemakaianMaterial API"
participant Modal as "Modals"
User->>Page : Open page
Page->>API : listPermintaan + getDivisi + listPemakaianMaterial + getStokDivisi
API-->>Page : Data sets
Page->>Page : Compute summary stats
User->>Page : Open create/edit modal
Modal->>Page : Validate items (non-negative, <= stokSebelum)
Modal->>API : createPemakaianMaterial / updatePemakaianMaterial
API-->>Modal : Success
Modal-->>Page : Close + flash
Page->>API : Reload all data
```

**Diagram sources**
- [PemakaianMaterial.tsx:100-150](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L100-L150)
- [PemakaianMaterial.tsx:237-350](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L237-L350)
- [PemakaianMaterial.tsx:429-489](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L429-L489)

**Section sources**
- [PemakaianMaterial.tsx:65-150](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L65-L150)
- [index.ts:1-10](file://frontend/src/components/admin/PemakaianMaterial/index.ts#L1-L10)

### Production Planning (PlanProduction)
PlanProduction orchestrates order-centric planning:
- Lists production orders and selects an active order via URL parameter.
- Tabs: Orders, Dashboard, Master, Schedule, Summary, Capacity, Manpower (placeholder), Material Requirements.
- Loads order summary and capacities on demand based on selected order and active tab.
- Error banners per data source; loading skeletons for panels.
- Create order modal triggers reload and auto-select newly created order.

```mermaid
flowchart TD
Start(["Open PlanProduction"]) --> LoadOrders["getProductionOrders()"]
LoadOrders --> SelectOrder["Select order from URL or first available"]
SelectOrder --> LoadDetail["getProductionOrderSummary(id)"]
SelectOrder --> LoadCapacities["getProductionCapacities(id)"]
LoadDetail --> RenderTabs["Render active tab content"]
LoadCapacities --> RenderTabs
RenderTabs --> Actions["Create/Edit/Delete order"]
Actions --> Reload["Reload list/detail/capacity"]
```

**Diagram sources**
- [PlanProduction.tsx:337-356](file://frontend/src/pages/admin/PlanProduction.tsx#L337-L356)
- [PlanProduction.tsx:363-405](file://frontend/src/pages/admin/PlanProduction.tsx#L363-L405)
- [PlanProduction.tsx:407-425](file://frontend/src/pages/admin/PlanProduction.tsx#L407-L425)

**Section sources**
- [PlanProduction.tsx:271-356](file://frontend/src/pages/admin/PlanProduction.tsx#L271-L356)
- [utils.ts:1-18](file://frontend/src/components/admin/PlanProduction/utils.ts#L1-L18)

### Production Realization (RealisasiProduksi)
RealisasiProduksi handles daily realization inputs:
- Selects active orders and computes month ranges.
- Loads order summary and schedule; builds day-by-day jadwal rows with planned vs actuals.
- Input tab allows per-variant and per-stage entry with locking for past dates.
- Report tab aggregates by size or by product/style/color grouping.
- Autofill merges existing realizations with new items to avoid double counting.

```mermaid
sequenceDiagram
participant User as "Planner"
participant Page as "RealisasiProduksi"
participant API as "Production Orders API"
participant Utils as "Realisasi utils"
User->>Page : Select order
Page->>API : getProductionOrderSummary + getProductionSchedule
API-->>Page : summary + schedule
Page->>Utils : Build jadwalRows per day
User->>Page : Switch to input tab
Page->>API : getRealisasi(orderId, tanggal)
API-->>Page : saved realisasi + finishgood + tahapan
User->>Page : Save inputs
Page->>API : saveRealisasi(orderId, tanggal, items, tahapan)
API-->>Page : saved values
Page->>Page : Update inputs + notice
```

**Diagram sources**
- [RealisasiProduksi.tsx:46-50](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L46-L50)
- [RealisasiProduksi.tsx:52-78](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L52-L78)
- [RealisasiProduksi.tsx:151-169](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L151-L169)

**Section sources**
- [RealisasiProduksi.tsx:15-50](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L15-L50)
- [utils.ts:1-23](file://frontend/src/components/admin/RealisasiProduksi/utils.ts#L1-L23)

### Routing Management (RoutingProduksi)
RoutingProduksi provides a visual flow editor for production routing:
- Loads divisions, items, and routings; applies loaded data to stages.
- Maintains draft stages with positions; serializes for dirty detection.
- Canvas mode uses ReactFlow nodes and edges; list mode shows ordered stages.
- Validation ensures input/output consistency and required fields.
- Save creates new versions without affecting other active routings.

```mermaid
classDiagram
class RoutingStageForm {
+key : string
+stage : string
+divisiId : string
+inputItemIds : string[]
+outputItemIds : string[]
+position : StagePosition
}
class RoutingItem {
+id : string
+kode : string
+nama : string
+unit? : string
+divisiId? : number
+jenis? : string
}
class StageFlowNode {
+data : RoutingStageNodeData
}
RoutingStageForm --> RoutingItem : "references"
StageFlowNode --> RoutingStageForm : "maps"
```

**Diagram sources**
- [types.ts:6-27](file://frontend/src/components/admin/RoutingProduksi/types.ts#L6-L27)
- [types.ts:29-44](file://frontend/src/components/admin/RoutingProduksi/types.ts#L29-L44)

**Section sources**
- [RoutingProduksi.tsx:75-161](file://frontend/src/pages/admin/RoutingProduksi.tsx#L75-L161)
- [types.ts:1-84](file://frontend/src/components/admin/RoutingProduksi/types.ts#L1-L84)

### Variant Management (VariantProduk)
VariantProduk manages product and variant master data:
- Loads products and master styles/colors/sizes; derives options dynamically.
- Filters by product, style, color, size, and free-text search.
- Product CRUD: create/update/delete with prefix validation.
- Variant CRUD: create/update date-only edit, delete; duplicate combination handling.
- Import modal for bulk variant creation.

```mermaid
flowchart TD
A["Load products + master data"] --> B["Compute flattened rows"]
B --> C["Derive filter options"]
C --> D{"User filters"}
D --> E["Apply filters + sort"]
E --> F["Render VariantTable/ProductTable"]
F --> G{"Actions"}
G --> |Create Product| H["createProduct"]
G --> |Update Product| I["updateProduct"]
G --> |Delete Product| J["deleteProduct"]
G --> |Create Variant| K["createProductVariant"]
G --> |Edit Variant| L["updateProductVariantDate"]
G --> |Delete Variant| M["deleteProductVariant"]
```

**Diagram sources**
- [VariantProduk.tsx:60-84](file://frontend/src/pages/admin/VariantProduk.tsx#L60-L84)
- [VariantProduk.tsx:158-276](file://frontend/src/pages/admin/VariantProduk.tsx#L158-L276)

**Section sources**
- [VariantProduk.tsx:42-84](file://frontend/src/pages/admin/VariantProduk.tsx#L42-L84)
- [VariantProduk.tsx:158-276](file://frontend/src/pages/admin/VariantProduk.tsx#L158-L276)

## Dependency Analysis
- Pages depend on typed API modules for data and mutations.
- Shared utilities encapsulate formatting, status mapping, and computation logic.
- Presentational components receive props and emit callbacks for interactions.
- Complex editors maintain internal draft state and validate before calling APIs.

```mermaid
graph LR
Page_DaftarBarang["Page: DaftarBarang"] --> API_Barang["API: barang"]
Page_DaftarBarang --> API_Master["API: masterData"]
Page_DaftarBarang --> API_Gudang["API: gudang"]
Page_DaftarBarang --> API_Mutasi["API: mutasi"]
Page_DaftarBarang --> FilterHook["Hook: useBarangFilters"]
Page_DaftarBarang --> FilterSection["Component: FilterSection"]
Page_DaftarBarang --> Table_Barang["Component: BarangTable"]
Page_Pemakaian["Page: PemakaianMaterial"] --> API_Pemakaian["API: pemakaianMaterial"]
Page_Pemakaian --> API_Permintaan["API: permintaanBarang"]
Page_Pemakaian --> API_Divisi["API: divisi"]
Page_Plan["Page: PlanProduction"] --> API_Plan["API: productionOrders"]
Page_Plan --> Utils_Plan["Utils: PlanProduction utils"]
Page_Realisasi["Page: RealisasiProduksi"] --> API_Realisasi["API: productionOrders"]
Page_Realisasi --> Utils_Realisasi["Utils: Realisasi utils"]
Page_Routing["Page: RoutingProduksi"] --> API_ERP["API: erp"]
Page_Routing --> Types_Routing["Types: Routing types"]
Page_Variant["Page: VariantProduk"] --> API_Products["API: products"]
Page_Variant --> API_MasterData["API: masterData"]
```

**Diagram sources**
- [DaftarBarang.tsx:14-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L14-L45)
- [FilterSection.tsx:1-45](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L45)
- [useBarangFilters.ts:1-28](file://frontend/src/lib/useBarangFilters.ts#L1-L28)
- [PemakaianMaterial.tsx:1-17](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L1-L17)
- [PlanProduction.tsx:27-49](file://frontend/src/pages/admin/PlanProduction.tsx#L27-L49)
- [RealisasiProduksi.tsx:1-11](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L1-L11)
- [RoutingProduksi.tsx:24-55](file://frontend/src/pages/admin/RoutingProduksi.tsx#L24-L55)
- [VariantProduk.tsx:1-25](file://frontend/src/pages/admin/VariantProduk.tsx#L1-L25)

**Section sources**
- [DaftarBarang.tsx:14-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L14-L45)
- [FilterSection.tsx:1-45](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L45)
- [useBarangFilters.ts:1-28](file://frontend/src/lib/useBarangFilters.ts#L1-L28)
- [PemakaianMaterial.tsx:1-17](file://frontend/src/pages/admin/PemakaianMaterial.tsx#L1-L17)
- [PlanProduction.tsx:27-49](file://frontend/src/pages/admin/PlanProduction.tsx#L27-L49)
- [RealisasiProduksi.tsx:1-11](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L1-L11)
- [RoutingProduksi.tsx:24-55](file://frontend/src/pages/admin/RoutingProduksi.tsx#L24-L55)
- [VariantProduk.tsx:1-25](file://frontend/src/pages/admin/VariantProduk.tsx#L1-L25)

## Performance Considerations
- Debounced search and live socket batching reduce unnecessary requests.
- Server-side pagination and summary endpoints minimize payload sizes.
- Memoized computations for filtered options and derived statistics improve rendering performance.
- Skeleton loaders and error banners provide responsive UX during async operations.
- Local draft persistence avoids repeated network calls for unsaved work.
- **Enhanced**: Centralized filter state management reduces redundant computations and improves filter performance through intelligent patching utilities.

## Troubleshooting Guide
Common issues and resolutions:
- Data load failures: Check API connectivity and error banners; retry via provided controls.
- Validation errors in BOM and Routing: Review highlighted issues and fix missing fields or inconsistent input/output mappings.
- Approval restrictions: Ensure role permits approval; map items to master data where required.
- Locked dates in Realisasi: Past dates are locked unless manually overridden.
- Duplicate combinations in Variants: Backend returns conflict; adjust style/color/size selection.
- **Filter Issues**: Clear all filters using the reset button; check for conflicting filter combinations (e.g., warehouse vs no-warehouse); verify debounced search is working properly.

**Section sources**
- [BomBuilder.tsx:397-539](file://frontend/src/components/admin/BOM/BomBuilder.tsx#L397-L539)
- [RoutingProduksi.tsx:340-379](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L379)
- [approval.ts:19-45](file://frontend/src/components/admin/DaftarPermintaan/approval.ts#L19-L45)
- [RealisasiProduksi.tsx:183-189](file://frontend/src/pages/admin/RealisasiProduksi.tsx#L183-L189)
- [VariantProduk.tsx:219-264](file://frontend/src/pages/admin/VariantProduk.tsx#L219-L264)

## Conclusion
The admin components implement robust, modular interfaces for managing production data across BOMs, products, requests, reports, material consumption, planning, realization, routing, and variants. They emphasize clear state management, validation, user feedback, and separation of concerns between pages, components, and utilities. The enhanced filter management system in DaftarBarang demonstrates improved performance and user experience through centralized state management, debounced search, and intelligent filter patching utilities. This structure supports scalable maintenance and extension of the RSV Helmet production system.