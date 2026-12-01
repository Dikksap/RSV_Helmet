# Routing & Navigation

<cite>
**Referenced Files in This Document**
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [PublicLayout.tsx](file://frontend/src/layouts/PublicLayout.tsx)
- [AdminLayout.tsx](file://frontend/src/layouts/AdminLayout.tsx)
- [GudangLayout.tsx](file://frontend/src/layouts/GudangLayout.tsx)
- [RoleLayout.tsx](file://frontend/src/layouts/RoleLayout.tsx)
- [navigation.tsx](file://frontend/src/layouts/admin/navigation.tsx)
- [Sidebar.tsx](file://frontend/src/layouts/shell/Sidebar.tsx)
- [CommandPalette.tsx](file://frontend/src/layouts/shell/CommandPalette.tsx)
- [nav-utils.ts](file://frontend/src/layouts/shell/nav-utils.ts)
- [RequireRole.tsx](file://frontend/src/components/RequireRole.tsx)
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
This document explains the routing and navigation system for the application, focusing on:
- Role-based layout architecture for admin, warehouse (gudang), production, and public users
- Nested routing with protected routes and authentication guards
- Dynamic sidebar navigation and command palette
- Responsive navigation patterns for mobile devices
- URL parameter handling, query string management, and deep linking
- Guidelines for adding new routes while preserving security and consistency

The implementation uses React Router v6 with a layered approach:
- Top-level route configuration defines layout boundaries and role-scoped sections
- Layout components provide UI chrome (sidebar, topbar) and access control
- Navigation data structures drive dynamic menus and searchability

## Project Structure
At a high level:
- Entry point wires up routers and global providers
- Public routes are grouped under a minimal layout
- Admin and Warehouse routes are grouped under their respective layouts
- Production routes are conditionally guarded by role
- Shared shell components power sidebar, topbar, and command palette

```mermaid
graph TB
A["main.tsx<br/>Top-level Routes"] --> B["PublicLayout.tsx<br/>Public routes"]
A --> C["AdminLayout.tsx<br/>Admin routes"]
A --> D["GudangLayout.tsx<br/>Warehouse routes"]
A --> E["Production routes<br/>RequireRole guard"]
C --> F["RoleLayout.tsx<br/>Shell + Access Control"]
D --> F
F --> G["Sidebar.tsx<br/>Dynamic Menu"]
F --> H["CommandPalette.tsx<br/>Quick Navigation"]
F --> I["nav-utils.ts<br/>Matching & Palette Data"]
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:61-311](file://frontend/src/layouts/RoleLayout.tsx#L61-L311)
- [Sidebar.tsx:150-337](file://frontend/src/layouts/shell/Sidebar.tsx#L150-L337)
- [CommandPalette.tsx:17-186](file://frontend/src/layouts/shell/CommandPalette.tsx#L17-L186)
- [nav-utils.ts:1-73](file://frontend/src/layouts/shell/nav-utils.ts#L1-L73)

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [App.tsx:1-4](file://frontend/src/App.tsx#L1-L4)

## Core Components
- Route registry: centralizes all routes and assigns them to appropriate layouts
- Layouts:
  - PublicLayout: lightweight header and outlet for public pages
  - AdminLayout and GudangLayout: compose RoleLayout with role-specific menu definitions
  - RoleLayout: shared shell with auth checks, sidebar, topbar, command palette, and responsive drawer
- Shell utilities:
  - Sidebar: renders main items and grouped children; supports collapsed state and keyboard shortcuts
  - CommandPalette: searchable overlay for quick navigation
  - nav-utils: helpers for active item/group detection and palette entry generation
- Authorization:
  - RequireRole: component-level guard for route protection based on user roles

Key responsibilities:
- Role-based rendering: only allowed roles can enter protected areas
- Dynamic menu: menu structure is declarative and drives both sidebar and command palette
- Deep linking: nested routes preserve context and highlight correct menu items
- Mobile UX: collapsible sidebar becomes an overlay drawer on small screens

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:61-311](file://frontend/src/layouts/RoleLayout.tsx#L61-L311)
- [Sidebar.tsx:150-337](file://frontend/src/layouts/shell/Sidebar.tsx#L150-L337)
- [CommandPalette.tsx:17-186](file://frontend/src/layouts/shell/CommandPalette.tsx#L17-L186)
- [nav-utils.ts:1-73](file://frontend/src/layouts/shell/nav-utils.ts#L1-L73)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)

## Architecture Overview
The routing architecture separates concerns into three layers:
1. Route Registry (main.tsx): declares routes and wraps them with layout providers
2. Layout Layer: provides consistent chrome and enforces role-based access
3. Shell Layer: manages interactive features like sidebar, command palette, and responsive behavior

```mermaid
sequenceDiagram
participant U as "User"
participant RR as "React Router"
participant RL as "RoleLayout"
participant AUTH as "RequireRole / Auth Checks"
participant SID as "Sidebar"
participant CP as "CommandPalette"
U->>RR : Navigate to "/admin/home"
RR->>RL : Render AdminLayout -> RoleLayout
RL->>AUTH : Validate allowed roles and session
AUTH-->>RL : Allow or redirect to login
RL->>SID : Build menu from NAV_MAIN + groups
RL->>CP : Build palette entries for search
U->>CP : Press Ctrl+K
CP->>RR : Navigate to selected route
```

**Diagram sources**
- [main.tsx:71-107](file://frontend/src/main.tsx#L71-L107)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)
- [RequireRole.tsx:5-16](file://frontend/src/components/RequireRole.tsx#L5-L16)
- [Sidebar.tsx:234-263](file://frontend/src/layouts/shell/Sidebar.tsx#L234-L263)
- [CommandPalette.tsx:50-54](file://frontend/src/layouts/shell/CommandPalette.tsx#L50-L54)

## Detailed Component Analysis

### Role-Based Layout Architecture
- Public routes render under PublicLayout, which hides the topbar for specific paths and provides a simple header with branding.
- Admin routes render under AdminLayout, which composes RoleLayout with admin-specific menu definitions.
- Warehouse routes render under GudangLayout, which composes RoleLayout with warehouse-specific menu definitions.
- Production routes are guarded at the route level using RequireRole to restrict access to authorized roles.

Access control flow:
- RoleLayout validates that the current user’s role is allowed and verifies the session via an API call. If invalid, it redirects to login.
- RequireRole protects individual routes by checking authentication and role membership, redirecting to the appropriate home page if unauthorized.

Responsive behavior:
- On desktop, the sidebar is fixed and can be collapsed to icon-only mode.
- On mobile, the sidebar becomes a full-screen drawer with backdrop and focus management.

Keyboard shortcuts:
- Ctrl/Cmd + K toggles the command palette globally within the shell.

```mermaid
classDiagram
class RoleLayout {
+role : string
+allowedRoles? : string[]
+profileTo? : string
+brand : string
+subtitle : string
+titleFallback : string
+main : NavItem[]
+groups : NavGroup[]
+handleLogout()
}
class AdminLayout {
+render()
}
class GudangLayout {
+render()
}
class PublicLayout {
+render()
}
class Sidebar {
+brand : string
+subtitle : string
+main : NavItem[]
+groups : NavGroup[]
+pathname : string
+collapsed : boolean
+openGroups : Record<string, boolean>
+onToggleGroup(label)
+onOpenPalette()
+onNavigate()
+onClose()
+userName : string
+userRoleLabel : string
+avatarSrc : string | null
+profileTo : string
+onLogout()
+homeTo : string
}
class CommandPalette {
+entries : PaletteEntry[]
+onClose()
}
AdminLayout --> RoleLayout : "composes"
GudangLayout --> RoleLayout : "composes"
RoleLayout --> Sidebar : "renders"
RoleLayout --> CommandPalette : "renders"
PublicLayout ..> RoleLayout : "alternative layout"
```

**Diagram sources**
- [RoleLayout.tsx:17-27](file://frontend/src/layouts/RoleLayout.tsx#L17-L27)
- [AdminLayout.tsx:16-18](file://frontend/src/layouts/AdminLayout.tsx#L16-L18)
- [GudangLayout.tsx:4-14](file://frontend/src/layouts/GudangLayout.tsx#L4-L14)
- [PublicLayout.tsx:6-32](file://frontend/src/layouts/PublicLayout.tsx#L6-L32)
- [Sidebar.tsx:17-35](file://frontend/src/layouts/shell/Sidebar.tsx#L17-L35)
- [CommandPalette.tsx:12-15](file://frontend/src/layouts/shell/CommandPalette.tsx#L12-L15)

**Section sources**
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:61-311](file://frontend/src/layouts/RoleLayout.tsx#L61-L311)

### Nested Routing and Protected Routes
- Public routes include landing, label printing, live view, request forms, QR scanning, and profile. Some require specific roles.
- Admin routes cover dashboards, product lists, stock, archives, HR, permissions, settings, planning, SPK, integration, realization, reports, and routing.
- Warehouse routes mirror many admin capabilities scoped to inventory and operations.
- Production routes are guarded to allow only authorized roles.

Route protection examples:
- RequireRole wraps sensitive routes to enforce role checks and redirect unauthorized users.
- RoleLayout performs session validation and redirects expired sessions to login.

```mermaid
flowchart TD
Start(["User navigates"]) --> CheckAuth["Check authentication"]
CheckAuth --> |Not authenticated| Login["Redirect to /login"]
CheckAuth --> |Authenticated| CheckRole["Check required roles"]
CheckRole --> |Allowed| RenderPage["Render target page"]
CheckRole --> |Denied| RedirectHome["Redirect to role-appropriate home"]
```

**Diagram sources**
- [RequireRole.tsx:5-16](file://frontend/src/components/RequireRole.tsx#L5-L16)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)

### Sidebar Navigation and Dynamic Menu Generation
- The sidebar renders a primary list (main) and grouped sections (groups). Each group can be expanded/collapsed.
- Active highlighting is computed using pathname matching against each item’s path and end flag.
- Collapsed mode shows icons only and keeps accessibility labels intact.
- Group open state persists per role in localStorage and auto-expands the active group.

Menu data:
- Admin menu is defined in a dedicated file with clear grouping and descriptions.
- Warehouse menu is provided by its own navigation definition.

```mermaid
flowchart TD
A["Nav data (main + groups)"] --> B["buildPaletteEntries()"]
A --> C["findActiveItem() / findActiveGroup()"]
C --> D["Highlight active link"]
B --> E["CommandPalette results"]
```

**Diagram sources**
- [nav-utils.ts:10-26](file://frontend/src/layouts/shell/nav-utils.ts#L10-L26)
- [nav-utils.ts:52-72](file://frontend/src/layouts/shell/nav-utils.ts#L52-L72)
- [Sidebar.tsx:234-263](file://frontend/src/layouts/shell/Sidebar.tsx#L234-L263)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)

**Section sources**
- [Sidebar.tsx:150-337](file://frontend/src/layouts/shell/Sidebar.tsx#L150-L337)
- [nav-utils.ts:1-73](file://frontend/src/layouts/shell/nav-utils.ts#L1-L73)
- [navigation.tsx:1-290](file://frontend/src/layouts/admin/navigation.tsx#L1-L290)

### Command Palette for Quick Navigation
- Opened via Ctrl/Cmd + K or the sidebar search button.
- Filters entries by label, description, and group label.
- Supports keyboard navigation (arrow keys, Enter, Escape) and screen reader attributes.
- Navigates to the selected route and closes automatically.

```mermaid
sequenceDiagram
participant U as "User"
participant RP as "RoleLayout"
participant CP as "CommandPalette"
participant RR as "React Router"
U->>RP : Press Ctrl/Cmd + K
RP->>CP : Open palette with entries
U->>CP : Type query / navigate results
CP->>RR : Navigate to selected route
CP-->>RP : Close palette
```

**Diagram sources**
- [RoleLayout.tsx:164-173](file://frontend/src/layouts/RoleLayout.tsx#L164-L173)
- [CommandPalette.tsx:50-78](file://frontend/src/layouts/shell/CommandPalette.tsx#L50-L78)
- [CommandPalette.tsx:80-186](file://frontend/src/layouts/shell/CommandPalette.tsx#L80-L186)

**Section sources**
- [CommandPalette.tsx:1-186](file://frontend/src/layouts/shell/CommandPalette.tsx#L1-L186)
- [RoleLayout.tsx:164-173](file://frontend/src/layouts/RoleLayout.tsx#L164-L173)

### Responsive Navigation Patterns
- Desktop: fixed sidebar with optional collapse to icon-only width.
- Mobile: sidebar becomes a modal drawer with backdrop and focus trapping.
- Drawer opens/closes on navigation and respects Escape key.
- Body scroll is disabled when drawer/palette is open to prevent background scrolling.

**Section sources**
- [RoleLayout.tsx:148-162](file://frontend/src/layouts/RoleLayout.tsx#L148-L162)
- [RoleLayout.tsx:250-266](file://frontend/src/layouts/RoleLayout.tsx#L250-L266)
- [Sidebar.tsx:199-209](file://frontend/src/layouts/shell/Sidebar.tsx#L199-L209)

### URL Parameter Handling, Query Strings, and Deep Linking
- Nested routes support parameters (e.g., item stock detail under admin and warehouse).
- Query strings are preserved by default through React Router; consumers should read them from the location object within pages.
- Deep linking works across nested routes; active menu highlighting uses exact match or prefix match depending on the end flag.

Guidelines:
- Use end flags on leaf routes to ensure precise active state.
- Keep parent routes descriptive and stable to maintain breadcrumb/title accuracy.
- For dynamic segments (e.g., IDs), prefer semantic slugs where possible and validate inputs on the page level.

**Section sources**
- [main.tsx:94-94](file://frontend/src/main.tsx#L94-L94)
- [main.tsx:124-124](file://frontend/src/main.tsx#L124-L124)
- [nav-utils.ts:10-12](file://frontend/src/layouts/shell/nav-utils.ts#L10-L12)

### Adding New Routes: Guidelines and Security Controls
Follow these steps to add a new route consistently:
1. Define the route in the appropriate section of main.tsx:
   - Public routes under the PublicLayout block
   - Admin routes under the AdminLayout block
   - Warehouse routes under the GudangLayout block
   - Production routes with RequireRole guard
2. Add navigation entries:
   - For admin, extend the admin navigation file with new items and groups
   - For warehouse, update its navigation definition
3. Ensure active state:
   - Set end=true for leaf routes
   - Provide meaningful labels and descriptions for searchability
4. Enforce authorization:
   - Wrap sensitive routes with RequireRole specifying allowed roles
   - Rely on RoleLayout session checks for broader protection
5. Test deeply linked URLs and query parameters
6. Verify responsive behavior on mobile and keyboard accessibility

Security checklist:
- Always gate sensitive routes with RequireRole
- Avoid exposing internal routes without guards
- Validate and sanitize URL parameters in pages
- Log and handle session expiration gracefully

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [navigation.tsx:44-290](file://frontend/src/layouts/admin/navigation.tsx#L44-L290)

## Dependency Analysis
High-level dependencies among routing and navigation components:

```mermaid
graph LR
main_tsx["main.tsx"] --> public_layout["PublicLayout.tsx"]
main_tsx --> admin_layout["AdminLayout.tsx"]
main_tsx --> gudang_layout["GudangLayout.tsx"]
admin_layout --> role_layout["RoleLayout.tsx"]
gudang_layout --> role_layout
role_layout --> sidebar["Sidebar.tsx"]
role_layout --> cmd_palette["CommandPalette.tsx"]
role_layout --> nav_utils["nav-utils.ts"]
admin_nav["admin/navigation.tsx"] --> admin_layout
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:61-311](file://frontend/src/layouts/RoleLayout.tsx#L61-L311)
- [Sidebar.tsx:150-337](file://frontend/src/layouts/shell/Sidebar.tsx#L150-L337)
- [CommandPalette.tsx:17-186](file://frontend/src/layouts/shell/CommandPalette.tsx#L17-L186)
- [nav-utils.ts:1-73](file://frontend/src/layouts/shell/nav-utils.ts#L1-L73)
- [navigation.tsx:1-290](file://frontend/src/layouts/admin/navigation.tsx#L1-L290)

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:61-311](file://frontend/src/layouts/RoleLayout.tsx#L61-L311)
- [Sidebar.tsx:150-337](file://frontend/src/layouts/shell/Sidebar.tsx#L150-L337)
- [CommandPalette.tsx:17-186](file://frontend/src/layouts/shell/CommandPalette.tsx#L17-L186)
- [nav-utils.ts:1-73](file://frontend/src/layouts/shell/nav-utils.ts#L1-L73)
- [navigation.tsx:1-290](file://frontend/src/layouts/admin/navigation.tsx#L1-L290)

## Performance Considerations
- Menu computation is memoized to avoid unnecessary recalculations during navigation.
- Avatar loading is optimized with lazy fetching and cleanup of object URLs.
- Drawer and palette disable body scroll to prevent layout shifts.
- Keyboard event listeners are attached and detached properly to avoid memory leaks.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Unauthorized redirect loop:
  - Ensure RequireRole is applied to sensitive routes
  - Confirm RoleLayout session check is not conflicting with client-side guards
- Active menu not highlighting:
  - Verify end flag usage for leaf routes
  - Check matchesNav logic and ensure paths align with route definitions
- Command palette not opening:
  - Confirm keyboard listener is active and not blocked by other handlers
  - Verify entries are built from current menu data
- Mobile drawer not closing:
  - Ensure Escape handler is present and onClose is wired correctly
- Profile title override:
  - Note special handling for profile routes to set correct page title

**Section sources**
- [RequireRole.tsx:5-16](file://frontend/src/components/RequireRole.tsx#L5-L16)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)
- [nav-utils.ts:10-26](file://frontend/src/layouts/shell/nav-utils.ts#L10-L26)
- [CommandPalette.tsx:56-78](file://frontend/src/layouts/shell/CommandPalette.tsx#L56-L78)
- [RoleLayout.tsx:148-162](file://frontend/src/layouts/RoleLayout.tsx#L148-L162)
- [RoleLayout.tsx:196-199](file://frontend/src/layouts/RoleLayout.tsx#L196-L199)

## Conclusion
The routing and navigation system combines clear separation of concerns with robust access controls and a dynamic, accessible UI. Role-based layouts ensure secure, tailored experiences, while the sidebar and command palette provide efficient navigation. Following the guidelines for adding routes will maintain consistency, security, and usability across the application.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Example: Route Guard Implementation Pattern
- Protect a route by wrapping its element with RequireRole and specifying allowed roles
- Let RoleLayout perform session validation and redirect expired sessions

**Section sources**
- [RequireRole.tsx:5-16](file://frontend/src/components/RequireRole.tsx#L5-L16)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)