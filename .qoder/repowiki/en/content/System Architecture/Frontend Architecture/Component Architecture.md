# Component Architecture

<cite>
**Referenced Files in This Document**   
- [App.tsx](file://frontend/src/App.tsx)
- [PublicLayout.tsx](file://frontend/src/layouts/PublicLayout.tsx)
- [BarangTable.tsx](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx)
- [BarangTabs.tsx](file://frontend/src/components/admin/DaftarBarang/BarangTabs.tsx)
- [CapacityTab.tsx](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx)
- [MasterTab.tsx](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx)
- [AppErrorBoundary.tsx](file://frontend/src/components/AppErrorBoundary.tsx)
- [barang.ts](file://frontend/src/api/barang.ts)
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
This document explains the React component architecture used in the frontend application. It focuses on how domain-specific directories under admin, production, public, and shared components organize features, how high-level page components compose reusable UI primitives, and how data flows from API clients into interactive tables and forms. It also documents props interfaces, state management with React hooks, lifecycle patterns, error boundaries, accessibility considerations, and performance techniques.

The project uses:
- Feature-based organization under `src/components` for domain areas such as admin, production, and public.
- Shared utilities and layout wrappers under `src/layouts`.
- Typed API clients under `src/api` that encapsulate HTTP calls and response shapes.
- Tailwind CSS for styling and React Router for navigation.

## Project Structure
The frontend organizes components by feature area:
- `components/admin`: Admin-domain features (inventory, planning, reports, variants).
- `components/produksi`: Production-floor features (realization, transfers).
- `components/public`: Public-facing features (label printing, hangtag).
- `layouts`: Layout shells for different roles and routes.
- `api`: Typed client modules for backend endpoints.

```mermaid
graph TB
subgraph "Frontend"
App["App.tsx"]
Layout["PublicLayout.tsx"]
subgraph "Components"
Admin["admin/*"]
Produksi["produksi/*"]
Public["public/*"]
Shared["Shared components"]
end
Api["api/*"]
end
App --> Layout
Layout --> Admin
Layout --> Produksi
Layout --> Public
Admin --> Api
Produksi --> Api
Public --> Api
```

**Diagram sources**
- [App.tsx:1-4](file://frontend/src/App.tsx#L1-L4)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)

**Section sources**
- [App.tsx:1-4](file://frontend/src/App.tsx#L1-L4)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)

## Core Components
This section summarizes key architectural building blocks:

- App entrypoint re-export:
  - The root app file re-exports the public layout to preserve older imports while centralizing layout behavior.

- Public layout:
  - Provides a top bar based on route visibility rules and renders nested routes via an outlet.

- BarangTable:
  - A complex, accessible table component for inventory items with selection, density control, column visibility, copy-to-clipboard, and optional actions.

- CapacityTab:
  - An editable capacity planning tab for production orders with draft editing, validation, auto-calculation, and server persistence.

- MasterTab:
  - A master data editor for production order items with inline editing, bulk operations, import/export, and summary recomputation.

- Error boundary:
  - A class-based error boundary that catches render errors and shows a user-friendly recovery UI.

**Section sources**
- [App.tsx:1-4](file://frontend/src/App.tsx#L1-L4)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [BarangTable.tsx:18-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L18-L38)
- [CapacityTab.tsx:13-35](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L13-L35)
- [MasterTab.tsx:17-22](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L17-L22)
- [AppErrorBoundary.tsx:1-55](file://frontend/src/components/AppErrorBoundary.tsx#L1-L55)

## Architecture Overview
The application follows a layered approach:
- Entry point delegates rendering to a layout shell.
- Layouts wrap pages and provide global chrome (header, navigation).
- Page components compose feature tabs and tables.
- Feature components manage local state and call typed API clients.
- API clients encapsulate fetch logic, headers, and error handling.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "Page Component"
participant Table as "BarangTable"
participant API as "api/barang.ts"
participant Server as "Backend"
User->>Page : Open inventory page
Page->>API : getBarangPage(params)
API->>Server : GET /barang?params
Server-->>API : JSON {data, meta}
API-->>Page : BarangResponse
Page->>Table : Render barang[] + pagination
User->>Table : Toggle row / Copy code / Refresh
Table-->>Page : Event callbacks
Page->>API : Mutate or refetch as needed
```

**Diagram sources**
- [BarangTable.tsx:96-115](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L96-L115)
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)

## Detailed Component Analysis

### BarangTable
BarangTable is a feature-rich table for inventory items. It manages:
- Local preferences: density and hidden columns persisted to localStorage.
- Selection state: single/multi-select with indeterminate state.
- Column visibility: toggleable columns with keyboard and pointer outside handlers.
- Clipboard integration: copy item codes with visual feedback.
- Accessibility: aria-labels, role attributes, focus rings, and screen-reader captions.
- Responsiveness: mobile card view and desktop table view.

Props interface highlights:
- Data: `barang`, `currentPage`, `pageSize`, `totalBarang`, `now`.
- Selection: `selectedIds`, `onToggle`, `onToggleAll`.
- Actions: `onRowClick`, `onEdit`, `onDelete`, `onRiwayat`, `onMutasi`.
- Formatting: `formatDate`, `formatRelativeTime`.
- UX: `caption`, `footer`, `onRefresh`.

State and lifecycle:
- `useState` for density, hiddenColumns, columnsOpen, copiedId, refreshing.
- `useEffect` for localStorage persistence and document event listeners.
- Cleanup timers and event listeners to avoid leaks.

Data flow:
- Parent provides data and callbacks; table emits events for selection and actions.
- Optional refresh callback triggers parent-side data reload.

Accessibility:
- Buttons include `aria-label` and `title`.
- Checkbox inputs use descriptive labels.
- Table has a screen-reader-only caption.
- Focus-visible outlines are applied consistently.

Styling:
- Tailwind utility classes define spacing, typography, colors, and responsive breakpoints.
- Density and column visibility affect layout without breaking structure.

```mermaid
flowchart TD
Start(["Render BarangTable"]) --> Init["Initialize density, hiddenColumns,<br/>columnsOpen, copiedId, refreshing"]
Init --> Effects["Persist preferences<br/>Attach document listeners"]
Effects --> Render["Render header, controls, rows"]
Render --> UserAction{"User action?"}
UserAction --> |Toggle select| Select["Update selectedIds via onToggle/onToggleAll"]
UserAction --> |Copy code| Copy["Clipboard write + feedback"]
UserAction --> |Column toggle| Columns["Update hiddenColumns"]
UserAction --> |Refresh| Refresh["Call onRefresh() with loading state"]
Select --> Render
Copy --> Render
Columns --> Render
Refresh --> Render
```

**Diagram sources**
- [BarangTable.tsx:116-156](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L116-L156)
- [BarangTable.tsx:177-196](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L177-L196)

**Section sources**
- [BarangTable.tsx:18-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L18-L38)
- [BarangTable.tsx:116-156](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L116-L156)
- [BarangTable.tsx:177-196](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L177-L196)
- [BarangTable.tsx:316-415](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L316-L415)
- [BarangTable.tsx:491-644](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L491-L644)

### CapacityTab
CapacityTab handles production capacity planning per stage:
- Draft editing mode with validation and auto-calculated fields.
- Global start date override for all items.
- Server persistence via `replaceProductionCapacities` and `updateOrder`.
- Computed demand and required daily capacity using helper functions.

Props interface highlights:
- `orderId`, `detail`, `capacities`, `loading`, `onChanged`.

State and lifecycle:
- `useState` for editing, drafts, busy/error flags, and global mulai date.
- `useMemo` for demands and required capacities derived from detail and capacities.
- `useEffect` to sync global mulai with order detail.

Data flow:
- Reads order summary and capacities from props.
- Validates and transforms draft rows before saving.
- Calls API clients and notifies parent via `onChanged`.

```mermaid
sequenceDiagram
participant User as "User"
participant Tab as "CapacityTab"
participant API as "api/productionOrders.ts"
participant Server as "Backend"
User->>Tab : Click Edit
Tab->>Tab : Build drafts from capacities
User->>Tab : Modify fields (kapW/kapS/mulai/target)
Tab->>Tab : Auto-calculate selesai/hariKerja
User->>Tab : Click Save
Tab->>API : replaceProductionCapacities(orderId, drafts)
API->>Server : PUT /production-orders/{id}/capacities
Server-->>API : Updated capacities
API-->>Tab : Success
Tab->>Tab : Exit edit mode, clear error
Tab-->>Parent : onChanged()
```

**Diagram sources**
- [CapacityTab.tsx:42-88](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L42-L88)
- [CapacityTab.tsx:113-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L113-L155)
- [productionOrders.ts:275-295](file://frontend/src/api/productionOrders.ts#L275-L295)

**Section sources**
- [CapacityTab.tsx:13-35](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L13-L35)
- [CapacityTab.tsx:50-66](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L50-L66)
- [CapacityTab.tsx:113-155](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L113-L155)
- [productionOrders.ts:133-151](file://frontend/src/api/productionOrders.ts#L133-L151)
- [productionOrders.ts:275-295](file://frontend/src/api/productionOrders.ts#L275-L295)

### MasterTab
MasterTab manages production order master data:
- Inline editing of order header fields and item quantities/priorities.
- Bulk selection and deletion with confirmation.
- Import/export CSV functionality.
- Summary recomputation after mutations.

Props interface highlights:
- `orderId`, `detail`, `loading`, `onChanged`.

State and lifecycle:
- Local mirror of order detail for optimistic updates.
- State for variant options, add form, import modal, selection set, and busy flags.
- `useEffect` to load available variants once.
- `useMemo` for grouped items, style totals, size totals, and option lists.

Data flow:
- Updates propagate to server via `updateOrder`, `addOrderItem`, `updateOrderItem`, `deleteOrderItem`.
- On success, updates local state and recalculates summaries.
- Notifies parent via `onChanged`.

```mermaid
classDiagram
class MasterTab {
+number orderId
+ProductionOrderSummary detail
+boolean loading
+function onChanged()
-state local
-state variants
-state checked
-saveHeader(field)
-saveItem(itemId, field)
-remove(itemId)
-submitAdd()
}
class ProductionOrderSummary {
+number id
+string nomor
+string periode
+string label
+number totalQty
+StatusProductionOrder status
+ProductionOrderItem[] items
+ProductionOrderRingkasan[] ringkasan
}
MasterTab --> ProductionOrderSummary : "reads/writes"
```

**Diagram sources**
- [MasterTab.tsx:17-22](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L17-L22)
- [productionOrders.ts:45-51](file://frontend/src/api/productionOrders.ts#L45-L51)

**Section sources**
- [MasterTab.tsx:26-48](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L26-L48)
- [MasterTab.tsx:79-102](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L79-L102)
- [MasterTab.tsx:114-164](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L114-L164)
- [MasterTab.tsx:166-201](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L166-L201)
- [productionOrders.ts:91-131](file://frontend/src/api/productionOrders.ts#L91-L131)

### BarangTabs
BarangTabs provides navigation between “Rekap Varian” and “Daftar Barang” views, adapting base path depending on whether the current route is under `/gudang` or `/admin`.

Key behaviors:
- Uses `useLocation` to determine active tab and base path.
- Uses `NavLink` for active styling and routing.

**Section sources**
- [BarangTabs.tsx:1-27](file://frontend/src/components/admin/DaftarBarang/BarangTabs.tsx#L1-L27)

### AppErrorBoundary
A class-based React error boundary that:
- Catches render-time errors.
- Logs error details.
- Renders a friendly error UI with reload and home navigation options.

Lifecycle methods:
- `getDerivedStateFromError` sets error state.
- `componentDidCatch` logs diagnostic information.

**Section sources**
- [AppErrorBoundary.tsx:1-55](file://frontend/src/components/AppErrorBoundary.tsx#L1-L55)

## Dependency Analysis
Components depend on typed API clients for data and mutations. Tables and tabs receive data through props and emit events upward.

```mermaid
graph LR
BarangTable["BarangTable.tsx"] --> BarangAPI["api/barang.ts"]
CapacityTab["CapacityTab.tsx"] --> ProdAPI["api/productionOrders.ts"]
MasterTab["MasterTab.tsx"] --> ProdAPI
BarangTabs["BarangTabs.tsx"] --> Router["react-router-dom"]
PublicLayout["PublicLayout.tsx"] --> Router
```

**Diagram sources**
- [BarangTable.tsx:15-16](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L15-L16)
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [CapacityTab.tsx:4-11](file://frontend/src/components/admin/PlanProduction/CapacityTab.tsx#L4-L11)
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)
- [MasterTab.tsx:4-15](file://frontend/src/components/admin/PlanProduction/MasterTab.tsx#L4-L15)
- [BarangTabs.tsx:1-2](file://frontend/src/components/admin/DaftarBarang/BarangTabs.tsx#L1-L2)
- [PublicLayout.tsx:1-2](file://frontend/src/layouts/PublicLayout.tsx#L1-L2)

**Section sources**
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)

## Performance Considerations
- Memoization:
  - Use `useMemo` for derived data like demands, required capacities, grouped items, and totals to avoid unnecessary recalculations.
- Optimistic UI:
  - Update local state immediately on user actions and reconcile with server responses to improve perceived responsiveness.
- Efficient list rendering:
  - Provide stable keys (e.g., unique IDs) for list items.
  - Avoid deep object cloning inside render paths; prefer immutable updates.
- Event cleanup:
  - Remove event listeners and clear timers in effect cleanup functions to prevent memory leaks.
- Conditional rendering:
  - Hide heavy sections until data is ready; show skeletons or loading indicators.
- Client-side persistence:
  - Persist lightweight preferences (density, column visibility) to localStorage to reduce reconfiguration overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Network errors:
  - API clients throw descriptive errors when responses are not OK. Wrap critical calls in try/catch and surface user-friendly messages.
- Validation failures:
  - Validate numeric and date inputs before mutating state or calling APIs. Show inline errors near affected fields.
- Render errors:
  - Ensure components are wrapped with the error boundary to catch unexpected exceptions and present a recovery UI.
- Stale data:
  - After mutations, trigger refetch or update local state to keep UI consistent.
- Accessibility regressions:
  - Verify buttons have `aria-label`, checkboxes have descriptive labels, and tables have captions for screen readers.

**Section sources**
- [barang.ts:109-115](file://frontend/src/api/barang.ts#L109-L115)
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)
- [AppErrorBoundary.tsx:11-20](file://frontend/src/components/AppErrorBoundary.tsx#L11-L20)

## Conclusion
The frontend’s component architecture emphasizes clear separation of concerns:
- Domain-specific directories group related features.
- High-level page components orchestrate tabs and tables.
- Complex components like BarangTable and CapacityTab encapsulate rich interactions while delegating data access to typed API clients.
- Consistent use of TypeScript interfaces, Tailwind CSS, and React hooks ensures maintainability, readability, and performance.
- Error boundaries and accessibility practices improve resilience and inclusivity.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Guidelines for Creating New Components
- Organization:
  - Place feature components under `components/<domain>/<Feature>` (e.g., `admin/DaftarBarang`).
  - Keep shared UI primitives at `components/` root or a dedicated shared folder if they grow.
- Props design:
  - Define explicit TypeScript interfaces for props.
  - Prefer controlled components where the parent owns state; expose callbacks for changes.
  - Separate presentation props (styling, slots) from behavior props (callbacks, data).
- State management:
  - Use `useState` for local UI state and `useEffect` for side effects.
  - Use `useMemo` and `useCallback` to optimize expensive computations and stable references.
- Data flow:
  - Call API clients from components or custom hooks; never call fetch directly in JSX.
  - Handle loading, error, and success states explicitly.
- Styling:
  - Use Tailwind utility classes consistently.
  - Extract repeated style patterns into constants or small presentational components.
- Accessibility:
  - Add `aria-label` to icon-only buttons.
  - Ensure form inputs have associated labels or titles.
  - Provide captions or descriptions for complex tables and charts.
- Testing:
  - Test user interactions and data transformations separately from network calls.
  - Mock API clients to validate component behavior.

[No sources needed since this section provides general guidance]