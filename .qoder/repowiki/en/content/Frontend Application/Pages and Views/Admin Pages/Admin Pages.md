# Admin Pages

<cite>
**Referenced Files in This Document**
- [main.tsx](file://frontend/src/main.tsx)
- [AdminLayout.tsx](file://frontend/src/layouts/AdminLayout.tsx)
- [RoleLayout.tsx](file://frontend/src/layouts/RoleLayout.tsx)
- [navigation.tsx](file://frontend/src/layouts/admin/navigation.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [DaftarBarang.tsx](file://frontend/src/pages/admin/DaftarBarang.tsx)
- [PlanProduction.tsx](file://frontend/src/pages/admin/PlanProduction.tsx)
- [BOM.tsx](file://frontend/src/pages/admin/BOM.tsx)
- [RoutingProduksi.tsx](file://frontend/src/pages/admin/RoutingProduksi.tsx)
- [InventoryLedger.tsx](file://frontend/src/pages/admin/InventoryLedger.tsx)
- [StokItem.tsx](file://frontend/src/pages/admin/StokItem.tsx)
- [StokOpname.tsx](file://frontend/src/pages/admin/StokOpname.tsx)
- [KelolaUser.tsx](file://frontend/src/pages/admin/KelolaUser.tsx)
- [KelolaKaryawan.tsx](file://frontend/src/pages/admin/KelolaKaryawan.tsx)
- [KelolaPermission.tsx](file://frontend/src/pages/admin/KelolaPermission.tsx)
- [app.ts](file://backend/src/app.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [seed.ts](file://backend/prisma/seed.ts)
- [dokumentasi-api.md](file://backend/dokumentasi-api.md)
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
This document explains the admin pages of the RSV Helmet application with a focus on administrative functionality: master data management, production planning, inventory management, quality control, and system administration. It describes page architecture, navigation, role-based access control, backend API integration, and complex workflows such as production planning, material consumption tracking, and inventory operations. The goal is to make these features understandable for both technical and non-technical readers while preserving code-level traceability.

## Project Structure
The admin experience is built around a role-based layout system and a centralized route table. The frontend uses React Router to mount admin routes under `/admin/*`, wrapped by `AdminLayout`, which delegates to `RoleLayout` for authentication, session validation, sidebar navigation, and command palette behavior. Backend Express routes are registered in `app.ts`, exposing REST endpoints for items, BOM, routing, inventory, users, roles, permissions, and more.

```mermaid
graph TB
Client["Browser"] --> Routes["React Router<br/>Routes in main.tsx"]
Routes --> AdminLayout["AdminLayout.tsx"]
AdminLayout --> RoleLayout["RoleLayout.tsx"]
RoleLayout --> Sidebar["Navigation groups<br/>navigation.tsx"]
RoleLayout --> PageContent["Admin Pages"]
PageContent --> APIClient["Frontend API Clients"]
APIClient --> Backend["Express app.ts"]
Backend --> DB["Database (Prisma schema)"]
```

**Diagram sources**
- [main.tsx:71-107](file://frontend/src/main.tsx#L71-L107)
- [AdminLayout.tsx:12-18](file://frontend/src/layouts/AdminLayout.tsx#L12-L18)
- [RoleLayout.tsx:61-139](file://frontend/src/layouts/RoleLayout.tsx#L61-L139)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)

**Section sources**
- [main.tsx:71-107](file://frontend/src/main.tsx#L71-L107)
- [AdminLayout.tsx:12-18](file://frontend/src/layouts/AdminLayout.tsx#L12-L18)
- [RoleLayout.tsx:61-139](file://frontend/src/layouts/RoleLayout.tsx#L61-L139)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)

## Core Components
The admin feature set is organized into five functional areas:

- Master Data Management
  - DaftarBarang: Helm item registry with status lifecycle, batch linkage, mutasi (warehouse movement), search/filter, bulk actions, and live updates.
  - KelolaItem: Item catalog and metadata management.
  - VariantProduk: Product variant configuration accessed via settings routes.

- Production Planning
  - PlanProduction: Production order list, detail summary, capacity planning, schedule, dashboard, and material requirements.
  - BOM: Bill of Materials builder and hierarchy management.
  - RoutingProduksi: Visual production routing editor with stages, input/output item mapping, validation, and versioned saves.

- Inventory Management
  - StokItem: Per-item stock view per warehouse.
  - StokOpname: Stocktake sessions and adjustments.
  - InventoryLedger: Location ledger showing transfers, adjustments, and stock history.

- Quality Control
  - QualityControl: QC inspection and repair flows integrated with production routing and WIP.

- System Administration
  - KelolaUser: User account management.
  - KelolaKaryawan: Employee master data.
  - KelolaPermission: Role and permission matrix management.

These components share common patterns:
- Route registration under `/admin/*`.
- Navigation groups defined in `navigation.tsx`.
- Permission checks using client-side helpers and backend RBAC.
- API clients calling backend endpoints exposed by Express routes.

**Section sources**
- [main.tsx:78-106](file://frontend/src/main.tsx#L78-L106)
- [navigation.tsx:53-290](file://frontend/src/layouts/admin/navigation.tsx#L53-L290)

## Architecture Overview
The admin UI follows a layered architecture:

- Presentation Layer: React pages and reusable components render admin screens.
- Navigation Layer: `AdminLayout` and `RoleLayout` manage role gating, session checks, sidebar state, and command palette.
- Domain Layer: Feature-specific pages orchestrate business logic (e.g., PlanProduction tabs, RoutingProduksi validation).
- Integration Layer: Frontend API clients call backend REST endpoints.
- Persistence Layer: Prisma models and database tables store domain entities.

```mermaid
sequenceDiagram
participant User as "Admin User"
participant Router as "React Router"
participant Layout as "RoleLayout"
participant Page as "Admin Page"
participant API as "Frontend API Client"
participant Server as "Express app.ts"
participant DB as "Database"
User->>Router : Navigate to /admin/barang
Router->>Layout : Render AdminLayout + RoleLayout
Layout->>Layout : Check allowedRoles and session
Layout->>Page : Mount DaftarBarang
Page->>API : getBarangPage() / searchBarang()
API->>Server : GET /api/barang
Server->>DB : Query barang data
DB-->>Server : Rows + meta
Server-->>API : JSON response
API-->>Page : Data payload
Page-->>User : Render table, filters, actions
```

**Diagram sources**
- [main.tsx:78-80](file://frontend/src/main.tsx#L78-L80)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)
- [DaftarBarang.tsx:396-414](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L414)
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)

## Detailed Component Analysis

### Master Data Management

#### DaftarBarang (Helm Item Registry)
Purpose:
- Create, edit, delete helm items.
- Manage status transitions and notes.
- Link items to batches and variants.
- Record warehouse movements (mutasi).
- Search and filter by status, variant attributes, date range, warehouse, and flags like “no box” or “ever returned”.
- Bulk edit and bulk mutasi.
- Live updates via WebSocket events.

Key behaviors:
- Debounced search vs filtered pagination.
- Summary loading for status counts.
- Permission checks for create/edit/delete/mutasi.
- Error handling with user-facing messages.
- Export and import utilities.

Complex workflow example: Status change with note
```mermaid
flowchart TD
Start(["Open Edit Barang"]) --> Validate["Validate form fields"]
Validate --> Valid{"Valid?"}
Valid --> |No| ShowError["Show error message"]
Valid --> |Yes| BuildPayload["Build update payload"]
BuildPayload --> HasStatusChange{"Status changed?"}
HasStatusChange --> |Yes| AddNote["Require note if status changed"]
HasStatusChange --> |No| SkipNote["Skip note requirement"]
AddNote --> Submit["Submit updateBarang()"]
SkipNote --> Submit
Submit --> Success{"Success?"}
Success --> |Yes| Refresh["Refresh list and summary"]
Success --> |No| HandleError["Set CRUD error"]
Refresh --> End(["Done"])
HandleError --> End
```

**Diagram sources**
- [DaftarBarang.tsx:708-756](file://frontend/src/pages/admin/DaftarBarang.tsx#L708-L756)

**Section sources**
- [DaftarBarang.tsx:1-120](file://frontend/src/pages/admin/DaftarBarang.tsx#L1-L120)
- [DaftarBarang.tsx:250-343](file://frontend/src/pages/admin/DaftarBarang.tsx#L250-L343)
- [DaftarBarang.tsx:396-414](file://frontend/src/pages/admin/DaftarBarang.tsx#L396-L414)
- [DaftarBarang.tsx:454-458](file://frontend/src/pages/admin/DaftarBarang.tsx#L454-L458)
- [DaftarBarang.tsx:708-756](file://frontend/src/pages/admin/DaftarBarang.tsx#L708-L756)

#### KelolaItem (Item Catalog)
Purpose:
- Manage item master data used across inventory, BOM, and routing.
- Provide options for item types and attributes consumed by other modules.

Integration points:
- Used by RoutingProduksi to select input/output items.
- Consumed by BOM to define component hierarchies.
- Referenced by inventory pages for stock and ledger entries.

**Section sources**
- [main.tsx:93-94](file://frontend/src/main.tsx#L93-L94)
- [RoutingProduksi.tsx:131-135](file://frontend/src/pages/admin/RoutingProduksi.tsx#L131-L135)

#### VariantProduk (Product Variants)
Purpose:
- Configure product variants accessible through settings routes.
- Supplies variant options for DaftarBarang creation and filtering.

Navigation:
- Redirects from `/admin/variant-produk` to `/admin/pengaturan/variant-produk`.

**Section sources**
- [main.tsx:97-99](file://frontend/src/main.tsx#L97-L99)
- [navigation.tsx:255-275](file://frontend/src/layouts/admin/navigation.tsx#L255-L275)

### Production Planning

#### PlanProduction (Production Orders and Planning)
Purpose:
- List and manage production orders.
- View order summaries, capacities, schedules, dashboards, and material requirements.
- Create new orders and delete existing ones.

Data flow:
- Load orders list.
- Select an order; load summary and capacities based on active tab.
- Update UI state and navigate within sub-routes (`orders`, `master`, `kapasitas`, `jadwal`, `ringkasan`, `kebutuhan-material`, `dashboard`).

Complex workflow example: Order selection and tab switching
```mermaid
sequenceDiagram
participant User as "Planner"
participant Page as "PlanProduction"
participant API as "productionOrders API"
participant Router as "React Router"
User->>Page : Open PlanProduction
Page->>API : getProductionOrders()
API-->>Page : Orders list
User->>Page : Select order
Page->>Page : writeOrderParam(id)
Page->>Router : Navigate to /admin/plan-production/master?order=id
Page->>API : getProductionOrderSummary(id)
API-->>Page : Order summary
User->>Page : Switch to kapasitas tab
Page->>API : getProductionCapacities(id)
API-->>Page : Capacities
Page-->>User : Render selected tab content
```

**Diagram sources**
- [PlanProduction.tsx:337-352](file://frontend/src/pages/admin/PlanProduction.tsx#L337-L352)
- [PlanProduction.tsx:363-405](file://frontend/src/pages/admin/PlanProduction.tsx#L363-L405)
- [PlanProduction.tsx:422-425](file://frontend/src/pages/admin/PlanProduction.tsx#L422-L425)

**Section sources**
- [PlanProduction.tsx:271-356](file://frontend/src/pages/admin/PlanProduction.tsx#L271-L356)
- [PlanProduction.tsx:363-405](file://frontend/src/pages/admin/PlanProduction.tsx#L363-L405)
- [PlanProduction.tsx:407-425](file://frontend/src/pages/admin/PlanProduction.tsx#L407-L425)
- [PlanProduction.tsx:456-657](file://frontend/src/pages/admin/PlanProduction.tsx#L456-L657)

#### BOM (Bill of Materials Builder)
Purpose:
- Build and manage hierarchical BOM structures for products.
- Integrate with item catalog and variant configurations.

Implementation:
- Delegates to `BomBuilder` component.

**Section sources**
- [BOM.tsx:1-6](file://frontend/src/pages/admin/BOM.tsx#L1-L6)

#### RoutingProduksi (Production Routing Editor)
Purpose:
- Define production routing as ordered stages.
- Map input and output items per stage.
- Validate stage connectivity and item assignments.
- Save versioned routings and switch between versions.

Key behaviors:
- Fetch divisions, items, and existing routings.
- Convert stages to flow nodes and edges.
- Validate and display issues.
- Persist changes via `saveProductionRouting`.

Complex workflow example: Stage editing and save
```mermaid
flowchart TD
Start(["Open RoutingProduksi"]) --> Load["Fetch divisi, items, routings"]
Load --> Apply["Apply loaded data to stages"]
Apply --> EditStage["Edit stage inputs/outputs/division"]
EditStage --> Validate["Run validation"]
Validate --> Issues{"Issues found?"}
Issues --> |Yes| ShowErrors["Display validation issues"]
Issues --> |No| Save["Call saveProductionRouting()"]
ShowErrors --> EditStage
Save --> Reload["Reload data and apply updated routing"]
Reload --> End(["Done"])
```

**Diagram sources**
- [RoutingProduksi.tsx:131-146](file://frontend/src/pages/admin/RoutingProduksi.tsx#L131-L146)
- [RoutingProduksi.tsx:199-208](file://frontend/src/pages/admin/RoutingProduksi.tsx#L199-L208)
- [RoutingProduksi.tsx:340-379](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L379)

**Section sources**
- [RoutingProduksi.tsx:75-129](file://frontend/src/pages/admin/RoutingProduksi.tsx#L75-L129)
- [RoutingProduksi.tsx:131-161](file://frontend/src/pages/admin/RoutingProduksi.tsx#L131-L161)
- [RoutingProduksi.tsx:180-208](file://frontend/src/pages/admin/RoutingProduksi.tsx#L180-L208)
- [RoutingProduksi.tsx:340-379](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L379)

### Inventory Management

#### StokItem (Per-Item Stock View)
Purpose:
- Display stock balances per warehouse for a specific item.
- Support navigation from item master to stock details.

Integration:
- Accessed via `/admin/item/stok/:id`.

**Section sources**
- [main.tsx:93-94](file://frontend/src/main.tsx#L93-L94)

#### StokOpname (Stocktake)
Purpose:
- Conduct physical stock verification sessions.
- Record discrepancies and generate adjustments.

Integration:
- Registered under `/admin/stok-opname`.

**Section sources**
- [main.tsx:96-96](file://frontend/src/main.tsx#L96-L96)

#### InventoryLedger (Location Ledger)
Purpose:
- Track inventory movements including transfers and adjustments.
- Provide historical ledger entries per location.

Integration:
- Registered under `/admin/ledger-lokasi`.

**Section sources**
- [main.tsx:90-90](file://frontend/src/main.tsx#L90-L90)

### Quality Control

#### QualityControl
Purpose:
- Manage QC inspections, rejections, and repairs linked to production routing and WIP.
- Integrate with production realization and reporting.

Integration:
- Accessible via admin routes and production-related pages.

**Section sources**
- [main.tsx:104-105](file://frontend/src/main.tsx#L104-L105)

### System Administration

#### KelolaUser (User Management)
Purpose:
- Create, update, and deactivate user accounts.
- Assign roles and permissions.

Integration:
- Registered under `/admin/user`.

**Section sources**
- [main.tsx:85-85](file://frontend/src/main.tsx#L85-L85)

#### KelolaKaryawan (Employee Management)
Purpose:
- Maintain employee master data including division assignments.

Integration:
- Registered under `/admin/karyawan`.

**Section sources**
- [main.tsx:84-84](file://frontend/src/main.tsx#L84-L84)

#### KelolaPermission (Role & Permission Matrix)
Purpose:
- Manage roles, permissions, and status visibility matrices.
- Seed default permissions and grants.

Backend RBAC:
- Database models: `Role`, `Permission`, `RolePermission`, `RoleBarangStatusPermission`.
- API documentation covers endpoints for roles and permissions.

**Section sources**
- [main.tsx:86-86](file://frontend/src/main.tsx#L86-L86)
- [schema.prisma:162-207](file://backend/prisma/schema.prisma#L162-L207)
- [seed.ts:146-179](file://backend/prisma/seed.ts#L146-L179)
- [dokumentasi-api.md:250-264](file://backend/dokumentasi-api.md#L250-L264)

## Dependency Analysis
The admin pages depend on:
- Frontend routing and layout infrastructure.
- Navigation configuration defining menu groups and links.
- Backend API routes for data operations.
- Database schema for persistence.

```mermaid
graph LR
MainTSX["main.tsx routes"] --> AdminPages["Admin Pages"]
AdminPages --> Nav["navigation.tsx groups"]
AdminPages --> API["Backend Routes"]
API --> Schema["Prisma schema"]
```

**Diagram sources**
- [main.tsx:78-106](file://frontend/src/main.tsx#L78-L106)
- [navigation.tsx:53-290](file://frontend/src/layouts/admin/navigation.tsx#L53-L290)
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)
- [schema.prisma:162-207](file://backend/prisma/schema.prisma#L162-L207)

**Section sources**
- [main.tsx:78-106](file://frontend/src/main.tsx#L78-L106)
- [navigation.tsx:53-290](file://frontend/src/layouts/admin/navigation.tsx#L53-L290)
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)
- [schema.prisma:162-207](file://backend/prisma/schema.prisma#L162-L207)

## Performance Considerations
- Debounced search reduces unnecessary requests in DaftarBarang.
- Live socket batching merges rapid scan events to avoid request storms.
- Pagination and limit parameters prevent large payloads.
- Separate endpoints for search vs filtered queries optimize query paths.
- Lazy loading of detail and capacity data in PlanProduction avoids redundant calls.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication/session expired: RoleLayout redirects to login when session check fails.
- Permission denied: Client-side permission checks gate actions; backend authorization enforces access.
- Validation errors: RoutingProduksi displays global and per-stage issues before saving.
- Network failures: API clients surface errors to users; pages provide retry mechanisms where applicable.

**Section sources**
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)
- [RoutingProduksi.tsx:340-379](file://frontend/src/pages/admin/RoutingProduksi.tsx#L340-L379)

## Conclusion
The admin pages provide comprehensive support for managing master data, planning production, controlling inventory, ensuring quality, and administering users and permissions. The architecture leverages role-based layouts, clear navigation groups, and well-defined backend APIs. Complex workflows like production planning and routing configuration are implemented with robust validation, state management, and user feedback. For maintainability, keep API contracts aligned with TypeScript types, preserve permission-aware navigation, and follow existing component patterns.

[No sources needed since this section summarizes without analyzing specific files]