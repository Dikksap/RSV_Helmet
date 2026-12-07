# Product List Management (DaftarBarang)

<cite>
**Referenced Files in This Document**
- [DaftarBarang.tsx](file://frontend/src/pages/admin/DaftarBarang.tsx)
- [useBarangFilters.ts](file://frontend/src/lib/useBarangFilters.ts)
- [barangFilters.ts](file://frontend/src/lib/barangFilters.ts)
- [datePresets.ts](file://frontend/src/lib/datePresets.ts)
- [FilterSection.tsx](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx)
- [BarangTable.tsx](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx)
- [HeaderSection.tsx](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx)
- [StatusBadge.tsx](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx)
- [statusVisuals.ts](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts)
- [HangtagModal.tsx](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx)
- [QRModal.tsx](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx)
- [barang.ts](file://frontend/src/api/barang.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [AGENTS.md](file://backend/AGENTS.md)
</cite>

## Update Summary
**Changes Made**
- Added documentation for enhanced filtering system with 400ms debounced search functionality
- Updated section on unified filter state management through useBarangFilters hook
- Enhanced date handling documentation with corrected week calculation for Indonesian locale
- Added new sections covering the modular filter architecture and performance improvements
- Updated component complexity reduction while maintaining all filtering capabilities

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Enhanced Filtering Architecture](#enhanced-filtering-architecture)
4. [Core Components](#core-components)
5. [Architecture Overview](#architecture-overview)
6. [Detailed Component Analysis](#detailed-component-analysis)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
The Product List Management page, known as DaftarBarang, is the central admin interface for managing production items. It provides a searchable and filterable product table, bulk operations for status changes and warehouse mutations, export/import capabilities, hangtag preview/printing, QR code display, and CRUD workflows backed by backend APIs. The page combines stateful filtering, pagination, live updates, and role-based permissions into a cohesive inventory management experience.

**Updated** The component now features an enhanced filtering system with debounced search functionality (400ms delay), improved date handling with corrected week calculation for Indonesian locale, and unified filter state management through the useBarangFilters hook. The component complexity was significantly reduced while maintaining all filtering capabilities.

## Project Structure
The DaftarBarang feature spans one main page component and several focused subcomponents, now organized around a modular filtering architecture:

- Page orchestration: `frontend/src/pages/admin/DaftarBarang.tsx`
- Filter state management: `frontend/src/lib/useBarangFilters.ts`, `frontend/src/lib/barangFilters.ts`
- Date utilities: `frontend/src/lib/datePresets.ts`
- Table presentation: `frontend/src/components/admin/DaftarBarang/BarangTable.tsx`
- Filtering UI: `frontend/src/components/admin/DaftarBarang/FilterSection.tsx`
- Header actions: `frontend/src/components/admin/DaftarBarang/HeaderSection.tsx`
- Status visuals: `frontend/src/components/admin/DaftarBarang/StatusBadge.tsx`, `frontend/src/components/admin/DaftarBarang/statusVisuals.ts`
- Hangtag generation: `frontend/src/components/admin/DaftarBarang/HangtagModal.tsx`
- QR code modal: `frontend/src/components/admin/DaftarBarang/QRModal.tsx`
- API client: `frontend/src/api/barang.ts`
- Backend schema and access rules: `backend/prisma/schema.prisma`, `backend/AGENTS.md`

```mermaid
graph TB
Page["DaftarBarang.tsx"] --> FilterHook["useBarangFilters.ts"]
FilterHook --> FilterUtils["barangFilters.ts"]
FilterHook --> DatePresets["datePresets.ts"]
Page --> Header["HeaderSection.tsx"]
Page --> Filter["FilterSection.tsx"]
Page --> Table["BarangTable.tsx"]
Page --> Hangtag["HangtagModal.tsx"]
Page --> QR["QRModal.tsx"]
Table --> Badge["StatusBadge.tsx"]
Badge --> Visuals["statusVisuals.ts"]
Page --> API["barang.ts"]
API --> Backend["Backend /api/barang endpoints"]
```

**Diagram sources**
- [DaftarBarang.tsx:33-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L33-L45)
- [useBarangFilters.ts:4-26](file://frontend/src/lib/useBarangFilters.ts#L4-L26)
- [barangFilters.ts:4-28](file://frontend/src/lib/barangFilters.ts#L4-L28)
- [datePresets.ts:9-21](file://frontend/src/lib/datePresets.ts#L9-L21)

**Section sources**
- [DaftarBarang.tsx:33-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L33-L45)
- [useBarangFilters.ts:4-26](file://frontend/src/lib/useBarangFilters.ts#L4-L26)
- [barangFilters.ts:4-28](file://frontend/src/lib/barangFilters.ts#L4-L28)
- [datePresets.ts:9-21](file://frontend/src/lib/datePresets.ts#L9-L21)

## Enhanced Filtering Architecture

### Debounced Search System
The DaftarBarang component implements a sophisticated debounced search system that reduces unnecessary network calls during user input:

- **400ms Delay**: Search queries are debounced with a 400ms delay to prevent excessive API calls while typing
- **State Management**: Separate `search` and `debouncedSearch` states ensure responsive UI while optimizing network requests
- **Automatic Cleanup**: Timer cleanup prevents memory leaks when components unmount or search terms change

```mermaid
sequenceDiagram
participant User as "User"
participant Input as "Search Input"
participant State as "useState(search)"
participant Debounce as "setTimeout(400ms)"
participant API as "API Layer"
User->>Input : Type search query
Input->>State : Update search state
State->>Debounce : Start 400ms timer
Note over Debounce : Clear previous timer
Debounce->>State : Set debouncedSearch
State->>API : Trigger filtered request
```

**Diagram sources**
- [DaftarBarang.tsx:253-254](file://frontend/src/pages/admin/DaftarBarang.tsx#L253-L254)
- [DaftarBarang.tsx:328-331](file://frontend/src/pages/admin/DaftarBarang.tsx#L328-L331)

### Unified Filter State Management
The new `useBarangFilters` hook provides centralized filter state management:

- **Centralized State**: All filter states managed through a single `BarangFilterState` object
- **Type Safety**: Full TypeScript support with predefined filter types and validation
- **Patch Functionality**: Atomic state updates through `patchFilters` function
- **Parameter Generation**: Automatic conversion to API parameters via `toListParams`

**Section sources**
- [useBarangFilters.ts:4-26](file://frontend/src/lib/useBarangFilters.ts#L4-L26)
- [barangFilters.ts:4-28](file://frontend/src/lib/barangFilters.ts#L4-L28)

### Improved Date Handling for Indonesian Locale
The date preset system has been enhanced with correct Indonesian locale calculations:

- **Week Calculation**: Correct Monday-start week calculation using `(today.getDay() + 6) % 7` formula
- **Indonesian Formatting**: Consistent Indonesian date formatting throughout the application
- **Preset Ranges**: Accurate date ranges for "Minggu Ini" (This Week), "Bulan Ini" (This Month), etc.

```mermaid
flowchart TD
A["Date Preset Selected"] --> B{"Which preset?"}
B --> |Minggu Ini| C["Calculate Monday start"]
B --> |Bulan Ini| D["Set month boundaries"]
B --> |Hari Ini| E["Use current date"]
C --> F["Apply Indonesian locale format"]
D --> F
E --> F
F --> G["Update filter state"]
```

**Diagram sources**
- [datePresets.ts:12-16](file://frontend/src/lib/datePresets.ts#L12-L16)

**Section sources**
- [datePresets.ts:9-21](file://frontend/src/lib/datePresets.ts#L9-L21)

## Core Components
This section summarizes the responsibilities of each major component and how they collaborate to implement the product list management workflow.

- DaftarBarang page: owns all user state (search, filters, pagination, selection), orchestrates data loading, handles create/edit/delete/bulk operations, renders modals, and wires permission checks. Now leverages enhanced filtering system with debounced search and unified state management.
- BarangTable: renders rows/cards with batch, group, warehouse, date, status, and action buttons; supports density toggle, column visibility, copy-to-clipboard, and bulk selection.
- FilterSection: provides search input, advanced filters (status, variant, style, color, size, warehouse, date presets, return flags), active filter chips, and reset behavior.
- HeaderSection: displays title, total count, export CSV/JSON, import button, and create item button.
- StatusBadge and statusVisuals: render consistent visual tokens per status value.
- HangtagModal: previews a hangtag, copies the barcode, downloads JPG, and prints via browser or Electron.
- QRModal: shows a QR code for the barang code and allows copying it.
- API layer: encapsulates authentication headers, query building, error handling, and typed payloads for listing, searching, exporting, generating, scanning, and CRUD operations.

**Section sources**
- [DaftarBarang.tsx:250-458](file://frontend/src/pages/admin/DaftarBarang.tsx#L250-L458)
- [BarangTable.tsx:18-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L18-L38)
- [FilterSection.tsx:6-46](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L6-L46)
- [HeaderSection.tsx:4-13](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L4-L13)
- [StatusBadge.tsx:3-5](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L3-L5)
- [statusVisuals.ts:8-19](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L8-L19)
- [HangtagModal.tsx:13-18](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L13-L18)
- [QRModal.tsx:5-8](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L5-L8)
- [barang.ts:88-132](file://frontend/src/api/barang.ts#L88-L132)

## Architecture Overview
The page follows a unidirectional data flow with enhanced filtering optimization:

1. User interactions update local state in DaftarBarang.
2. Debounced search (400ms delay) determines whether to call the search endpoint or the paginated list endpoint.
3. Unified filter state through useBarangFilters hook manages all filter logic.
4. Data is rendered through BarangTable, which delegates visual rendering to StatusBadge and other helpers.
5. Actions such as create, edit, delete, bulk status change, and warehouse mutation call the API layer.
6. Live socket events trigger quiet refreshes to keep the table current without overwhelming requests.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "DaftarBarang.tsx"
participant Hook as "useBarangFilters.ts"
participant API as "barang.ts"
participant Server as "Backend /api/barang"
participant Socket as "LiveSocketContext"
User->>Page : Type search or change filters
Page->>Hook : Update filter state
Hook->>Hook : Debounce search (400ms)
Hook->>API : getBarangPage or searchBarang
API->>Server : HTTP request with auth headers
Server-->>API : Paginated data or search results
API-->>Page : Barang[] + meta
Page->>Page : Render BarangTable
Socket-->>Page : Event payload starts with "barang."
Page->>API : Quiet reload after debounce
```

**Diagram sources**
- [DaftarBarang.tsx:328-331](file://frontend/src/pages/admin/DaftarBarang.tsx#L328-L331)
- [useBarangFilters.ts:8-11](file://frontend/src/lib/useBarangFilters.ts#L8-L11)
- [DaftarBarang.tsx:396-445](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L445)
- [barang.ts:88-132](file://frontend/src/api/barang.ts#L88-L132)

**Section sources**
- [DaftarBarang.tsx:328-331](file://frontend/src/pages/admin/DaftarBarang.tsx#L328-L331)
- [useBarangFilters.ts:8-11](file://frontend/src/lib/useBarangFilters.ts#L8-L11)
- [DaftarBarang.tsx:396-445](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L445)
- [barang.ts:88-132](file://frontend/src/api/barang.ts#L88-L132)

## Detailed Component Analysis

### DaftarBarang Page
The page is the central controller for product list management with enhanced filtering capabilities. It manages:

- **Enhanced Search and Advanced Filters**: search text with 400ms debounce, status, variant, style, color, size, warehouse, date range, return-only flag, no-box flag, and no-warehouse flag.
- **Unified Filter State**: Centralized filter management through useBarangFilters hook for better maintainability.
- **Pagination and Row Size**: page number, page size options, and "all" mode.
- **Selection and Bulk Actions**: single/multi-select, bulk export, bulk status edit, bulk warehouse mutation, and bulk delete.
- **CRUD Forms**: create barang, edit barang, mutate warehouse, confirm deletion.
- **Summary and Live Updates**: fetch summary statistics, refresh on socket events with debouncing.
- **Permission Gating**: controls visibility of create, edit, delete, bulk edit, and mutasi based on roles and permissions.

Key behaviors:
- **Debounced Search**: Uses separate search endpoint with 400ms delay and limit capped at current page size up to 50.
- **Filter Optimization**: When any advanced filter is active, search is disabled to avoid confusing mixed result sets.
- **Export Control**: Export is disabled during pure search mode; users must use filters for server-side export.
- **Bulk Operations**: Bulk status updates are chunked into batches of 500 when using the bulk status endpoint.
- **Warehouse Mutation**: Supports both single-item and bulk mutation flows.

```mermaid
flowchart TD
Start(["User opens DaftarBarang"]) --> LoadSummary["Load status summary"]
LoadSummary --> Debounce["400ms search debounce"]
Debounce --> DecideMode{"Search term active?"}
DecideMode --> |Yes| SearchAPI["Call searchBarang(q, limit)"]
DecideMode --> |No| FilterAPI["Call getBarangPage(filters, page, pageSize)"]
SearchAPI --> Render["Render BarangTable"]
FilterAPI --> Render
Render --> Actions{"User action?"}
Actions --> |Create/Edit| FormFlow["Open form modal"]
Actions --> |Delete| ConfirmDelete["Confirm delete modal"]
Actions --> |Bulk Edit| BulkEdit["Validate and submit bulk status/date"]
Actions --> |Mutasi| MutasiFlow["Single or bulk warehouse mutation"]
Actions --> |Export| ExportFlow["Client or server export"]
FormFlow --> Refresh["Refresh list and summary"]
ConfirmDelete --> Refresh
BulkEdit --> Refresh
MutasiFlow --> Refresh
ExportFlow --> End(["Done"])
Refresh --> End
```

**Diagram sources**
- [DaftarBarang.tsx:328-331](file://frontend/src/pages/admin/DaftarBarang.tsx#L328-L331)
- [DaftarBarang.tsx:396-445](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L445)
- [DaftarBarang.tsx:708-878](file://frontend/src/pages/admin/DaftarBarang.tsx#L708-L878)
- [DaftarBarang.tsx:880-916](file://frontend/src/pages/admin/DaftarBarang.tsx#L880-L916)

**Section sources**
- [DaftarBarang.tsx:250-458](file://frontend/src/pages/admin/DaftarBarang.tsx#L250-L458)
- [DaftarBarang.tsx:328-331](file://frontend/src/pages/admin/DaftarBarang.tsx#L328-L331)
- [DaftarBarang.tsx:708-878](file://frontend/src/pages/admin/DaftarBarang.tsx#L708-L878)
- [DaftarBarang.tsx:880-916](file://frontend/src/pages/admin/DaftarBarang.tsx#L880-L916)
- [DaftarBarang.tsx:918-1388](file://frontend/src/pages/admin/DaftarBarang.tsx#L918-L1388)

### Enhanced Filter State Management

#### useBarangFilters Hook
The `useBarangFilters` hook provides comprehensive filter state management:

- **Debounced Query**: Automatic 400ms debouncing of search queries
- **Unified State**: Single source of truth for all filter states
- **Type Safety**: Full TypeScript integration with predefined types
- **Parameter Conversion**: Automatic conversion to API parameters
- **Active Filter Detection**: Built-in detection of active filters for UI feedback

#### barangFilters Utilities
The `barangFilters` module provides utility functions for filter manipulation:

- **Filter Patching**: Atomic state updates with `patchFilters` function
- **Parameter Generation**: Conversion from filter state to API parameters
- **Filter Counting**: Active filter counting for UI badges
- **Filter Description**: Human-readable filter descriptions for chips

**Section sources**
- [useBarangFilters.ts:4-26](file://frontend/src/lib/useBarangFilters.ts#L4-L26)
- [barangFilters.ts:30-64](file://frontend/src/lib/barangFilters.ts#L30-L64)

### BarangTable Component
BarangTable renders the product list with:

- Mobile card layout and desktop table layout.
- Batch label formatting, group name, warehouse label, and relative creation time.
- Retur flag indicator showing return history hints.
- Column visibility control persisted in localStorage.
- Row density toggle between comfortable and compact modes.
- Copy-to-clipboard for barang codes.
- Bulk selection with indeterminate checkbox state.
- Action buttons for history, warehouse mutation, edit, and delete.

Complexity considerations:
- Rendering is linear in the number of displayed rows.
- Local storage reads/writes are used for user preferences and do not block rendering.
- Clipboard operations are wrapped in try/catch to handle unavailable environments.

```mermaid
classDiagram
class BarangTable {
+barang
+currentPage
+pageSize
+totalBarang
+now
+selectedIds
+onToggle(id)
+onToggleAll(checked)
+onRowClick(item)
+onEdit(item)
+onDelete(item)
+onRiwayat(item)
+onMutasi(item)
+formatDate(date)
+formatRelativeTime(date, nowMs)
+caption
+footer
+onRefresh()
}
class StatusBadge {
+status
}
BarangTable --> StatusBadge : "renders status"
```

**Diagram sources**
- [BarangTable.tsx:18-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L18-L38)
- [BarangTable.tsx:96-115](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L96-L115)
- [StatusBadge.tsx:3-5](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L3-L5)

**Section sources**
- [BarangTable.tsx:18-38](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L18-L38)
- [BarangTable.tsx:96-115](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L96-L115)
- [BarangTable.tsx:170-196](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L170-L196)
- [BarangTable.tsx:316-657](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L316-L657)

### FilterSection Component
FilterSection provides:

- A compact top bar with search input, filter toggle, page metadata, and reset link.
- Active filter chips that remain visible even when the advanced panel is collapsed.
- Advanced filters including status, variant, style, color, size, warehouse, date presets, start/end dates, pernah retur, tanpa dus, and tanpa gudang.
- Controlled inputs bound to parent state handlers that also reset pagination.

Behavioral notes:
- Date presets populate start and end dates; manual date changes clear preset selection.
- The active filter count badge reflects enabled filters.
- Reset clears all filters and resets the page to one.

```mermaid
flowchart TD
Open["Open FilterPanel"] --> Controls["Status, Variant, Style, Color, Size, Warehouse, Dates"]
Controls --> Preset{"Preset selected?"}
Preset --> |Yes| ApplyRange["Apply start/end date range"]
Preset --> |No| ManualDates["Manual start/end dates"]
ApplyRange --> Chips["Update active filter chips"]
ManualDates --> Chips
Chips --> Reset["Reset clears all filters"]
```

**Diagram sources**
- [FilterSection.tsx:95-108](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L95-L108)
- [FilterSection.tsx:170-200](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L170-L200)
- [FilterSection.tsx:202-325](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L202-L325)

**Section sources**
- [FilterSection.tsx:6-46](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L6-L46)
- [FilterSection.tsx:95-108](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L95-L108)
- [FilterSection.tsx:170-200](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L170-L200)
- [FilterSection.tsx:202-325](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L202-L325)

### HeaderSection Component
HeaderSection displays:

- Section label and page title.
- Total barang count from summary or fallback.
- Export dropdown with CSV and JSON options.
- Optional Import button.
- Create barang button gated by permissions.

It exposes callbacks for export CSV, export JSON, create, and import.

**Section sources**
- [HeaderSection.tsx:4-13](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L4-L13)
- [HeaderSection.tsx:19-88](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L19-L88)

### StatusBadge and statusVisuals
StatusBadge renders a small badge with a colored dot and label derived from the status string. statusVisuals maps known statuses to visual tokens and falls back to deterministic colors for unknown statuses.

Known statuses include REGISTER, FINISHGOOD, RETUR, OUT, and BAD. Unknown statuses receive a hash-based fallback palette.

**Section sources**
- [StatusBadge.tsx:3-17](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L3-L17)
- [statusVisuals.ts:8-19](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L8-L19)
- [statusVisuals.ts:21-62](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L21-L62)
- [statusVisuals.ts:94-104](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L94-L104)

### HangtagModal
HangtagModal renders a hangtag preview for a selected barang and supports:

- Copying the barang code.
- Downloading the hangtag as a JPEG image.
- Printing the hangtag via browser print dialog or Electron silent printing.
- Navigating to riwayat (history) if provided.
- Showing sibling sizes for the same style/color combination.

Implementation details:
- Uses html-to-image to convert the hangtag DOM node to JPEG.
- Detects Electron environment to choose silent printing path.
- Builds print HTML wrapper for non-Electron environments.

```mermaid
sequenceDiagram
participant User as "User"
participant Modal as "HangtagModal.tsx"
participant DOM as "Hangtag DOM"
participant Print as "Print Utilities"
User->>Modal : Click "JPG"
Modal->>DOM : Query ".hangtag" element
Modal->>Modal : Convert to JPEG
Modal-->>User : Download file
User->>Modal : Click "Print"
Modal->>Print : Build print HTML or Electron print
Print-->>Modal : Result or window.print()
Modal-->>User : Show success or error message
```

**Diagram sources**
- [HangtagModal.tsx:53-106](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L53-L106)
- [HangtagModal.tsx:193-220](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L193-L220)

**Section sources**
- [HangtagModal.tsx:13-18](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L13-L18)
- [HangtagModal.tsx:53-106](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L53-L106)
- [HangtagModal.tsx:108-121](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L108-L121)
- [HangtagModal.tsx:123-240](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L123-L240)

### QRModal
QRModal displays a QR code for the barang code and allows copying the code to clipboard. It uses qrcode.react to render the SVG and provides a simple close-on-backdrop interaction.

**Section sources**
- [QRModal.tsx:5-8](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L5-L8)
- [QRModal.tsx:10-28](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L10-L28)
- [QRModal.tsx:29-102](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L29-L102)

### File Upload Handling, Validation Patterns, and Backend Integration
The DaftarBarang page itself does not directly handle product image uploads. Image upload functionality is documented at the backend level for item images and user avatars. Relevant integration points include:

- Backend image upload endpoints accept JPEG, PNG, or WebP files up to 5 MB.
- Backend validates image content, limits dimensions, normalizes metadata, and stores normalized WebP output up to 1200 × 1200 pixels.
- Uploaded files are stored under an uploads directory, with relative paths recorded in the database.
- Production containers run the API as a non-root user and require writable volumes for uploads.

For product list management, the primary backend integrations are:

- Listing and searching barang via `/api/barang`.
- Exporting filtered data via `/api/barang/export`.
- Generating barang codes via `/api/barang/generate-info` and `/api/barang/generate`.
- Scanning barang via `/api/barang/scan/:kodeBarang` and `/api/barang/scan/bulk`.
- CRUD operations via `/api/barang`, `/api/barang/:id`, and `/api/barang/:id/riwayat`.
- Bulk status updates via `/api/barang/bulk-status`.
- Warehouse mutation via `/api/mutasiGudang` endpoints called from the frontend mutasi flows.

Access rules:
- Barang endpoints require authentication and role-based permissions.
- Admin and specific permissions control visibility and allowed transitions.
- Role matrix determines which statuses are visible per role.

```mermaid
graph TB
Frontend["Frontend DaftarBarang.tsx"] --> APIClient["barang.ts"]
APIClient --> List["GET /api/barang"]
APIClient --> Search["GET /api/barang/search"]
APIClient --> Export["GET /api/barang/export"]
APIClient --> GenerateInfo["GET /api/barang/generate-info"]
APIClient --> Generate["POST /api/barang/generate"]
APIClient --> Scan["GET /api/barang/scan/:kodeBarang"]
APIClient --> BulkScan["POST /api/barang/scan/bulk"]
APIClient --> Create["POST /api/barang"]
APIClient --> Update["PUT /api/barang/:id"]
APIClient --> Delete["DELETE /api/barang/:id"]
APIClient --> Riwayat["GET /api/barang/:id/riwayat"]
APIClient --> BulkStatus["POST /api/barang/bulk-status"]
Frontend --> Mutasi["catatMutasi / catatMutasiBulk"]
```

**Diagram sources**
- [barang.ts:88-132](file://frontend/src/api/barang.ts#L88-L132)
- [barang.ts:153-183](file://frontend/src/api/barang.ts#L153-L183)
- [barang.ts:484-508](file://frontend/src/api/barang.ts#L484-L508)
- [barang.ts:510-549](file://frontend/src/api/barang.ts#L510-L549)
- [barang.ts:581-630](file://frontend/src/api/barang.ts#L581-L630)
- [DaftarBarang.tsx:688-706](file://frontend/src/pages/admin/DaftarBarang.tsx#L688-L706)
- [DaftarBarang.tsx:804-825](file://frontend/src/pages/admin/DaftarBarang.tsx#L804-L825)

**Section sources**
- [backend/README.md:146-161](file://backend/README.md#L146-L161)
- [backend/AGENTS.md:330-343](file://backend/AGENTS.md#L330-L343)
- [barang.ts:88-132](file://frontend/src/api/barang.ts#L88-L132)
- [barang.ts:153-183](file://frontend/src/api/barang.ts#L153-L183)
- [barang.ts:484-508](file://frontend/src/api/barang.ts#L484-L508)
- [barang.ts:510-549](file://frontend/src/api/barang.ts#L510-L549)
- [barang.ts:581-630](file://frontend/src/api/barang.ts#L581-L630)
- [DaftarBarang.tsx:688-706](file://frontend/src/pages/admin/DaftarBarang.tsx#L688-L706)
- [DaftarBarang.tsx:804-825](file://frontend/src/pages/admin/DaftarBarang.tsx#L804-L825)

## Dependency Analysis
The following diagram shows how components depend on each other and on the API layer, with the new filtering architecture integrated.

```mermaid
graph LR
DaftarBarang["DaftarBarang.tsx"] --> FilterHook["useBarangFilters.ts"]
FilterHook --> FilterUtils["barangFilters.ts"]
FilterHook --> DatePresets["datePresets.ts"]
DaftarBarang --> HeaderSection["HeaderSection.tsx"]
DaftarBarang --> FilterSection["FilterSection.tsx"]
DaftarBarang --> BarangTable["BarangTable.tsx"]
DaftarBarang --> HangtagModal["HangtagModal.tsx"]
DaftarBarang --> QRModal["QRModal.tsx"]
BarangTable --> StatusBadge["StatusBadge.tsx"]
StatusBadge --> statusVisuals["statusVisuals.ts"]
DaftarBarang --> API["barang.ts"]
API --> BackendEndpoints["Backend /api/barang"]
```

**Diagram sources**
- [DaftarBarang.tsx:33-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L33-L45)
- [useBarangFilters.ts:4-26](file://frontend/src/lib/useBarangFilters.ts#L4-L26)
- [barangFilters.ts:4-28](file://frontend/src/lib/barangFilters.ts#L4-L28)
- [datePresets.ts:9-21](file://frontend/src/lib/datePresets.ts#L9-L21)
- [BarangTable.tsx:15-16](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L15-L16)
- [StatusBadge.tsx:1-1](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L1)
- [statusVisuals.ts:1-6](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L1-L6)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)

**Section sources**
- [DaftarBarang.tsx:33-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L33-L45)
- [useBarangFilters.ts:4-26](file://frontend/src/lib/useBarangFilters.ts#L4-L26)
- [barangFilters.ts:4-28](file://frontend/src/lib/barangFilters.ts#L4-L28)
- [datePresets.ts:9-21](file://frontend/src/lib/datePresets.ts#L9-L21)
- [BarangTable.tsx:15-16](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L15-L16)
- [StatusBadge.tsx:1-1](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L1)
- [statusVisuals.ts:1-6](file://frontend/src/components/admin/DaftarBarang/statusVisuals.ts#L1-L6)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)

## Performance Considerations
- **Debounced Search**: 400ms delay reduces unnecessary network calls while typing, improving responsiveness and reducing server load.
- **Unified Filter State**: Centralized filter management reduces re-renders and improves performance through atomic updates.
- **Live Socket Events**: Merged with a 1-second debounce to prevent request storms during rapid scan events.
- **Search Mode Optimization**: Uses a limited result set capped at 50, independent of pagination.
- **Bulk Operations**: Bulk status updates are sent in chunks of 500 to balance throughput and reliability.
- **Client Preferences**: Table density and hidden columns stored in localStorage to avoid repeated configuration.
- **Server-Side Export**: Uses server-side filtering to avoid downloading entire datasets when possible.
- **Component Complexity Reduction**: Modular architecture reduces bundle size and improves maintainability.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- **Data fails to load**:
  - The page shows an error state with a retry button. Check network connectivity and backend availability.
  - Verify authentication headers and permissions for the current user.

- **Export disabled**:
  - Export is disabled during pure search mode. Switch to filter mode before exporting.

- **Filter conflicts**:
  - Search is disabled when other filters are active. Clear advanced filters to enable search again.

- **Bulk operations partially fail**:
  - For bulk status edits, failed IDs are tracked and reported. Review errors and retry affected items individually.

- **Hangtag print/download failures**:
  - Ensure browser popups are allowed for print dialogs.
  - In Electron, verify silent printing utilities are available.

- **Image upload issues**:
  - Confirm file type (JPEG, PNG, WebP) and size (≤ 5 MB).
  - Ensure uploads directory is writable in production containers.

- **Search performance issues**:
  - Verify debounced search is working correctly (400ms delay).
  - Check for multiple simultaneous search requests due to improper cleanup.

- **Filter state inconsistencies**:
  - Use the unified filter state through useBarangFilters hook instead of individual useState calls.
  - Ensure patchFilters is used for atomic state updates.

**Section sources**
- [DaftarBarang.tsx:988-1003](file://frontend/src/pages/admin/DaftarBarang.tsx#L988-L1003)
- [DaftarBarang.tsx:922-931](file://frontend/src/pages/admin/DaftarBarang.tsx#L922-L931)
- [DaftarBarang.tsx:959-961](file://frontend/src/pages/admin/DaftarBarang.tsx#L959-L961)
- [DaftarBarang.tsx:827-878](file://frontend/src/pages/admin/DaftarBarang.tsx#L827-L878)
- [HangtagModal.tsx:79-106](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L79-L106)
- [backend/README.md:146-161](file://backend/README.md#L146-L161)
- [useBarangFilters.ts:8-11](file://frontend/src/lib/useBarangFilters.ts#L8-L11)

## Conclusion
The DaftarBarang page integrates a robust product listing interface with powerful filtering, search, bulk operations, and export capabilities. Its modular components separate concerns cleanly: the page orchestrates state and workflows, the table focuses on presentation and interaction, the filter panel centralizes query construction, and the header provides high-level actions. 

**Updated** The enhanced filtering architecture with debounced search (400ms delay), unified filter state management through useBarangFilters hook, and improved Indonesian locale date handling significantly improves performance and maintainability while reducing component complexity. Backend APIs provide secure, permission-gated CRUD, scanning, generation, and export endpoints. While product image upload is handled at the backend level rather than within this page, the overall architecture ensures consistent status visualization, reliable data synchronization, and scalable operations for managing production items.

[No sources needed since this section summarizes without analyzing specific files]