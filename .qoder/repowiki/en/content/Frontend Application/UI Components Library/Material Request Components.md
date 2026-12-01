# Material Request Components

<cite>
**Referenced Files in This Document**
- [BarisBarangCard.tsx](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx)
- [ItemSearchSelect.tsx](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx)
- [PermintaanPaper.tsx](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx)
- [Section.tsx](file://frontend/src/components/PermintaanBarang/Section.tsx)
- [formUi.tsx](file://frontend/src/components/PermintaanBarang/formUi.tsx)
- [types.ts](file://frontend/src/components/PermintaanBarang/types.ts)
- [permintaanPdf.ts](file://frontend/src/lib/permintaanPdf.ts)
- [DaftarPermintaan.tsx](file://frontend/src/pages/admin/DaftarPermintaan.tsx)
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
This document explains the Material Request (Permintaan Barang) user interface components and their role in creating, validating, formatting, and exporting material requests. The focus is on:
- BarisBarangCard for individual item rows
- ItemSearchSelect for product search and selection
- PermintaanPaper for printable document layout
- Section for form section organization
- formUi for shared input styling
It also covers the request creation workflow, item validation rules, quantity calculations, and PDF generation capabilities.

## Project Structure
The Material Request UI lives under the frontend component tree and integrates with a list page that manages records, approval, export, and sharing.

```mermaid
graph TB
subgraph "Frontend Components"
BB["BarisBarangCard.tsx"]
ISS["ItemSearchSelect.tsx"]
PP["PermintaanPaper.tsx"]
SEC["Section.tsx"]
FUI["formUi.tsx"]
TYP["types.ts"]
end
subgraph "Frontend Pages"
DP["DaftarPermintaan.tsx"]
end
subgraph "PDF Utilities"
PDF["permintaanPdf.ts"]
end
subgraph "Backend Schema"
PRISMA["schema.prisma"]
end
BB --> ISS
BB --> FUI
BB --> TYP
PP --> TYP
DP --> PDF
DP --> PRISMA
```

**Diagram sources**
- [BarisBarangCard.tsx:1-192](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L1-L192)
- [ItemSearchSelect.tsx:1-282](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L1-L282)
- [PermintaanPaper.tsx:1-161](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L1-L161)
- [Section.tsx:1-31](file://frontend/src/components/PermintaanBarang/Section.tsx#L1-L31)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)
- [permintaanPdf.ts:1-228](file://frontend/src/lib/permintaanPdf.ts#L1-L228)
- [DaftarPermintaan.tsx:1-800](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L1-L800)
- [schema.prisma:1-250](file://backend/prisma/schema.prisma#L1-L250)

**Section sources**
- [BarisBarangCard.tsx:1-192](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L1-L192)
- [ItemSearchSelect.tsx:1-282](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L1-L282)
- [PermintaanPaper.tsx:1-161](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L1-L161)
- [Section.tsx:1-31](file://frontend/src/components/PermintaanBarang/Section.tsx#L1-L31)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)
- [permintaanPdf.ts:1-228](file://frontend/src/lib/permintaanPdf.ts#L1-L228)
- [DaftarPermintaan.tsx:1-800](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L1-L800)
- [schema.prisma:1-250](file://backend/prisma/schema.prisma#L1-L250)

## Core Components
- BarisBarangCard renders one request line with item selection, specification, quantity stepper, unit display, and per-row error banner. It delegates product search to ItemSearchSelect and uses shared styling from formUi.
- ItemSearchSelect provides an accessible, keyboard-friendly dropdown that filters master items by name, code, or division, supports manual entry when no match exists, and updates both selected ID and displayed name.
- PermintaanPaper renders a print-ready A4 layout with header, document information, item table, reason box, and signature lines.
- Section is a reusable form section wrapper with numbered header, title, and subtitle.
- formUi exports consistent label classes, input classes, and a required indicator.
- types defines the data model for a request line (Baris), empty default, notices, and the full draft structure (PermintaanDraft).

**Section sources**
- [BarisBarangCard.tsx:1-192](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L1-L192)
- [ItemSearchSelect.tsx:1-282](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L1-L282)
- [PermintaanPaper.tsx:1-161](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L1-L161)
- [Section.tsx:1-31](file://frontend/src/components/PermintaanBarang/Section.tsx#L1-L31)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)

## Architecture Overview
The Material Request feature spans UI components, a page controller, and PDF utilities.

```mermaid
sequenceDiagram
participant User as "User"
participant Form as "Form Page"
participant Card as "BarisBarangCard"
participant Picker as "ItemSearchSelect"
participant Paper as "PermintaanPaper"
participant PdfLib as "permintaanPdf.ts"
User->>Form : Open material request form
Form->>Card : Render row(s) with master items
Card->>Picker : Open item picker
Picker-->>Card : Selected item id + nama
Card-->>Form : Update baris state
User->>Form : Submit draft
Form->>PdfLib : Generate PDF blob
PdfLib-->>Form : Blob ready
Form->>User : Share or download PDF
```

**Diagram sources**
- [BarisBarangCard.tsx:71-95](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L71-L95)
- [ItemSearchSelect.tsx:92-149](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L92-L149)
- [permintaanPdf.ts:35-180](file://frontend/src/lib/permintaanPdf.ts#L35-L180)

## Detailed Component Analysis

### BarisBarangCard
Purpose:
- Displays a single request line with:
  - Header showing index, optional item code, and division badge
  - Product search via ItemSearchSelect
  - Specification text field
  - Quantity stepper with plus/minus buttons and numeric input
  - Unit field locked when a master item is selected
  - Per-row error banner

Key behaviors:
- Delegates item selection to ItemSearchSelect through onPick and onNama.
- Updates fields via onField for spesifikasi, jumlah, satuan.
- Adjusts quantity via onStep(+/-1).
- Disables deletion if it would leave fewer than one row.
- Shows validation errors inline.

Validation and UX:
- Required fields are marked visually using req from formUi.
- When itemId is set, satuan becomes read-only and shows a hint that unit follows master data.
- Error banner appears when parent passes an error string.

Complexity:
- Rendering is O(1) per card; interactions update parent state.

```mermaid
flowchart TD
Start(["Render BarisBarangCard"]) --> ShowHeader["Show index, code, division"]
ShowHeader --> PickItem["Open ItemSearchSelect"]
PickItem --> OnPick["onPick(itemId)"]
OnPick --> LockUnit["Lock satuan when itemId set"]
LockUnit --> EditFields["Edit spesifikasi / jumlah / satuan"]
EditFields --> Stepper["Stepper +/- adjusts jumlah"]
Stepper --> Validate["Parent validates row"]
Validate --> ErrorBanner{"Error?"}
ErrorBanner --> |Yes| ShowError["Show row error banner"]
ErrorBanner --> |No| End(["Ready"])
```

**Diagram sources**
- [BarisBarangCard.tsx:40-69](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L40-L69)
- [BarisBarangCard.tsx:71-95](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L71-L95)
- [BarisBarangCard.tsx:97-177](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L97-L177)
- [BarisBarangCard.tsx:180-190](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L180-L190)

**Section sources**
- [BarisBarangCard.tsx:1-192](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L1-L192)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)

### ItemSearchSelect
Purpose:
- Provides a searchable, filterable dropdown over master items.
- Supports keyboard navigation (arrow keys, Enter, Escape).
- Renders a portal-based dropdown positioned below the input.
- Allows manual entry when no matching master item exists.

Filtering logic:
- Filters by item name, code, or division name.
- Limits results to a maximum number for performance.

Accessibility:
- Uses aria-label, aria-expanded, and keyboard handlers.
- Highlights selected and hovered options.

State management:
- Tracks open/close, query text, highlighted index, and dropdown coordinates.
- Syncs displayed text with selected item name.

```mermaid
flowchart TD
Input["User types or focuses input"] --> Open["Open dropdown"]
Open --> Filter["Filter items by name/code/division"]
Filter --> Limit["Limit result set"]
Limit --> RenderList["Render options"]
RenderList --> Select{"User selects?"}
Select --> |Yes| Emit["Emit onPick(id) and onNama(text)"]
Select --> |No| Keyboard["Arrow/Enter/Escape handling"]
Keyboard --> CloseOrSelect["Close or select highlighted"]
Emit --> Close["Close dropdown"]
CloseOrSelect --> Close
```

**Diagram sources**
- [ItemSearchSelect.tsx:92-149](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L92-L149)
- [ItemSearchSelect.tsx:151-282](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L151-L282)

**Section sources**
- [ItemSearchSelect.tsx:1-282](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L1-L282)

### PermintaanPaper
Purpose:
- Renders a print-ready A4 document layout for a material request.
- Includes company header, form title, request number, document info table, item details table, reason box, and signature blocks.

Formatting features:
- Uses millimeter-based spacing and fixed width container for print fidelity.
- Formats Indonesian dates consistently.
- Alternates row background colors for readability.

Data binding:
- Reads draft.baris for item rows.
- Displays header fields such as tanggal, departemen, namaPeminta, kebutuhanUntuk, prioritas, alasan.

```mermaid
classDiagram
class PermintaanPaper {
+draft : PermintaanDraft
+noPermintaan : string
+render()
}
class PermintaanDraft {
+tanggal : string
+tanggalDibutuhkan : string
+departemen : string
+namaPeminta : string
+kebutuhanUntuk : string
+prioritas : string
+alasan : string
+baris : Baris[]
}
class Baris {
+itemId : string
+kode : string
+nama : string
+divisi : string
+spesifikasi : string
+jumlah : string
+satuan : string
}
PermintaanPaper --> PermintaanDraft : "reads"
PermintaanDraft --> Baris : "contains"
```

**Diagram sources**
- [PermintaanPaper.tsx:1-161](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L1-L161)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)

**Section sources**
- [PermintaanPaper.tsx:1-161](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L1-L161)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)

### Section
Purpose:
- Reusable wrapper for form sections with a large number badge, title, and subtitle.
- Used to visually group related inputs in the request form.

Styling:
- Applies consistent borders, padding, and typography.

**Section sources**
- [Section.tsx:1-31](file://frontend/src/components/PermintaanBarang/Section.tsx#L1-L31)

### formUi
Purpose:
- Centralizes label and input CSS classes for consistent appearance across form controls.
- Exposes a required asterisk indicator used by labels.

Usage:
- Imported by BarisBarangCard and other form components to ensure uniform styling.

**Section sources**
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)

### Data Model: types.ts
Defines core structures:
- Baris: represents a single requested item row.
- BARIS_KOSONG: default empty row template.
- Notice: simple success/error notice type.
- PermintaanDraft: top-level request including metadata and baris array.

These types are consumed by BarisBarangCard, PermintaanPaper, and PDF utilities.

**Section sources**
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)

## Dependency Analysis
Component relationships:
- BarisBarangCard depends on ItemSearchSelect for product selection and on formUi for styling.
- PermintaanPaper consumes PermintaanDraft and Baris types.
- DaftarPermintaan orchestrates record listing, approval, CSV export, and likely integrates PDF generation via permintaanPdf.ts.
- permintaanPdf.ts builds vector PDFs and supports sharing via Web Share API or fallback download.

External dependencies:
- jspdf and jspdf-autotable for PDF generation.
- FontAwesome icons for UI affordances.

```mermaid
graph LR
BB["BarisBarangCard.tsx"] --> ISS["ItemSearchSelect.tsx"]
BB --> FUI["formUi.tsx"]
BB --> TYP["types.ts"]
PP["PermintaanPaper.tsx"] --> TYP
DP["DaftarPermintaan.tsx"] --> PDF["permintaanPdf.ts"]
PDF --> JSPDF["jspdf / autotable"]
```

**Diagram sources**
- [BarisBarangCard.tsx:1-192](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L1-L192)
- [ItemSearchSelect.tsx:1-282](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L1-L282)
- [PermintaanPaper.tsx:1-161](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L1-L161)
- [permintaanPdf.ts:1-228](file://frontend/src/lib/permintaanPdf.ts#L1-L228)
- [DaftarPermintaan.tsx:1-800](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L1-L800)

**Section sources**
- [permintaanPdf.ts:1-228](file://frontend/src/lib/permintaanPdf.ts#L1-L228)
- [DaftarPermintaan.tsx:1-800](file://frontend/src/pages/admin/DaftarPermintaan.tsx#L1-L800)

## Performance Considerations
- ItemSearchSelect limits filtered results to a small set to avoid heavy rendering.
- Dropdown is rendered via React Portal to prevent clipping and improve z-index behavior.
- PermintaanPaper uses static millimeter-based layout suitable for printing; consider memoizing expensive computations if integrated into frequently re-rendered forms.
- PDF generation uses jsPDF with autoTable; batch operations should be avoided on very large item lists.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Item not found in picker:
  - Use the “manual entry” option shown when no master item matches the query.
  - Ensure master items include name, code, and division fields for filtering.
- Satuan locked unexpectedly:
  - Satuan becomes read-only when a master item is selected; clear selection to edit manually.
- Row deletion disabled:
  - Deletion is disabled if removing the row would leave fewer than one item. Add another row first.
- Validation errors:
  - Check required fields (item, quantity) and ensure quantity is at least 1.
- PDF not generating:
  - Verify jsPDF and autotable are available and that the request has valid data (items, dates, requester).

**Section sources**
- [ItemSearchSelect.tsx:202-213](file://frontend/src/components/PermintaanBarang/ItemSearchSelect.tsx#L202-L213)
- [BarisBarangCard.tsx:58-68](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L58-L68)
- [BarisBarangCard.tsx:150-177](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L150-L177)
- [permintaanPdf.ts:35-180](file://frontend/src/lib/permintaanPdf.ts#L35-L180)

## Conclusion
The Material Request UI is composed of focused, reusable components:
- BarisBarangCard handles per-item editing and validation feedback.
- ItemSearchSelect offers robust, accessible product search and selection.
- PermintaanPaper formats a professional, print-ready document.
- Section and formUi provide consistent visual structure and styling.
Together with daftar permintaan and permintaanPdf, they support the full lifecycle from request creation to PDF export and sharing.

[No sources needed since this section summarizes without analyzing specific files]