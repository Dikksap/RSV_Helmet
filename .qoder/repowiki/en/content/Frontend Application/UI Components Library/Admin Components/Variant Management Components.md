# Variant Management Components

<cite>
**Referenced Files in This Document**
- [Modal.tsx](file://frontend/src/components/admin/VariantProduk/Modal.tsx)
- [ProductModal.tsx](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx)
- [ProductTable.tsx](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx)
- [SelectField.tsx](file://frontend/src/components/admin/VariantProduk/SelectField.tsx)
- [VariantFilters.tsx](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx)
- [VariantHeader.tsx](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx)
- [VariantImportModal.tsx](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx)
- [VariantModal.tsx](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx)
- [VariantTable.tsx](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx)
- [VariantTabs.tsx](file://frontend/src/components/admin/VariantProduk/VariantTabs.tsx)
- [constants.ts](file://frontend/src/components/admin/VariantProduk/constants.ts)
- [types.ts](file://frontend/src/components/admin/VariantProduk/types.ts)
- [utils.ts](file://frontend/src/components/admin/VariantProduk/utils.ts)
- [IMPORT_VARIANT_GUIDE.md](file://frontend/IMPORT_VARIANT_GUIDE.md)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20260825000000_baseline/migration.sql](file://backend/prisma/migrations/20260825000000_baseline/migration.sql)
- [20260826000000_add_view_variant_produk/migration.sql](file://backend/prisma/migrations/20260826000000_add_view_variant_produk/migration.sql)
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
This document explains the product and variant management components used to manage products, attributes (style, color, size), and their combinations as variants. It covers UI components for listing, filtering, creating, editing, and bulk importing variants, along with shared types, constants, and utilities. It also documents the backend data model that enforces relationships and uniqueness constraints between products and variants.

The system models:
- Products as top-level items with a name and prefix used to generate variant codes.
- Attributes as master data: Style, Color, Size.
- Variants as unique combinations of Product + Style + Color + Size, optionally dated.

## Project Structure
The variant management feature is implemented under the frontend admin area. The key files are organized by responsibility:
- Shared configuration and types: constants.ts, types.ts, utils.ts
- Modal shell and product operations: Modal.tsx, ProductModal.tsx, ProductTable.tsx
- Attribute selection helpers: SelectField.tsx
- Filtering and page controls: VariantFilters.tsx, VariantHeader.tsx, VariantTabs.tsx
- Variant lifecycle: VariantModal.tsx, VariantTable.tsx
- Bulk import: VariantImportModal.tsx

```mermaid
graph TB
subgraph "Shared"
C["constants.ts"]
T["types.ts"]
U["utils.ts"]
end
subgraph "Modals"
M["Modal.tsx"]
PM["ProductModal.tsx"]
VM["VariantModal.tsx"]
VIM["VariantImportModal.tsx"]
end
subgraph "Tables"
PT["ProductTable.tsx"]
VT["VariantTable.tsx"]
end
subgraph "Controls"
SF["SelectField.tsx"]
VF["VariantFilters.tsx"]
VH["VariantHeader.tsx"]
VTB["VariantTabs.tsx"]
end
C --> PM
C --> VM
C --> VF
T --> PM
T --> VM
U --> VT
M --> PM
M --> VM
M --> VIM
SF --> VM
VF --> VT
VH --> VTB
VH --> VIM
VH --> PM
VH --> VM
PT --> PM
VT --> VM
```

**Diagram sources**
- [constants.ts:1-33](file://frontend/src/components/admin/VariantProduk/constants.ts#L1-L33)
- [types.ts:1-28](file://frontend/src/components/admin/VariantProduk/types.ts#L1-L28)
- [utils.ts:1-15](file://frontend/src/components/admin/VariantProduk/utils.ts#L1-L15)
- [Modal.tsx:1-31](file://frontend/src/components/admin/VariantProduk/Modal.tsx#L1-L31)
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)
- [VariantImportModal.tsx:1-425](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L1-L425)
- [ProductTable.tsx:1-61](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L1-L61)
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)
- [SelectField.tsx:1-59](file://frontend/src/components/admin/VariantProduk/SelectField.tsx#L1-L59)
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)
- [VariantHeader.tsx:1-52](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx#L1-L52)
- [VariantTabs.tsx:1-39](file://frontend/src/components/admin/VariantProduk/VariantTabs.tsx#L1-L39)

**Section sources**
- [Modal.tsx:1-31](file://frontend/src/components/admin/VariantProduk/Modal.tsx#L1-L31)
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [ProductTable.tsx:1-61](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L1-L61)
- [SelectField.tsx:1-59](file://frontend/src/components/admin/VariantProduk/SelectField.tsx#L1-L59)
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)
- [VariantHeader.tsx:1-52](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx#L1-L52)
- [VariantImportModal.tsx:1-425](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L1-L425)
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)
- [VariantTabs.tsx:1-39](file://frontend/src/components/admin/VariantProduk/VariantTabs.tsx#L1-L39)
- [constants.ts:1-33](file://frontend/src/components/admin/VariantProduk/constants.ts#L1-L33)
- [types.ts:1-28](file://frontend/src/components/admin/VariantProduk/types.ts#L1-L28)
- [utils.ts:1-15](file://frontend/src/components/admin/VariantProduk/utils.ts#L1-L15)

## Core Components
- Modal: A reusable modal container with title, close behavior, and optional size control.
- ProductModal: Creates or edits a product’s name and prefix; prefix is locked on edit.
- ProductTable: Lists products with counts of variants and actions to edit/delete.
- SelectField: Reusable select inputs for relation-based attributes (Style, Color) and Size.
- VariantFilters: Search and filter rows by product, style, color, and size with reset and count display.
- VariantHeader: Page header with Import, Produk, and Variant action buttons.
- VariantImportModal: CSV/XLSX import with validation, preview, progress, and sequential server calls.
- VariantModal: Create or edit a variant; edit mode only allows date updates.
- VariantTable: Displays flattened variants with product name, attributes, date, and actions.
- VariantTabs: Switches between Variant and Produk views with counts.
- constants.ts: Shared styles, labels, and empty modal states.
- types.ts: Shared TypeScript interfaces for modal state and row shape.
- utils.ts: Utilities to flatten products into variant rows and deduplicate items.

**Section sources**
- [Modal.tsx:1-31](file://frontend/src/components/admin/VariantProduk/Modal.tsx#L1-L31)
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [ProductTable.tsx:1-61](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L1-L61)
- [SelectField.tsx:1-59](file://frontend/src/components/admin/VariantProduk/SelectField.tsx#L1-L59)
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)
- [VariantHeader.tsx:1-52](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx#L1-L52)
- [VariantImportModal.tsx:1-425](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L1-L425)
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)
- [VariantTabs.tsx:1-39](file://frontend/src/components/admin/VariantProduk/VariantTabs.tsx#L1-L39)
- [constants.ts:1-33](file://frontend/src/components/admin/VariantProduk/constants.ts#L1-L33)
- [types.ts:1-28](file://frontend/src/components/admin/VariantProduk/types.ts#L1-L28)
- [utils.ts:1-15](file://frontend/src/components/admin/VariantProduk/utils.ts#L1-L15)

## Architecture Overview
The component layer composes modals, tables, filters, and tabs around shared types and constants. Data flows from parent pages through props into these presentational components. Backend constraints ensure product-variant relationships and uniqueness.

```mermaid
graph TB
subgraph "Frontend Components"
VH["VariantHeader.tsx"]
VTB["VariantTabs.tsx"]
VF["VariantFilters.tsx"]
PT["ProductTable.tsx"]
VT["VariantTable.tsx"]
PM["ProductModal.tsx"]
VM["VariantModal.tsx"]
VIM["VariantImportModal.tsx"]
M["Modal.tsx"]
SF["SelectField.tsx"]
CT["constants.ts"]
TP["types.ts"]
UT["utils.ts"]
end
subgraph "Backend Models"
P["Product"]
S["Style"]
CO["Color"]
SZ["Size"]
PV["ProductVariant"]
end
VH --> PM
VH --> VM
VH --> VIM
VTB --> PT
VTB --> VT
VF --> VT
PM --> M
VM --> M
VM --> SF
VIM --> M
PT --> CT
VT --> CT
VT --> TP
VT --> UT
P --> PV
S --> PV
CO --> PV
SZ --> PV
```

**Diagram sources**
- [VariantHeader.tsx:1-52](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx#L1-L52)
- [VariantTabs.tsx:1-39](file://frontend/src/components/admin/VariantProduk/VariantTabs.tsx#L1-L39)
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)
- [ProductTable.tsx:1-61](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L1-L61)
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)
- [VariantImportModal.tsx:1-425](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L1-L425)
- [Modal.tsx:1-31](file://frontend/src/components/admin/VariantProduk/Modal.tsx#L1-L31)
- [SelectField.tsx:1-59](file://frontend/src/components/admin/VariantProduk/SelectField.tsx#L1-L59)
- [constants.ts:1-33](file://frontend/src/components/admin/VariantProduk/constants.ts#L1-L33)
- [types.ts:1-28](file://frontend/src/components/admin/VariantProduk/types.ts#L1-L28)
- [utils.ts:1-15](file://frontend/src/components/admin/VariantProduk/utils.ts#L1-L15)
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-397](file://backend/prisma/schema.prisma#L389-L397)
- [schema.prisma:399-411](file://backend/prisma/schema.prisma#L399-L411)

## Detailed Component Analysis

### Modal
A generic modal wrapper providing overlay, title, close button, and responsive sizing. Used by ProductModal, VariantModal, and VariantImportModal.

```mermaid
classDiagram
class Modal {
+title : string
+onClose() void
+children ReactNode
+size "md"|"lg"
}
```

**Diagram sources**
- [Modal.tsx:1-31](file://frontend/src/components/admin/VariantProduk/Modal.tsx#L1-L31)

**Section sources**
- [Modal.tsx:1-31](file://frontend/src/components/admin/VariantProduk/Modal.tsx#L1-L31)

### ProductModal and ProductTable
ProductModal handles creating and editing products. On edit, the prefix field is disabled and only the name can be updated via PUT. ProductTable lists products sorted by name, shows variant counts, and provides edit/delete actions.

```mermaid
flowchart TD
Start(["Open ProductModal"]) --> EditCheck{"Editing existing product?"}
EditCheck --> |Yes| LockPrefix["Disable prefix field<br/>Only name editable"]
EditCheck --> |No| AllowPrefix["Allow setting prefix"]
LockPrefix --> Submit["Submit update"]
AllowPrefix --> Submit
Submit --> End(["Close and reload"])
```

**Diagram sources**
- [ProductModal.tsx:12-35](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L12-L35)

**Section sources**
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [ProductTable.tsx:1-61](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L1-L61)

### SelectField
Provides two specialized selects:
- SelectRelationField: For Style and Color relations.
- SelectSizeField: For Size with ordered options.

Both use shared input and label classes for consistent styling.

```mermaid
classDiagram
class SelectRelationField {
+label : string
+value : string
+options : ProductRelation[]
+onChange(value) void
+disabled? boolean
}
class SelectSizeField {
+label : string
+value : string
+options : ProductSize[]
+onChange(value) void
+disabled? boolean
}
```

**Diagram sources**
- [SelectField.tsx:4-30](file://frontend/src/components/admin/VariantProduk/SelectField.tsx#L4-L30)
- [SelectField.tsx:32-58](file://frontend/src/components/admin/VariantProduk/SelectField.tsx#L32-L58)

**Section sources**
- [SelectField.tsx:1-59](file://frontend/src/components/admin/VariantProduk/SelectField.tsx#L1-L59)

### VariantFilters
Implements search and multi-select filters for product, style, color, and size. Changing higher-level filters cascades resets to dependent filters. Shows filtered count vs total.

```mermaid
flowchart TD
FStart["User changes filter"] --> ProductChange{"Changed Product?"}
ProductChange --> |Yes| ResetDependent["Reset Style, Color, Size"]
ProductChange --> |No| StyleChange{"Changed Style?"}
StyleChange --> |Yes| ResetColorSize["Reset Color, Size"]
StyleChange --> |No| ColorChange{"Changed Color?"}
ColorChange --> |Yes| ResetSize["Reset Size"]
ColorChange --> |No| SizeChange["Changed Size?"]
ResetDependent --> UpdateUI["Update filtered rows"]
ResetColorSize --> UpdateUI
ResetSize --> UpdateUI
SizeChange --> UpdateUI
```

**Diagram sources**
- [VariantFilters.tsx:57-125](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L57-L125)

**Section sources**
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)

### VariantHeader
Page header exposing three primary actions:
- Import: Opens VariantImportModal.
- Produk: Opens ProductModal to create/edit products.
- Variant: Opens VariantModal to create/edit variants.

**Section sources**
- [VariantHeader.tsx:1-52](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx#L1-L52)

### VariantImportModal
Handles CSV/XLSX parsing, header normalization, required column checks, master data lookup, duplicate detection within file, date normalization, preview, and sequential import.

```mermaid
sequenceDiagram
participant User as "User"
participant VIM as "VariantImportModal"
participant API as "createProductVariant"
participant Server as "Server"
User->>VIM : Upload CSV/XLSX
VIM->>VIM : parseCSV / normalize headers
VIM->>VIM : buildRows (validate, lookup, detect duplicates)
VIM-->>User : Preview valid/invalid rows
User->>VIM : Click Import
loop For each valid row
VIM->>API : POST variant payload
API->>Server : HTTP request
Server-->>API : Success or error
API-->>VIM : Result
VIM->>VIM : Update progress
end
VIM-->>User : Summary (ok/fail)
```

**Diagram sources**
- [VariantImportModal.tsx:44-93](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L44-L93)
- [VariantImportModal.tsx:137-217](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L137-L217)
- [VariantImportModal.tsx:275-294](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L275-L294)

Key behaviors:
- Header alias mapping supports multiple names for required columns.
- Required fields: produk, style, warna, ukuran; tanggal is optional.
- Master data lookup uses exact match against stored names.
- Duplicate combination detection within file prevents repeated entries.
- Sequential import ensures stable code generation on the server side.

**Section sources**
- [VariantImportModal.tsx:1-425](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L1-L425)
- [IMPORT_VARIANT_GUIDE.md:1-115](file://frontend/IMPORT_VARIANT_GUIDE.md#L1-L115)

### VariantModal
Create or edit variant forms. In edit mode, only the date field is editable; other fields are locked. Uses SelectField for attribute selection.

```mermaid
flowchart TD
Open(["Open VariantModal"]) --> Mode{"Edit or Create?"}
Mode --> |Create| Fields["Select Product, Style, Color, Size<br/>Optional Date"]
Mode --> |Edit| Locked["Lock Product, Style, Color, Size<br/>Editable: Date only"]
Fields --> Submit["Submit create"]
Locked --> SubmitDate["Submit PATCH date"]
Submit --> Close(["Close and refresh"])
SubmitDate --> Close
```

**Diagram sources**
- [VariantModal.tsx:18-63](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L18-L63)

**Section sources**
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)

### VariantTable
Displays flattened variant rows with product name, attributes, formatted date, and actions. Empty state differentiates between no filters applied and no matching results.

```mermaid
classDiagram
class VariantRow {
+variant : ProductVariant
+productName : string
}
class VariantTable {
+rows : VariantRow[]
+hasActiveFilters : boolean
+onEdit(variant) void
+onDelete(variant) void
}
```

**Diagram sources**
- [types.ts:3-6](file://frontend/src/components/admin/VariantProduk/types.ts#L3-L6)
- [VariantTable.tsx:5-10](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L5-L10)

**Section sources**
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)

### VariantTabs
Switches between Variant and Produk views and displays counts for the active tab.

**Section sources**
- [VariantTabs.tsx:1-39](file://frontend/src/components/admin/VariantProduk/VariantTabs.tsx#L1-L39)

### Shared Types, Constants, and Utilities
- types.ts defines VariantRow, Tab, and modal state shapes for Product and Variant modals.
- constants.ts provides shared CSS class strings and empty modal state templates.
- utils.ts flattens nested product data into a list of variant rows sorted by size order and provides a generic uniqueBy helper.

```mermaid
classDiagram
class ProductModalState {
+open : boolean
+editing : Product|null
+nama : string
+prefix : string
+loading : boolean
}
class VariantModalState {
+open : boolean
+editing : ProductVariant|null
+productId : string
+styleId : string
+colorId : string
+sizeId : string
+tanggal : string
+loading : boolean
}
class VariantRow {
+variant : ProductVariant
+productName : string
}
```

**Diagram sources**
- [types.ts:10-27](file://frontend/src/components/admin/VariantProduk/types.ts#L10-L27)
- [types.ts:3-6](file://frontend/src/components/admin/VariantProduk/types.ts#L3-L6)

**Section sources**
- [types.ts:1-28](file://frontend/src/components/admin/VariantProduk/types.ts#L1-L28)
- [constants.ts:1-33](file://frontend/src/components/admin/VariantProduk/constants.ts#L1-L33)
- [utils.ts:1-15](file://frontend/src/components/admin/VariantProduk/utils.ts#L1-L15)

## Dependency Analysis
Component dependencies:
- ProductModal depends on Modal, constants, and types.
- VariantModal depends on Modal, SelectField, constants, and types.
- VariantImportModal depends on Modal and API functions for creating variants.
- VariantTable depends on types and formatting logic.
- VariantFilters depends on constants and shared input styles.
- ProductTable and VariantTable render data provided by parent pages.

Data model relationships enforced by backend:
- Product has many ProductVariants.
- Style, Color, Size have many ProductVariants.
- ProductVariant has unique constraint on productId, styleId, colorId, sizeId.
- Indexes exist for efficient queries on foreign keys.

```mermaid
erDiagram
PRODUCT ||--o{ PRODUCTVARIANT : "has many"
STYLE ||--o{ PRODUCTVARIANT : "has many"
COLOR ||--o{ PRODUCTVARIANT : "has many"
SIZE ||--o{ PRODUCTVARIANT : "has many"
PRODUCTVARIANT {
int id PK
string kodeVariant UK
int productId FK
int styleId FK
int colorId FK
int sizeId FK
datetime tanggal
}
```

**Diagram sources**
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-397](file://backend/prisma/schema.prisma#L389-L397)
- [schema.prisma:399-411](file://backend/prisma/schema.prisma#L399-L411)
- [20260825000000_baseline/migration.sql:76-94](file://backend/prisma/migrations/20260825000000_baseline/migration.sql#L76-L94)

**Section sources**
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-397](file://backend/prisma/schema.prisma#L389-L397)
- [schema.prisma:399-411](file://backend/prisma/schema.prisma#L399-L411)
- [20260825000000_baseline/migration.sql:76-94](file://backend/prisma/migrations/20260825000000_baseline/migration.sql#L76-L94)

## Performance Considerations
- Large variant sets:
  - Use VariantFilters to reduce displayed rows before rendering.
  - Flatten and sort variants client-side using utils.flattenVariants; consider pagination if datasets grow large.
  - Avoid unnecessary re-renders by memoizing computed lists where possible.
- Bulk imports:
  - Imports run sequentially to prevent race conditions during variant code generation.
  - Preview limited to first 100 rows to keep UI responsive.
  - For very large files, expect longer processing time; keep the modal open until completion.
- Database constraints:
  - Unique index on productId, styleId, colorId, sizeId prevents duplicate combinations; handle 409 errors gracefully.
  - Indexed foreign keys improve query performance for joins and filters.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing required headers in CSV: Ensure headers include produk, style, warna, ukuran; aliases supported.
- Master data not found: Verify Style, Color, Size names exactly match master data entries.
- Duplicate combinations in file: Remove repeated rows with same product+style+color+size.
- Invalid date format: Use YYYY-MM-DD or DD/MM/YYYY; blank dates default to server now.
- XLSX dependency missing: Install xlsx or export as CSV.
- 409 conflict on import: Combination already exists in database; adjust CSV or skip duplicates.

Operational tips:
- Download template CSV from VariantImportModal to validate expected format.
- Check preview table for OK vs invalid statuses and reasons.
- After successful import, the page reloads to reflect new variants.

**Section sources**
- [VariantImportModal.tsx:137-217](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L137-L217)
- [VariantImportModal.tsx:275-294](file://frontend/src/components/admin/VariantProduk/VariantImportModal.tsx#L275-L294)
- [IMPORT_VARIANT_GUIDE.md:58-100](file://frontend/IMPORT_VARIANT_GUIDE.md#L58-L100)

## Conclusion
The variant management components provide a cohesive interface for managing products and their attribute-driven variants. They enforce data integrity through shared types, consistent UI patterns, and strict backend constraints. Bulk import capabilities streamline mass creation while maintaining reliability through validation and sequential processing. Proper use of filters, modals, and tables ensures scalability and usability even with large variant sets.

[No sources needed since this section summarizes without analyzing specific files]