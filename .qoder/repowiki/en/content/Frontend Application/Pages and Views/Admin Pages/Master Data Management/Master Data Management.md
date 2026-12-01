# Master Data Management

<cite>
**Referenced Files in This Document**
- [DaftarBarang.tsx](file://frontend/src/pages/admin/DaftarBarang.tsx)
- [BarangImportModal.tsx](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx)
- [KelolaItem.tsx](file://frontend/src/pages/admin/KelolaItem.tsx)
- [ItemImportModal.tsx](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx)
- [ProductTable.tsx](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx)
- [VariantModal.tsx](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx)
- [barang.ts](file://frontend/src/api/barang.ts)
- [products.ts](file://frontend/src/api/products.ts)
- [item.ts](file://backend/src/controller/item/item.ts)
- [variantproduk.ts](file://backend/src/controller/variantproduk/variantproduk.ts)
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
This document explains the master data management pages in the RSV Helmet admin interface, focusing on:
- Daftar Barang (Product List): CRUD, filtering, search, bulk operations, and CSV/XLSX import.
- Kelola Item (Item Management): item creation, editing, categorization, image handling, and CSV import.
- Variant Produk (Product Variants): variant creation, attribute management, and relationships with parent products.

It also covers component architecture, form validation patterns, file upload handling for images, backend API integration, and complex workflows such as importing product data, managing product hierarchies, and handling variant relationships.

## Project Structure
The master data features are implemented across frontend pages, reusable components, API clients, and backend controllers:
- Frontend pages: `DaftarBarang.tsx`, `KelolaItem.tsx`, `VariantProduk` page (uses shared components).
- Reusable components: Import modals, tables, modals, and selection fields.
- API clients: `barang.ts`, `products.ts`.
- Backend controllers: `item.ts`, `variantproduk.ts`.

```mermaid
graph TB
subgraph "Frontend Pages"
DB["DaftarBarang.tsx"]
KI["KelolaItem.tsx"]
VP["Variant Produk Page<br/>(uses shared components)"]
end
subgraph "Shared Components"
BIM["BarangImportModal.tsx"]
IIM["ItemImportModal.tsx"]
PT["ProductTable.tsx"]
VM["VariantModal.tsx"]
end
subgraph "API Clients"
BA["barang.ts"]
PR["products.ts"]
end
subgraph "Backend Controllers"
IC["item.ts"]
VC["variantproduk.ts"]
end
DB --> BA
DB --> PR
DB --> BIM
KI --> IIM
VP --> PT
VP --> VM
VP --> PR
BA --> IC
PR --> VC
```

**Diagram sources**
- [DaftarBarang.tsx:1-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L1-L45)
- [KelolaItem.tsx:1-15](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L15)
- [BarangImportModal.tsx:1-10](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L1-L10)
- [ItemImportModal.tsx:1-10](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L1-L10)
- [ProductTable.tsx:1-10](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L1-L10)
- [VariantModal.tsx:1-6](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L6)
- [barang.ts:1-10](file://frontend/src/api/barang.ts#L1-L10)
- [products.ts:1-12](file://frontend/src/api/products.ts#L1-L12)
- [item.ts:1-18](file://backend/src/controller/item/item.ts#L1-L18)
- [variantproduk.ts:1-10](file://backend/src/controller/variantproduk/variantproduk.ts#L1-L10)

**Section sources**
- [DaftarBarang.tsx:1-45](file://frontend/src/pages/admin/DaftarBarang.tsx#L1-L45)
- [KelolaItem.tsx:1-15](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L15)
- [barang.ts:1-10](file://frontend/src/api/barang.ts#L1-L10)
- [products.ts:1-12](file://frontend/src/api/products.ts#L1-L12)
- [item.ts:1-18](file://backend/src/controller/item/item.ts#L1-L18)
- [variantproduk.ts:1-10](file://backend/src/controller/variantproduk/variantproduk.ts#L1-L10)

## Core Components
- Daftar Barang (Product List): Provides full CRUD for barang, advanced filters, search, pagination, bulk status updates, warehouse mutasi, export/import, and live updates via WebSocket.
- Kelola Item (Item Management): Provides item CRUD, category (divisi) assignment, unit/jenis attributes, active/inactive toggle, per-item stock summary, bulk edit, and CSV import.
- Variant Produk (Product Variants): Manages product hierarchy (product → style/color/size variants), supports creating/editing variants, and displays product tables.

Key responsibilities:
- Form validation: required fields, length limits, type checks, business rules (e.g., keterangan only when status changes).
- File uploads: images for items; CSV/XLSX parsing for imports.
- API integration: typed requests, error mapping, caching for products.

**Section sources**
- [DaftarBarang.tsx:134-213](file://frontend/src/pages/admin/DaftarBarang.tsx#L134-L213)
- [KelolaItem.tsx:177-202](file://frontend/src/pages/admin/KelolaItem.tsx#L177-L202)
- [VariantModal.tsx:18-65](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L18-L65)
- [barang.ts:551-630](file://frontend/src/api/barang.ts#L551-L630)
- [products.ts:109-117](file://frontend/src/api/products.ts#L109-L117)

## Architecture Overview
The master data flows from UI to backend through typed API clients and controllers:

```mermaid
sequenceDiagram
participant UI as "Admin UI"
participant Client as "API Client"
participant Server as "Backend Controller"
participant DB as "Database"
UI->>Client : Create/Edit/Delete Barang or Item
Client->>Server : HTTP request with payload
Server->>DB : Persist changes
DB-->>Server : Result row(s)
Server-->>Client : JSON response
Client-->>UI : Update state, show feedback
```

**Diagram sources**
- [barang.ts:581-605](file://frontend/src/api/barang.ts#L581-L605)
- [item.ts:119-177](file://backend/src/controller/item/item.ts#L119-L177)
- [variantproduk.ts:86-137](file://backend/src/controller/variantproduk/variantproduk.ts#L86-L137)

**Section sources**
- [barang.ts:581-605](file://frontend/src/api/barang.ts#L581-L605)
- [item.ts:119-177](file://backend/src/controller/item/item.ts#L119-L177)
- [variantproduk.ts:86-137](file://backend/src/controller/variantproduk/variantproduk.ts#L86-L137)

## Detailed Component Analysis

### Daftar Barang (Product List)
Capabilities:
- Create/Edit/Delete barang with variant selection, optional batch linkage, kodeBarang, tanggal, status, and keterangan.
- Filtering by status, variant, style, color, size, date range, warehouse, return history, and presence of box.
- Search mode vs filter mode with debounced search and separate endpoints.
- Bulk operations: bulk status update, bulk mutasi (warehouse transfer), bulk delete, selected-row export.
- Export to CSV/JSON and import via CSV/XLSX template.
- Live updates via WebSocket that refresh list and summary.

Form validation highlights:
- Required variant selection on create.
- Keterangan allowed only when status changes.
- Batch detach option to clear batchId.
- Date normalization to local ISO strings.

Bulk operations:
- Status updates use either per-item PUT or a bulk endpoint in batches of 500.
- Mutasi uses dedicated mutation endpoints for single and bulk transfers.

```mermaid
flowchart TD
Start(["Open Daftar Barang"]) --> LoadData["Load summary + paginated rows"]
LoadData --> Filters{"Search or Filter?"}
Filters --> |Search| SearchMode["Debounce search -> searchBarang(q, limit)"]
Filters --> |Filter| FilterMode["getBarangPage(params)"]
SearchMode --> RenderTable["Render table + chips"]
FilterMode --> RenderTable
RenderTable --> Actions{"User Action"}
Actions --> |Create/Edit| ValidateForm["Validate fields"]
ValidateForm --> SubmitCRUD["POST/PUT barang"]
SubmitCRUD --> Refresh["Refresh list/summary"]
Actions --> |Bulk Edit| ValidateBulk["Validate status/date/keterangan"]
ValidateBulk --> BulkStatus["bulkStatusBarang(items)"]
BulkStatus --> Refresh
Actions --> |Mutasi| OpenMutasi["Open mutasi modal"]
OpenMutasi --> SubmitMutasi["catatMutasi / catatMutasiBulk"]
SubmitMutasi --> Refresh
Actions --> |Delete| ConfirmDelete["Confirm single/bulk delete"]
ConfirmDelete --> DeleteAPI["deleteBarang(id)"]
DeleteAPI --> Refresh
Actions --> |Export| ExportAPI["exportBarang(format, params)"]
Actions --> |Import| ImportCSV["Parse CSV/XLSX -> validate -> POST per row"]
ImportCSV --> Refresh
```

**Diagram sources**
- [DaftarBarang.tsx:396-423](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L423)
- [DaftarBarang.tsx:708-756](file://frontend/src/pages/admin/DaftarBarang.tsx#L708-L756)
- [DaftarBarang.tsx:827-878](file://frontend/src/pages/admin/DaftarBarang.tsx#L827-L878)
- [DaftarBarang.tsx:880-916](file://frontend/src/pages/admin/DaftarBarang.tsx#L880-L916)
- [BarangImportModal.tsx:122-159](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L122-L159)
- [BarangImportModal.tsx:209-235](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L209-L235)

**Section sources**
- [DaftarBarang.tsx:250-323](file://frontend/src/pages/admin/DaftarBarang.tsx#L250-L323)
- [DaftarBarang.tsx:396-423](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L423)
- [DaftarBarang.tsx:708-756](file://frontend/src/pages/admin/DaftarBarang.tsx#L708-L756)
- [DaftarBarang.tsx:827-878](file://frontend/src/pages/admin/DaftarBarang.tsx#L827-L878)
- [DaftarBarang.tsx:880-916](file://frontend/src/pages/admin/DaftarBarang.tsx#L880-L916)
- [BarangImportModal.tsx:122-159](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L122-L159)
- [BarangImportModal.tsx:209-235](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L209-L235)
- [barang.ts:88-132](file://frontend/src/api/barang.ts#L88-L132)
- [barang.ts:153-183](file://frontend/src/api/barang.ts#L153-L183)
- [barang.ts:581-630](file://frontend/src/api/barang.ts#L581-L630)

### Kelola Item (Item Management)
Capabilities:
- Create/Edit/Delete items with code, name, divisi, unit, jenis, and isActive.
- Per-item image upload/remove with format and size validation.
- Period-based stock summary (Masuk/Keluar/Net) and current stock balance.
- Bulk edit for jenis and divisi across selected items.
- CSV import with header normalization and validation.

Validation patterns:
- Required fields: kode, nama.
- Length constraints: kode up to 30 chars, jenis up to 50 chars.
- Divisi must match known options or be empty.
- Image types: JPEG/PNG/WebP; max 5 MB.

```mermaid
flowchart TD
Start(["Open Kelola Item"]) --> LoadItems["Load items + divisi"]
LoadItems --> PeriodFilters["Set period (dari/sampai)"]
PeriodFilters --> RefreshStats["Refresh saldo + ringkasan"]
RefreshStats --> Table["Render table/cards"]
Table --> Actions{"User Action"}
Actions --> |Create/Edit| ValidateItem["Validate kode/nama/divisi/unit/jenis/isActive"]
ValidateItem --> SaveItem["createItem/updateItem"]
SaveItem --> LoadItems
Actions --> |Image Upload| ValidateImage["Check type & size"]
ValidateImage --> UploadImage["uploadItemImage"]
UploadImage --> LoadItems
Actions --> |Bulk Edit| ValidateBulk["Select fields: jenis/divisi"]
ValidateBulk --> BulkUpdate["bulkUpdateItems(ids, data)"]
BulkUpdate --> LoadItems
Actions --> |Import| ParseCSV["Parse CSV/XLSX -> normalize headers -> validate"]
ParseCSV --> ImportRows["createItem per row"]
ImportRows --> LoadItems
```

**Diagram sources**
- [KelolaItem.tsx:102-119](file://frontend/src/pages/admin/KelolaItem.tsx#L102-L119)
- [KelolaItem.tsx:177-202](file://frontend/src/pages/admin/KelolaItem.tsx#L177-L202)
- [KelolaItem.tsx:281-304](file://frontend/src/pages/admin/KelolaItem.tsx#L281-L304)
- [KelolaItem.tsx:237-276](file://frontend/src/pages/admin/KelolaItem.tsx#L237-L276)
- [ItemImportModal.tsx:112-150](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L112-L150)
- [ItemImportModal.tsx:199-225](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L199-L225)

**Section sources**
- [KelolaItem.tsx:102-119](file://frontend/src/pages/admin/KelolaItem.tsx#L102-L119)
- [KelolaItem.tsx:177-202](file://frontend/src/pages/admin/KelolaItem.tsx#L177-L202)
- [KelolaItem.tsx:281-304](file://frontend/src/pages/admin/KelolaItem.tsx#L281-L304)
- [KelolaItem.tsx:237-276](file://frontend/src/pages/admin/KelolaItem.tsx#L237-L276)
- [ItemImportModal.tsx:112-150](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L112-L150)
- [ItemImportModal.tsx:199-225](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L199-L225)
- [item.ts:50-75](file://backend/src/controller/item/item.ts#L50-L75)
- [item.ts:119-177](file://backend/src/controller/item/item.ts#L119-L177)
- [item.ts:216-252](file://backend/src/controller/item/item.ts#L216-L252)
- [item.ts:277-324](file://backend/src/controller/item/item.ts#L277-L324)

### Variant Produk (Product Variants)
Capabilities:
- Manage product hierarchy: Product has many Variants defined by Style, Color, Size.
- Create variants with productId, styleId, colorId, sizeId, and optional tanggal.
- Edit variants: only tanggal can be changed via PATCH.
- Display product table with variant counts and actions.

Relationship handling:
- Products are cached locally with TTL to reduce API calls.
- Creating/updating/deleting variants busts cache to keep UI consistent.

```mermaid
classDiagram
class Product {
+number id
+string nama
+string prefix
+ProductVariant[] variants
}
class ProductVariant {
+number id
+number productId
+number styleId
+number colorId
+number sizeId
+string tanggal
}
class ProductRelation {
+number id
+string nama
}
class ProductSize {
+number id
+string nama
+number urutan
}
Product "1" --> "*" ProductVariant : "has many"
ProductVariant --> ProductRelation : "style"
ProductVariant --> ProductRelation : "color"
ProductVariant --> ProductSize : "size"
```

**Diagram sources**
- [products.ts:5-36](file://frontend/src/api/products.ts#L5-L36)
- [ProductTable.tsx:1-10](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L1-L10)
- [VariantModal.tsx:18-65](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L18-L65)

**Section sources**
- [products.ts:109-117](file://frontend/src/api/products.ts#L109-L117)
- [products.ts:165-204](file://frontend/src/api/products.ts#L165-L204)
- [products.ts:230-275](file://frontend/src/api/products.ts#L230-L275)
- [ProductTable.tsx:11-59](file://frontend/src/components/admin/VariantProduk/ProductTable.tsx#L11-L59)
- [VariantModal.tsx:18-65](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L18-L65)
- [variantproduk.ts:86-137](file://backend/src/controller/variantproduk/variantproduk.ts#L86-L137)
- [variantproduk.ts:146-209](file://backend/src/controller/variantproduk/variantproduk.ts#L146-L209)

## Dependency Analysis
- Frontend pages depend on API clients for typed requests and error handling.
- Shared components encapsulate import logic and UI patterns.
- Backend controllers enforce validation, map database errors, and broadcast events for real-time updates.

```mermaid
graph LR
DB["DaftarBarang.tsx"] --> BA["barang.ts"]
KI["KelolaItem.tsx"] --> IC["item.ts"]
VP["Variant Produk"] --> PR["products.ts"]
VP --> VC["variantproduk.ts"]
BA --> IC
PR --> VC
```

**Diagram sources**
- [DaftarBarang.tsx:14-31](file://frontend/src/pages/admin/DaftarBarang.tsx#L14-L31)
- [KelolaItem.tsx:5-11](file://frontend/src/pages/admin/KelolaItem.tsx#L5-L11)
- [barang.ts:1-10](file://frontend/src/api/barang.ts#L1-L10)
- [products.ts:1-12](file://frontend/src/api/products.ts#L1-L12)
- [item.ts:1-18](file://backend/src/controller/item/item.ts#L1-L18)
- [variantproduk.ts:1-10](file://backend/src/controller/variantproduk/variantproduk.ts#L1-L10)

**Section sources**
- [DaftarBarang.tsx:14-31](file://frontend/src/pages/admin/DaftarBarang.tsx#L14-L31)
- [KelolaItem.tsx:5-11](file://frontend/src/pages/admin/KelolaItem.tsx#L5-L11)
- [barang.ts:1-10](file://frontend/src/api/barang.ts#L1-L10)
- [products.ts:1-12](file://frontend/src/api/products.ts#L1-L12)
- [item.ts:1-18](file://backend/src/controller/item/item.ts#L1-L18)
- [variantproduk.ts:1-10](file://backend/src/controller/variantproduk/variantproduk.ts#L1-L10)

## Performance Considerations
- Debounced search reduces unnecessary requests while typing.
- Separate endpoints for search vs filtered queries optimize query paths.
- Pagination and configurable page sizes improve large dataset rendering.
- LocalStorage caching for products reduces repeated network calls; cache busting ensures consistency after mutations.
- Bulk operations minimize round-trips (bulk status, bulk mutasi, bulk item updates).
- WebSocket events are throttled to avoid request storms during rapid scans.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Variant not found or invalid: ensure productId/styleId/colorId/sizeId are valid positive integers.
- Duplicate combinations: creating a variant with an existing combination returns conflict; check uniqueness constraints.
- Missing required fields: forms require specific fields (e.g., variantId for barang, kode/nama for item); validate before submission.
- Image upload failures: verify file type (JPEG/PNG/WebP) and size (≤5 MB); server validates content and may reject invalid files.
- Bulk operation partial failures: review failed IDs and error messages; retry or adjust payloads accordingly.
- Import validation errors: ensure CSV headers match expected names; fix invalid values (e.g., non-existent divisi or variant names).

**Section sources**
- [variantproduk.ts:86-137](file://backend/src/controller/variantproduk/variantproduk.ts#L86-L137)
- [variantproduk.ts:146-209](file://backend/src/controller/variantproduk/variantproduk.ts#L146-L209)
- [item.ts:50-75](file://backend/src/controller/item/item.ts#L50-L75)
- [item.ts:216-252](file://backend/src/controller/item/item.ts#L216-L252)
- [BarangImportModal.tsx:122-159](file://frontend/src/components/admin/DaftarBarang/BarangImportModal.tsx#L122-L159)
- [ItemImportModal.tsx:112-150](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L112-L150)

## Conclusion
The master data management pages provide robust capabilities for managing products, items, and variants:
- Daftar Barang offers comprehensive CRUD, filtering, search, bulk operations, and import/export.
- Kelola Item enables efficient item catalog management with categorization, image handling, and bulk edits.
- Variant Produk supports structured product hierarchies with validated attribute combinations and relationship management.

Together, these components deliver a cohesive admin experience backed by strong validation, performance optimizations, and reliable backend integrations.

[No sources needed since this section summarizes without analyzing specific files]