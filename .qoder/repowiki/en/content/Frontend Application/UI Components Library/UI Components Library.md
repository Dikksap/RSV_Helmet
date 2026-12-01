# UI Components Library

<cite>
**Referenced Files in This Document**
- [PRD.md](file://.agents/PRD.md)
- [DESIGN.md](file://.agents/DESIGN.md)
- [BarangTable.tsx](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx)
- [Pagination.tsx](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx)
- [FilterSection.tsx](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx)
- [HeaderSection.tsx](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx)
- [StatusBadge.tsx](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx)
- [RekapSection.tsx](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx)
- [statusVisuals.ts](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts)
- [ProductTable.tsx](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx)
- [PemakaianTable.tsx](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx)
- [MasterTab.tsx](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx)
- [RoutingStagePanel.tsx](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx)
- [Hangtag.tsx](file://frontend/src/components/public/Hangtag/Hangtag.tsx)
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
This document describes the UI components library used by the RSV Helmet application. It focuses on how shared, domain-specific admin, production, and public components are organized, how they compose together, and how to extend them consistently. The library emphasizes:

- Clear separation between reusable UI primitives and domain-specific screens.
- TypeScript-based props and event handling.
- Server-driven pagination for large tables.
- Consistent status visualization and Tailwind CSS styling.
- Accessibility through semantic roles, labels, keyboard behavior, and focus management.
- Operational workflows such as filtering, selection, export/import, modal editing, and print-ready outputs.

The repository’s product requirements also state that components should accept typed props, display API validation errors, use server-side pagination for large datasets, avoid business logic inside visual components, and require confirmation for destructive operations. These rules guide the design of the components analyzed here.

**Section sources**
- [PRD.md:142-151](file://.agents/PRD.md#L142-L151)

## Project Structure
The frontend component tree is organized by role and feature rather than by generic UI category. Shared operational patterns live under `admin`, while production-facing and printable assets live under `produksi` and `public`.

```mermaid
graph TB
Root["frontend/src/components"]
Shared["Shared<br/>ApiConnectionNotice<br/>AppErrorBoundary<br/>DevWatermark<br/>HomeTiles<br/>RequireRole"]
Permintaan["PermintaanBarang<br/>Form and paper layout components"]
Admin["admin<br/>Domain modules"]
Produksi["produksi<br/>Production forms and modals"]
Public["public<br/>Label and hangtag printing"]
Root --> Shared
Root --> Permintaan
Root --> Admin
Root --> Produksi
Root --> Public
Admin --> DaftarBarang["DaftarBarang<br/>Tables, filters, header, pagination, status visuals"]
Admin --> Pemakaian["PemakaianMaterial<br/>Material usage table and modals"]
Admin --> Plan["PlanProduction<br/>Order master, capacity, schedule, summary"]
Admin --> Routing["RoutingProduksi<br/>Routing stages and validation"]
Admin --> Variant["VariantProduk<br/>Product and variant management"]
```

**Diagram sources**
- [BarangTable.tsx:1-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L38)
- [FilterSection.tsx:1-46](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L46)
- [HeaderSection.tsx:1-13](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L1-L13)
- [PemakaianTable.tsx:1-25](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L1-L25)
- [MasterTab.tsx:1-22](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L1-L22)
- [RoutingStagePanel.tsx:1-30](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L1-L30)
- [Hangtag.tsx:1-31](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L31)

Key organizational principles:

- **Shared components**: Cross-cutting concerns like error boundaries, connection notices, and role guards sit at the top level.
- **Admin domain modules**: Each admin feature has its own folder with related tables, filters, headers, modals, types, and utilities.
- **Production components**: Focused on shop-floor input, WIP transfers, and form helpers.
- **Public components**: Print-oriented layouts such as hangtags and label documents.

**Section sources**
- [DESIGN.md:728-736](file://.agents/DESIGN.md#L728-L736)

## Core Components
The core of the UI library consists of reusable operational building blocks:

| Area | Primary Components | Responsibility |
|---|---|---|
| Data tables | `BarangTable`, `PemakaianTable`, `ProductTable` | Display paginated data, row actions, selection, and responsive layouts. |
| Filters | `FilterSection` | Search, status, variant/style/color/size, warehouse, date presets, and active filter chips. |
| Page chrome | `HeaderSection` | Title, counts, export/import buttons, and primary create actions. |
| Status system | `StatusBadge`, `statusVisuals` | Consistent badge colors, dots, distribution bars, and fallback visuals. |
| Pagination | `Pagination` | Compact page navigation with previous/next controls and current-page indicator. |
| Summaries | `RekapSection` | Live inventory summary, status distribution, and status filter cards. |
| Domain editors | `MasterTab`, `RoutingStagePanel` | Complex editable workflows with local draft state, validation, and save flows. |
| Public print | `Hangtag` | QR code, barcode, size selection, and print-safe SVG assets. |

These components follow a consistent pattern:

- Props define data, loading, error, and callback interfaces.
- Events bubble user actions upward; child components do not perform backend mutations unless explicitly designed to do so.
- Styling uses Tailwind utility classes with brand colors such as `#1E3A5F` and `#00A8E8`.
- Accessibility includes `aria-label`, `aria-expanded`, `aria-pressed`, `role="dialog"`, and visible focus rings.

**Section sources**
- [BarangTable.tsx:18-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L18-L38)
- [FilterSection.tsx:6-46](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L6-L46)
- [HeaderSection.tsx:4-13](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L4-L13)
- [StatusBadge.tsx:3-5](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L3-L5)
- [Pagination.tsx:4-8](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L4-L8)
- [RekapSection.tsx:8-16](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L8-L16)
- [MasterTab.tsx:17-22](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L17-L22)
- [RoutingStagePanel.tsx:20-30](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L20-L30)
- [Hangtag.tsx:19-31](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L19-L31)

## Architecture Overview
At a high level, pages compose these components into feature screens. For example, a barang list page typically composes:

```mermaid
graph LR
Page["List Page"]
Header["HeaderSection"]
Filter["FilterSection"]
Summary["RekapSection"]
Table["BarangTable"]
Pagination["Pagination"]
Status["StatusBadge / statusVisuals"]
Page --> Header
Page --> Filter
Page --> Summary
Page --> Table
Table --> Pagination
Table --> Status
Summary --> Status
```

**Diagram sources**
- [HeaderSection.tsx:19-88](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L19-L88)
- [FilterSection.tsx:48-327](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L48-L327)
- [RekapSection.tsx:51-240](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L51-L240)
- [BarangTable.tsx:96-658](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L96-L658)
- [Pagination.tsx:39-96](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L39-L96)
- [StatusBadge.tsx:7-17](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L7-L17)
- [statusVisuals.ts:94-104](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L94-L104)

### Component Composition Patterns
- **Presentational + container split**: Tables render rows and actions; parent pages manage data fetching, pagination state, and API calls.
- **Callback-driven events**: Child components emit `on*` callbacks such as `onToggle`, `onRowClick`, `onPageChange`, `onResetFilters`, and `onSave`.
- **Local draft state for complex editors**: Components like `MasterTab` and `RoutingStagePanel` maintain temporary drafts before saving.
- **Shared visual tokens**: Status colors and badges are centralized in `statusVisuals` so badges, summaries, and tables stay consistent.

### Prop Interfaces and Event Handling
Common prop categories include:

| Category | Examples | Purpose |
|---|---|---|
| Data | `barang`, `rows`, `products`, `summary`, `detail` | Render current dataset or configuration. |
| Pagination | `currentPage`, `pageSize`, `totalPages`, `pagination` | Control server-side paging. |
| Selection | `selectedIds`, `checked`, `onToggle`, `onToggleAll` | Manage multi-row operations. |
| Actions | `onEdit`, `onDelete`, `onViewDetail`, `onOpenCreate` | Delegate business operations to parent or API layer. |
| Formatting | `formatDate`, `formatRelativeTime` | Keep formatting logic out of presentation where possible. |
| UI state | `loading`, `error`, `isExporting`, `open` | Show skeletons, alerts, or dialogs. |

**Section sources**
- [BarangTable.tsx:18-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L18-L38)
- [PemakaianTable.tsx:15-25](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L15-L25)
- [MasterTab.tsx:17-22](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L17-L22)
- [RoutingStagePanel.tsx:20-30](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L20-L30)

## Detailed Component Analysis

### BarangTable
`BarangTable` is a dense, operationally focused table for product items. It supports:

- Desktop table view and mobile card view.
- Row selection with indeterminate checkbox state.
- Column visibility toggling persisted in `localStorage`.
- Row density toggle between comfortable and compact modes.
- Copy-to-clipboard for item codes.
- Optional action buttons for history, warehouse mutation, edit, and delete.
- Refresh control with loading state.
- Footer slot for custom pagination or bulk actions.

```mermaid
flowchart TD
Start["Render BarangTable"] --> Density["Read density from localStorage"]
Density --> Columns["Read hidden columns from localStorage"]
Columns --> SelectAll["Compute allSelected and someSelected"]
SelectAll --> MobileView{"Mobile or tablet?"}
MobileView --> |Yes| Cards["Render card list with selection and actions"]
MobileView --> |No| Table["Render desktop table with columns and sticky actions"]
Cards --> Footer["Render footer with selected count and slot"]
Table --> Footer
Footer --> End["Component mounted and interactive"]
```

**Diagram sources**
- [BarangTable.tsx:59-77](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L59-L77)
- [BarangTable.tsx:116-156](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L116-L156)
- [BarangTable.tsx:198-262](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L198-L262)
- [BarangTable.tsx:417-489](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L417-L489)
- [BarangTable.tsx:491-644](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L491-L644)
- [BarangTable.tsx:646-658](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L646-L658)

Accessibility highlights:

- Screen-reader-only caption when needed.
- Descriptive `aria-label` on checkboxes and action buttons.
- Focus-visible ring styles for keyboard navigation.
- `aria-busy` during refresh.

Styling approach:

- Tailwind utility classes for spacing, typography, borders, hover states, and brand colors.
- Localized number formatting using Indonesian locale conventions.
- Responsive breakpoints for mobile cards versus desktop tables.

**Section sources**
- [BarangTable.tsx:1-660](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L660)

### FilterSection
`FilterSection` centralizes search, status, variant/style/color/size, warehouse, date presets, and boolean filters such as “returned before”, “without box”, and “without warehouse”.

Key behaviors:

- Collapsible advanced filter panel.
- Active filter chip bar that remains visible even when the panel is collapsed.
- Date preset integration that fills start and end dates automatically.
- Disabled search state when other filters are active.
- Error message area for variant-related validation.
- Reset button disabled until filters are active.

```mermaid
flowchart TD
Open["User opens filter panel"] --> Inputs["Search, status, variant, style, color, size, warehouse"]
Inputs --> Dates["Date preset, start date, end date"]
Dates --> Flags["Returned before, without box, without warehouse"]
Flags --> Chips["Build active filter chips"]
Chips --> Apply["Parent applies filters via on* callbacks"]
Apply --> Result["Filtered results update"]
```

**Diagram sources**
- [FilterSection.tsx:95-108](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L95-L108)
- [FilterSection.tsx:110-168](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L110-L168)
- [FilterSection.tsx:170-200](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L170-L200)
- [FilterSection.tsx:202-326](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L202-L326)

**Section sources**
- [FilterSection.tsx:1-330](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L330)

### HeaderSection
`HeaderSection` provides the page header for the barang list. It shows:

- Section label, title, total count, and description.
- Export dropdown-like group with CSV and JSON options.
- Optional import button.
- Optional create button.

It delegates all actions to parent handlers and disables export when required.

**Section sources**
- [HeaderSection.tsx:1-89](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L1-L89)

### Pagination
`Pagination` renders a compact page navigator:

- Previous and next arrow buttons.
- Page numbers with ellipsis gaps for large page sets.
- Current page highlighted with brand color.
- Hidden mobile page counter showing “page X of Y”.

```mermaid
flowchart TD
Input["currentPage, totalPages"] --> Build["buildPages()"]
Build --> Render["Render arrows, page items, gap markers"]
Render --> UserClick["User clicks page or arrow"]
UserClick --> Callback["onPageChange(newPage)"]
```

**Diagram sources**
- [Pagination.tsx:17-37](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L17-L37)
- [Pagination.tsx:39-96](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L39-L96)

**Section sources**
- [Pagination.tsx:1-97](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L1-L97)

### StatusBadge and statusVisuals
`StatusBadge` displays a status label with consistent visual tokens. `statusVisuals` maps status codes to Tailwind classes, hex colors, dot colors, and bar colors, with deterministic fallbacks for unknown statuses.

```mermaid
classDiagram
class StatusBadge {
+string status
}
class StatusVisual {
+string hex
+string soft
+string text
+string border
+string dot
+string bar
}
class statusVisuals {
+DEFAULT_STATUS_ORDER
+statusVisual(status) StatusVisual
}
StatusBadge --> statusVisuals : "uses statusVisual()"
```

**Diagram sources**
- [StatusBadge.tsx:1-17](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L17)
- [statusVisuals.ts:8-19](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L8-L19)
- [statusVisuals.ts:94-104](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L94-L104)

**Section sources**
- [StatusBadge.tsx:1-18](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L18)
- [statusVisuals.ts:1-105](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L1-L105)

### RekapSection
`RekapSection` shows an inventory summary with:

- Total count.
- Finish good percentage.
- Return and bad count.
- Horizontal distribution bar colored by status.
- Clickable status cards that act as filters.
- Loading skeleton and error retry state.

```mermaid
sequenceDiagram
participant Parent as "Parent Page"
participant Rekap as "RekapSection"
participant API as "Backend Summary API"
Parent->>API : Load summary
API-->>Parent : Summary data
Parent->>Rekap : Pass summary, loading, error
Rekap->>Rekap : Compute segments and percentages
Rekap-->>Parent : onStatusSelect(code)
Parent->>API : Reload filtered data
```

**Diagram sources**
- [RekapSection.tsx:51-99](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L51-L99)
- [RekapSection.tsx:137-181](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L137-L181)
- [RekapSection.tsx:220-239](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L220-L239)

**Section sources**
- [RekapSection.tsx:1-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L243)

### ProductTable
`ProductTable` is a simple domain table for products in variant management. It shows product name, prefix, variant count, and edit/delete actions. It also renders an empty state hint.

**Section sources**
- [ProductTable.tsx:1-61](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L1-L61)

### PemakaianTable
`PemakaianTable` renders material consumption records with:

- Loading skeleton.
- Empty state with call-to-action.
- Document number, date, division, request reference.
- Material preview with quantity and unit.
- Operator or automatic entry attribution.
- View detail, edit, and delete actions.
- Pagination footer with limit selector and page navigation.

```mermaid
flowchart TD
Rows["Rows + pagination"] --> Loading{"Loading?"}
Loading --> |Yes| Skeleton["Skeleton UI"]
Loading --> |No| Empty{"Rows empty?"}
Empty --> |Yes| EmptyState["Empty state with create action"]
Empty --> |No| TableBody["Table body with previews and actions"]
TableBody --> Footer["Pagination footer"]
```

**Diagram sources**
- [PemakaianTable.tsx:58-98](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L58-L98)
- [PemakaianTable.tsx:103-304](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L103-L304)

**Section sources**
- [PemakaianTable.tsx:1-307](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L1-L307)

### MasterTab
`MasterTab` manages a production order master screen. It combines:

- Editable header fields.
- Order status selector.
- Item table with grouped items, stock, priority, totals, and bulk deletion.
- Add-item inline row.
- Import/export functionality.
- Local draft state that updates immediately before server confirmation.
- Recomputed summary after changes.

```mermaid
sequenceDiagram
participant User as "User"
participant Master as "MasterTab"
participant API as "Production Orders API"
User->>Master : Edit qty or priority
Master->>API : updateOrderItem()
API-->>Master : Updated item
Master->>Master : Update local state and recompute summary
Master-->>Parent : onChanged()
```

**Diagram sources**
- [MasterTab.tsx:85-102](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L85-L102)
- [MasterTab.tsx:104-127](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L104-L127)
- [MasterTab.tsx:166-201](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L166-L201)
- [MasterTab.tsx:203-527](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L203-L527)

**Section sources**
- [MasterTab.tsx:1-527](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L1-L527)

### RoutingStagePanel
`RoutingStagePanel` is a side-panel dialog for configuring a routing stage. It handles:

- Draft state for stage name, division, input items, and output items.
- Allowed input/output item sets based on division and previous stage.
- Validation against business rules.
- Keyboard Escape to close.
- Body scroll lock while open.
- Unsaved-change confirmation.
- Invalid item warnings and next-stage impact messages.

```mermaid
flowchart TD
Open["Open stage panel"] --> Draft["Create draft from stage"]
Draft --> Allowed["Compute allowed input/output items"]
Allowed --> Picker["Render ItemPicker inputs"]
Picker --> Validate["Run validateRouting()"]
Validate --> Issues{"Issues found?"}
Issues --> |Yes| Warn["Show validation warnings"]
Issues --> |No| Save["Enable save flow"]
Warn --> Save
Save --> Close["Close with unsaved confirmation if dirty"]
```

**Diagram sources**
- [RoutingStagePanel.tsx:46-83](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L46-L83)
- [RoutingStagePanel.tsx:100-134](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L100-L134)
- [RoutingStagePanel.tsx:142-177](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L142-L177)
- [RoutingStagePanel.tsx:179-307](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L179-L307)

**Section sources**
- [RoutingStagePanel.tsx:1-313](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L1-L313)

### Hangtag
`Hangtag` renders a print-ready hangtag with:

- Inline SVG artwork for helmet and brand elements.
- QR code generation.
- Barcode rendering via JsBarcode.
- Size selection displayed as radio-like chips.
- Print-safe scaling wrapper `HangtagFit`.

```mermaid
graph TB
Props["HangtagProps"]
Art["Inline SVG assets"]
QR["QRCodeSVG"]
Barcode["JsBarcode SVG"]
Sizes["Size chips"]
Fit["HangtagFit"]
Props --> Art
Props --> QR
Props --> Barcode
Props --> Sizes
Props --> Fit
```

**Diagram sources**
- [Hangtag.tsx:1-31](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L31)
- [Hangtag.tsx:36-66](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L36-L66)
- [Hangtag.tsx:85-187](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L85-L187)
- [Hangtag.tsx:190-219](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L190-L219)

**Section sources**
- [Hangtag.tsx:1-219](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L219)

## Dependency Analysis
The components have clear dependency directions:

- `BarangTable` depends on `StatusBadge` and status visuals.
- `RekapSection` depends on `statusVisuals` and status option metadata.
- `FilterSection` depends on status options and date presets.
- `MasterTab` depends on production order APIs, variant APIs, CSV utilities, and local utils.
- `RoutingStagePanel` depends on division/item data and routing validation.
- `Hangtag` depends on QR code, barcode, and inline SVG assets.

```mermaid
graph LR
StatusVisuals["statusVisuals.ts"]
StatusBadge["StatusBadge.tsx"]
Rekap["RekapSection.tsx"]
Barang["BarangTable.tsx"]
Filter["FilterSection.tsx"]
Master["MasterTab.tsx"]
Routing["RoutingStagePanel.tsx"]
Hangtag["Hangtag.tsx"]
StatusVisuals --> StatusBadge
StatusVisuals --> Rekap
StatusBadge --> Barang
Filter --> Barang
Master --> Barang
Routing --> Barang
Hangtag --> Barang
```

**Diagram sources**
- [statusVisuals.ts:94-104](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L94-L104)
- [StatusBadge.tsx:1-17](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L17)
- [RekapSection.tsx:1-16](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L16)
- [BarangTable.tsx:1-17](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L17)
- [FilterSection.tsx:1-4](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L4)
- [MasterTab.tsx:1-15](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L1-L15)
- [RoutingStagePanel.tsx:1-18](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L1-L18)
- [Hangtag.tsx:1-10](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L10)

**Section sources**
- [statusVisuals.ts:1-105](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L1-L105)
- [BarangTable.tsx:1-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L38)
- [FilterSection.tsx:1-46](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L46)
- [MasterTab.tsx:1-22](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L1-L22)
- [RoutingStagePanel.tsx:1-30](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L1-L30)
- [Hangtag.tsx:1-31](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L31)

## Performance Considerations
- Use server-side pagination for large datasets. Avoid client-side sorting/filtering on very large lists.
- Prefer lightweight SVG assets over large raster images for print outputs.
- Debounce or throttle expensive computations such as summary recomputation; the existing implementation already computes derived values with memoization where appropriate.
- Avoid unnecessary re-renders by keeping component state minimal and passing stable callbacks.
- Keep table column visibility and density preferences in `localStorage` to reduce repeated configuration work.
- Disable destructive actions while requests are in flight to prevent duplicate submissions.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Table does not show expected columns | Columns hidden via user preference | Reset hidden columns or clear browser storage for the table preference key. |
| Status colors look inconsistent | Unknown status code | Check backend status values; rely on `statusVisuals` fallback mapping. |
| Filter panel does not apply | Parent not updating query state | Ensure `on*` callbacks update URL, query params, or API state. |
| Export button disabled | Export condition not met | Review export-disabled reason and enable only when valid. |
| Routing panel cannot be saved | Validation issues | Fix invalid input/output items and resolve next-stage warnings. |
| Hangtag prints missing graphics | External asset resolution failure | Use inline SVG assets as implemented. |
| Modal closes unexpectedly | Unsaved change confirmation | Confirm changes or cancel edits before closing. |

**Section sources**
- [BarangTable.tsx:59-77](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L59-L77)
- [statusVisuals.ts:94-104](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L94-L104)
- [RoutingStagePanel.tsx:118-134](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L118-L134)
- [Hangtag.tsx:1-10](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L10)

## Conclusion
The RSV Helmet UI components library balances operational density with clarity. Tables, filters, headers, pagination, status visuals, and domain editors form a cohesive system. By following the established patterns—typed props, callback-driven events, server-side pagination, consistent status visuals, Tailwind CSS styling, and accessibility best practices—new components can integrate smoothly into admin, production, and public interfaces.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Guidelines for Creating New Components
- Define TypeScript props for all data, loading, error, and callback interfaces.
- Keep business logic in parent containers or API layers; keep components presentational where possible.
- Use existing patterns for tables, filters, headers, modals, and status visuals.
- Follow the design direction: industrial, modern, clean, data-oriented.
- Provide loading, empty, and error states.
- Support keyboard navigation and screen readers.
- Use Tailwind utility classes with brand colors and consistent spacing.
- Avoid duplicating UI patterns across modules.

**Section sources**
- [DESIGN.md:452-493](file://.agents/DESIGN.md#L452-L493)
- [DESIGN.md:728-736](file://.agents/DESIGN.md#L728-L736)

### Styling Approach with Tailwind CSS
- Use utility classes for layout, spacing, typography, borders, shadows, and hover/focus states.
- Brand colors include dark blue `#1E3A5F` and accent blue `#00A8E8`.
- Status colors are centralized through `statusVisuals` to ensure consistency across badges, charts, and tables.
- Keep interactive elements accessible with focus-visible rings and descriptive labels.

**Section sources**
- [statusVisuals.ts:21-62](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L21-L62)
- [BarangTable.tsx:79-83](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L79-L83)
- [Pagination.tsx:12-15](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L12-L15)

### Accessibility Checklist
- Use semantic HTML elements such as `table`, `thead`, `tbody`, `th`, `nav`, and `section`.
- Provide `aria-label` for icon-only buttons and meaningful controls.
- Use `aria-expanded`, `aria-pressed`, and `aria-current` where applicable.
- Ensure focus-visible outlines are visible.
- Use `role="dialog"` and `aria-modal` for modal panels.
- Announce loading states with `aria-busy` or equivalent indicators.

**Section sources**
- [BarangTable.tsx:198-209](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L198-L209)
- [Pagination.tsx:43-93](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L43-L93)
- [RoutingStagePanel.tsx:142-177](file://frontend/src/components/admin/RoutingProduksi/RoutingStagePanel.tsx#L142-L177)
- [Hangtag.tsx:100-106](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L100-L106)