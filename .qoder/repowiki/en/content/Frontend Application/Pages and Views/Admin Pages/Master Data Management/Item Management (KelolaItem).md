# Item Management (KelolaItem)

<cite>
**Referenced Files in This Document**   
- [KelolaItem.tsx](file://frontend/src/pages/admin/KelolaItem.tsx)
- [ItemImportModal.tsx](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx)
- [item.ts](file://frontend/src/api/item.ts)
- [item.ts](file://backend/src/controller/item/item.ts)
- [item.ts](file://backend/src/model/item/item.ts)
- [imageStorage.ts](file://backend/src/lib/imageStorage.ts)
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
The Item Management page, named KelolaItem, is the central administrative interface for managing master items and materials. It supports creating, editing, deleting, filtering, bulk updating, exporting, and importing items. The page integrates with backend APIs to persist item data, manage item images, and display inventory-related metrics such as stock balance and movement summaries.

Key capabilities include:
- A compact list view with search, division filter, type filter, active-only toggle, and date-range-based movement summary.
- An inline modal for adding or editing an item, including image upload and removal.
- Bulk operations for changing item type and assigning/unassigning a division.
- CSV export of filtered or full item lists.
- A dedicated ItemImportModal component for bulk import from CSV or XLSX files.

## Project Structure
The feature spans frontend pages, reusable components, API clients, backend controllers, models, and storage utilities.

```mermaid
graph TB
subgraph "Frontend"
Page["KelolaItem.tsx"]
ImportModal["ItemImportModal.tsx"]
ApiClient["api/item.ts"]
end
subgraph "Backend"
Controller["controller/item/item.ts"]
Model["model/item/item.ts"]
Storage["lib/imageStorage.ts"]
end
Page --> ApiClient
ImportModal --> ApiClient
ApiClient --> Controller
Controller --> Model
Controller --> Storage
```

**Diagram sources**
- [KelolaItem.tsx:1-15](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L15)
- [ItemImportModal.tsx:1-10](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L1-L10)
- [item.ts:1-106](file://frontend/src/api/item.ts#L1-L106)
- [item.ts:1-325](file://backend/src/controller/item/item.ts#L1-L325)
- [item.ts:1-100](file://backend/src/model/item/item.ts#L1-L100)
- [imageStorage.ts](file://backend/src/lib/imageStorage.ts)

**Section sources**
- [KelolaItem.tsx:1-679](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L679)
- [ItemImportModal.tsx:1-341](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L1-L341)
- [item.ts:1-106](file://frontend/src/api/item.ts#L1-L106)
- [item.ts:1-325](file://backend/src/controller/item/item.ts#L1-L325)
- [item.ts:1-100](file://backend/src/model/item/item.ts#L1-L100)

## Core Components
- KelolaItem page: orchestrates item listing, filtering, selection, CRUD actions, image handling, bulk updates, export, and import modal integration.
- ItemImportModal: parses CSV/XLSX, validates rows, maps headers, resolves divisions, previews parsed data, and imports valid rows one by one.
- Frontend API client: typed functions for listing, getting, creating, updating, deleting, bulk updating, and image operations.
- Backend controller: request parsing, validation, error mapping, image endpoints, and bulk update endpoint.
- Backend model: Prisma-based queries for listing, detail, create, update, delete, bulk update, and image path management.

**Section sources**
- [KelolaItem.tsx:46-679](file://frontend/src/pages/admin/KelolaItem.tsx#L46-L679)
- [ItemImportModal.tsx:74-341](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L74-L341)
- [item.ts:31-106](file://frontend/src/api/item.ts#L31-L106)
- [item.ts:50-75](file://backend/src/controller/item/item.ts#L50-L75)
- [item.ts:12-99](file://backend/src/model/item/item.ts#L12-L99)

## Architecture Overview
The Item Management flow combines UI state, local filtering, and remote data synchronization.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "KelolaItem.tsx"
participant Client as "api/item.ts"
participant Ctrl as "controller/item/item.ts"
participant Mdl as "model/item/item.ts"
User->>Page : Open KelolaItem
Page->>Client : getItems()
Client->>Ctrl : GET /api/items
Ctrl->>Mdl : listItems(filter)
Mdl-->>Ctrl : items[]
Ctrl-->>Client : items[]
Client-->>Page : items[]
Page->>Page : filter + sort locally
User->>Page : Submit add/edit
Page->>Client : createItem/updateItem()
Client->>Ctrl : POST/PUT /api/items
Ctrl->>Mdl : createItem/updateItem()
Mdl-->>Ctrl : item
Ctrl-->>Client : item
Client-->>Page : item
Page->>Page : refresh list
```

**Diagram sources**
- [KelolaItem.tsx:102-119](file://frontend/src/pages/admin/KelolaItem.tsx#L102-L119)
- [item.ts:53-66](file://frontend/src/api/item.ts#L53-L66)
- [item.ts:78-131](file://backend/src/controller/item/item.ts#L78-L131)
- [item.ts:12-59](file://backend/src/model/item/item.ts#L12-L59)

## Detailed Component Analysis

### KelolaItem Page
Responsibilities:
- Load items and divisions, maintain local filters, and compute movement summaries.
- Provide add/edit modal with fields: kode, nama, divisiId, unit, jenis, isActive.
- Handle image upload and deletion for existing items.
- Support bulk selection and bulk update of jenis and divisiId.
- Export current view to CSV.
- Open ItemImportModal for bulk import.

Form fields and validation:
- Kode: required; trimmed and uppercased before submission.
- Nama: required; trimmed.
- Divisi: optional; mapped to division ID or null.
- Unit: optional; defaults to pcs if empty.
- Jenis: optional; trimmed; length validated on bulk update.
- IsActive: boolean toggle.

Validation rules:
- Client-side: required fields checked before submit; bulk jenis limited to 50 characters; image format and size constraints enforced.
- Server-side: strict parsing for kode, nama, divisiId, unit, jenis, isActive; duplicate code returns conflict; invalid division returns not found.

Data binding:
- Modal state holds all form values and busy flag.
- Division options are loaded once and reused across filters and modals.
- Image URL is derived from backend-provided imagePath via getItemImageUrl.

Error handling and user feedback:
- Notices and errors displayed inline.
- Alerts used for immediate validation failures and server errors.
- Confirmation dialogs for destructive actions.

Complex configurations:
- Date range filters trigger parallel calls for saldo and ringkasan, then merge results into row-level display.
- Bulk update composes changes based on checkboxes and inputs, then confirms before applying.

Image upload handling:
- Accepts JPEG, PNG, WebP up to 5 MB.
- Uploads via FormData to /items/:id/image.
- Refreshes item and list after successful upload.
- Removes image via DELETE /items/:id/image.

Integration points:
- getItems, getItem, createItem, updateItem, deleteItem, bulkUpdateItems, uploadItemImage, deleteItemImage.
- getDivisi for division dropdowns.
- Stock APIs for saldo and ringkasan.

```mermaid
flowchart TD
Start(["Open Add/Edit Modal"]) --> Validate["Validate kode & nama"]
Validate --> |Invalid| Alert["Show alert"]
Validate --> |Valid| BuildPayload["Build payload<br/>kode, nama, divisiId, unit, jenis, isActive"]
BuildPayload --> IsEdit{"Is edit?"}
IsEdit --> |Yes| UpdateAPI["updateItem(id, payload)"]
IsEdit --> |No| CreateAPI["createItem(payload)"]
UpdateAPI --> Success["Flash success message"]
CreateAPI --> Success
Success --> CloseModal["Close modal"]
CloseModal --> Refresh["Reload items"]
```

**Diagram sources**
- [KelolaItem.tsx:177-202](file://frontend/src/pages/admin/KelolaItem.tsx#L177-L202)
- [item.ts:65-69](file://frontend/src/api/item.ts#L65-L69)
- [item.ts:119-178](file://backend/src/controller/item/item.ts#L119-L178)

**Section sources**
- [KelolaItem.tsx:46-679](file://frontend/src/pages/admin/KelolaItem.tsx#L46-L679)
- [item.ts:53-106](file://frontend/src/api/item.ts#L53-L106)
- [item.ts:50-75](file://backend/src/controller/item/item.ts#L50-L75)

### ItemImportModal Component
Responsibilities:
- Download template CSV.
- Parse CSV text or XLSX sheet.
- Normalize headers and map columns.
- Validate each row and collect errors.
- Preview parsed rows with status.
- Import valid rows sequentially, tracking progress and per-row failures.

CSV parsing and header normalization:
- Minimal parser handles quoted fields, commas, and newlines.
- Header normalization maps common variants to canonical keys: kode, nama, divisi, unit, jenis, aktif.

Data mapping:
- Kode normalized to uppercase; length limited to 30 characters.
- Nama required.
- Divisi resolved by name or numeric ID using provided division options.
- Unit defaults to pcs when missing.
- Jenis optional, max 50 characters.
- Aktif accepts multiple synonyms; default true when absent.

Error handling:
- Parsing errors shown via alert.
- Row-level errors displayed in preview table.
- Import loop catches per-row errors and records reasons.
- Progress bar shows import percentage.

User feedback mechanisms:
- Valid/invalid counts.
- Preview table highlights invalid rows.
- Summary result shows total ok/fail and first 20 failure reasons.

```mermaid
flowchart TD
FileSelect["Select CSV/XLSX"] --> DetectType{"File type?"}
DetectType --> |CSV| ReadText["Read file text"]
DetectType --> |XLSX| ReadSheet["Load xlsx and read first sheet"]
ReadText --> ParseCSV["parseCSV(headers, rows)"]
ReadSheet --> ParseCSV
ParseCSV --> Normalize["normalizeHeader + buildRows"]
Normalize --> ValidateRow["Validate each row<br/>kode, nama, divisi, unit, jenis, aktif"]
ValidateRow --> Preview["Preview valid/invalid rows"]
Preview --> ImportClick["Click Import"]
ImportClick --> Loop["Loop valid rows"]
Loop --> CallAPI["createItem(row)"]
CallAPI --> TrackProgress["Update progress"]
TrackProgress --> Result["Show ok/fail summary"]
```

**Diagram sources**
- [ItemImportModal.tsx:25-72](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L25-L72)
- [ItemImportModal.tsx:112-149](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L112-L149)
- [ItemImportModal.tsx:152-189](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L152-L189)
- [ItemImportModal.tsx:199-225](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L199-L225)

**Section sources**
- [ItemImportModal.tsx:1-341](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L1-L341)

### Item Categorization System
- Jenis field is free-form but constrained by length and usage patterns.
- Suggested types include RAW MATERIAL, SM, HABIS PAKAI.
- Filter and datalist suggestions derive from existing items plus suggested types.
- Bulk operations allow setting or clearing jenis across selected items.

Relationship handling with other master data entities:
- Divisi relationship: items can be assigned to a division; division options are loaded and used in filters, forms, and bulk operations.
- Stock and movement relationships: saldo and ringkasan are computed from inventory movements and displayed alongside items.

**Section sources**
- [KelolaItem.tsx:43-44](file://frontend/src/pages/admin/KelolaItem.tsx#L43-L44)
- [KelolaItem.tsx:161-175](file://frontend/src/pages/admin/KelolaItem.tsx#L161-L175)
- [KelolaItem.tsx:237-276](file://frontend/src/pages/admin/KelolaItem.tsx#L237-L276)
- [KelolaItem.tsx:323-334](file://frontend/src/pages/admin/KelolaItem.tsx#L323-L334)

### Form Validation Patterns and Error Handling Strategies
- Client-side validation ensures required fields and basic constraints before network calls.
- Server-side validation enforces strict typing, length limits, and referential integrity.
- Errors are surfaced through alerts, inline notices, and confirmation dialogs.
- Conflict and not-found cases are handled explicitly by the backend and translated into user-friendly messages.

**Section sources**
- [KelolaItem.tsx:177-202](file://frontend/src/pages/admin/KelolaItem.tsx#L177-L202)
- [item.ts:50-75](file://backend/src/controller/item/item.ts#L50-L75)
- [item.ts:119-178](file://backend/src/controller/item/item.ts#L119-L178)

### Image Upload Handling
- Frontend validates file type and size before upload.
- Upload uses FormData to POST to /items/:id/image.
- Backend saves optimized image, updates item imagePath, removes old file, and returns imageUrl.
- Delete endpoint clears imagePath and removes stored file.

```mermaid
sequenceDiagram
participant UI as "KelolaItem.tsx"
participant API as "api/item.ts"
participant CTRL as "controller/item/item.ts"
participant STORE as "imageStorage.ts"
UI->>API : uploadItemImage(id, file)
API->>CTRL : POST /items/ : id/image
CTRL->>STORE : saveOptimizedImage(buffer, "items")
STORE-->>CTRL : newPath
CTRL->>CTRL : setItemImagePath(id, newPath)
CTRL->>STORE : removeStoredImage(oldPath)
CTRL-->>API : {imageUrl}
API-->>UI : success
```

**Diagram sources**
- [KelolaItem.tsx:281-321](file://frontend/src/pages/admin/KelolaItem.tsx#L281-L321)
- [item.ts:75-99](file://frontend/src/api/item.ts#L75-L99)
- [item.ts:216-252](file://backend/src/controller/item/item.ts#L216-L252)
- [imageStorage.ts](file://backend/src/lib/imageStorage.ts)

**Section sources**
- [KelolaItem.tsx:281-321](file://frontend/src/pages/admin/KelolaItem.tsx#L281-L321)
- [item.ts:75-99](file://frontend/src/api/item.ts#L75-L99)
- [item.ts:193-275](file://backend/src/controller/item/item.ts#L193-L275)

### Backend API Integration for Item Operations
Endpoints used by the frontend:
- GET /api/items: list with query filters.
- GET /api/items/:id: single item detail.
- POST /api/items: create item.
- PUT /api/items/:id: update item.
- DELETE /api/items/:id: delete item.
- POST /api/items/:id/image: upload image.
- DELETE /api/items/:id/image: delete image.
- PUT /api/items/bulk: bulk update jenis/divisiId.

Request/response contracts:
- Item objects include id, kode, nama, divisiId, unit, jenis, isActive, and imageUrl.
- Bulk update returns requested and updated counts.
- Image endpoints return messages and imageUrl where applicable.

**Section sources**
- [item.ts:53-106](file://frontend/src/api/item.ts#L53-L106)
- [item.ts:78-325](file://backend/src/controller/item/item.ts#L78-L325)

## Dependency Analysis
Component coupling and cohesion:
- KelolaItem depends on api/item.ts for all item operations and api/divisi.ts for division options.
- ItemImportModal depends on api/item.ts for createItem and on division options passed as props.
- Backend controller depends on model/item.ts for database operations and lib/imageStorage.ts for file handling.

Direct and indirect dependencies:
- Frontend API client abstracts fetch calls and authentication headers.
- Backend controller translates HTTP requests into model calls and handles error mapping.
- Model encapsulates Prisma queries and business rules like bulk update validation.

Potential circular dependencies:
- None observed between these modules; dependencies are unidirectional from UI to API to controller to model/storage.

External dependencies and integration points:
- Prisma ORM for database access.
- Image storage utility for saving, resolving, and removing images.
- Optional xlsx library for reading Excel files in ItemImportModal.

```mermaid
graph LR
Page["KelolaItem.tsx"] --> APIClient["api/item.ts"]
ImportModal["ItemImportModal.tsx"] --> APIClient
APIClient --> Controller["controller/item/item.ts"]
Controller --> Model["model/item/item.ts"]
Controller --> Storage["lib/imageStorage.ts"]
```

**Diagram sources**
- [KelolaItem.tsx:1-15](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L15)
- [ItemImportModal.tsx:1-10](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L1-L10)
- [item.ts:1-106](file://frontend/src/api/item.ts#L1-L106)
- [item.ts:1-325](file://backend/src/controller/item/item.ts#L1-L325)
- [item.ts:1-100](file://backend/src/model/item/item.ts#L1-L100)
- [imageStorage.ts](file://backend/src/lib/imageStorage.ts)

**Section sources**
- [KelolaItem.tsx:1-679](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L679)
- [ItemImportModal.tsx:1-341](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L1-L341)
- [item.ts:1-106](file://frontend/src/api/item.ts#L1-L106)
- [item.ts:1-325](file://backend/src/controller/item/item.ts#L1-L325)
- [item.ts:1-100](file://backend/src/model/item/item.ts#L1-L100)

## Performance Considerations
- Parallel loading of items and divisions reduces initial load time.
- Parallel fetching of saldo and ringkasan for selected items improves responsiveness.
- Local filtering avoids unnecessary network calls.
- Bulk update uses a single atomic database operation to minimize round trips.
- Image uploads are validated client-side to prevent large or unsupported files.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate item code: backend returns conflict; ensure unique kode or update existing item.
- Invalid division reference: backend returns not found; verify division ID or name matches available options.
- Missing required fields: both client and server enforce required fields; fill kode and nama.
- Image upload failures: check file type and size; ensure backend storage is configured correctly.
- CSV import header mismatch: ensure required headers kode and nama exist; use template CSV.
- XLSX dependency error: install xlsx or convert file to CSV.

**Section sources**
- [item.ts:119-178](file://backend/src/controller/item/item.ts#L119-L178)
- [ItemImportModal.tsx:152-189](file://frontend/src/components/admin/KelolaItem/ItemImportModal.tsx#L152-L189)

## Conclusion
The KelolaItem page provides a comprehensive interface for managing master items, integrating robust form validation, image handling, bulk operations, and import/export capabilities. The ItemImportModal component offers flexible CSV/XLSX parsing with clear validation and feedback. Backend APIs enforce strict contracts and error handling, ensuring reliable data persistence and consistent user experience.

[No sources needed since this section summarizes without analyzing specific files]