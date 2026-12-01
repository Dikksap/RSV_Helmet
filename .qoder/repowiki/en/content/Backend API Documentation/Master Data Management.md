# Master Data Management

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [item.ts (routes)](file://backend/src/routes/item.ts)
- [variant-produk.ts (routes)](file://backend/src/routes/variant-produk.ts)
- [colors.ts (routes)](file://backend/src/routes/colors.ts)
- [sizes.ts (routes)](file://backend/src/routes/sizes.ts)
- [styles.ts (routes)](file://backend/src/routes/styles.ts)
- [barangGroup.ts (routes)](file://backend/src/routes/barangGroup.ts)
- [batch.ts (routes)](file://backend/src/routes/batch.ts)
- [item.ts (controller)](file://backend/src/controller/item/item.ts)
- [variantproduk.ts (controller)](file://backend/src/controller/variantproduk/variantproduk.ts)
- [color.ts (controller)](file://backend/src/controller/color/color.ts)
- [size.ts (controller)](file://backend/src/controller/size/size.ts)
- [style.ts (controller)](file://backend/src/controller/style/style.ts)
- [barangGroup.ts (controller)](file://backend/src/controller/barangGroup/barangGroup.ts)
- [batch.ts (controller)](file://backend/src/controller/batch/batch.ts)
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
This document provides comprehensive API documentation for master data management across core business entities: Item, Product Variant, Color, Size, Style, Barang Group, and Production Batch. It covers CRUD endpoints, request/response schemas, validation rules, business constraints, bulk operations, file upload capabilities, and complex query patterns. The backend is built with Express routes that delegate to controllers, which interact with domain models backed by a Prisma schema.

## Project Structure
The master data APIs are organized by feature under `backend/src/routes`, with corresponding controller implementations under `backend/src/controller`. The database model definitions live in `backend/prisma/schema.prisma`.

```mermaid
graph TB
subgraph "API Routes"
R1["/api/items"]
R2["/api/variant-produk"]
R3["/api/colors"]
R4["/api/sizes"]
R5["/api/styles"]
R6["/api/barang-group"]
R7["/api/batches"]
end
subgraph "Controllers"
C1["Item Controller"]
C2["Variant Produk Controller"]
C3["Color Controller"]
C4["Size Controller"]
C5["Style Controller"]
C6["Barang Group Controller"]
C7["Batch Controller"]
end
subgraph "Domain Models"
M1["Item Model"]
M2["ProductVariant Model"]
M3["Color Model"]
M4["Size Model"]
M5["Style Model"]
M6["BarangGroup Model"]
M7["ProductionBatch Model"]
end
subgraph "Database"
DB["MySQL via Prisma"]
end
R1 --> C1 --> M1 --> DB
R2 --> C2 --> M2 --> DB
R3 --> C3 --> M3 --> DB
R4 --> C4 --> M4 --> DB
R5 --> C5 --> M5 --> DB
R6 --> C6 --> M6 --> DB
R7 --> C7 --> M7 --> DB
```

**Diagram sources**
- [item.ts (routes):1-53](file://backend/src/routes/item.ts#L1-L53)
- [variant-produk.ts (routes):1-44](file://backend/src/routes/variant-produk.ts#L1-L44)
- [colors.ts (routes):1-22](file://backend/src/routes/colors.ts#L1-L22)
- [sizes.ts (routes):1-22](file://backend/src/routes/sizes.ts#L1-L22)
- [styles.ts (routes):1-22](file://backend/src/routes/styles.ts#L1-L22)
- [barangGroup.ts (routes):1-28](file://backend/src/routes/barangGroup.ts#L1-L28)
- [batch.ts (routes):1-22](file://backend/src/routes/batch.ts#L1-L22)

**Section sources**
- [item.ts (routes):1-53](file://backend/src/routes/item.ts#L1-L53)
- [variant-produk.ts (routes):1-44](file://backend/src/routes/variant-produk.ts#L1-L44)
- [colors.ts (routes):1-22](file://backend/src/routes/colors.ts#L1-L22)
- [sizes.ts (routes):1-22](file://backend/src/routes/sizes.ts#L1-L22)
- [styles.ts (routes):1-22](file://backend/src/routes/styles.ts#L1-L22)
- [barangGroup.ts (routes):1-28](file://backend/src/routes/barangGroup.ts#L1-L28)
- [batch.ts (routes):1-22](file://backend/src/routes/batch.ts#L1-L22)

## Core Components
- Item: Core product definition with optional image, unit, type, division, and active flag. Supports public listing/detail, authenticated CRUD, bulk updates, and image upload/delete.
- Product Variant: Hierarchical combination of Product, Style, Color, and Size with an optional date attribute. Admin-only CRUD; supports filtering by any dimension.
- Reference Data: Color, Size, Style maintain unique names and ordering where applicable. Admin-only CRUD.
- Barang Group: Organizational grouping of physical items (Barang). Supports list/detail, assign/unassign multiple items, archive flag.
- Production Batch: Tracks production batches with capacity and status. Admin-only CRUD.

**Section sources**
- [schema.prisma:225-433](file://backend/prisma/schema.prisma#L225-L433)
- [schema.prisma:439-461](file://backend/prisma/schema.prisma#L439-L461)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)

## Architecture Overview
The master data layer follows a standard route → controller → model → database flow. Authentication and authorization are enforced at the route level using middleware. File uploads for item images are handled through a dedicated image storage utility.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Express Route"
participant Ctrl as "Controller"
participant Model as "Model Layer"
participant DB as "Prisma/DB"
Client->>Route : HTTP Request
Route->>Route : authenticate / authorize
Route->>Ctrl : Handler(req, res)
Ctrl->>Model : Business method(...)
Model->>DB : Query/Mutation
DB-->>Model : Result
Model-->>Ctrl : Domain object(s)
Ctrl-->>Client : JSON Response
```

**Diagram sources**
- [item.ts (routes):23-41](file://backend/src/routes/item.ts#L23-L41)
- [variant-produk.ts (routes):13-41](file://backend/src/routes/variant-produk.ts#L13-L41)
- [colors.ts (routes):13-19](file://backend/src/routes/colors.ts#L13-L19)
- [sizes.ts (routes):13-19](file://backend/src/routes/sizes.ts#L13-L19)
- [styles.ts (routes):13-19](file://backend/src/routes/styles.ts#L13-L19)
- [barangGroup.ts (routes):16-25](file://backend/src/routes/barangGroup.ts#L16-L25)
- [batch.ts (routes):13-19](file://backend/src/routes/batch.ts#L13-L19)

## Detailed Component Analysis

### Item Management
Endpoints:
- GET /api/items — Public list with filters: q, divisiId, aktif, jenis
- GET /api/items/:id — Public detail
- POST /api/items — Create item (requires KELOLA_ITEM permission)
- PUT /api/items/:id — Update item fields (requires KELOLA_ITEM permission)
- DELETE /api/items/:id — Delete item (requires KELOKA_ITEM permission)
- POST /api/items/:id/image — Upload item image (requires KELOLA_ITEM permission)
- DELETE /api/items/:id/image — Remove item image (requires KELOLA_ITEM permission)
- PUT /api/items/bulk — Bulk update jenis/divisiId for multiple items (requires KELOLA_ITEM permission)

Request/Response Schemas:
- Create/Update Item Body:
  - kode: string, required on create, max 30 chars, normalized to uppercase
  - nama: string, required on create, trimmed
  - divisiId: integer or null
  - unit: string, non-empty if provided
  - jenis: string or null, max 50 chars
  - isActive: boolean
- List Query Params:
  - q: string (search)
  - divisiId: positive integer
  - aktif: true/false or 1/0
  - jenis: string
- Image Upload:
  - multipart/form-data with a single image file
  - Returns imageUrl with cache-busting query parameter
- Bulk Update Body:
  - ids: array of positive integers, max 500
  - jenis: string or null
  - divisiId: integer or null
  - At least one of jenis or divisiId must be present

Validation Rules and Constraints:
- Unique constraint on kode prevents duplicates (conflict response)
- Division references validated; invalid division returns error
- Image upload validates format and optimizes storage; old image replaced atomically
- Bulk update enforces positive integer IDs and field types

Business Logic Notes:
- Public endpoints allow dropdown usage without authentication
- Image URL includes versioning based on updatedAt timestamp
- Bulk operation counts only valid IDs and ignores unknown IDs

Complex Queries:
- Filter by division, activity, and type simultaneously
- Search by keyword across item attributes

Error Handling:
- 400 for validation errors
- 404 when item not found
- 409 for duplicate kode
- 500 for server errors

File Upload Capabilities:
- Upload endpoint stores optimized image and updates item record
- Delete endpoint removes stored file and clears reference

Example Requests:
- Create item: POST /api/items with { kode, nama, divisiId?, unit?, jenis?, isActive? }
- Upload image: POST /api/items/:id/image with multipart form
- Bulk update: PUT /api/items/bulk with { ids, jenis?, divisiId? }

**Section sources**
- [item.ts (routes):1-53](file://backend/src/routes/item.ts#L1-L53)
- [item.ts (controller):20-75](file://backend/src/controller/item/item.ts#L20-L75)
- [item.ts (controller):77-131](file://backend/src/controller/item/item.ts#L77-L131)
- [item.ts (controller):133-191](file://backend/src/controller/item/item.ts#L133-L191)
- [item.ts (controller):193-275](file://backend/src/controller/item/item.ts#L193-L275)
- [item.ts (controller):277-325](file://backend/src/controller/item/item.ts#L277-L325)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)

### Product Variant Management
Endpoints:
- GET /api/variant-produk — List variants with optional filters: productId, styleId, colorId, sizeId
- GET /api/variant-produk/:id — Detail variant
- POST /api/variant-produk — Create variant (admin only)
- PUT /api/variant-produk/:id — Partial update variant (admin only)
- DELETE /api/variant-produk/:id — Delete variant (admin only)

Request/Response Schemas:
- Create/Update Body:
  - productId: positive integer
  - styleId: positive integer
  - colorId: positive integer
  - sizeId: positive integer
  - tanggal: optional valid date
- List Query Params:
  - productId, styleId, colorId, sizeId: positive integers

Validation Rules and Constraints:
- All referenced IDs must be positive integers
- Unique combination of style, color, size per product enforced
- Date parsing validated for tanggal

Business Logic Notes:
- Variants represent hierarchical combinations of Product, Style, Color, Size
- Updates broadcast events for real-time clients
- Deletion blocked if referenced by other entities

Complex Queries:
- Filter by any subset of dimensions (product/style/color/size)

Error Handling:
- 400 for invalid parameters
- 404 when variant not found
- 409 for duplicate combination or foreign key conflicts
- 500 for server errors

Example Requests:
- Create variant: POST /api/variant-produk with { productId, styleId, colorId, sizeId, tanggal? }
- Update variant: PUT /api/variant-produk/:id with { styleId?, colorId?, sizeId?, tanggal? }

**Section sources**
- [variant-produk.ts (routes):1-44](file://backend/src/routes/variant-produk.ts#L1-L44)
- [variantproduk.ts (controller):16-55](file://backend/src/controller/variantproduk/variantproduk.ts#L16-L55)
- [variantproduk.ts (controller):57-79](file://backend/src/controller/variantproduk/variantproduk.ts#L57-L79)
- [variantproduk.ts (controller):81-138](file://backend/src/controller/variantproduk/variantproduk.ts#L81-L138)
- [variantproduk.ts (controller):140-210](file://backend/src/controller/variantproduk/variantproduk.ts#L140-L210)
- [variantproduk.ts (controller):212-247](file://backend/src/controller/variantproduk/variantproduk.ts#L212-L247)
- [schema.prisma:225-433](file://backend/prisma/schema.prisma#L225-L433)

### Color Management
Endpoints:
- GET /api/colors — List colors
- GET /api/colors/:id — Get color detail
- POST /api/colors — Create color (admin only)
- PUT /api/colors/:id — Update color (admin only)
- DELETE /api/colors/:id — Delete color (admin only)

Request/Response Schemas:
- Create/Update Body:
  - nama: string, required, trimmed
- ID Validation:
  - Positive integer

Validation Rules and Constraints:
- Unique name enforced
- Deletion blocked if used by variants

Error Handling:
- 400 for invalid input
- 404 when not found
- 409 for duplicate name or foreign key conflict
- 500 for server errors

Example Requests:
- Create color: POST /api/colors with { nama }
- Update color: PUT /api/colors/:id with { nama }

**Section sources**
- [colors.ts (routes):1-22](file://backend/src/routes/colors.ts#L1-L22)
- [color.ts (controller):10-52](file://backend/src/controller/color/color.ts#L10-L52)
- [color.ts (controller):54-76](file://backend/src/controller/color/color.ts#L54-L76)
- [color.ts (controller):78-97](file://backend/src/controller/color/color.ts#L78-L97)
- [schema.prisma:244-251](file://backend/prisma/schema.prisma#L244-L251)

### Size Management
Endpoints:
- GET /api/sizes — List sizes
- GET /api/sizes/:id — Get size detail
- POST /api/sizes — Create size (admin only)
- PUT /api/sizes/:id — Update size (admin only)
- DELETE /api/sizes/:id — Delete size (admin only)

Request/Response Schemas:
- Create/Update Body:
  - nama: string, required, trimmed
  - urutan: integer >= 0, optional
- ID Validation:
  - Positive integer

Validation Rules and Constraints:
- Unique name enforced
- Ordering field validated
- Deletion blocked if used by variants

Error Handling:
- 400 for invalid input
- 404 when not found
- 409 for duplicate name or foreign key conflict
- 500 for server errors

Example Requests:
- Create size: POST /api/sizes with { nama, urutan? }
- Update size: PUT /api/sizes/:id with { nama?, urutan? }

**Section sources**
- [sizes.ts (routes):1-22](file://backend/src/routes/sizes.ts#L1-L22)
- [size.ts (controller):10-58](file://backend/src/controller/size/size.ts#L10-L58)
- [size.ts (controller):60-91](file://backend/src/controller/size/size.ts#L60-L91)
- [size.ts (controller):93-112](file://backend/src/controller/size/size.ts#L93-L112)
- [schema.prisma:389-397](file://backend/prisma/schema.prisma#L389-L397)

### Style Management
Endpoints:
- GET /api/styles — List styles
- GET /api/styles/:id — Get style detail
- POST /api/styles — Create style (admin only)
- PUT /api/styles/:id — Update style (admin only)
- DELETE /api/styles/:id — Delete style (admin only)

Request/Response Schemas:
- Create/Update Body:
  - nama: string, required, trimmed
- ID Validation:
  - Positive integer

Validation Rules and Constraints:
- Unique name enforced
- Deletion blocked if used by variants

Error Handling:
- 400 for invalid input
- 404 when not found
- 409 for duplicate name or foreign key conflict
- 500 for server errors

Example Requests:
- Create style: POST /api/styles with { nama }
- Update style: PUT /api/styles/:id with { nama }

**Section sources**
- [styles.ts (routes):1-22](file://backend/src/routes/styles.ts#L1-L22)
- [style.ts (controller):10-52](file://backend/src/controller/style/style.ts#L10-L52)
- [style.ts (controller):54-76](file://backend/src/controller/style/style.ts#L54-L76)
- [style.ts (controller):78-97](file://backend/src/controller/style/style.ts#L78-L97)
- [schema.prisma:235-242](file://backend/prisma/schema.prisma#L235-L242)

### Barang Group Management
Endpoints:
- GET /api/barang-group — List groups (scoped)
- GET /api/barang-group/:id — Get group detail (scoped)
- GET /api/barang-group/:id/barangs — Get group and its barang (scoped)
- POST /api/barang-group — Create group
- PUT /api/barang-group/:id — Update group
- DELETE /api/barang-group/:id — Delete group
- POST /api/barang-group/:id/assign — Assign barang to group
- POST /api/barang-group/:id/unassign — Unassign barang from group

Request/Response Schemas:
- Create/Update Body:
  - nama: string, required, trimmed
  - isArsip: boolean, optional
- Assign/Unassign Body:
  - barangIds: array of positive integers, non-empty

Validation Rules and Constraints:
- ID validation for group and barang
- At least one field required for update
- Assignment respects group limits and scope

Business Logic Notes:
- Scoped queries apply user context
- Assign/unassign return result metadata

Error Handling:
- 400 for invalid input
- 404 when group not found
- 409 for group full or foreign key conflicts
- 500 for server errors

Example Requests:
- Create group: POST /api/barang-group with { nama }
- Assign barang: POST /api/barang-group/:id/assign with { barangIds }

**Section sources**
- [barangGroup.ts (routes):1-28](file://backend/src/routes/barangGroup.ts#L1-L28)
- [barangGroup.ts (controller):14-34](file://backend/src/controller/barangGroup/barangGroup.ts#L14-L34)
- [barangGroup.ts (controller):36-86](file://backend/src/controller/barangGroup/barangGroup.ts#L36-L86)
- [barangGroup.ts (controller):88-130](file://backend/src/controller/barangGroup/barangGroup.ts#L88-L130)
- [barangGroup.ts (controller):132-170](file://backend/src/controller/barangGroup/barangGroup.ts#L132-L170)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)

### Production Batch Management
Endpoints:
- GET /api/batches — List batches
- GET /api/batches/:id — Get batch detail
- POST /api/batches — Create batch (admin only)
- PUT /api/batches/:id — Update batch (admin only)
- DELETE /api/batches/:id — Delete batch (admin only)

Request/Response Schemas:
- Create Body:
  - kapasitas: integer >= 0, optional
- Update Body:
  - kapasitas: integer >= 0, optional
  - status: "AKTIF" | "SELESAI", optional
- ID Validation:
  - Positive integer

Validation Rules and Constraints:
- Capacity must be non-negative integer
- Status restricted to allowed values
- Unique nomor batch enforced

Business Logic Notes:
- Batches track production capacity and lifecycle status

Error Handling:
- 400 for invalid input
- 404 when not found
- 409 for duplicate nomor batch or foreign key conflicts
- 500 for server errors

Example Requests:
- Create batch: POST /api/batches with { kapasitas? }
- Update batch: PUT /api/batches/:id with { kapasitas?, status? }

**Section sources**
- [batch.ts (routes):1-22](file://backend/src/routes/batch.ts#L1-L22)
- [batch.ts (controller):10-43](file://backend/src/controller/batch/batch.ts#L10-L43)
- [batch.ts (controller):45-76](file://backend/src/controller/batch/batch.ts#L45-L76)
- [batch.ts (controller):78-97](file://backend/src/controller/batch/batch.ts#L78-L97)
- [batch.ts (controller):99-118](file://backend/src/controller/batch/batch.ts#L99-L118)
- [schema.prisma:439-461](file://backend/prisma/schema.prisma#L439-L461)

## Dependency Analysis
Master data entities have clear relationships:
- ProductVariant depends on Product, Style, Color, Size
- Barang depends on ProductVariant, ProductionBatch, BarangGroup
- Item is independent but linked to Divisi and InventoryLocation

```mermaid
classDiagram
class Product {
+int id
+string nama
+string prefix
}
class Style {
+int id
+string nama
}
class Color {
+int id
+string nama
}
class Size {
+int id
+string nama
+int urutan
}
class ProductVariant {
+int id
+string kodeVariant
+int productId
+int styleId
+int colorId
+int sizeId
+date tanggal
}
class BarangGroup {
+int id
+string nama
+boolean isArsip
}
class ProductionBatch {
+int id
+int nomorBatch
+int totalProduksi
+int kapasitas
+StatusBatch status
}
class Item {
+int id
+string kode
+string nama
+string imagePath
+int divisiId
+string unit
+string jenis
+decimal stok
+boolean isActive
}
ProductVariant --> Product : "productId"
ProductVariant --> Style : "styleId"
ProductVariant --> Color : "colorId"
ProductVariant --> Size : "sizeId"
```

**Diagram sources**
- [schema.prisma:225-433](file://backend/prisma/schema.prisma#L225-L433)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:439-461](file://backend/prisma/schema.prisma#L439-L461)

**Section sources**
- [schema.prisma:225-433](file://backend/prisma/schema.prisma#L225-L433)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:439-461](file://backend/prisma/schema.prisma#L439-L461)

## Performance Considerations
- Use filtered queries for large datasets (e.g., filter variants by productId/styleId/colorId/sizeId).
- Avoid unnecessary joins; rely on view-based queries where available.
- Cache static reference data (colors, sizes, styles) on the client side.
- For bulk operations, respect maximum limits (e.g., 500 items per bulk update).
- Image uploads should use optimized formats and leverage cache-busting URLs.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate kode for items: Ensure unique codes before creating/updating.
- Invalid division reference: Verify divisiId exists before assignment.
- Variant combination conflicts: Check uniqueness of style/color/size per product.
- Foreign key deletion errors: Cannot delete referenced entities (e.g., colors, sizes, styles, batches, groups) while in use.
- Image upload failures: Validate file format and ensure storage permissions.

**Section sources**
- [item.ts (controller):120-131](file://backend/src/controller/item/item.ts#L120-L131)
- [variantproduk.ts (controller):129-137](file://backend/src/controller/variantproduk/variantproduk.ts#L129-L137)
- [color.ts (controller):46-51](file://backend/src/controller/color/color.ts#L46-L51)
- [size.ts (controller):52-57](file://backend/src/controller/size/size.ts#L52-L57)
- [style.ts (controller):46-51](file://backend/src/controller/style/style.ts#L46-L51)
- [batch.ts (controller):70-75](file://backend/src/controller/batch/batch.ts#L70-L75)
- [barangGroup.ts (controller):121-129](file://backend/src/controller/barangGroup/barangGroup.ts#L121-L129)

## Conclusion
The master data management APIs provide robust CRUD operations for Items, Product Variants, Colors, Sizes, Styles, Barang Groups, and Production Batches. They enforce strict validation, support bulk operations, and include file upload capabilities for item images. The architecture separates routing, controllers, and models, ensuring clarity and maintainability. Proper use of filters, permissions, and error handling ensures reliable integration for both internal and external consumers.

[No sources needed since this section summarizes without analyzing specific files]