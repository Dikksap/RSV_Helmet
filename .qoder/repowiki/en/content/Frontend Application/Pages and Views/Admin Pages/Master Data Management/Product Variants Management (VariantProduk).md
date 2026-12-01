# Product Variants Management (VariantProduk)

<cite>
**Referenced Files in This Document**
- [VariantProduk.tsx](file://frontend/src/pages/admin/VariantProduk.tsx)
- [ProductModal.tsx](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx)
- [VariantModal.tsx](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx)
- [VariantTable.tsx](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx)
- [VariantFilters.tsx](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx)
- [VariantHeader.tsx](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx)
- [types.ts](file://frontend/src/components/admin/VariantProduk/types.ts)
- [constants.ts](file://frontend/src/components/admin/VariantProduk/constants.ts)
- [utils.ts](file://frontend/src/components/admin/VariantProduk/utils.ts)
- [products.ts](file://frontend/src/api/products.ts)
- [variant-produk.ts](file://backend/src/routes/variant-produk.ts)
- [variantproduk.ts](file://backend/src/controller/variantproduk/variantproduk.ts)
- [variantproduk.ts](file://backend/src/model/variantproduk/variantproduk.ts)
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
This document explains the Product Variants Management page, named VariantProduk. It covers how parent products and their variants are modeled, how the frontend manages product creation and variant attribute editing, and how backend APIs persist and serve variant data. The page supports:
- Parent-child relationship between products and variants.
- Creating and editing parent products through ProductModal.
- Managing variant attributes such as style, color, size, and optional date through VariantModal.
- Listing, filtering, and operating on variants through VariantTable and VariantFilters.
- Actions and statistics through VariantHeader.
- Backend integration for listing, creating, updating, and deleting variants, including caching and broadcasting.

The system uses a nested product-variant API for most operations and also exposes a flat variant list endpoint that reads from a database view.

## Project Structure
The VariantProduk feature spans the frontend page, reusable UI components, API client functions, backend routes, controllers, models, and database schema.

```mermaid
graph TB
subgraph "Frontend"
VP["VariantProduk.tsx"]
PH["VariantHeader.tsx"]
VF["VariantFilters.tsx"]
VT["VariantTable.tsx"]
PM["ProductModal.tsx"]
VM["VariantModal.tsx"]
AP["products.ts"]
end
subgraph "Backend"
VR["variant-produk.ts (routes)"]
VC["variantproduk.ts (controller)"]
VMODEL["variantproduk.ts (model)"]
PRISMA["schema.prisma"]
end
VP --> PH
VP --> VF
VP --> VT
VP --> PM
VP --> VM
VP --> AP
AP --> VR
VR --> VC
VC --> VMODEL
VMODEL --> PRISMA
```

**Diagram sources**
- [VariantProduk.tsx:1-349](file://frontend/src/pages/admin/VariantProduk.tsx#L1-L349)
- [VariantHeader.tsx:1-52](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx#L1-L52)
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)
- [products.ts:1-276](file://frontend/src/api/products.ts#L1-L276)
- [variant-produk.ts:1-44](file://backend/src/routes/variant-produk.ts#L1-L44)
- [variantproduk.ts:1-247](file://backend/src/controller/variantproduk/variantproduk.ts#L1-L247)
- [variantproduk.ts:1-207](file://backend/src/model/variantproduk/variantproduk.ts#L1-L207)
- [schema.prisma:225-433](file://backend/prisma/schema.prisma#L225-L433)

**Section sources**
- [VariantProduk.tsx:1-349](file://frontend/src/pages/admin/VariantProduk.tsx#L1-L349)
- [products.ts:1-276](file://frontend/src/api/products.ts#L1-L276)
- [variant-produk.ts:1-44](file://backend/src/routes/variant-produk.ts#L1-L44)
- [variantproduk.ts:1-247](file://backend/src/controller/variantproduk/variantproduk.ts#L1-L247)
- [variantproduk.ts:1-207](file://backend/src/model/variantproduk/variantproduk.ts#L1-L207)
- [schema.prisma:225-433](file://backend/prisma/schema.prisma#L225-L433)

## Core Components
- VariantProduk page: Orchestrates state, loads master data, flattens variants, applies filters, and wires actions to modals and API calls.
- ProductModal: Creates or edits parent products; enforces required fields and read-only prefix behavior during edit.
- VariantModal: Creates new variants with style, color, and size; edits only the variant date field when editing an existing variant.
- VariantTable: Renders a sortable, readable table of flattened variants with edit and delete actions.
- VariantFilters: Provides search and cascading filters by product, style, color, and size, plus reset and result counts.
- VariantHeader: Displays page title, import action, and quick-create buttons for products and variants.

Key responsibilities:
- Data loading and caching via the frontend API client.
- In-memory filtering and sorting of flattened variant rows.
- Modal-driven CRUD flows with validation and user feedback.
- Integration with backend endpoints for both nested product-variant operations and flat variant queries.

**Section sources**
- [VariantProduk.tsx:42-349](file://frontend/src/pages/admin/VariantProduk.tsx#L42-L349)
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)
- [VariantHeader.tsx:1-52](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx#L1-L52)

## Architecture Overview
The VariantProduk page follows a layered architecture:
- Presentation layer: React components render UI and manage local state.
- Client API layer: HTTP requests to backend endpoints with authentication headers and localStorage-based caching.
- Server routing and controller: Express routes enforce authentication and admin roles, parse inputs, and delegate to model logic.
- Model layer: Prisma queries and Redis cache management for variant data.
- Database layer: Relational models for Product, Style, Color, Size, and ProductVariant, plus a database view for efficient listing.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "VariantProduk.tsx"
participant API as "products.ts"
participant Routes as "variant-produk.ts"
participant Controller as "variantproduk.ts (controller)"
participant Model as "variantproduk.ts (model)"
participant DB as "Prisma + ViewVariantProduk"
User->>Page : Open Variant Produk page
Page->>API : GET /api/products
API-->>Page : Products with variants
Page->>Page : Flatten variants, compute filter options
Page->>API : GET /api/variant-produk?filters
API->>Routes : GET /api/variant-produk
Routes->>Controller : getVariantProdukHandler()
Controller->>Model : getVariantProduk(filters)
Model->>DB : Query ViewVariantProduk
DB-->>Model : Rows
Model-->>Controller : Rows
Controller-->>API : JSON rows
API-->>Page : Rows
Page->>Page : Render VariantTable with filtered rows
```

**Diagram sources**
- [VariantProduk.tsx:60-146](file://frontend/src/pages/admin/VariantProduk.tsx#L60-L146)
- [products.ts:109-117](file://frontend/src/api/products.ts#L109-L117)
- [products.ts:230-243](file://frontend/src/api/products.ts#L230-L243)
- [variant-produk.ts:13-19](file://backend/src/routes/variant-produk.ts#L13-L19)
- [variantproduk.ts:34-55](file://backend/src/controller/variantproduk/variantproduk.ts#L34-L55)
- [variantproduk.ts:74-88](file://backend/src/model/variantproduk/variantproduk.ts#L74-L88)
- [schema.prisma:9-27](file://backend/prisma/migrations/20260826000000_add_view_variant_produk/migration.sql#L9-L27)

## Detailed Component Analysis

### VariantProduk Page
Responsibilities:
- Loads products and master styles, colors, sizes concurrently.
- Flattens nested variants into a single row list for filtering and display.
- Computes dynamic filter options based on current selections.
- Handles product and variant CRUD flows, including error handling and success notifications.
- Wires modal states and import functionality.

Key behaviors:
- Uses useMemo to derive allStyles, allColors, allSizes, and scoped filter options.
- Applies search and cascading filters before rendering the table.
- Calls nested product-variant endpoints for create/update/delete and refreshes data after mutations.

```mermaid
flowchart TD
Start(["Load data"]) --> LoadProducts["GET /api/products<br/>and master data"]
LoadProducts --> Flatten["Flatten variants<br/>compute options"]
Flatten --> Filters["Apply search and filters"]
Filters --> Render["Render VariantTable"]
Render --> CreateVariant["Open VariantModal"]
CreateVariant --> SubmitCreate["POST /products/:id/variants"]
SubmitCreate --> Refresh["Refresh products"]
Render --> EditVariant["Open VariantModal (edit)"]
EditVariant --> SubmitEdit["PATCH /products/:id/variants/:variantId"]
SubmitEdit --> Refresh
Render --> DeleteVariant["Delete variant"]
DeleteVariant --> Refresh
```

**Diagram sources**
- [VariantProduk.tsx:60-146](file://frontend/src/pages/admin/VariantProduk.tsx#L60-L146)
- [VariantProduk.tsx:158-276](file://frontend/src/pages/admin/VariantProduk.tsx#L158-L276)
- [products.ts:171-204](file://frontend/src/api/products.ts#L171-L204)

**Section sources**
- [VariantProduk.tsx:42-349](file://frontend/src/pages/admin/VariantProduk.tsx#L42-L349)
- [utils.ts:1-15](file://frontend/src/components/admin/VariantProduk/utils.ts#L1-L15)

### ProductModal
Purpose:
- Create or edit a parent product.
- Enforces required name and prefix rules.
- Disables prefix editing during update because the backend PUT accepts only the product name.

Validation and UX:
- Requires non-empty nama.
- Requires prefix for new products.
- Shows disabled state for prefix when editing.

**Section sources**
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [VariantProduk.tsx:158-191](file://frontend/src/pages/admin/VariantProduk.tsx#L158-L191)

### VariantModal
Purpose:
- Create a new variant by selecting product, style, color, size, and optional date.
- Edit an existing variant’s date only, as per the PATCH contract.

Constraints:
- When editing, product, style, color, and size are locked.
- Creation requires productId, styleId, colorId, and sizeId.

**Section sources**
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)
- [VariantProduk.tsx:205-264](file://frontend/src/pages/admin/VariantProduk.tsx#L205-L264)

### VariantTable
Purpose:
- Display flattened variant rows with columns for code, product, style, color, size, date, and actions.
- Provide edit and delete actions per row.

Behavior:
- Empty state message adapts based on whether filters are active.
- Sorts by product name and size order.

**Section sources**
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)
- [VariantProduk.tsx:132-146](file://frontend/src/pages/admin/VariantProduk.tsx#L132-L146)

### VariantFilters
Purpose:
- Provide search input and cascading dropdown filters for product, style, color, and size.
- Reset filters and show result counts.

Filtering logic:
- Selecting a product clears downstream style/color/size filters.
- Selecting a style clears downstream color/size filters.
- Selecting a color clears downstream size filter.

**Section sources**
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)
- [VariantProduk.tsx:112-146](file://frontend/src/pages/admin/VariantProduk.tsx#L112-L146)

### VariantHeader
Purpose:
- Show page title and description.
- Provide Import, Create Product, and Create Variant actions.

**Section sources**
- [VariantHeader.tsx:1-52](file://frontend/src/components/admin/VariantProduk/VariantHeader.tsx#L1-L52)
- [VariantProduk.tsx:278-281](file://frontend/src/pages/admin/VariantProduk.tsx#L278-L281)

### Types and Constants
Types:
- VariantRow: Wraps a ProductVariant with its parent product name.
- Tab: Switches between variant and product tabs.
- ProductModalState: Controls product modal visibility, editing mode, form fields, and loading state.
- VariantModalState: Controls variant modal visibility, editing mode, selected IDs, date, and loading state.

Constants:
- FILTER_RESET: Default empty values for filters.
- EMPTY_PRODUCT_MODAL and EMPTY_VARIANT_MODAL: Reusable initial states.

**Section sources**
- [types.ts:1-28](file://frontend/src/components/admin/VariantProduk/types.ts#L1-L28)
- [constants.ts:1-33](file://frontend/src/components/admin/VariantProduk/constants.ts#L1-L33)

## Dependency Analysis
Component relationships:
- VariantProduk depends on all UI components and the API client.
- ProductModal and VariantModal depend on shared constants and types.
- VariantTable and VariantFilters depend on types and styling constants.
- API client functions call backend endpoints and manage localStorage cache busting.

```mermaid
graph LR
VP["VariantProduk.tsx"] --> PH["VariantHeader.tsx"]
VP --> VF["VariantFilters.tsx"]
VP --> VT["VariantTable.tsx"]
VP --> PM["ProductModal.tsx"]
VP --> VM["VariantModal.tsx"]
VP --> AP["products.ts"]
PM --> CT["constants.ts"]
PM --> TY["types.ts"]
VM --> CT
VM --> TY
VF --> CT
VT --> TY
```

**Diagram sources**
- [VariantProduk.tsx:1-349](file://frontend/src/pages/admin/VariantProduk.tsx#L1-L349)
- [ProductModal.tsx:1-38](file://frontend/src/components/admin/VariantProduk/ProductModal.tsx#L1-L38)
- [VariantModal.tsx:1-66](file://frontend/src/components/admin/VariantProduk/VariantModal.tsx#L1-L66)
- [VariantFilters.tsx:1-145](file://frontend/src/components/admin/VariantProduk/VariantFilters.tsx#L1-L145)
- [VariantTable.tsx:1-67](file://frontend/src/components/admin/VariantProduk/VariantTable.tsx#L1-L67)
- [constants.ts:1-33](file://frontend/src/components/admin/VariantProduk/constants.ts#L1-L33)
- [types.ts:1-28](file://frontend/src/components/admin/VariantProduk/types.ts#L1-L28)

**Section sources**
- [VariantProduk.tsx:1-349](file://frontend/src/pages/admin/VariantProduk.tsx#L1-L349)
- [products.ts:1-276](file://frontend/src/api/products.ts#L1-L276)

## Performance Considerations
- Frontend caching: The API client caches product lists and details in localStorage with a TTL, reducing repeated network calls. Cache is busted on mutations.
- Backend caching: Variant list queries use Redis with a short TTL and invalidate related product caches on writes.
- Database view: A dedicated view joins ProductVariant with Product, Style, Color, and Size to provide flat, query-friendly results.
- Sorting and filtering: All filtering and sorting occur in memory after fetching data, which is efficient for typical dataset sizes.

Recommendations:
- Keep filter combinations minimal to avoid excessive in-memory computations if datasets grow significantly.
- Monitor Redis performance and adjust TTL if needed.
- Consider pagination for large variant sets if the application scales.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate variant combination:
  - Symptom: Error indicating duplicate style/color/size for a product.
  - Cause: Unique constraint on ProductVariant(productId, styleId, colorId, sizeId).
  - Resolution: Ensure the combination does not already exist before creating.

- Referential integrity errors:
  - Symptom: Errors referencing missing referenced data or inability to delete due to references.
  - Cause: Foreign key constraints or related records (e.g., barang, counters, orders).
  - Resolution: Remove dependent records or adjust business flow before deletion.

- Validation failures:
  - Symptom: Requests rejected with messages about required fields or invalid types.
  - Cause: Missing or invalid productId/styleId/colorId/sizeId/tanggal.
  - Resolution: Validate inputs on the frontend and ensure numeric positive integers where required.

- Cache staleness:
  - Symptom: UI shows outdated data after mutation.
  - Cause: Cached product or variant data not invalidated.
  - Resolution: Ensure mutations bust the appropriate cache keys; verify backend invalidation logic.

**Section sources**
- [variantproduk.ts:129-137](file://backend/src/controller/variantproduk/variantproduk.ts#L129-L137)
- [variantproduk.ts:201-209](file://backend/src/controller/variantproduk/variantproduk.ts#L201-L209)
- [variantproduk.ts:237-245](file://backend/src/controller/variantproduk/variantproduk.ts#L237-L245)
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)

## Conclusion
The VariantProduk page provides a comprehensive interface for managing parent products and their variants. It integrates frontend components for product and variant management with robust backend APIs that enforce validation, caching, and referential integrity. Users can efficiently create, filter, edit, and delete variants while maintaining clear parent-child relationships and consistent attribute semantics across styles, colors, and sizes.

[No sources needed since this section summarizes without analyzing specific files]