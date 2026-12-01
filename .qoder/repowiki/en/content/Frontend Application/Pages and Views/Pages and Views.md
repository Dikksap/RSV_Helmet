# Pages and Views

<cite>
**Referenced Files in This Document**
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [PublicLayout.tsx](file://frontend/src/layouts/PublicLayout.tsx)
- [AdminLayout.tsx](file://frontend/src/layouts/AdminLayout.tsx)
- [RoleLayout.tsx](file://frontend/src/layouts/RoleLayout.tsx)
- [navigation.tsx](file://frontend/src/layouts/admin/navigation.tsx)
- [RequireRole.tsx](file://frontend/src/components/RequireRole.tsx)
- [auth.ts](file://frontend/src/api/auth.ts)
- [Homepage.tsx](file://frontend/src/pages/admin/Homepage.tsx)
- [LandingPage.tsx](file://frontend/src/pages/public/LandingPage.tsx)
- [ProduksiHome.tsx](file://frontend/src/pages/produksi/ProduksiHome.tsx)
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
10. [Appendices](#appendices)

## Introduction
This document explains the pages and views layer of the RSV Helmet frontend application. It covers how public, admin, warehouse, and production pages are organized; how routing is configured; how role-based access control works; and how pages interact with API services and manage page-specific state. The goal is to help developers add new pages, wire them into navigation, and implement secure, maintainable workflows.

## Project Structure
The pages layer is grouped by audience and workflow:
- Public pages: landing, login, print manager, QR scanner, and request forms accessible without authentication or with minimal roles.
- Admin pages: management dashboards, master data, planning, reporting, and system configuration.
- Warehouse pages: inventory, stocktaking, item management, and material consumption for warehouse users.
- Production pages: daily production entry, routing/BOM reference, WIP/gudang stock overview, and reports.

```mermaid
graph TB
Router["React Router Routes<br/>frontend/src/main.tsx"] --> Public["Public Layout<br/>PublicLayout.tsx"]
Router --> AdminShell["Admin Shell<br/>AdminLayout.tsx + RoleLayout.tsx"]
Router --> GudangShell["Warehouse Shell<br/>GudangLayout.tsx"]
Router --> ProduksiRoute["Production Route<br/>ProduksiHome.tsx"]
Public --> PublicPages["Public Pages<br/>LandingPage, Login, PrintManager, ScanQr, PermintaanBarang"]
AdminShell --> AdminPages["Admin Pages<br/>Homepage, KelolaUser, DaftarBarang, LaporanProduksi, etc."]
GudangShell --> GudangPages["Warehouse Pages<br/>HomepageGudang, StokOpname, RiwayatMutasi, etc."]
ProduksiRoute --> ProduksiPages["Production Pages<br/>ProduksiHome.tsx"]
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [RoleLayout.tsx:61-312](file://frontend/src/layouts/RoleLayout.tsx#L61-L312)
- [ProduksiHome.tsx:1-525](file://frontend/src/pages/produksi/ProduksiHome.tsx#L1-L525)

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [App.tsx:1-4](file://frontend/src/App.tsx#L1-L4)

## Core Components
- Routing entry point: `main.tsx` defines all routes, layout wrappers, and route guards.
- Layouts:
  - `PublicLayout.tsx`: lightweight shell for public pages with optional top bar.
  - `AdminLayout.tsx`: admin shell that composes `RoleLayout` with admin navigation groups.
  - `RoleLayout.tsx`: shared authenticated shell with sidebar, topbar, command palette, session validation, and role checks.
- Page-level components:
  - `Homepage.tsx`: admin dashboard module index.
  - `LandingPage.tsx`: public landing with role-aware modules and quick actions.
  - `ProduksiHome.tsx`: production hub with tabs for recording output, history, routing/BOM, stock, and reports.

Key responsibilities:
- Routing and layout composition live in `main.tsx`.
- Authentication and authorization logic live in `auth.ts`, `RequireRole.tsx`, and `RoleLayout.tsx`.
- Navigation structure lives in `navigation.tsx`.

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [RoleLayout.tsx:61-312](file://frontend/src/layouts/RoleLayout.tsx#L61-L312)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)
- [Homepage.tsx:1-285](file://frontend/src/pages/admin/Homepage.tsx#L1-L285)
- [LandingPage.tsx:1-800](file://frontend/src/pages/public/LandingPage.tsx#L1-L800)
- [ProduksiHome.tsx:1-525](file://frontend/src/pages/produksi/ProduksiHome.tsx#L1-L525)

## Architecture Overview
The pages layer follows a layered architecture:
- Entry and routing: React Router in `main.tsx` selects layouts and pages.
- Layouts: Provide chrome (sidebar/topbar), global state, and role enforcement.
- Pages: Present domain data, collect user input, and call API clients.
- Auth and permissions: Centralized in `auth.ts`; enforced at route level via `RequireRole` and at shell level via `RoleLayout`.

```mermaid
sequenceDiagram
participant User as "User"
participant Router as "Routes (main.tsx)"
participant Layout as "RoleLayout / PublicLayout"
participant Page as "Page Component"
participant Auth as "auth.ts"
participant API as "Backend API"
User->>Router : Navigate to protected route
Router->>Layout : Render layout wrapper
Layout->>Auth : checkSession()
Auth-->>Layout : role or null
alt Unauthorized
Layout->>Router : Redirect to /login
else Authorized
Layout->>Page : Render page
Page->>API : Fetch data
API-->>Page : Data
Page-->>User : UI updates
end
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)
- [auth.ts:235-250](file://frontend/src/api/auth.ts#L235-L250)

## Detailed Component Analysis

### Routing Configuration
- Public routes: `/`, `/cetak-label`, `/live-view`, `/permintaan-barang`, `/permintaan-barang/pratinjau`, `/print_manager`, `/scan-qr`, `/profil`, `/login`.
- Admin routes: `/admin/*` under `AdminLayout` with `LiveSocketProvider`.
- Warehouse routes: `/gudang/*` under `GudangLayout` with `LiveSocketProvider`.
- Production routes: `/produksi/home` guarded by `RequireRole`.

Access patterns:
- Some public routes use `RequireRole` to restrict specific features (e.g., `/cetak-label`, `/scan-qr`).
- Profile access is restricted to selected roles.
- Production home requires `produksi` or `admin`.

```mermaid
flowchart TD
Start(["App start"]) --> Router["Routes (main.tsx)"]
Router --> Public["PublicLayout"]
Router --> Admin["AdminLayout + LiveSocketProvider"]
Router --> Gudang["GudangLayout + LiveSocketProvider"]
Router --> Produksi["ProduksiHome (RequireRole)"]
Public --> PublicRoutes["Public routes"]
Admin --> AdminRoutes["/admin/*"]
Gudang --> GudangRoutes["/gudang/*"]
Produksi --> ProdRoute["/produksi/home"]
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)

### Role-Based Access Control and Page Guards
Two layers protect routes:
- Route-level guard: `RequireRole` checks authentication and allowed roles before rendering children.
- Shell-level guard: `RoleLayout` validates current session and redirects unauthorized users to `/login`.

Authorization flow:
- `RequireRole` uses `isAuthenticated`, `getUser`, and `homeForRole`.
- `RoleLayout` calls `checkSession`, persists user and permissions, and navigates on failure.

```mermaid
flowchart TD
Enter(["Enter protected route"]) --> Guard["RequireRole"]
Guard --> AuthCheck{"Authenticated?"}
AuthCheck --> |No| Login["Navigate to /login"]
AuthCheck --> |Yes| RoleCheck{"Role allowed?"}
RoleCheck --> |No| Home["Navigate to homeForRole(role)"]
RoleCheck --> |Yes| Render["Render children"]
subgraph ShellGuard
Shell["RoleLayout"] --> Session["checkSession()"]
Session --> Valid{"Valid role?"}
Valid --> |No| Clear["clearAuth() -> /login?session=expired"]
Valid --> |Yes| Allow["Allow render"]
end
```

**Diagram sources**
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [auth.ts:235-327](file://frontend/src/api/auth.ts#L235-L327)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)

**Section sources**
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [auth.ts:235-327](file://frontend/src/api/auth.ts#L235-L327)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)

### Public Pages
- Landing page (`LandingPage.tsx`) presents role-aware modules, quick actions, and account menu. It reads current role from `getUser`, refreshes session via `checkSession`, and guides guests to login.
- Public layout (`PublicLayout.tsx`) provides a minimal header and hides it for certain routes like `/`, `/live-view`, `/login`, and request-related paths.

Data flow:
- Reads auth state from localStorage via `auth.ts`.
- Calls backend endpoints through `auth.ts` helpers for session and profile operations.

**Section sources**
- [LandingPage.tsx:1-800](file://frontend/src/pages/public/LandingPage.tsx#L1-L800)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [auth.ts:235-327](file://frontend/src/api/auth.ts#L235-L327)

### Admin Pages
- Admin shell (`AdminLayout.tsx`) composes `RoleLayout` with admin navigation groups defined in `navigation.tsx`.
- Admin homepage (`Homepage.tsx`) renders module sections derived from navigation definitions, supports search, and links to feature routes.

Navigation model:
- `NAV_MAIN` and groups like `BARANG_PRODUKSI`, `MANAJEMEN`, `WAREHOUSE`, `KARYAWAN`, `PENGATURAN`, `NAV_INTEGRASI` define labels, icons, and target routes.
- `RoleLayout` computes active items/groups and builds command palette entries.

**Section sources**
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)
- [Homepage.tsx:1-285](file://frontend/src/pages/admin/Homepage.tsx#L1-L285)
- [RoleLayout.tsx:191-200](file://frontend/src/layouts/RoleLayout.tsx#L191-L200)

### Production Pages
- Production home (`ProduksiHome.tsx`) is a tabbed workspace:
  - Record daily production using `HasilProduksiForm`.
  - View production history via `listHasilProduksi`.
  - Inspect active routing and BOM via `listProductionRoutings`.
  - Review WIP per division and total gudang stock via `getStokDivisi` and `getStokGudang`.
  - Open production reports via `LaporanProduksiContent`.

State management:
- Local state tracks active tab, selected division, pagination, loading, errors, and search filters.
- Master data is loaded once and refreshed via reload key.
- Division changes trigger parallel fetches for stock and history.

```mermaid
flowchart TD
Mount["Mount ProduksiHome"] --> LoadMaster["Load divisions, items, routings, variants, gudang stock"]
LoadMaster --> SelectDivisi["Select division"]
SelectDivisi --> FetchStockHistory["Fetch stokDivisi + listHasilProduksi"]
FetchStockHistory --> RenderTabs["Render tabs: produksi, riwayat, routing, stok, laporan"]
RenderTabs --> FormSubmit["Submit HasilProduksiForm"]
FormSubmit --> Refresh["Refresh reloadKey"]
Refresh --> FetchStockHistory
```

**Diagram sources**
- [ProduksiHome.tsx:73-137](file://frontend/src/pages/produksi/ProduksiHome.tsx#L73-L137)
- [ProduksiHome.tsx:185-188](file://frontend/src/pages/produksi/ProduksiHome.tsx#L185-L188)

**Section sources**
- [ProduksiHome.tsx:1-525](file://frontend/src/pages/produksi/ProduksiHome.tsx#L1-L525)

### Relationship Between Pages and Components
- Pages compose reusable components:
  - `ProduksiHome` composes `HasilProduksiForm` and `LaporanProduksiContent`.
  - `Homepage` renders navigation-driven module cards.
  - `LandingPage` composes module cards and modals for quick actions.
- Shared UI utilities:
  - Status options via `useStatusOptions`.
  - Live socket context via `LiveSocketProvider` for real-time updates in admin and warehouse shells.

**Section sources**
- [ProduksiHome.tsx:22-28](file://frontend/src/pages/produksi/ProduksiHome.tsx#L22-L28)
- [Homepage.tsx:16-41](file://frontend/src/pages/admin/Homepage.tsx#L16-L41)
- [LandingPage.tsx:1-800](file://frontend/src/pages/public/LandingPage.tsx#L1-L800)

## Dependency Analysis
High-level dependencies between pages, layouts, and auth:

```mermaid
graph LR
main_tsx["main.tsx"] --> PublicLayout_tsx["PublicLayout.tsx"]
main_tsx --> AdminLayout_tsx["AdminLayout.tsx"]
AdminLayout_tsx --> RoleLayout_tsx["RoleLayout.tsx"]
RequireRole_tsx["RequireRole.tsx"] --> auth_ts["auth.ts"]
RoleLayout_tsx --> auth_ts
Homepage_tsx["Homepage.tsx"] --> navigation_tsx["navigation.tsx"]
LandingPage_tsx["LandingPage.tsx"] --> auth_ts
ProduksiHome_tsx["ProduksiHome.tsx"] --> auth_ts
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [RoleLayout.tsx:61-312](file://frontend/src/layouts/RoleLayout.tsx#L61-L312)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [Homepage.tsx:16-41](file://frontend/src/pages/admin/Homepage.tsx#L16-L41)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)
- [LandingPage.tsx:1-800](file://frontend/src/pages/public/LandingPage.tsx#L1-L800)
- [ProduksiHome.tsx:1-525](file://frontend/src/pages/produksi/ProduksiHome.tsx#L1-L525)

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [RoleLayout.tsx:61-312](file://frontend/src/layouts/RoleLayout.tsx#L61-L312)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)

## Performance Considerations
- Avoid unnecessary re-renders in pages by keeping local state minimal and deriving values with `useMemo` where appropriate (as seen in `ProduksiHome`).
- Batch independent data loads using `Promise.all` to reduce waterfall requests (see master data loading in `ProduksiHome`).
- Use server-side pagination for large datasets (production history table).
- Keep layout-level effects focused on one concern (e.g., session validation, drawer/palette toggling) to prevent cascading updates.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Unauthorized redirect loop:
  - Ensure `checkSession` returns a valid role; otherwise `RoleLayout` clears auth and redirects to `/login?session=expired`.
  - Verify token presence and correct headers when calling protected endpoints.
- Missing role access:
  - Confirm the user’s role matches the required roles in `RequireRole` or route guards.
  - Check `homeForRole` mapping if redirection goes to an unexpected home.
- Avatar not updating:
  - After avatar upload/delete, ensure `updateStoredAvatarUrl` dispatches `rsv:avatar-updated` and that `RoleLayout` listens to it.
- Production form not refreshing:
  - After saving, verify `reloadKey` increments and triggers refetch of stock/history.

**Section sources**
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)
- [auth.ts:235-327](file://frontend/src/api/auth.ts#L235-L327)
- [ProduksiHome.tsx:185-188](file://frontend/src/pages/produksi/ProduksiHome.tsx#L185-L188)

## Conclusion
The pages and views layer is organized around clear boundaries: public-facing entry points, role-gated admin and warehouse shells, and specialized production workflows. Routing is centralized, role checks are enforced both at route and shell levels, and pages manage their own state while delegating persistence and networking to shared API clients. Following these patterns ensures consistent UX, robust security, and maintainable growth as new pages and features are added.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### How to Create a New Page
Steps:
1. Add a page component under the appropriate folder:
   - Public: `src/pages/public/YourPage.tsx`
   - Admin: `src/pages/admin/YourPage.tsx`
   - Warehouse: `src/pages/gudang/YourPage.tsx`
   - Production: `src/pages/produksi/YourPage.tsx`
2. Register the route in `main.tsx`:
   - Wrap with `PublicLayout` for public pages.
   - Place under `AdminLayout` or `GudangLayout` for protected areas.
   - Use `RequireRole` for role-scoped routes.
3. If the page belongs to admin navigation:
   - Add an entry to the relevant group in `navigation.tsx` (e.g., `MANAJEMEN`, `WAREHOUSE`).
4. Integrate with API services:
   - Import functions from `src/api/*` and handle loading/error states.
5. Manage page-specific state:
   - Use local state for UI state and derived values with `useMemo`.
   - Trigger refetches via reload keys or explicit refresh handlers.

Example references:
- Route registration pattern: see existing routes in `main.tsx`.
- Admin navigation entry: see groups in `navigation.tsx`.
- API integration and state: see `ProduksiHome.tsx`.

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)
- [ProduksiHome.tsx:73-137](file://frontend/src/pages/produksi/ProduksiHome.tsx#L73-L137)