# Stock Items Management

<cite>
**Referenced Files in This Document**
- [KelolaItem.tsx](file://frontend/src/pages/admin/KelolaItem.tsx)
- [item.ts (API client)](file://frontend/src/api/item.ts)
- [item.ts (controller)](file://backend/src/controller/item/item.ts)
- [migration.sql (remove production inventory modules)](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql)
- [migration.sql (inventory balance and legacy raw opening)](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
</cite>

## Update Summary
**Changes Made**
- Removed all references to stock balance display features, period filtering, and complex stock calculation logic
- Simplified the StokItem functionality to basic item management only
- Updated architecture diagrams to reflect the removal of inventory movement tracking integration
- Removed sections about real-time inventory tracking, location-based stock visualization, and production system integration
- Updated dependency analysis to show simplified item management structure
- Revised troubleshooting guide to focus on basic item operations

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
This document explains the simplified Stock Items (StokItem) management interface for basic item catalog management. The functionality has been significantly streamlined from its previous state:

- **Removed**: Stock level monitoring dashboard, real-time inventory tracking, location-based stock visualization
- **Removed**: Period filtering, complex stock calculations, inventory movement tracking integration
- **Removed**: Production system integration for reserved quantities and available stock calculations
- **Retained**: Basic item CRUD operations, search and filtering, bulk operations, role-based permissions

The current implementation focuses solely on master item data management without any stock or inventory tracking capabilities.

## Project Structure
The simplified Stock Items feature now spans only frontend pages, API clients, and backend controllers for basic item management:

```mermaid
graph TB
UI["Frontend<br/>KelolaItem.tsx"] --> Client["API Client<br/>frontend/src/api/item.ts"]
Client --> Controller["Controller<br/>backend/src/controller/item/item.ts"]
Controller --> DB["Database<br/>schema.prisma"]
```

**Diagram sources**
- [KelolaItem.tsx:1-555](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L555)
- [item.ts (API client):1-106](file://frontend/src/api/item.ts#L1-L106)
- [item.ts (controller):95-128](file://backend/src/controller/item/item.ts#L95-L128)

## Core Components
The simplified Stock Items management experience is built around these core components:

| Layer | Responsibility | Key Artifacts |
|---|---|---|
| Frontend page | Master item list, filtering, bulk editing, navigation | [KelolaItem.tsx](file://frontend/src/pages/admin/KelolaItem.tsx) |
| Frontend API client | Calls item list, create, update, delete endpoints | [item.ts (API client)](file://frontend/src/api/item.ts) |
| Backend controller | Validates requests, handles item CRUD operations | [item.ts (controller)](file://backend/src/controller/item/item.ts) |
| Database schema | Defines Item table structure | [schema.prisma](file://backend/prisma/schema.prisma) |

**Section sources**
- [KelolaItem.tsx:41-78](file://frontend/src/pages/admin/KelolaItem.tsx#L41-L78)
- [item.ts (API client):53-61](file://frontend/src/api/item.ts#L53-L61)
- [item.ts (controller):95-104](file://backend/src/controller/item/item.ts#L95-L104)

## Architecture Overview
The simplified Stock Items flow focuses on basic item management without inventory tracking:

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "KelolaItem.tsx"
participant Client as "item.ts"
participant Controller as "item.ts"
participant DB as "Prisma / Database"
User->>Page : Open Master Item & Material
Page->>Client : getItems()
Client->>Controller : GET /api/items
Controller->>DB : Read Item records
DB-->>Controller : Item list
Controller-->>Client : { items }
Client-->>Page : Display item list
User->>Page : Filter/Search items
Page->>Client : getItems(params)
Client->>Controller : GET /api/items?filters
Controller-->>Client : { filtered items }
Client-->>Page : Display filtered results
```

**Diagram sources**
- [KelolaItem.tsx:62-78](file://frontend/src/pages/admin/KelolaItem.tsx#L62-L78)
- [item.ts (API client):53-61](file://frontend/src/api/item.ts#L53-L61)
- [item.ts (controller):95-104](file://backend/src/controller/item/item.ts#L95-L104)

## Detailed Component Analysis

### Item Management Dashboard
The Kelola Item page provides a simplified interface for managing item master data:
- Loads all items and divisions for filtering options.
- Displays basic item information including code, name, type, division, unit, and status.
- Supports search by code/name, division filter, type filter, and active-only toggle.

Key behaviors:
- Client-side filtering for improved performance.
- Bulk selection and mass update of type and division.
- CSV export of filtered data.
- Mobile-responsive card-style layout.

**Section sources**
- [KelolaItem.tsx:62-78](file://frontend/src/pages/admin/KelolaItem.tsx#L62-L78)
- [KelolaItem.tsx:80-89](file://frontend/src/pages/admin/KelolaItem.tsx#L80-L89)
- [KelolaItem.tsx:242-250](file://frontend/src/pages/admin/KelolaItem.tsx#L242-L250)

### Item Search and Filtering
The interface provides comprehensive search and filtering capabilities:
- Text search on item code and name fields.
- Division filter dropdown with all available divisions.
- Type filter with suggested values and custom input.
- Active/inactive status toggle.
- Real-time filtering with count display.

```mermaid
flowchart TD
Input["Search, Divisi, Jenis, Aktif"] --> Filter["Client-side filter rows"]
Filter --> Display["Render table/cards"]
Display --> Export["Export CSV"]
```

**Diagram sources**
- [KelolaItem.tsx:80-89](file://frontend/src/pages/admin/KelolaItem.tsx#L80-L89)
- [KelolaItem.tsx:286-317](file://frontend/src/pages/admin/KelolaItem.tsx#L286-L317)

**Section sources**
- [KelolaItem.tsx:80-89](file://frontend/src/pages/admin/KelolaItem.tsx#L80-L89)
- [KelolaItem.tsx:286-317](file://frontend/src/pages/admin/KelolaItem.tsx#L286-L317)

### Bulk Operations
The interface supports efficient bulk item management:
- Multi-select checkbox functionality.
- Bulk update of item type (jenis).
- Bulk assignment/removal of division.
- Confirmation dialogs for safety.
- Progress feedback during operations.

```mermaid
flowchart TD
Select["Select multiple items"] --> Options["Choose bulk actions"]
Options --> Validate["Validate inputs"]
Validate --> Confirm["Show confirmation dialog"]
Confirm --> Execute["Execute bulk update"]
Execute --> Feedback["Show success message"]
```

**Diagram sources**
- [KelolaItem.tsx:134-195](file://frontend/src/pages/admin/KelolaItem.tsx#L134-L195)
- [KelolaItem.tsx:320-350](file://frontend/src/pages/admin/KelolaItem.tsx#L320-L350)

**Section sources**
- [KelolaItem.tsx:134-195](file://frontend/src/pages/admin/KelolaItem.tsx#L134-L195)
- [KelolaItem.tsx:320-350](file://frontend/src/pages/admin/KelolaItem.tsx#L320-L350)

### Item Image Management
Enhanced item management includes image support:
- Upload JPEG, PNG, or WebP images up to 5MB.
- Preview existing images in edit modal.
- Replace or remove existing images.
- Image validation and error handling.

**Section sources**
- [KelolaItem.tsx:200-240](file://frontend/src/pages/admin/KelolaItem.tsx#L200-L240)
- [KelolaItem.tsx:475-518](file://frontend/src/pages/admin/KelolaItem.tsx#L475-L518)

### Role-Based Permissions
Basic item management requires appropriate permissions:
- `KELOLA_ITEM`: Manage items (add/edit/delete).
- `BARANG_LIHAT`: View item data.

**Section sources**
- [item.ts (controller):95-104](file://backend/src/controller/item/item.ts#L95-L104)

## Dependency Analysis
The simplified Stock Items module has a clear layering focused on basic item operations:
- Frontend depends on API client functions.
- API client depends on authentication headers and base URL configuration.
- Controller depends on Prisma and business logic for item operations.

```mermaid
graph LR
KelolaItem["KelolaItem.tsx"] --> ApiItem["api/item.ts"]
ApiItem --> Controller["controller/item/item.ts"]
Controller --> Schema["prisma/schema.prisma"]
```

**Diagram sources**
- [KelolaItem.tsx:1-13](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L13)
- [item.ts (API client):1-51](file://frontend/src/api/item.ts#L1-L51)
- [item.ts (controller):95-104](file://backend/src/controller/item/item.ts#L95-L104)

**Section sources**
- [KelolaItem.tsx:1-13](file://frontend/src/pages/admin/KelolaItem.tsx#L1-L13)
- [item.ts (API client):1-51](file://frontend/src/api/item.ts#L1-L51)
- [item.ts (controller):95-104](file://backend/src/controller/item/item.ts#L95-L104)

## Performance Considerations
- Client-side filtering reduces server load for common operations.
- Bulk operations minimize API calls for multiple item updates.
- Pagination is handled by the backend for large item lists.
- Image uploads are validated client-side before transmission.

Recommendations:
- Use search filters to reduce result sets.
- Leverage bulk operations for multiple item updates.
- Optimize image sizes before upload.

## Troubleshooting Guide
Common issues and their meanings:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Error indicating missing required fields | Item code or name not provided | Fill in required fields before saving |
| Conflict response for duplicate item code | Item code already exists | Use a unique item code |
| Permission denied error | Insufficient user permissions | Contact administrator for proper permissions |
| Image upload fails | Invalid format or size exceeds limit | Use JPEG/PNG/WebP under 5MB |
| Bulk update partially succeeds | Some items failed validation | Check individual item errors |

**Section sources**
- [KelolaItem.tsx:96-121](file://frontend/src/pages/admin/KelolaItem.tsx#L96-L121)
- [KelolaItem.tsx:200-240](file://frontend/src/pages/admin/KelolaItem.tsx#L200-L240)
- [KelolaItem.tsx:156-195](file://frontend/src/pages/admin/KelolaItem.tsx#L156-L195)

## Conclusion
The Stock Items management interface has been simplified to focus on essential item catalog management functionality. Users can now efficiently manage item master data through search, filtering, bulk operations, and basic CRUD operations. The removal of complex stock tracking, inventory movement integration, and production system connections has streamlined the interface while maintaining core item management capabilities. For reliable operations, users should ensure proper permissions, use appropriate filters, and follow validation rules for item data.