# Product Listing Components

<cite>
**Referenced Files in This Document**
- [BarangTable.tsx](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx)
- [FilterSection.tsx](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx)
- [HeaderSection.tsx](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx)
- [Pagination.tsx](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx)
- [StatusBadge.tsx](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx)
- [RekapSection.tsx](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx)
- [RiwayatModal.tsx](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx)
- [HangtagModal.tsx](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx)
- [QRModal.tsx](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx)
- [BarangImportModal.tsx](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion

## Introduction
This document explains the product listing and management components used to browse, filter, sort, and operate on items (barang). It covers:
- BarangTable for advanced table rendering, selection, density control, column visibility, and bulk actions.
- FilterSection for dynamic filtering with search, status, variant/style/color/size, warehouse, date presets, and special filters.
- HeaderSection for page-level controls like export/import and create.
- Pagination for navigating large datasets.
- StatusBadge for visual status indicators.
- RekapSection for summary statistics and status distribution.
- Modal components: RiwayatModal, HangtagModal, QRModal, and BarangImportModal for specialized operations such as viewing history, generating hangtags, displaying QR codes, and importing data.

The goal is to help you implement custom filters, handle file imports, generate QR codes, manage hangtags, and apply responsive design and accessibility best practices across these components.

## Project Structure
The product listing UI is composed of focused React components under a single feature folder. Each component encapsulates its own state, props, and behavior while collaborating through well-defined interfaces.

```mermaid
graph TB
Header["HeaderSection<br/>Page controls"] --> List["BarangTable<br/>List + selection + density + columns"]
Filters["FilterSection<br/>Dynamic filters"] --> List
Summary["RekapSection<br/>Summary stats"] --> List
List --> PageNav["Pagination<br/>Page navigation"]
List --> Modals["Modals"]
Modals --> History["RiwayatModal"]
Modals --> Hangtag["HangtagModal"]
Modals --> QR["QRModal"]
Modals --> Import["BarangImportModal"]
```

**Diagram sources**
- [HeaderSection.tsx:1-89](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L1-L89)
- [BarangTable.tsx:1-660](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L660)
- [FilterSection.tsx:1-330](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L330)
- [RekapSection.tsx:1-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L243)
- [Pagination.tsx:1-97](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L1-L97)
- [RiwayatModal.tsx:1-94](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx#L1-L94)
- [HangtagModal.tsx:1-241](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L1-L241)
- [QRModal.tsx:1-103](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L1-L103)
- [BarangImportModal.tsx:1-347](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L1-L347)

**Section sources**
- [BarangTable.tsx:1-660](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L660)
- [FilterSection.tsx:1-330](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L330)
- [HeaderSection.tsx:1-89](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L1-L89)
- [Pagination.tsx:1-97](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L1-L97)
- [StatusBadge.tsx:1-18](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L18)
- [RekapSection.tsx:1-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L243)
- [RiwayatModal.tsx:1-94](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx#L1-L94)
- [HangtagModal.tsx:1-241](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L1-L241)
- [QRModal.tsx:1-103](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L1-L103)
- [BarangImportModal.tsx:1-347](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L1-L347)

## Core Components
- BarangTable: Renders item rows in both mobile cards and desktop table, supports selection, density toggle, column visibility, copy-to-clipboard, refresh, and action buttons.
- FilterSection: Provides search input, collapsible advanced filters (status, variant, style, color, size, warehouse, date presets), active filter chips, and reset.
- HeaderSection: Displays page title, total count, export CSV/JSON, import trigger, and optional create button.
- Pagination: Renders page numbers with ellipsis logic and previous/next navigation.
- StatusBadge: Visual indicator using shared status visuals.
- RekapSection: Shows inventory summary, status distribution bar, and clickable status tiles that can drive filtering.
- RiwayatModal: Loads and displays item history timeline with current status and RETUR counts.
- HangtagModal: Renders a hangtag preview, supports copy code, download JPG, and print (including Electron silent print).
- QRModal: Displays a QR code for the item code with copy functionality.
- BarangImportModal: Parses CSV/XLSX, validates rows, shows errors, and imports items one by one.

**Section sources**
- [BarangTable.tsx:1-660](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L660)
- [FilterSection.tsx:1-330](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L330)
- [HeaderSection.tsx:1-89](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L1-L89)
- [Pagination.tsx:1-97](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L1-L97)
- [StatusBadge.tsx:1-18](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L18)
- [RekapSection.tsx:1-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L243)
- [RiwayatModal.tsx:1-94](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx#L1-L94)
- [HangtagModal.tsx:1-241](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L1-L241)
- [QRModal.tsx:1-103](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L1-L103)
- [BarangImportModal.tsx:1-347](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L1-L347)

## Architecture Overview
The listing page composes these components to provide a cohesive experience:
- HeaderSection orchestrates global actions (export/import/create).
- FilterSection drives query parameters and active filters.
- RekapSection provides live summary and status-driven filtering.
- BarangTable renders filtered/sorted data with selection and actions.
- Pagination handles page navigation.
- Modals provide specialized workflows invoked from table actions or header controls.

```mermaid
sequenceDiagram
participant User as "User"
participant Header as "HeaderSection"
participant Filters as "FilterSection"
participant Summary as "RekapSection"
participant Table as "BarangTable"
participant Nav as "Pagination"
participant Modal as "Modal"
User->>Filters : Change filters / Search
Filters-->>Table : Updated filter state
User->>Summary : Click status tile
Summary-->>Filters : Set active status
User->>Table : Select rows / Toggle all
Table-->>Nav : Update page via onPageChange
User->>Header : Export / Import / Create
Header-->>Modal : Open modal (e.g., Import)
Modal-->>User : Show results / Actions
```

**Diagram sources**
- [HeaderSection.tsx:1-89](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L1-L89)
- [FilterSection.tsx:1-330](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L330)
- [RekapSection.tsx:1-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L243)
- [BarangTable.tsx:1-660](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L660)
- [Pagination.tsx:1-97](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L1-L97)

## Detailed Component Analysis

### BarangTable
Responsibilities:
- Render item list in two modes: mobile cards and desktop table.
- Manage row selection (single and select-all with indeterminate state).
- Persist user preferences: density (comfortable/compact) and hidden columns.
- Provide column visibility toggles and a “show all” option.
- Copy item code to clipboard with feedback.
- Support optional refresh callback and footer slot.
- Display status badges and return flags.

Key behaviors:
- Density and hidden columns are stored in localStorage with safe fallbacks.
- Column visibility uses a typed set of keys persisted per session.
- Row numbering respects pagination; range text reflects current page and total.
- Action buttons are conditionally rendered based on provided callbacks.

Responsive and accessibility:
- Mobile view uses card layout with accessible labels and keyboard focus styles.
- Desktop table includes sticky action column and screen-reader-only caption.
- All interactive elements have aria-labels and focus rings.

```mermaid
flowchart TD
Start(["Render BarangTable"]) --> CheckDensity["Read density preference"]
CheckDensity --> CheckColumns["Read hidden columns"]
CheckColumns --> RenderMode{"Mobile or Desktop?"}
RenderMode --> |Mobile| Cards["Render card list"]
RenderMode --> |Desktop| Table["Render table"]
Cards --> Selection["Selection + Retur flag + StatusBadge"]
Table --> Selection
Selection --> Actions["Render actions if provided"]
Actions --> Footer["Footer with selected count + slot"]
```

**Diagram sources**
- [BarangTable.tsx:59-77](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L59-L77)
- [BarangTable.tsx:116-138](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L116-L138)
- [BarangTable.tsx:170-196](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L170-L196)
- [BarangTable.tsx:316-411](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L316-L411)
- [BarangTable.tsx:417-489](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L417-L489)
- [BarangTable.tsx:491-644](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L491-L644)
- [BarangTable.tsx:646-657](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L646-L657)

**Section sources**
- [BarangTable.tsx:1-660](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L660)

### FilterSection
Responsibilities:
- Provide a compact search bar with clear button and disabled state.
- Offer a collapsible advanced filter panel with status, variant, style, color, size, warehouse, date presets, and manual date inputs.
- Show active filter chips with individual clear actions and a “clear all” option.
- Count active filters and show a badge on the filter toggle.
- Integrate with external status options and date presets.

Custom filters:
- Add new boolean filters by extending props and updating the active count array.
- Use the existing checkbox pattern for simple toggles.
- For complex filters, add a new select/input and wire it to an onChange handler.

```mermaid
flowchart TD
Init(["Open FilterSection"]) --> Search["Search input + clear"]
Search --> Toggle["Filter toggle with active count"]
Toggle --> Panel{"Panel open?"}
Panel --> |Yes| Advanced["Advanced filters grid"]
Panel --> |No| Chips["Active filter chips"]
Advanced --> Presets["Date presets + manual dates"]
Presets --> Apply["onChange handlers update parent state"]
Chips --> Clear["Clear chip or Reset all"]
```

**Diagram sources**
- [FilterSection.tsx:91-108](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L91-L108)
- [FilterSection.tsx:110-168](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L110-L168)
- [FilterSection.tsx:170-200](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L170-L200)
- [FilterSection.tsx:202-326](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L202-L326)

**Section sources**
- [FilterSection.tsx:1-330](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L330)

### HeaderSection
Responsibilities:
- Display page title, total count, and description.
- Provide export buttons (CSV/JSON) with loading spinner and disabled states.
- Optional import trigger and create button.

Usage:
- Wire export callbacks to your data source and filename generation logic.
- Enable/disable export based on permissions or data availability.

**Section sources**
- [HeaderSection.tsx:1-89](file://frontend/src/components/admin/DaftarBarang/HeaderSection.tsx#L1-L89)

### Pagination
Responsibilities:
- Build a compact page list with ellipsis gaps for large page counts.
- Provide previous/next navigation and current page label on small screens.

Implementation notes:
- Uses a helper to compute visible pages around the current page.
- Hides itself when there is only one page.

**Section sources**
- [Pagination.tsx:1-97](file://frontend/src/components/admin/DaftarBarang/Pagination.tsx#L1-L97)

### StatusBadge
Responsibilities:
- Render a consistent status indicator using shared visuals.

Integration:
- Accepts a status string and maps it to colors/borders/text via shared visuals.

**Section sources**
- [StatusBadge.tsx:1-18](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L18)

### RekapSection
Responsibilities:
- Compute totals, percentages, and status segments.
- Render a distribution bar and clickable status tiles.
- Handle loading, error, and retry states.

Interactive filtering:
- Clicking a status tile triggers onStatusSelect, which can be wired to FilterSection’s status filter.

```mermaid
flowchart TD
Load(["Load summary"]) --> Compute["Compute totals + segments"]
Compute --> Bar["Render distribution bar"]
Bar --> Tiles["Render status tiles"]
Tiles --> Select["onStatusSelect(code)"]
Select --> Parent["Parent sets status filter"]
```

**Diagram sources**
- [RekapSection.tsx:60-98](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L60-L98)
- [RekapSection.tsx:137-182](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L137-L182)
- [RekapSection.tsx:186-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L186-L243)

**Section sources**
- [RekapSection.tsx:1-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L243)

### RiwayatModal
Responsibilities:
- Fetch and display item history timeline.
- Show current status, RETUR count, and first FINISHGOOD timestamp.
- Provide error handling and loading states.

Data flow:
- On mount, fetches riwayat data and updates state.
- Renders timeline entries with status badges and timestamps.

```mermaid
sequenceDiagram
participant User as "User"
participant Modal as "RiwayatModal"
participant API as "getRiwayatBarang"
User->>Modal : Open modal
Modal->>API : Fetch riwayat(barangId)
API-->>Modal : Response {data, summary}
Modal-->>User : Render timeline + summary
```

**Diagram sources**
- [RiwayatModal.tsx:12-21](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx#L12-L21)
- [RiwayatModal.tsx:23-94](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx#L23-L94)

**Section sources**
- [RiwayatModal.tsx:1-94](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx#L1-L94)

### HangtagModal
Responsibilities:
- Render a hangtag preview with product/variant details and batch info.
- Support copying the item code, downloading a JPG, and printing (browser or Electron).
- Compute available sizes for the same style/color siblings.

Workflows:
- Download: Captures hangtag DOM node to JPEG and triggers download.
- Print: Builds print HTML and either uses Electron silent print or opens a popup window to print.
- Copy: Copies kodeBarang to clipboard with fallback.

```mermaid
flowchart TD
Open(["Open HangtagModal"]) --> Preview["Render Hangtag preview"]
Preview --> Actions["Copy / Download / Print"]
Actions --> Download["toJpeg(node) -> save file"]
Actions --> Print{"Electron?"}
Print --> |Yes| Silent["printHangtagSilently()"]
Print --> |No| Popup["window.open + buildHangtagPrintHtml() + print()"]
```

**Diagram sources**
- [HangtagModal.tsx:27-51](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L27-L51)
- [HangtagModal.tsx:53-106](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L53-L106)
- [HangtagModal.tsx:108-121](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L108-L121)
- [HangtagModal.tsx:123-241](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L123-L241)

**Section sources**
- [HangtagModal.tsx:1-241](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L1-L241)

### QRModal
Responsibilities:
- Display a QR code for the item code.
- Provide copy-to-clipboard with fallback.

Usage:
- Useful for quick sharing or scanning workflows.

**Section sources**
- [QRModal.tsx:1-103](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L1-L103)

### BarangImportModal
Responsibilities:
- Accept CSV/XLSX files, parse headers and rows, validate fields, and show previews/errors.
- Map variant names or IDs to backend IDs.
- Validate status against allowed values and normalize dates.
- Import valid rows one-by-one, showing progress and final result.

File parsing:
- CSV parser supports quoted fields and CRLF line endings.
- XLSX support is dynamically imported; if missing, instructs users to use CSV.

Validation rules:
- variant is required (name must match dropdown exactly or use numeric ID).
- batchId must be numeric if provided.
- status must be one of the allowed values; defaults to REGISTER if empty.
- tanggal accepts YYYY-MM-DD or common formats; normalized to ISO date string.

Import flow:
- Iterates over valid rows, calls createBarang per row, tracks successes/failures, and updates progress.

```mermaid
flowchart TD
Upload["Upload CSV/XLSX"] --> Parse["Parse headers + rows"]
Parse --> Normalize["Normalize headers + map variant"]
Normalize --> Validate["Validate each row"]
Validate --> Preview["Show preview + errors"]
Preview --> Import["Import valid rows one-by-one"]
Import --> Result["Show success/fail summary"]
```

**Diagram sources**
- [BarangImportModal.tsx:24-33](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L24-L33)
- [BarangImportModal.tsx:36-63](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L36-L63)
- [BarangImportModal.tsx:65-80](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L65-L80)
- [BarangImportModal.tsx:122-160](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L122-L160)
- [BarangImportModal.tsx:162-199](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L162-L199)
- [BarangImportModal.tsx:209-235](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L209-L235)

**Section sources**
- [BarangImportModal.tsx:1-347](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L1-L347)

## Dependency Analysis
Component relationships and key dependencies:
- BarangTable depends on StatusBadge and external formatting helpers.
- FilterSection depends on status options and date presets utilities.
- RekapSection depends on status visuals and status options.
- HangtagModal depends on public Hangtag component, barcode utility, and print utilities.
- QRModal depends on qrcode.react.
- BarangImportModal depends on status options and API create function.

```mermaid
graph LR
StatusBadge["StatusBadge"] --> BarangTable["BarangTable"]
StatusVisuals["statusVisuals"] --> StatusBadge
StatusVisuals --> RekapSection["RekapSection"]
UseStatusOptions["useStatusOptions"] --> FilterSection["FilterSection"]
UseStatusOptions --> RekapSection
UseStatusOptions --> BarangImportModal["BarangImportModal"]
DatePresets["datePresets"] --> FilterSection
API["barang API"] --> RiwayatModal["RiwayatModal"]
API --> BarangImportModal
PrintUtils["print utils"] --> HangtagModal["HangtagModal"]
BarcodeUtil["manufactureBarcode"] --> HangtagModal
QRCodeLib["qrcode.react"] --> QRModal
```

**Diagram sources**
- [StatusBadge.tsx:1-18](file://frontend/src/components/admin/DaftarBarang/StatusBadge.tsx#L1-L18)
- [BarangTable.tsx:1-660](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L660)
- [FilterSection.tsx:1-330](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L330)
- [RekapSection.tsx:1-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L243)
- [RiwayatModal.tsx:1-94](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx#L1-L94)
- [HangtagModal.tsx:1-241](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L1-L241)
- [QRModal.tsx:1-103](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L1-L103)
- [BarangImportModal.tsx:1-347](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L1-L347)

**Section sources**
- [BarangTable.tsx:1-660](file://frontend/src/components/admin/DaftarBarang/BarangTable.tsx#L1-L660)
- [FilterSection.tsx:1-330](file://frontend/src/components/admin/DaftarBarang/FilterSection.tsx#L1-L330)
- [RekapSection.tsx:1-243](file://frontend/src/components/admin/DaftarBarang/RekapSection.tsx#L1-L243)
- [RiwayatModal.tsx:1-94](file://frontend/src/components/admin/DaftarBarang/RiwayatModal.tsx#L1-L94)
- [HangtagModal.tsx:1-241](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L1-L241)
- [QRModal.tsx:1-103](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L1-L103)
- [BarangImportModal.tsx:1-347](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L1-L347)

## Performance Considerations
- BarangTable:
  - Avoid re-renders by memoizing derived lists where possible at the parent level.
  - Keep localStorage writes minimal; already persisted only on changes.
  - Use virtualization for very large datasets beyond pagination.
- FilterSection:
  - Debounce search input to reduce upstream queries.
  - Prefer server-side filtering for large catalogs; keep client-side filtering light.
- RekapSection:
  - Memoize computed segments and percentages; already uses useMemo for counts and codes.
- HangtagModal:
  - Defer heavy image capture until explicitly requested.
  - In Electron, prefer silent print to avoid extra windows.
- BarangImportModal:
  - Stream or chunk imports for large files; currently processes sequentially with progress.
  - Validate early and fail fast on invalid headers.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Clipboard not available:
  - Some components fall back to textarea execCommand when navigator.clipboard is unavailable. Ensure HTTPS context for modern APIs.
- XLSX dependency missing:
  - BarangImportModal will prompt to use CSV if xlsx cannot be resolved. Install xlsx or convert files to CSV.
- Popup blocked during print:
  - HangtagModal requires a popup window for browser print; allow popups in browser settings.
- Empty or malformed CSV:
  - Ensure required header “variant” exists and matches exact dropdown names or use numeric IDs.
- Status not recognized:
  - Only allowed statuses are accepted; verify against the status options list.
- Date format errors:
  - Use YYYY-MM-DD or supported formats; invalid dates are flagged per row.

**Section sources**
- [BarangImportModal.tsx:162-199](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L162-L199)
- [HangtagModal.tsx:79-106](file://frontend/src/components/admin/DaftarBarang/HangtagModal.tsx#L79-L106)
- [QRModal.tsx:12-27](file://frontend/src/components/admin/DaftarBarang/QRModal.tsx#L12-L27)

## Conclusion
These components form a robust, accessible, and responsive product listing system. They separate concerns cleanly:
- BarangTable focuses on presentation and interaction.
- FilterSection centralizes query configuration.
- RekapSection provides actionable insights.
- Modals encapsulate specialized workflows.
By wiring them together and following the patterns described here, you can extend filters, integrate additional exports/imports, and maintain a consistent UX across devices.

[No sources needed since this section summarizes without analyzing specific files]