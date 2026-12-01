# Material Consumption Components

<cite>
**Referenced Files in This Document**
- [ModalCatatPemakaian.tsx](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx)
- [ModalDetailPemakaian.tsx](file://frontend/src/components/admin/PemakaianMaterial/ModalDetailPemakaian.tsx)
- [ModalHapusPemakaian.tsx](file://frontend/src/components/admin/PemakaianMaterial/ModalHapusPemakaian.tsx)
- [PemakaianFilter.tsx](file://frontend/src/components/admin/PemakaianMaterial/PemakaianFilter.tsx)
- [PemakaianHeader.tsx](file://frontend/src/components/admin/PemakaianMaterial/PemakaianHeader.tsx)
- [PemakaianStats.tsx](file://frontend/src/components/admin/PemakaianMaterial/PemakaianStats.tsx)
- [PemakaianTable.tsx](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx)
- [StokDivisiBoard.tsx](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx)
- [types.ts](file://frontend/src/components/admin/PemakaianMaterial/types.ts)
- [wip.ts](file://frontend/src/components/admin/PemakaianMaterial/wip.ts)
- [wip.ts](file://backend/src/model/wip/wip.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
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

## Introduction
This document explains the material consumption tracking and management components used to record, view, filter, display, and delete material usage records, as well as visualize division stock balances and compute Work-In-Progress (WIP) metrics. It covers:

- Recording consumption through ModalCatatPemakaian.
- Viewing detailed consumption records through ModalDetailPemakaian.
- Deleting consumption records through ModalHapusPemakaian.
- Filtering and searching records through PemakaianFilter.
- Page controls and export options through PemakaianHeader.
- Summary metrics through PemakaianStats.
- Data presentation through PemakaianTable.
- Division stock visualization through StokDivisiBoard.
- WIP calculation utilities through frontend wip.ts and backend WIP logic.
- Shared type definitions through types.ts.
- Inventory balance calculations and real-time stock updates.

The goal is to help both technical and non-technical users understand how these components work together to manage material consumption and WIP across divisions.

## Project Structure
The material consumption feature is implemented primarily under the frontend admin component directory for PemakaianMaterial, with supporting backend models and database schema.

```mermaid
graph TB
subgraph "Frontend Admin Components"
Header["PemakaianHeader.tsx"]
Filter["PemakaianFilter.tsx"]
Stats["PemakaianStats.tsx"]
Table["PemakaianTable.tsx"]
Board["StokDivisiBoard.tsx"]
ModalCreate["ModalCatatPemakaian.tsx"]
ModalDetail["ModalDetailPemakaian.tsx"]
ModalDelete["ModalHapusPemakaian.tsx"]
Types["types.ts"]
WipUtil["wip.ts"]
end
subgraph "Backend Model"
WipModel["backend model/wip/wip.ts"]
Schema["prisma schema.prisma"]
end
Header --> Filter
Header --> Stats
Header --> Table
Header --> Board
Header --> ModalCreate
Table --> ModalDetail
Table --> ModalDelete
Board --> WipUtil
WipUtil --> Types
WipModel --> Schema
```

**Diagram sources**
- [PemakaianHeader.tsx:1-170](file://frontend/src/components/admin/PemakaianMaterial/PemakaianHeader.tsx#L1-L170)
- [PemakaianFilter.tsx:1-182](file://frontend/src/components/admin/PemakaianMaterial/PemakaianFilter.tsx#L1-L182)
- [PemakaianStats.tsx:1-69](file://frontend/src/components/admin/PemakaianMaterial/PemakaianStats.tsx#L1-L69)
- [PemakaianTable.tsx:1-307](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L1-L307)
- [StokDivisiBoard.tsx:1-323](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx#L1-L323)
- [ModalCatatPemakaian.tsx:1-497](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L1-L497)
- [ModalDetailPemakaian.tsx:1-242](file://frontend/src/components/admin/PemakaianMaterial/ModalDetailPemakaian.tsx#L1-L242)
- [ModalHapusPemakaian.tsx:1-88](file://frontend/src/components/admin/PemakaianMaterial/ModalHapusPemakaian.tsx#L1-L88)
- [types.ts:1-64](file://frontend/src/components/admin/PemakaianMaterial/types.ts#L1-L64)
- [wip.ts:1-15](file://frontend/src/components/admin/PemakaianMaterial/wip.ts#L1-L15)
- [wip.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)

**Section sources**
- [PemakaianHeader.tsx:1-170](file://frontend/src/components/admin/PemakaianMaterial/PemakaianHeader.tsx#L1-L170)
- [types.ts:1-64](file://frontend/src/components/admin/PemakaianMaterial/types.ts#L1-L64)

## Core Components
This section summarizes the responsibilities of each core component and how they interact.

- ModalCatatPemakaian: Records or edits material consumption by selecting a division, approved request, date, and item-level physical leftovers. It validates inputs, computes per-item usage, and supports quick actions like setting leftover to zero or full stock.
- ModalDetailPemakaian: Displays a printable detail view of a consumption record, including metadata, notes, and itemized consumption totals.
- ModalHapusPemakaian: Confirms deletion of a consumption record and shows busy/error states during the operation.
- PemakaianFilter: Provides search, division filter, and date range controls with validation and reset behavior.
- PemakaianHeader: Controls page tabs (history vs stock monitoring), refresh, CSV export modes, and opening the creation modal.
- PemakaianStats: Renders summary statistics cards with icons, labels, values, hints, and accent colors.
- PemakaianTable: Presents paginated consumption records with preview items, user info, notes, and action buttons for view/edit/delete.
- StokDivisiBoard: Visualizes division stock balances grouped by material type, with search, division filter, period-based mutation mode, and status badges.
- wip.ts (frontend): Utility function saldoWip returns current leftover stock for a specific division and item from WIP data.
- wip.ts (backend): Computes WIP rows by aggregating received, consumed, allocated transfers, and production consumption over business days.
- types.ts: Defines shared UI state shapes such as ActiveTab, filters, pagination, stats, modal form state, detail state, and delete state.

**Section sources**
- [ModalCatatPemakaian.tsx:1-497](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L1-L497)
- [ModalDetailPemakaian.tsx:1-242](file://frontend/src/components/admin/PemakaianMaterial/ModalDetailPemakaian.tsx#L1-L242)
- [ModalHapusPemakaian.tsx:1-88](file://frontend/src/components/admin/PemakaianMaterial/ModalHapusPemakaian.tsx#L1-L88)
- [PemakaianFilter.tsx:1-182](file://frontend/src/components/admin/PemakaianMaterial/PemakaianFilter.tsx#L1-L182)
- [PemakaianHeader.tsx:1-170](file://frontend/src/components/admin/PemakaianMaterial/PemakaianHeader.tsx#L1-L170)
- [PemakaianStats.tsx:1-69](file://frontend/src/components/admin/PemakaianMaterial/PemakaianStats.tsx#L1-L69)
- [PemakaianTable.tsx:1-307](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L1-L307)
- [StokDivisiBoard.tsx:1-323](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx#L1-L323)
- [wip.ts:1-15](file://frontend/src/components/admin/PemakaianMaterial/wip.ts#L1-L15)
- [wip.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)
- [types.ts:1-64](file://frontend/src/components/admin/PemakaianMaterial/types.ts#L1-L64)

## Architecture Overview
The system combines frontend UI components with backend WIP computation and database models. The frontend manages user interactions, local validation, and data presentation. The backend aggregates historical transactions and transfer allocations to compute WIP balances.

```mermaid
sequenceDiagram
participant User as "User"
participant Header as "PemakaianHeader"
participant Create as "ModalCatatPemakaian"
participant Table as "PemakaianTable"
participant Detail as "ModalDetailPemakaian"
participant Delete as "ModalHapusPemakaian"
participant Board as "StokDivisiBoard"
participant WipUtil as "frontend wip.ts"
participant WipModel as "backend wip.ts"
participant DB as "Database"
User->>Header : Open Material Consumption page
Header-->>User : Show History tab and Stock tab
User->>Header : Click "Record Consumption"
Header->>Create : Open create modal
Create->>Create : Validate divisi, permintaan, tanggal, items
Create-->>Header : Submit consumption record
Header->>Table : Refresh history list
User->>Table : View/Edit/Delete row
Table->>Detail : Open detail modal
Table->>Delete : Confirm deletion
User->>Board : Switch to Stock tab
Board->>WipUtil : Query saldoWip(divisiId, itemId)
WipUtil-->>Board : Return sisa or null
Board->>WipModel : Load WIP rows if needed
WipModel->>DB : Aggregate pemakaian, konsumsi, transfer
DB-->>WipModel : Aggregated rows
WipModel-->>Board : WIP rows for division materials
```

**Diagram sources**
- [PemakaianHeader.tsx:1-170](file://frontend/src/components/admin/PemakaianMaterial/PemakaianHeader.tsx#L1-L170)
- [ModalCatatPemakaian.tsx:1-497](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L1-L497)
- [PemakaianTable.tsx:1-307](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L1-L307)
- [ModalDetailPemakaian.tsx:1-242](file://frontend/src/components/admin/PemakaianMaterial/ModalDetailPemakaian.tsx#L1-L242)
- [ModalHapusPemakaian.tsx:1-88](file://frontend/src/components/admin/PemakaianMaterial/ModalHapusPemakaian.tsx#L1-L88)
- [StokDivisiBoard.tsx:1-323](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx#L1-L323)
- [wip.ts:1-15](file://frontend/src/components/admin/PemakaianMaterial/wip.ts#L1-L15)
- [wip.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)

## Detailed Component Analysis

### ModalCatatPemakaian: Recording Material Usage
ModalCatatPemakaian provides a guided workflow for recording or editing material consumption. It enforces required fields, validates physical leftovers against available stock, and calculates total usage. Quick actions allow setting leftovers to zero or maximum stock.

Key behaviors:
- Select division and approved request; only approved requests matching the selected division are shown.
- Validate required fields: division, request, date, and at least one selected material.
- Validate per-item leftover: must be numeric, non-negative, and not exceed previous stock.
- Compute per-item usage as previous stock minus leftover, clamped to zero.
- Provide global quick actions to set all items to fully used or fully intact.
- Display total usage and enable submission when validation passes.

```mermaid
flowchart TD
Start(["Open ModalCatatPemakaian"]) --> SelectDivisi["Select Division"]
SelectDivisi --> SelectPermintaan["Select Approved Request"]
SelectPermintaan --> SetDate["Set Consumption Date"]
SetDate --> ToggleItems["Toggle Materials to Record"]
ToggleItems --> InputLeftover["Input Physical Leftover"]
InputLeftover --> Validate["Validate Fields and Leftovers"]
Validate --> Valid{"All Valid?"}
Valid --> |No| ShowErrors["Show Validation Errors"]
Valid --> |Yes| ComputeUsage["Compute Per-Item Usage"]
ComputeUsage --> TotalUsage["Compute Total Usage"]
TotalUsage --> Submit["Submit Consumption Record"]
Submit --> End(["Close Modal and Refresh List"])
```

**Diagram sources**
- [ModalCatatPemakaian.tsx:51-103](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L51-L103)
- [ModalCatatPemakaian.tsx:149-229](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L149-L229)
- [ModalCatatPemakaian.tsx:231-450](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L231-L450)
- [ModalCatatPemakaian.tsx:454-497](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L454-L497)

**Section sources**
- [ModalCatatPemakaian.tsx:1-497](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L1-L497)

### ModalDetailPemakaian: Viewing Consumption Details
ModalDetailPemakaian renders a detailed, printable view of a consumption record. It displays metadata (division, original request, recorder), notes, and an itemized table showing received quantity, used quantity, remaining quantity, and item notes. It also computes total usage across items.

Key behaviors:
- Format dates and numbers consistently.
- Print-friendly layout hides interactive controls.
- Summarize total usage in the table footer.

```mermaid
classDiagram
class ModalDetailPemakaian {
+record : PemakaianMaterialRecord | null
+onClose() void
+formatDate(iso) string
+formatNumber(value) string
+handlePrint() void
+totalDipakai number
}
```

**Diagram sources**
- [ModalDetailPemakaian.tsx:18-51](file://frontend/src/components/admin/PemakaianMaterial/ModalDetailPemakaian.tsx#L18-L51)
- [ModalDetailPemakaian.tsx:53-242](file://frontend/src/components/admin/PemakaianMaterial/ModalDetailPemakaian.tsx#L53-L242)

**Section sources**
- [ModalDetailPemakaian.tsx:1-242](file://frontend/src/components/admin/PemakaianMaterial/ModalDetailPemakaian.tsx#L1-L242)

### ModalHapusPemakaian: Deletion Workflow
ModalHapusPemakaian confirms deletion of a consumption record. It shows the record number, division name, affected item count, error messages, and busy indicators during deletion.

Key behaviors:
- Guard rendering until a record is present.
- Disable buttons while busy.
- Display error feedback.

```mermaid
flowchart TD
Open(["Open ModalHapusPemakaian"]) --> CheckRecord{"Record Present?"}
CheckRecord --> |No| CloseSilent["Return Null"]
CheckRecord --> |Yes| ShowConfirm["Show Confirmation Dialog"]
ShowConfirm --> UserAction{"User Action"}
UserAction --> |Cancel| CloseDialog["Close Modal"]
UserAction --> |Confirm| CallOnConfirm["Call onConfirm()"]
CallOnConfirm --> BusyState["Set busy state"]
BusyState --> HandleError{"Error?"}
HandleError --> |Yes| ShowError["Display Error"]
HandleError --> |No| Success["Deletion Complete"]
Success --> CloseDialog
```

**Diagram sources**
- [ModalHapusPemakaian.tsx:16-88](file://frontend/src/components/admin/PemakaianMaterial/ModalHapusPemakaian.tsx#L16-L88)

**Section sources**
- [ModalHapusPemakaian.tsx:1-88](file://frontend/src/components/admin/PemakaianMaterial/ModalHapusPemakaian.tsx#L1-L88)

### PemakaianFilter: Search and Filtering
PemakaianFilter provides search input, division dropdown, and date range inputs. It ensures the end date is not earlier than the start date and offers quick actions like “Until Today” and “Reset Filter.”

Key behaviors:
- Synchronize dateFrom and dateTo to avoid invalid ranges.
- Clear search input via clear button.
- Indicate invalid date range with error text.

```mermaid
flowchart TD
Start(["Render PemakaianFilter"]) --> Search["Update search"]
Search --> Divisi["Update divisiId"]
Divisi --> DateFrom["Update dateFrom"]
DateFrom --> DateTo["Update dateTo"]
DateTo --> ValidateRange{"dateFrom > dateTo?"}
ValidateRange --> |Yes| ShowInvalid["Show Invalid Range Message"]
ValidateRange --> |No| Ready["Ready to Apply Filters"]
Ready --> Reset["Reset Filters"]
```

**Diagram sources**
- [PemakaianFilter.tsx:27-44](file://frontend/src/components/admin/PemakaianMaterial/PemakaianFilter.tsx#L27-L44)
- [PemakaianFilter.tsx:46-182](file://frontend/src/components/admin/PemakaianMaterial/PemakaianFilter.tsx#L46-L182)

**Section sources**
- [PemakaianFilter.tsx:1-182](file://frontend/src/components/admin/PemakaianMaterial/PemakaianFilter.tsx#L1-L182)

### PemakaianHeader: Page Controls
PemakaianHeader manages tabs (History vs Stock Monitoring), refresh, CSV export modes (summary vs item details), and opening the creation modal. It includes an external click handler to close the export menu.

Key behaviors:
- Toggle active tab between riwayat and stok.
- Export CSV in ringkas or rincian mode.
- Disable export when no data is present.
- Show loading spinner during refresh.

```mermaid
flowchart TD
Header(["Render PemakaianHeader"]) --> Tabs["Switch Tab: Riwayat / Stok"]
Tabs --> Actions["Actions: Refresh / Export / Create"]
Actions --> ExportMenu["Toggle Export Menu"]
ExportMenu --> Mode{"Mode: Ringkas / Rincian"}
Mode --> Callback["Call onExportCsv(mode)"]
```

**Diagram sources**
- [PemakaianHeader.tsx:1-44](file://frontend/src/components/admin/PemakaianMaterial/PemakaianHeader.tsx#L1-L44)
- [PemakaianHeader.tsx:46-170](file://frontend/src/components/admin/PemakaianMaterial/PemakaianHeader.tsx#L46-L170)

**Section sources**
- [PemakaianHeader.tsx:1-170](file://frontend/src/components/admin/PemakaianMaterial/PemakaianHeader.tsx#L1-L170)

### PemakaianStats: Consumption Metrics
PemakaianStats renders summary stat cards with dynamic icons based on iconType, labels, values, hints, and accent colors. It maps predefined icon types to FontAwesome icons.

Key behaviors:
- Map iconType to appropriate icons.
- Display accent-colored badges and hints.

```mermaid
classDiagram
class PemakaianStats {
+stats : SummaryStatItem[]
+getIcon(type) FontAwesomeIcon
}
class SummaryStatItem {
+label : string
+value : number|string
+hint : string
+accent : string
+iconType : "record"|"divisi"|"material"|"sisa"
}
```

**Diagram sources**
- [PemakaianStats.tsx:15-69](file://frontend/src/components/admin/PemakaianMaterial/PemakaianStats.tsx#L15-L69)
- [types.ts:21-27](file://frontend/src/components/admin/PemakaianMaterial/types.ts#L21-L27)

**Section sources**
- [PemakaianStats.tsx:1-69](file://frontend/src/components/admin/PemakaianMaterial/PemakaianStats.tsx#L1-L69)
- [types.ts:21-27](file://frontend/src/components/admin/PemakaianMaterial/types.ts#L21-L27)

### PemakaianTable: Data Display
PemakaianTable presents paginated consumption records with previews of used materials, user information, notes, and action buttons for viewing details, editing, and deleting. It handles loading skeletons, empty states, and pagination controls.

Key behaviors:
- Format dates and numbers.
- Show up to two item previews with additional count.
- Provide view/edit/delete actions.
- Support page size selection and navigation.

```mermaid
flowchart TD
Render(["Render PemakaianTable"]) --> Loading{"Loading?"}
Loading --> |Yes| Skeleton["Show Skeleton Rows"]
Loading --> |No| Empty{"Rows Empty?"}
Empty --> |Yes| EmptyState["Show Empty State + Create Button"]
Empty --> |No| Rows["Render Rows"]
Rows --> Actions["View / Edit / Delete"]
Actions --> Pagination["Pagination Controls"]
```

**Diagram sources**
- [PemakaianTable.tsx:38-98](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L38-L98)
- [PemakaianTable.tsx:100-307](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L100-L307)

**Section sources**
- [PemakaianTable.tsx:1-307](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L1-L307)

### StokDivisiBoard: Division Stock Visualization
StokDivisiBoard visualizes division stock balances grouped by material type. It supports search, division filtering, period-based mutation mode, and status badges indicating stock availability.

Key behaviors:
- Filter groups by division and search term.
- Group materials by jenis and sort groups.
- Determine stock badge: Habis (<=0), Menipis (<=5), Tersedia (>5).
- When dates are provided, interpret saldoAwal/masuk/keluar/saldoAkhir as period mutations; otherwise show cumulative WIP.

```mermaid
flowchart TD
Start(["Render StokDivisiBoard"]) --> Search["Search Term"]
Search --> DivisiFilter["Division Filter"]
DivisiFilter --> Period["Period Dates"]
Period --> GroupByJenis["Group Materials by Jenis"]
GroupByJenis --> Badge["Compute Stock Badge"]
Badge --> Cards["Render Division Cards"]
Cards --> RecordBtn["Record Consumption Button"]
```

**Diagram sources**
- [StokDivisiBoard.tsx:29-74](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx#L29-L74)
- [StokDivisiBoard.tsx:76-99](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx#L76-L99)
- [StokDivisiBoard.tsx:101-323](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx#L101-L323)

**Section sources**
- [StokDivisiBoard.tsx:1-323](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx#L1-L323)

### WIP Utilities and Backend Logic
Frontend utility saldoWip retrieves the current leftover stock for a given division and item from WIP data. If no row exists for the item, it returns null so callers can fallback to older requests.

Backend WIP logic aggregates received quantities, manual consumption, production consumption, and approved transfer allocations to compute saldoAwal, masuk, keluar, and saldoAkhir per division and item. It respects business day boundaries and sorts results by division name, item name, and item ID.

```mermaid
flowchart TD
Frontend["saldoWip(stokDivisi, divisiId, itemId)"] --> Lookup["Find group.divisiId === divisiId"]
Lookup --> FindItem["Find materials.itemId === itemId"]
FindItem --> ReturnSisa{"Found?"}
ReturnSisa --> |Yes| ReturnValue["Return material.sisa"]
ReturnSisa --> |No| ReturnNull["Return null"]
```

**Diagram sources**
- [wip.ts:1-15](file://frontend/src/components/admin/PemakaianMaterial/wip.ts#L1-L15)

Backend aggregation steps:
- Fetch pemakaian rows and konsumsi rows in parallel.
- Build consumption-per-PMI map from produksi consumption.
- Bucket rows by (divisiId, itemId) and accumulate saldoAwal/masuk/keluar based on business day boundaries.
- Subtract approved transfer allocations from keluar and adjust saldoAwal when approval occurs before the period start.
- Compute saldoAkhir = saldoAwal + masuk - keluar.
- Return sorted rows or fallback single-row result when no data exists.

```mermaid
flowchart TD
Start(["getWipRows(params)"]) --> Fetch["Fetch pemakaianRows + konsumsiRows"]
Fetch --> BuildMap["Build konsumsiPerPmi Map"]
BuildMap --> Bucket["Bucket rows by (divisiId, itemId)"]
Bucket --> Accumulate["Accumulate saldoAwal/masuk/keluar"]
Accumulate --> Transfers["Adjust for approved transfers"]
Transfers --> Consumption["Subtract production consumption"]
Consumption --> Finalize["Compute saldoAkhir"]
Finalize --> Sort["Sort by divisiNama, nama, itemId"]
Sort --> Return["Return rows"]
```

**Diagram sources**
- [wip.ts:47-254](file://backend/src/model/wip/wip.ts#L47-L254)

**Section sources**
- [wip.ts:1-15](file://frontend/src/components/admin/PemakaianMaterial/wip.ts#L1-L15)
- [wip.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)

### Shared Type Definitions
types.ts defines shared UI state shapes used across components:
- ActiveTab: "riwayat" | "stok".
- PemakaianFilterState: search, divisiId, dateFrom, dateTo.
- PemakaianPaginationState: page, limit, total, totalPages.
- SummaryStatItem: label, value, hint, accent, iconType.
- ModalFormItemState: item-level state for creation/editing.
- ModalFormState: modal open flag, mode, editId, divisiId, permintaanId, tanggal, keterangan, busy, error, items map.
- ModalDetailState: modal open flag and selected record.
- ModalDeleteState: modal open flag, selected record, busy, error.

These types ensure consistent state handling across modals, tables, and filters.

**Section sources**
- [types.ts:1-64](file://frontend/src/components/admin/PemakaianMaterial/types.ts#L1-L64)

## Dependency Analysis
The components depend on shared types and API types. The frontend WIP utility depends on StokDivisiRecord. The backend WIP model depends on Prisma-generated enums and business day helpers.

```mermaid
graph LR
Types["types.ts"] --> ModalCreate["ModalCatatPemakaian.tsx"]
Types --> ModalDelete["ModalHapusPemakaian.tsx"]
Types --> PemakaianStats["PemakaianStats.tsx"]
Types --> PemakaianTable["PemakaianTable.tsx"]
ApiTypes["api/pemakaianMaterial.ts"] --> ModalDetail["ModalDetailPemakaian.tsx"]
ApiTypes --> StokBoard["StokDivisiBoard.tsx"]
WipUtil["frontend wip.ts"] --> StokBoard
WipModel["backend wip.ts"] --> Schema["schema.prisma"]
```

**Diagram sources**
- [types.ts:1-64](file://frontend/src/components/admin/PemakaianMaterial/types.ts#L1-L64)
- [ModalCatatPemakaian.tsx:1-497](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L1-L497)
- [ModalHapusPemakaian.tsx:1-88](file://frontend/src/components/admin/PemakaianMaterial/ModalHapusPemakaian.tsx#L1-L88)
- [PemakaianStats.tsx:1-69](file://frontend/src/components/admin/PemakaianMaterial/PemakaianStats.tsx#L1-L69)
- [PemakaianTable.tsx:1-307](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L1-L307)
- [ModalDetailPemakaian.tsx:1-242](file://frontend/src/components/admin/PemakaianMaterial/ModalDetailPemakaian.tsx#L1-L242)
- [StokDivisiBoard.tsx:1-323](file://frontend/src/components/admin/PemakaianMaterial/StokDivisiBoard.tsx#L1-L323)
- [wip.ts:1-15](file://frontend/src/components/admin/PemakaianMaterial/wip.ts#L1-L15)
- [wip.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)

**Section sources**
- [types.ts:1-64](file://frontend/src/components/admin/PemakaianMaterial/types.ts#L1-L64)
- [wip.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)
- [schema.prisma:1021-1076](file://backend/prisma/schema.prisma#L1021-L1076)

## Performance Considerations
- Use memoization for derived lists and computations in modals and boards to avoid unnecessary re-renders.
- Prefer server-side pagination and filtering for large datasets in PemakaianTable.
- Avoid heavy client-side aggregation when backend already provides aggregated WIP rows.
- Limit the number of DOM elements in large tables by using virtualization if necessary.
- Debounce search inputs in filters and boards to reduce frequent state updates.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- Missing division or request in ModalCatatPemakaian: Ensure a division is selected and an approved request matches the division. The modal disables request selection until a division is chosen.
- Invalid leftover values: Leftover must be numeric, non-negative, and not exceed previous stock. The modal highlights invalid inputs and prevents submission.
- No approved requests available: The modal shows a warning when no approved requests exist for the selected division.
- Invalid date range in PemakaianFilter: The end date cannot be earlier than the start date; the filter displays an error message.
- Empty data in PemakaianTable: The table shows an empty state with a call-to-action to create a new consumption record.
- No WIP data for item in StokDivisiBoard: saldoWip returns null when no WIP row exists; callers should fallback to older request data.

**Section sources**
- [ModalCatatPemakaian.tsx:51-103](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L51-L103)
- [ModalCatatPemakaian.tsx:263-284](file://frontend/src/components/admin/PemakaianMaterial/ModalCatatPemakaian.tsx#L263-L284)
- [PemakaianFilter.tsx:41-44](file://frontend/src/components/admin/PemakaianMaterial/PemakaianFilter.tsx#L41-L44)
- [PemakaianTable.tsx:76-98](file://frontend/src/components/admin/PemakaianMaterial/PemakaianTable.tsx#L76-L98)
- [wip.ts:1-15](file://frontend/src/components/admin/PemakaianMaterial/wip.ts#L1-L15)

## Conclusion
The material consumption components provide a comprehensive solution for recording, viewing, filtering, displaying, and deleting material usage records, along with robust division stock visualization and WIP calculations. ModalCatatPemakaian ensures accurate data entry with validation and quick actions. ModalDetailPemakaian offers a clean, printable detail view. ModalHapusPemakaian safely handles deletions with confirmation and error feedback. PemakaianFilter and PemakaianHeader streamline navigation and control. PemakaianStats and PemakaianTable present meaningful metrics and data. StokDivisiBoard visualizes WIP balances with actionable insights. The frontend and backend WIP utilities collaborate to compute inventory balances and support real-time stock updates. Together, these components deliver reliable material consumption tracking and management across divisions.

[No sources needed since this section summarizes without analyzing specific files]