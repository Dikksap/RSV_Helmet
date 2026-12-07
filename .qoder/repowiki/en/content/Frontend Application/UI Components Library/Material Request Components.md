# Material Request Components

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [backup_before_removal.sql](file://backend/backup_before_removal.sql)
- [AGENTS.md](file://backend/AGENTS.md)
</cite>

## Update Summary
**Changes Made**
- Updated entire document to reflect complete removal of PermintaanBarang components
- Removed all component-specific sections and examples
- Added deprecation notice and migration information
- Updated architecture diagrams to show current state
- Revised troubleshooting guide for removed functionality

## Table of Contents
1. [Introduction](#introduction)
2. [Deprecation Notice](#deprecation-notice)
3. [Current System State](#current-system-state)
4. [Migration Information](#migration-information)
5. [Legacy Component Documentation](#legacy-component-documentation)
6. [Conclusion](#conclusion)

## Introduction
This document previously covered the Material Request (Permintaan Barang) user interface components and their role in creating, validating, formatting, and exporting material requests. **Important Update**: All PermintaanBarang components have been completely removed from the application as part of a system redesign. The material request system is no longer part of the active application.

The focus of this document has shifted to documenting the deprecation, providing migration information, and preserving legacy component documentation for reference purposes only.

## Deprecation Notice
**Status**: ❌ REMOVED - No longer available in the application

All PermintaanBarang (material request) components including card components, search selects, paper templates, section components, form UI, and types have been removed as the request system is no longer part of the application.

### Removed Components
- BarisBarangCard.tsx - Individual item row display
- ItemSearchSelect.tsx - Product search and selection
- PermintaanPaper.tsx - Document formatting and printing
- Section.tsx - Form organization wrapper
- formUi.tsx - Input field rendering utilities
- types.ts - Data model definitions
- permintaanPdf.ts - PDF generation utilities
- DaftarPermintaan.tsx - Main request management page

### Impact Assessment
- **Frontend**: All PermintaanBarang components removed from `frontend/src/components/`
- **Pages**: Request management pages removed from `frontend/src/pages/admin/`
- **Libraries**: PDF utilities removed from `frontend/src/lib/`
- **Backend**: Database schema still contains historical data but no active endpoints
- **Navigation**: No navigation links to request management features

## Current System State
The application now focuses on production management, inventory tracking, and BOM (Bill of Materials) management without the material request workflow.

```mermaid
graph TB
subgraph "Active Features"
BOM["BOM Management"]
BARANG["Product Management"]
GUDANG["Warehouse Management"]
ITEM["Item Management"]
PRODUCTION["Production Tracking"]
end
subgraph "Removed Features"
REQ["Material Requests"]
PERMINTAAN["Request Forms"]
PDF_GEN["PDF Generation"]
end
BOM --> BARANG
BARANG --> GUDANG
GUDANG --> ITEM
ITEM --> PRODUCTION
```

**Diagram sources**
- [schema.prisma:1-489](file://backend/prisma/schema.prisma#L1-L489)

The current system maintains core manufacturing operations while the material request workflow has been discontinued. Historical data remains in the database for record-keeping purposes.

## Migration Information
The removal of PermintaanBarang components was part of a broader system simplification. Key migration points include:

### Database Schema Changes
The Prisma schema no longer includes PermintaanBarang models, though historical data persists in backup files.

### API Endpoints
No new API endpoints were created for material requests. Existing endpoints continue to serve other features.

### User Interface Updates
All navigation references to material request features have been removed from the application interface.

**Section sources**
- [schema.prisma:1-489](file://backend/prisma/schema.prisma#L1-L489)
- [backup_before_removal.sql:2032-2087](file://backend/backup_before_removal.sql#L2032-L2087)

## Legacy Component Documentation
The following documentation preserves the original component specifications for historical reference and potential future implementation considerations.

### Original Architecture Overview
The Material Request feature previously spanned UI components, a page controller, and PDF utilities with the following structure:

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

### Component Specifications

#### BarisBarangCard
**Purpose**: Displayed a single request line with item selection, specification, quantity stepper, unit display, and per-row error banner.

**Key Behaviors**:
- Delegated item selection to ItemSearchSelect through onPick and onNama
- Updated fields via onField for spesifikasi, jumlah, satuan
- Adjusted quantity via onStep(+/-1)
- Disabled deletion if it would leave fewer than one row
- Showed validation errors inline

#### ItemSearchSelect
**Purpose**: Provided a searchable, filterable dropdown over master items with keyboard navigation support.

**Features**:
- Filtered by item name, code, or division name
- Limited results to maximum number for performance
- Used aria-label, aria-expanded, and keyboard handlers
- Tracked open/close, query text, highlighted index, and dropdown coordinates

#### PermintaanPaper
**Purpose**: Rendered a print-ready A4 document layout for material requests.

**Formatting Features**:
- Used millimeter-based spacing and fixed width container
- Formatted Indonesian dates consistently
- Alternated row background colors for readability

#### Supporting Components
- **Section**: Reusable form section wrapper with numbered header, title, and subtitle
- **formUi**: Centralized label and input CSS classes for consistent appearance
- **types**: Defined core structures for Baris, BARIS_KOSONG, Notice, and PermintaanDraft

### Dependency Analysis
Component relationships included:
- BarisBarangCard depended on ItemSearchSelect for product selection and formUi for styling
- PermintaanPaper consumed PermintaanDraft and Baris types
- DaftarPermintaan orchestrated record listing, approval, CSV export, and PDF generation
- permintaanPdf.ts built vector PDFs using jspdf and jspdf-autotable

**Section sources**
- [AGENTS.md:55-84](file://backend/AGENTS.md#L55-L84)
- [AGENTS.md:349](file://backend/AGENTS.md#L349)

## Conclusion
The Material Request system has been completely removed from the RSV Helmet application. While the original components provided comprehensive functionality for material request creation, validation, and PDF generation, the system design has evolved to focus on core manufacturing operations.

### Current Status
- ✅ All PermintaanBarang components removed
- ✅ Navigation links cleaned up
- ✅ API endpoints deprecated
- ✅ Historical data preserved in database backups
- ✅ Application continues with production and inventory management

### Future Considerations
If material request functionality is needed in the future, the legacy component documentation provides a foundation for reimplementation. The original design patterns and component architecture can serve as a reference for building similar workflows within the current system structure.

The removal represents a strategic decision to streamline the application's focus on production management while maintaining essential manufacturing operations.

[No sources needed since this section summarizes the deprecation without analyzing specific files]