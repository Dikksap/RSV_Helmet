# Request Management Components

<cite>
**Referenced Files in This Document**
- [PermintaanPaper.tsx](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx)
- [BarisBarangCard.tsx](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx)
- [Section.tsx](file://frontend/src/components/PermintaanBarang/Section.tsx)
- [formUi.tsx](file://frontend/src/components/PermintaanBarang/formUi.tsx)
- [types.ts](file://frontend/src/components/PermintaanBarang/types.ts)
- [permintaanPdf.ts](file://frontend/src/lib/permintaanPdf.ts)
- [permintaanBarang.ts](file://backend/src/model/permintaanBarang/permintaanBarang.ts)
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
This document explains the request management and approval workflow components for material requests. It focuses on:
- The PermintaanPaper component used for printable document generation.
- The BarisBarangCard component for individual item rows.
- The Section component for organized content grouping.
- The formUi utilities that standardize form styling and required-field indicators.
- The backend approval logic in permintaanBarang.ts, including multi-step approval behavior, conditional rendering signals, stock movement, and error handling.
- The PDF generation pipeline through permintaanPdf.ts.

Where applicable, this guide includes diagrams, validation patterns, state synchronization guidance, and examples of how approval status affects UI behavior and document output.

## Project Structure
The request management feature spans frontend React components and a backend model:
- Frontend components live under `frontend/src/components/PermintaanBarang`.
- PDF generation utilities live under `frontend/src/lib`.
- Backend business logic lives under `backend/src/model/permintaanBarang`.

```mermaid
graph TB
subgraph "Frontend"
FP["PermintaanPaper.tsx"]
FB["BarisBarangCard.tsx"]
FS["Section.tsx"]
FF["formUi.tsx"]
FT["types.ts"]
FPDF["permintaanPdf.ts"]
end
subgraph "Backend"
BM["permintaanBarang.ts"]
end
FP --> FT
FB --> FT
FB --> FF
FP --> FPDF
FPDF --> BM
```

**Diagram sources**
- [PermintaanPaper.tsx:15-160](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L15-L160)
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)
- [Section.tsx:1-30](file://frontend/src/components/PermintaanBarang/Section.tsx#L1-L30)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)
- [permintaanPdf.ts:36-179](file://frontend/src/lib/permintaanPdf.ts#L36-L179)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)

**Section sources**
- [PermintaanPaper.tsx:15-160](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L15-L160)
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)
- [Section.tsx:1-30](file://frontend/src/components/PermintaanBarang/Section.tsx#L1-L30)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)
- [permintaanPdf.ts:36-179](file://frontend/src/lib/permintaanPdf.ts#L36-L179)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)

## Core Components
- PermintaanPaper: Renders a print-ready A4-style document with header, document information, item table, reason box, and signature placeholders. It formats dates using Indonesian month names and displays the request number prominently.
- BarisBarangCard: Renders an editable row for one requested item. It integrates item search, specification input, numeric quantity stepper, and unit display. It shows per-row validation errors and enforces minimum row constraints via delete gating.
- Section: Provides a consistent section container with numbered heading, title, subtitle, and children content area.
- formUi: Exports shared CSS class strings for labels and inputs, plus a required indicator element to mark mandatory fields consistently.
- types: Defines the draft structure (`PermintaanDraft`), single row shape (`Baris`), empty row template, and notice type for user feedback.

These components together support request creation/editing, item selection, and printable output.

**Section sources**
- [PermintaanPaper.tsx:15-160](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L15-L160)
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)
- [Section.tsx:1-30](file://frontend/src/components/PermintaanBarang/Section.tsx#L1-L30)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)

## Architecture Overview
The request lifecycle connects UI drafting, backend persistence, approval decisions, inventory movements, and PDF generation.

```mermaid
sequenceDiagram
participant User as "User"
participant Form as "Form UI (uses BarisBarangCard, Section, formUi)"
participant Draft as "PermintaanDraft (types.ts)"
participant API as "Backend API"
participant Model as "permintaanBarang.ts"
participant PDF as "permintaanPdf.ts"
User->>Form : Create/Edit request
Form->>Draft : Update baris, tanggal, departemen, etc.
Form->>API : Submit draft or update existing record
API->>Model : create/update/save
Model-->>API : PermintaanRecord
API-->>Form : Persisted record + items
User->>Form : Generate/print PDF
Form->>PDF : buildPermintaanPdf(record)
PDF-->>Form : Blob PDF
Form-->>User : Download/share PDF
```

**Diagram sources**
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)
- [permintaanPdf.ts:36-179](file://frontend/src/lib/permintaanPdf.ts#L36-L179)
- [permintaanBarang.ts:248-263](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L248-L263)

## Detailed Component Analysis

### PermintaanPaper
Purpose:
- Render a formal, print-ready document layout for a material request.
- Display document metadata, item details, reason text, and signature blocks.

Key behaviors:
- Formats dates into Indonesian locale style.
- Shows the request number prominently; falls back to placeholder when not provided.
- Iterates over draft.baris to render an item table with alternating row colors.
- Includes signature columns for creator, reviewer, and approver.

Integration points:
- Consumes `PermintaanDraft` from `types.ts`.
- Can be paired with `permintaanPdf.ts` to generate a matching PDF representation.

```mermaid
flowchart TD
Start(["Render PermintaanPaper"]) --> ReadDraft["Read PermintaanDraft<br/>and optional noPermintaan"]
ReadDraft --> Header["Render header and document info"]
Header --> Items["Render item table from draft.baris"]
Items --> Reason["Render reason block"]
Reason --> Signatures["Render signature columns"]
Signatures --> End(["Document ready for preview/print"])
```

**Diagram sources**
- [PermintaanPaper.tsx:15-160](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L15-L160)
- [types.ts:23-32](file://frontend/src/components/PermintaanBarang/types.ts#L23-L32)

**Section sources**
- [PermintaanPaper.tsx:15-160](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L15-L160)
- [types.ts:23-32](file://frontend/src/components/PermintaanBarang/types.ts#L23-L32)

### BarisBarangCard
Purpose:
- Provide an interactive card for each requested item.
- Support item selection, specification editing, quantity adjustment, and unit locking based on master data.

Key behaviors:
- Uses `ItemSearchSelect` to pick master items and populate code/name/division/unit.
- Disables unit editing when a master item is selected.
- Provides increment/decrement buttons and a numeric input for quantity.
- Displays per-row validation errors with an alert banner.
- Gating for deletion ensures at least one row remains.

State synchronization:
- Props include callbacks for picking an item, updating name, changing fields, stepping quantity, and deleting the row.
- Parent form owns the state array of `Baris`; this component emits events to keep it synchronized.

```mermaid
classDiagram
class BarisBarangCard {
+Props b
+Props index
+Props canDelete
+Props masterItems
+Props error
+onPick(id)
+onNama(text)
+onField(field, value)
+onStep(delta)
+onHapus()
}
class ItemSearchSelect {
+items
+value
+nama
+onPick
+onNama
}
BarisBarangCard --> ItemSearchSelect : "uses"
```

**Diagram sources**
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)

**Section sources**
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [types.ts:1-19](file://frontend/src/components/PermintaanBarang/types.ts#L1-L19)

### Section
Purpose:
- Provide a reusable section wrapper with a large number badge, title, subtitle, and content area.

Usage:
- Useful for grouping related form sections such as “Request Information”, “Items”, and “Notes”.

**Section sources**
- [Section.tsx:1-30](file://frontend/src/components/PermintaanBarang/Section.tsx#L1-L30)

### formUi
Purpose:
- Centralize label and input styles and provide a required asterisk indicator.

Patterns:
- Use `labelCls` for consistent label typography.
- Use `inputCls` for consistent input control styling.
- Append `req` to indicate mandatory fields visually.

**Section sources**
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)

### Approval Business Logic (permintaanBarang.ts)
Scope:
- Creation, updates, mapping to master items, listing, and approval/cancellation.
- Inventory movement integration during approval.
- Error classes for domain-specific failures.

Key responsibilities:
- Number generation: deterministic daily sequence with prefix.
- Division resolution: infers requesting and approving divisions from department and items.
- Auto-request reuse: reuses automatic requests when possible.
- Approval flow: validates actor role, checks division ownership, validates item decisions, moves stock from warehouse sources to target warehouse, and updates decision statuses.
- Cancellation: reverses approved transfers by locating corresponding inventory movements and moving stock back.

Approval states and transitions:
- BELUM_DISETUJUI → DISETUJUI when at least one item has a positive approved quantity.
- DISETUJUI → BELUM_DISETUJUI cancels previously moved stock and resets item decisions.

Conditional rendering signals:
- Backend returns updated records with approval and item-level decision status.
- Frontend should conditionally show approval actions, read-only states, and summary calculations based on these statuses.

Stock movement rules:
- Approved quantities are sourced from active warehouse locations.
- If a preferred source location is provided, only that location is used; otherwise, available stock across locations is considered.
- Transfers are idempotent using unique keys tied to the approval transaction.

Error handling:
- Domain errors include locked requests, automatic requests, invalid divisions, missing master items, invalid decisions, and invalid warehouse targets.

```mermaid
flowchart TD
Start(["setApproval(id, approval, keputusan, userId, targetWarehouseId)"]) --> LockRow["Lock PermintaanBarang row"]
LockRow --> ActorCheck{"Actor is admin/gudang?"}
ActorCheck --> |No| ThrowRole["Throw DivisiApprovalError"]
ActorCheck --> |Yes| CheckCancel{"approval == BELUM_DISETUJUI?"}
CheckCancel --> |Yes| CancelFlow["If previously DISETUJUI:<br/>reverse stock movements<br/>reset item decisions"]
CancelFlow --> UpdateCancel["Update approval to BELUM_DISETUJUI"]
CheckCancel --> |No| CheckAlreadyApproved{"existing.approval == DISETUJUI?"}
CheckAlreadyApproved --> |Yes| ReturnSame["Return current record"]
CheckAlreadyApproved --> |No| ValidateInputs["Validate divisiPemintaId, master items, decisions, target warehouse"]
ValidateInputs --> MoveStock["For each item:<br/>lock item, resolve sources,<br/>compute approved qty, move stock if > 0"]
MoveStock --> UpdateApproval["Set approval to DISETUJUI if any qty approved"]
UpdateApproval --> End(["Return PermintaanRecord"])
ThrowRole --> End
```

**Diagram sources**
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)

**Section sources**
- [permintaanBarang.ts:113-133](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L113-L133)
- [permintaanBarang.ts:177-210](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L177-L210)
- [permintaanBarang.ts:248-263](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L248-L263)
- [permintaanBarang.ts:307-340](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L307-L340)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)
- [permintaanBarang.ts:681-722](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L681-L722)

### PDF Generation Pipeline (permintaanPdf.ts)
Purpose:
- Build an A4 vector PDF from a persisted request record.
- Provide WhatsApp-friendly text summary and share/download fallbacks.

Key behaviors:
- Uses jsPDF and jspdf-autotable to draw header, document information, item table, reason box, and signature lines.
- Adds page footers referencing the request number.
- Exposes helpers for generating shareable text and sharing files via Web Share API with download fallback.

```mermaid
flowchart TD
Input["PermintaanBarangRecord"] --> Build["buildPermintaanPdf(rec)"]
Build --> Header["Draw header and document info"]
Header --> Table["Draw item table"]
Table --> Reason["Wrap reason text in rounded box"]
Reason --> Sign["Draw signature columns"]
Sign --> Footer["Add footer on all pages"]
Footer --> Output["Return Blob PDF"]
```

**Diagram sources**
- [permintaanPdf.ts:36-179](file://frontend/src/lib/permintaanPdf.ts#L36-L179)

**Section sources**
- [permintaanPdf.ts:36-179](file://frontend/src/lib/permintaanPdf.ts#L36-L179)
- [permintaanPdf.ts:182-227](file://frontend/src/lib/permintaanPdf.ts#L182-L227)

## Dependency Analysis
Component relationships:
- PermintaanPaper depends on `types.ts` for its data contract.
- BarisBarangCard depends on `types.ts`, `formUi.tsx`, and an item search select component.
- Section is independent and composable.
- PDF generation depends on the persisted record shape and uses jsPDF libraries.
- Backend approval logic depends on Prisma models, inventory movement helpers, and item stock services.

```mermaid
graph LR
Types["types.ts"] --> Paper["PermintaanPaper.tsx"]
Types --> Card["BarisBarangCard.tsx"]
FormUi["formUi.tsx"] --> Card
Pdf["permintaanPdf.ts"] --> Record["PermintaanBarangRecord"]
Model["permintaanBarang.ts"] --> Record
```

**Diagram sources**
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)
- [PermintaanPaper.tsx:15-160](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L15-L160)
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [permintaanPdf.ts:36-179](file://frontend/src/lib/permintaanPdf.ts#L36-L179)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)

**Section sources**
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)
- [PermintaanPaper.tsx:15-160](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L15-L160)
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [permintaanPdf.ts:36-179](file://frontend/src/lib/permintaanPdf.ts#L36-L179)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)

## Performance Considerations
- Rendering many item rows: Keep BarisBarangCard lightweight; avoid heavy computations inside render. Defer expensive operations to parent form handlers.
- PDF generation: Large item lists increase PDF size and processing time. Consider pagination or summarization if requests become very long.
- Approval transactions: setApproval performs multiple DB reads/writes and inventory movements. Batch operations where possible and ensure indexes exist on frequently filtered fields like approval, tanggal, and divisi identifiers.
- Item search: Debounce search queries and limit result sets to reduce network overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Cannot edit or delete an approved request:
  - The backend locks records once approved. Resolve by canceling approval first or creating a new request.
- Automatic production-generated requests cannot be edited:
  - These are system-generated; use cancellation or downstream workflows instead of direct edits.
- Approval fails due to missing master item mapping:
  - Map free-text rows to master items before approving.
- Invalid approval decision values:
  - Ensure jumlahDisetujui is a non-negative integer and does not exceed available stock.
- Missing target warehouse:
  - Select an active warehouse location before approving.
- Division mismatch:
  - Approver must belong to the correct division or be admin/gudang.

Relevant error classes and flows:
- PermintaanTerkunciError: Attempting to modify an approved request.
- PermintaanOtomatisError: Editing automatic requests.
- DivisiApprovalError: Unauthorized role/division for approval.
- ItemDivisiError: Item belongs to a different division than expected.
- DivisiPemintaError: Requesting division not found during approval.
- ItemTanpaMasterError: Approving without mapping to master items.
- KeputusanItemError: Invalid decision or warehouse configuration.

**Section sources**
- [permintaanBarang.ts:49-111](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L49-L111)
- [permintaanBarang.ts:307-340](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L307-L340)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)
- [permintaanBarang.ts:681-722](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L681-L722)

## Conclusion
The request management feature combines clear, reusable UI components with robust backend approval logic:
- PermintaanPaper and permintaanPdf.ts provide consistent, professional document outputs.
- BarisBarangCard and formUi.tsx deliver a cohesive form experience with standardized styling and validation cues.
- Section organizes complex forms into readable groups.
- The backend approval workflow enforces authorization, validates decisions, manages inventory movements, and supports cancellation.

To extend the system:
- Add multi-step approval stages by introducing intermediate statuses and transition guards in the backend.
- Surface approval status and item-level decisions in the UI to conditionally render controls and summaries.
- Enhance PDF templates to include approval signatures and timestamps.

[No sources needed since this section summarizes without analyzing specific files]