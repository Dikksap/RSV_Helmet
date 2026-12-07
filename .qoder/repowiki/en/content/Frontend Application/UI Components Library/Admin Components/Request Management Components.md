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

## Update Summary
**Changes Made**
- Updated Introduction to reflect the removal of request approval system components
- Removed all component-specific sections as PermintaanBarang components have been deleted
- Updated Architecture Overview to show conceptual structure only
- Removed Detailed Component Analysis section entirely
- Updated Dependency Analysis to reflect current state
- Enhanced Troubleshooting Guide with deprecation information
- Added comprehensive notes about the dropped changes

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Architecture Overview](#architecture-overview)
4. [Dependency Analysis](#dependency-analysis)
5. [Performance Considerations](#performance-considerations)
6. [Troubleshooting Guide](#troubleshooting-guide)
7. [Conclusion](#conclusion)

## Introduction
**Updated** This document previously covered the request management and approval workflow components for material requests, including PermintaanPaper, BarisBarangCard, Section, formUi utilities, and backend approval logic. However, **all PermintaanBarang components and related UI elements have been removed** from the codebase as part of dropped changes.

The request approval system for materials and goods has been completely removed, including:
- Approval workflows and request tracking functionality
- Automated request processing features
- All PermintaanBarang frontend components (PermintaanPaper, BarisBarangCard, Section, formUi)
- Backend approval business logic in permintaanBarang.ts
- PDF generation pipeline through permintaanPdf.ts
- Related types and utilities

This document now serves as historical reference documentation for the removed components and their intended functionality.

## Project Structure
**Updated** The request management feature previously spanned frontend React components and a backend model, but all PermintaanBarang-related files have been deleted from both frontend and backend directories.

```mermaid
graph TB
subgraph "Historical Frontend Structure"
FP["PermintaanPaper.tsx<br/>(DELETED)"]
FB["BarisBarangCard.tsx<br/>(DELETED)"]
FS["Section.tsx<br/>(DELETED)"]
FF["formUi.tsx<br/>(DELETED)"]
FT["types.ts<br/>(DELETED)"]
FPDF["permintaanPdf.ts<br/>(DELETED)"]
end
subgraph "Historical Backend Structure"
BM["permintaanBarang.ts<br/>(DELETED)"]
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

## Architecture Overview
**Updated** The request lifecycle previously connected UI drafting, backend persistence, approval decisions, inventory movements, and PDF generation. This architecture has been completely removed from the codebase.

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

## Dependency Analysis
**Updated** Component relationships have been completely removed as all PermintaanBarang dependencies no longer exist in the codebase.

```mermaid
graph LR
Types["types.ts<br/>(DELETED)"] --> Paper["PermintaanPaper.tsx<br/>(DELETED)"]
Types --> Card["BarisBarangCard.tsx<br/>(DELETED)"]
FormUi["formUi.tsx<br/>(DELETED)"] --> Card
Pdf["permintaanPdf.ts<br/>(DELETED)"] --> Record["PermintaanBarangRecord"]
Model["permintaanBarang.ts<br/>(DELETED)"] --> Record
```

**Diagram sources**
- [types.ts:1-33](file://frontend/src/components/PermintaanBarang/types.ts#L1-L33)
- [PermintaanPaper.tsx:15-160](file://frontend/src/components/PermintaanBarang/PermintaanPaper.tsx#L15-L160)
- [BarisBarangCard.tsx:21-191](file://frontend/src/components/PermintaanBarang/BarisBarangCard.tsx#L21-L191)
- [formUi.tsx:1-20](file://frontend/src/components/PermintaanBarang/formUi.tsx#L1-L20)
- [permintaanPdf.ts:36-179](file://frontend/src/lib/permintaanPdf.ts#L36-L179)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)

## Performance Considerations
**Updated** Performance considerations for the removed components are documented here for historical reference:

- **Rendering many item rows**: Keep BarisBarangCard lightweight; avoid heavy computations inside render. Defer expensive operations to parent form handlers.
- **PDF generation**: Large item lists increase PDF size and processing time. Consider pagination or summarization if requests become very long.
- **Approval transactions**: setApproval performs multiple DB reads/writes and inventory movements. Batch operations where possible and ensure indexes exist on frequently filtered fields like approval, tanggal, and divisi identifiers.
- **Item search**: Debounce search queries and limit result sets to reduce network overhead.

## Troubleshooting Guide
**Updated** Common issues and resolutions for the removed PermintaanBarang components:

### Deprecation Issues
- **Components not found**: All PermintaanBarang components have been removed from the codebase. Any references to these components will result in import errors.
- **Missing imports**: Import statements for PermintaanPaper, BarisBarangCard, Section, formUi, and related types will fail as these files no longer exist.
- **Broken routes**: Backend routes for `/api/permintaan-barang` have been removed from app.ts registration.

### Historical Issues (for reference)
- **Cannot edit or delete an approved request**: The backend locked records once approved. Resolve by canceling approval first or creating a new request.
- **Automatic production-generated requests cannot be edited**: These were system-generated; use cancellation or downstream workflows instead of direct edits.
- **Approval fails due to missing master item mapping**: Map free-text rows to master items before approving.
- **Invalid approval decision values**: Ensure jumlahDisetujui is a non-negative integer and does not exceed available stock.
- **Missing target warehouse**: Select an active warehouse location before approving.
- **Division mismatch**: Approver must belong to the correct division or be admin/gudang.

### Migration Notes
- Database tables `PermintaanBarang` and `PermintaanBarangItem` still exist in migrations but are no longer used by the application
- API endpoints for permintaan-barang are no longer registered in the main application
- Frontend components that previously imported PermintaanBarang modules need to be updated to remove these dependencies

**Section sources**
- [permintaanBarang.ts:49-111](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L49-L111)
- [permintaanBarang.ts:307-340](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L307-L340)
- [permintaanBarang.ts:476-667](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L476-L667)
- [permintaanBarang.ts:681-722](file://backend/src/model/permintaanBarang/permintaanBarang.ts#L681-L722)

## Conclusion
**Updated** The request management feature that previously combined reusable UI components with robust backend approval logic has been completely removed from the codebase:

### Removed Components
- **PermintaanPaper**: Print-ready document rendering functionality
- **BarisBarangCard**: Interactive item row management
- **Section**: Reusable content grouping wrapper
- **formUi**: Shared form styling utilities
- **permintaanPdf.ts**: PDF generation pipeline
- **permintaanBarang.ts**: Backend approval business logic

### Current State
The PermintaanBarang approval system for materials and goods has been fully deprecated, including:
- All frontend React components under `frontend/src/components/PermintaanBarang`
- Backend approval logic and models
- PDF generation utilities
- Related API endpoints and database operations

### Migration Guidance
Applications that previously relied on these components should:
- Remove all imports and references to PermintaanBarang modules
- Update any UI that displayed request management features
- Handle database cleanup if needed (tables remain in migrations)
- Consider alternative solutions for document generation and approval workflows if required

This documentation serves as a historical reference for the removed functionality and its architectural patterns.