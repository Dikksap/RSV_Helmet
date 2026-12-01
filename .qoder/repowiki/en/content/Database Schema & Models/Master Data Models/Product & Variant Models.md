# Product & Variant Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [product.ts (model)](file://backend/src/model/product/product.ts)
- [variantproduk.ts (model)](file://backend/src/model/variantproduk/variantproduk.ts)
- [product.ts (controller)](file://backend/src/controller/product/product.ts)
- [variantproduk.ts (controller)](file://backend/src/controller/variantproduk/variantproduk.ts)
- [add_view_variant_produk/migration.sql](file://backend/prisma/migrations/20260826000000_add_view_variant_produk/migration.sql)
- [seed.ts](file://backend/prisma/seed.ts)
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
This document explains the data model and operational behavior for `Product` and `ProductVariant`, focusing on how a product contains multiple variants that represent unique combinations of style, color, and size. It also documents:

- The `Product` structure and its relationship to variants.
- The composite key structure of `ProductVariant`.
- How variant codes are generated.
- How BOM (Bill of Materials) relates to variants.
- The variant generation workflow used by seed data.
- Practical examples for creating products with variants, querying variant hierarchies, and managing variant-specific attributes.
- Performance considerations for large variant sets and best practices for organizing variant data.

## Project Structure
The relevant implementation is split across three layers:

- **Database schema**: defines `Product`, `Style`, `Color`, `Size`, `ProductVariant`, and related models such as `Bom`, `Subassembly`, `Barang`, and production-related tables.
- **Model layer**: implements business logic for product and variant CRUD, code generation, cache invalidation, and filtered queries through a database view.
- **Controller layer**: exposes REST endpoints, validates input, handles duplicate-key errors, and broadcasts real-time events.

```mermaid
graph TB
subgraph "Database Schema"
Product["Product"]
Style["Style"]
Color["Color"]
Size["Size"]
ProductVariant["ProductVariant"]
Bom["Bom"]
Subassembly["Subassembly"]
Barang["Barang"]
end
subgraph "Backend Layer"
ProductController["Product Controller"]
VariantController["Variant Produk Controller"]
ProductModel["Product Model"]
VariantModel["Variant Produk Model"]
View["ViewVariantProduk"]
end
Product --> ProductVariant
Style --> ProductVariant
Color --> ProductVariant
Size --> ProductVariant
ProductVariant --> Bom
ProductVariant --> Subassembly
ProductVariant --> Barang
ProductController --> ProductModel
VariantController --> VariantModel
VariantModel --> View
```

**Diagram sources**
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [variantproduk.ts (model):59-67](file://backend/src/model/variantproduk/variantproduk.ts#L59-L67)

**Section sources**
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)
- [product.ts (model):1-200](file://backend/src/model/product/product.ts#L1-L200)
- [variantproduk.ts (model):1-207](file://backend/src/model/variantproduk/variantproduk.ts#L1-L207)

## Core Components
This section summarizes the core entities and their responsibilities.

### Product
- Represents a product master record.
- Contains a one-to-many relationship with `ProductVariant`.
- Uses a `prefix` field that participates in generating variant codes.
- Is cached via Redis under keys for all products, single product, and product variants.

Key behaviors:
- Create, update, delete products.
- List products with included variants.
- Generate variant codes based on product prefix and last variant ID.

**Section sources**
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)
- [product.ts (model):26-44](file://backend/src/model/product/product.ts#L26-L44)
- [product.ts (model):59-136](file://backend/src/model/product/product.ts#L59-L136)

### Style, Color, Size
- Master attribute tables referenced by `ProductVariant`.
- Each has a unique name; `Size` includes an ordering field used to sort variants.

**Section sources**
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-397](file://backend/prisma/schema.prisma#L389-L397)

### ProductVariant
- Represents a specific combination of style, color, and size for a product.
- Has a unique composite constraint over `productId`, `styleId`, `colorId`, and `sizeId`.
- Stores a human-readable `kodeVariant` generated from the product prefix and sequence number.
- Links to downstream production and inventory entities such as `Bom`, `Subassembly`, `Barang`, orders, and daily production records.

Key constraints and indexes:
- Unique composite key prevents duplicate combinations per product.
- Indexes on foreign keys improve query performance for filtering by product, style, color, or size.

**Section sources**
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [product.ts (model):159-177](file://backend/src/model/product/product.ts#L159-L177)
- [variantproduk.ts (model):144-162](file://backend/src/model/variantproduk/variantproduk.ts#L144-L162)

### BOM Relationship
- `Bom` can be associated with a `ProductVariant` when the output is a finished product.
- `Bom` can also be associated with a `Subassembly`, which itself may reference a `ProductVariant`.
- `BomItem` defines hierarchical components, allowing nested subassemblies and materials.

This means a variant is not only a sales or inventory identifier but also a production anchor point for material requirements.

**Section sources**
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)

## Architecture Overview
The system uses a layered architecture:

- Controllers handle HTTP requests, validate inputs, map Prisma errors to user-friendly responses, and broadcast WebSocket events.
- Models encapsulate database operations, caching, and business rules like variant code generation.
- The database schema enforces referential integrity and uniqueness at the relational level.
- A database view provides flattened variant data including readable names for product, style, color, and size.

```mermaid
sequenceDiagram
participant Client as "Client"
participant ProductController as "Product Controller"
participant VariantController as "Variant Controller"
participant ProductModel as "Product Model"
participant VariantModel as "Variant Model"
participant DB as "Prisma / MySQL"
participant Cache as "Redis"
Client->>ProductController : POST /api/products
ProductController->>ProductModel : createProduct()
ProductModel->>DB : INSERT Product
ProductModel->>Cache : invalidate product caches
ProductModel-->>ProductController : Product
ProductController-->>Client : 201 Product
Client->>VariantController : POST /api/variant-produk
VariantController->>VariantModel : createVariant()
VariantModel->>ProductModel : generateKodeVariant()
ProductModel->>DB : read Product prefix + last variant id
VariantModel->>DB : INSERT ProductVariant
VariantModel->>Cache : clear variant view cache + product cache
VariantModel-->>VariantController : ProductVariant
VariantController-->>Client : 201 ProductVariant
```

**Diagram sources**
- [product.ts (controller):52-72](file://backend/src/controller/product/product.ts#L52-L72)
- [product.ts (model):105-116](file://backend/src/model/product/product.ts#L105-L116)
- [variantproduk.ts (controller):86-138](file://backend/src/controller/variantproduk/variantproduk.ts#L86-L138)
- [variantproduk.ts (model):144-162](file://backend/src/model/variantproduk/variantproduk.ts#L144-L162)
- [product.ts (model):26-44](file://backend/src/model/product/product.ts#L26-L44)

## Detailed Component Analysis

### Product Data Model
The `Product` model is minimal and focused on identity and grouping:

| Field | Type | Purpose |
|---|---|---|
| `id` | Integer | Primary key |
| `nama` | String | Product name |
| `prefix` | String | Prefix used to generate variant codes |
| `createdAt` | DateTime | Creation timestamp |
| `updatedAt` | DateTime | Last update timestamp |

Relationships:
- One `Product` has many `ProductVariant` records.
- Deleting a `Product` cascades to its variants.

```mermaid
classDiagram
class Product {
+int id
+string nama
+string prefix
+datetime createdAt
+datetime updatedAt
}
class ProductVariant {
+int id
+string kodeVariant
+int productId
+int styleId
+int colorId
+int sizeId
+datetime tanggal
+datetime createdAt
+datetime updatedAt
}
Product "1" --> "many" ProductVariant : "variants"
```

**Diagram sources**
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)

**Section sources**
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)

### ProductVariant Data Model
`ProductVariant` represents a concrete SKU-like combination:

| Field | Type | Purpose |
|---|---|---|
| `id` | Integer | Primary key |
| `kodeVariant` | String | Human-readable variant code |
| `productId` | Integer | Parent product |
| `styleId` | Integer | Style attribute |
| `colorId` | Integer | Color attribute |
| `sizeId` | Integer | Size attribute |
| `tanggal` | DateTime | Optional date attribute for variant metadata |
| `createdAt` | DateTime | Creation timestamp |
| `updatedAt` | DateTime | Last update timestamp |

Composite key:
- Unique constraint on `(productId, styleId, colorId, sizeId)` ensures each combination exists once per product.

Indexes:
- Separate indexes on `productId`, `styleId`, `colorId`, and `sizeId` support efficient filtering and joins.

Downstream relationships:
- Variants link to `Barang` (physical items), `Bom` (material definitions), `Subassembly`, production orders, realization records, quality inspection lines, and schedule edits.

```mermaid
erDiagram
PRODUCT {
int id PK
string nama
string prefix
}
STYLE {
int id PK
string nama
}
COLOR {
int id PK
string nama
}
SIZE {
int id PK
string nama
int urutan
}
PRODUCTVARIANT {
int id PK
string kodeVariant
int productId FK
int styleId FK
int colorId FK
int sizeId FK
datetime tanggal
}
BOM {
int id PK
string kode
string nama
string version
int productVariantId FK
int subassemblyId FK
}
SUBASSEMBLY {
int id PK
string kode
string nama
int productVariantId FK
}
BARANG {
int id PK
string kodeBarang
int variantId FK
}
PRODUCT ||--o{ PRODUCTVARIANT : "has many"
STYLE ||--o{ PRODUCTVARIANT : "defines"
COLOR ||--o{ PRODUCTVARIANT : "defines"
SIZE ||--o{ PRODUCTVARIANT : "defines"
PRODUCTVARIANT ||--o{ BOM : "output"
PRODUCTVARIANT ||--o{ SUBASSEMBLY : "output"
PRODUCTVARIANT ||--o{ BARANG : "produces"
```

**Diagram sources**
- [schema.prisma:225-233](file://backend/prisma/schema.prisma#L225-L233)
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)

**Section sources**
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:944-1019](file://backend/prisma/schema.prisma#L944-L1019)

### Variant Code Generation
Variant codes follow this rule:

- Format: uppercase product prefix followed by a zero-padded numeric sequence.
- Sequence is derived from the last existing variant ID for the product plus one.
- If no previous variant exists, the sequence starts at one.

Implementation highlights:
- Reads the product’s prefix.
- Finds the latest variant ID for the product.
- Generates the next code.
- Used both by the product model and the variant produk model.

```mermaid
flowchart TD
Start(["Generate variant code"]) --> ReadProduct["Read product prefix"]
ReadProduct --> NotFound{"Product found?"}
NotFound --> |No| ThrowError["Throw error"]
NotFound --> |Yes| FindLastVariant["Find last variant by productId"]
FindLastVariant --> ComputeNext["Compute nextId = lastId + 1"]
ComputeNext --> BuildCode["Build code = upper(prefix) + padded(nextId)"]
BuildCode --> End(["Return kodeVariant"])
```

**Diagram sources**
- [product.ts (model):26-44](file://backend/src/model/product/product.ts#L26-L44)

**Section sources**
- [product.ts (model):26-44](file://backend/src/model/product/product.ts#L26-L44)

### Variant Generation Workflow
The repository demonstrates a combinatorial variant generation pattern in the seed script:

- Styles and colors are grouped into predefined combinations.
- For each style-color pair, every available size is created.
- Upsert is used so repeated runs do not duplicate rows.
- Variant codes are assigned sequentially.

This pattern illustrates the intended workflow for generating all possible combinations from available styles, colors, and sizes.

```mermaid
flowchart TD
Start(["Start variant generation"]) --> LoadStyles["Load styles"]
LoadStyles --> LoadColors["Load colors"]
LoadColors --> LoadSizes["Load sizes"]
LoadSizes --> DefineCombos["Define style-color combinations"]
DefineCombos --> LoopCombo["For each combo"]
LoopCombo --> LoopSize["For each size"]
LoopSize --> UpsertVariant["Upsert ProductVariant"]
UpsertVariant --> NextCombo{"More combos?"}
NextCombo --> |Yes| LoopCombo
NextCombo --> |No| AssignCodes["Assign sequential kodeVariant"]
AssignCodes --> End(["Done"])
```

**Diagram sources**
- [seed.ts:250-312](file://backend/prisma/seed.ts#L250-L312)

**Section sources**
- [seed.ts:250-312](file://backend/prisma/seed.ts#L250-L312)

### Querying Variant Hierarchies
There are two main ways to query variants:

1. **Relational API through Prisma**:
   - Fetch a product with its variants.
   - Include style, color, and size details.
   - Results are ordered by size order.

2. **Flattened view-based API**:
   - Use `ViewVariantProduk` to get a flat row containing product name, style name, color name, size name, and size order.
   - Supports optional filters by `productId`, `styleId`, `colorId`, and `sizeId`.
   - Results are ordered by product name and size order.

```mermaid
sequenceDiagram
participant Client as "Client"
participant VariantController as "Variant Controller"
participant VariantModel as "Variant Model"
participant View as "ViewVariantProduk"
participant Cache as "Redis"
Client->>VariantController : GET /api/variant-produk?productId=...&styleId=...
VariantController->>VariantModel : getVariantProduk(filters)
VariantModel->>Cache : check cache by filter key
alt Cache hit
Cache-->>VariantModel : rows
else Cache miss
VariantModel->>View : SELECT with WHERE filters
View-->>VariantModel : rows
VariantModel->>Cache : store rows with TTL
end
VariantModel-->>VariantController : rows
VariantController-->>Client : 200 rows
```

**Diagram sources**
- [variantproduk.ts (controller):34-55](file://backend/src/controller/variantproduk/variantproduk.ts#L34-L55)
- [variantproduk.ts (model):47-88](file://backend/src/model/variantproduk/variantproduk.ts#L47-L88)
- [add_view_variant_produk/migration.sql:9-27](file://backend/prisma/migrations/20260826000000_add_view_variant_produk/migration.sql#L9-L27)

**Section sources**
- [product.ts (model):14-18](file://backend/src/model/product/product.ts#L14-L18)
- [product.ts (model):59-103](file://backend/src/model/product/product.ts#L59-L103)
- [variantproduk.ts (model):47-88](file://backend/src/model/variantproduk/variantproduk.ts#L47-L88)
- [add_view_variant_produk/migration.sql:9-27](file://backend/prisma/migrations/20260826000000_add_view_variant_produk/migration.sql#L9-L27)

### Managing Variant-Specific Attributes
Variant-level attributes currently include:

- `kodeVariant`: generated identifier.
- `tanggal`: optional date attribute.
- Relationships to downstream entities such as BOM, subassembly, barang, orders, and production records.

Updateable fields exposed by the APIs:
- Variant creation accepts `styleId`, `colorId`, `sizeId`, and optional `tanggal`.
- Variant updates accept partial changes to `styleId`, `colorId`, `sizeId`, or `tanggal`.
- The product controller variant endpoint allows updating `tanggal` specifically.

Best practice:
- Treat style, color, and size as immutable identifiers for a variant’s identity.
- Use `tanggal` for time-bound metadata rather than changing the variant’s core identity.

**Section sources**
- [product.ts (model):159-193](file://backend/src/model/product/product.ts#L159-L193)
- [variantproduk.ts (model):164-188](file://backend/src/model/variantproduk/variantproduk.ts#L164-L188)
- [product.ts (controller):175-199](file://backend/src/controller/product/product.ts#L175-L199)
- [variantproduk.ts (controller):146-210](file://backend/src/controller/variantproduk/variantproduk.ts#L146-L210)

## Dependency Analysis
The following diagram shows how controllers depend on models, and how models depend on Prisma and Redis.

```mermaid
graph LR
ProductController["Product Controller"] --> ProductModel["Product Model"]
VariantController["Variant Controller"] --> VariantModel["Variant Model"]
VariantModel --> ProductModel
ProductModel --> Prisma["Prisma Client"]
VariantModel --> Prisma
ProductModel --> Redis["Redis"]
VariantModel --> Redis
VariantModel --> View["ViewVariantProduk"]
```

**Diagram sources**
- [product.ts (controller):1-13](file://backend/src/controller/product/product.ts#L1-L13)
- [variantproduk.ts (controller):1-10](file://backend/src/controller/variantproduk/variantproduk.ts#L1-L10)
- [product.ts (model):1-3](file://backend/src/model/product/product.ts#L1-L3)
- [variantproduk.ts (model):1-8](file://backend/src/model/variantproduk/variantproduk.ts#L1-L8)
- [variantproduk.ts (model):59-67](file://backend/src/model/variantproduk/variantproduk.ts#L59-L67)

**Section sources**
- [product.ts (controller):1-13](file://backend/src/controller/product/product.ts#L1-L13)
- [variantproduk.ts (controller):1-10](file://backend/src/controller/variantproduk/variantproduk.ts#L1-L10)
- [product.ts (model):1-3](file://backend/src/model/product/product.ts#L1-L3)
- [variantproduk.ts (model):1-8](file://backend/src/model/variantproduk/variantproduk.ts#L1-L8)

## Performance Considerations
When working with large variant sets, consider the following:

### Database-Level Optimization
- Use the composite unique constraint to prevent duplicate combinations.
- Rely on existing indexes on `productId`, `styleId`, `colorId`, and `sizeId` for filtering.
- Prefer querying through `ViewVariantProduk` when you need flattened names without multiple joins in application code.

### Caching Strategy
- Product list, single product, and product variants are cached in Redis with a short TTL.
- Variant view queries use a cache key derived from active filters.
- Write operations invalidate relevant caches to keep reads consistent.

### API Design for Large Sets
- Avoid returning full product trees with all variants in hot paths unless necessary.
- Use filtered variant queries by product, style, color, or size.
- Paginate or limit results if the frontend needs to render large variant lists.

### Variant Generation Scalability
- Combinatorial generation grows as `styles × colors × sizes`.
- Use upsert patterns to avoid duplicate writes during bulk generation.
- Batch insert or upsert operations where possible to reduce round trips.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Duplicate Combination Error
- Symptom: Creating or updating a variant returns a duplicate key error.
- Cause: The combination of `productId`, `styleId`, `colorId`, and `sizeId` already exists.
- Resolution: Check existing variants before creation or handle the duplicate error gracefully.

**Section sources**
- [product.ts (controller):167-172](file://backend/src/controller/product/product.ts#L167-L172)
- [variantproduk.ts (controller):129-137](file://backend/src/controller/variantproduk/variantproduk.ts#L129-L137)
- [variantproduk.ts (controller):201-209](file://backend/src/controller/variantproduk/variantproduk.ts#L201-L209)

### Not Found Errors
- Symptom: Update or delete returns null or false.
- Cause: The variant does not exist.
- Resolution: Validate IDs before mutation and return appropriate 404 responses.

**Section sources**
- [variantproduk.ts (model):171-188](file://backend/src/model/variantproduk/variantproduk.ts#L171-L188)
- [variantproduk.ts (model):190-206](file://backend/src/model/variantproduk/variantproduk.ts#L190-L206)
- [variantproduk.ts (controller):188-192](file://backend/src/controller/variantproduk/variantproduk.ts#L188-L192)
- [variantproduk.ts (controller):224-228](file://backend/src/controller/variantproduk/variantproduk.ts#L224-L228)

### Referential Integrity Errors
- Symptom: Deleting a variant fails because it is still referenced.
- Cause: Related records such as barang history, counters, orders, or production records reference the variant.
- Resolution: Remove or migrate dependent records before deletion.

**Section sources**
- [variantproduk.ts (controller):237-245](file://backend/src/controller/variantproduk/variantproduk.ts#L237-L245)

### Invalid Input
- Symptom: Validation errors for positive integers or dates.
- Cause: Non-integer or negative values for IDs, or invalid date strings.
- Resolution: Validate inputs in the controller and return clear error messages.

**Section sources**
- [variantproduk.ts (controller):16-27](file://backend/src/controller/variantproduk/variantproduk.ts#L16-L27)
- [variantproduk.ts (controller):38-47](file://backend/src/controller/variantproduk/variantproduk.ts#L38-L47)
- [variantproduk.ts (controller):90-112](file://backend/src/controller/variantproduk/variantproduk.ts#L90-L112)
- [variantproduk.ts (controller):167-186](file://backend/src/controller/variantproduk/variantproduk.ts#L167-L186)

## Conclusion
The `Product` and `ProductVariant` models implement a clean hierarchy where a product groups multiple variants, and each variant represents a unique combination of style, color, and size. The design supports:

- Strong referential integrity through composite keys and foreign keys.
- Human-readable variant codes generated from product prefixes.
- Efficient querying through both relational includes and a flattened database view.
- Clear integration points with BOM, subassemblies, and production/inventory flows.
- Caching strategies that balance freshness and performance.

For large variant catalogs, prefer filtered queries, careful cache invalidation, and batched generation workflows. When extending variant attributes, keep identity fields stable and use optional fields like `tanggal` for mutable metadata.

[No sources needed since this section summarizes without analyzing specific files]