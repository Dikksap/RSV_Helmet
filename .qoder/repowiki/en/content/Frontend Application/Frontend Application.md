# Frontend Application

<cite>
**Referenced Files in This Document**
- [package.json](file://frontend/package.json)
- [vite.config.ts](file://frontend/vite.config.ts)
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [PublicLayout.tsx](file://frontend/src/layouts/PublicLayout.tsx)
- [AdminLayout.tsx](file://frontend/src/layouts/AdminLayout.tsx)
- [GudangLayout.tsx](file://frontend/src/layouts/GudangLayout.tsx)
- [RoleLayout.tsx](file://frontend/src/layouts/RoleLayout.tsx)
- [RequireRole.tsx](file://frontend/src/components/RequireRole.tsx)
- [LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [auth.ts](file://frontend/src/api/auth.ts)
- [errors.ts](file://frontend/src/api/errors.ts)
- [AppErrorBoundary.tsx](file://frontend/src/components/AppErrorBoundary.tsx)
</cite>

## Table of Contents
1. Introduction
2. Project Structure
3. Core Components
4. Architecture Overview
5. Detailed Component Analysis
6. Dependency Analysis
7. Performance Considerations
8. Troubleshooting Guide
9. Conclusion
10. Appendices

## Introduction
This document describes the RSV Helmet frontend application built with React 19 and Vite. It explains the application architecture, component hierarchy, state management approach, routing structure, layout system for roles (admin, warehouse, production), device support (web, desktop via Electron, mobile via Capacitor), component library organization, API client layer, error handling, real-time socket integration, responsive design guidelines, accessibility practices, performance optimization, and practical examples for extending the app.

## Project Structure
The frontend is organized into clear layers:
- Entry point and routing: main.tsx defines routes and wraps the app with providers and error boundaries.
- Layouts: PublicLayout for public pages; AdminLayout and GudangLayout for role-based dashboards; RoleLayout provides shared shell behavior.
- Pages: Feature-specific page components under pages/admin, pages/gudang, pages/produksi, and pages/public.
- Components: Shared UI components under components, including domain-specific modules like PermintaanBarang, admin/*, produksi/*, and public/*.
- API layer: Domain-scoped API clients under api/, centralized auth and error utilities.
- Real-time: WebSocket context and hook for live updates.
- Build configuration: Vite config with Tailwind, React Compiler, and manual chunking.

```mermaid
graph TB
A["main.tsx<br/>Routes + Providers"] --> B["PublicLayout.tsx"]
A --> C["AdminLayout.tsx"]
A --> D["GudangLayout.tsx"]
C --> E["RoleLayout.tsx"]
D --> E
F["components/RequireRole.tsx"] --> A
G["lib/LiveSocketContext.tsx"] --> C
G --> D
H["api/auth.ts"] --> F
I["api/errors.ts"] --> H
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)

**Section sources**
- [package.json:1-122](file://frontend/package.json#L1-L122)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [main.tsx:1-164](file://frontend/src/main.tsx#L1-L164)

## Core Components
- Routing and entrypoint: main.tsx sets up BrowserRouter or HashRouter (for Electron), mounts AppErrorBoundary, DevWatermark, ApiConnectionNotice, and defines all routes grouped by layout.
- Layouts:
  - PublicLayout.tsx renders a minimal header for selected routes and an Outlet for public pages.
  - AdminLayout.tsx and GudangLayout.tsx compose RoleLayout with role-specific navigation groups and branding.
  - RoleLayout.tsx implements the shared shell: sidebar, topbar, command palette, drawer on mobile, route guards, session checks, and keyboard shortcuts.
- Access control: RequireRole.tsx protects routes based on authentication and allowed roles, redirecting to login or role home.
- Real-time: LiveSocketContext.tsx manages WebSocket lifecycle, connection status, and subscription callbacks; useLiveSocket.ts provides a lightweight hook for specific event prefixes.
- API client: auth.ts centralizes HTTP calls, token management, profile/avatar operations, permissions, and redirects; errors.ts standardizes error messages and connection events.
- Error boundary: AppErrorBoundary.tsx catches render errors and shows a user-friendly recovery UI.

**Section sources**
- [main.tsx:1-164](file://frontend/src/main.tsx#L1-L164)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [AppErrorBoundary.tsx:1-55](file://frontend/src/components/AppErrorBoundary.tsx#L1-L55)

## Architecture Overview
The application uses a layered architecture:
- Presentation layer: React components and layouts.
- Routing layer: react-router-dom with role-scoped route groups.
- State layer: Local storage for auth/session, Context for live sockets, and component-level state.
- Integration layer: API client for REST endpoints and WebSocket for real-time events.
- Infrastructure: Vite build toolchain, Tailwind CSS, optional Electron/Capacitor packaging.

```mermaid
graph TB
subgraph "Presentation"
RL["RoleLayout.tsx"]
PL["PublicLayout.tsx"]
AL["AdminLayout.tsx"]
GL["GudangLayout.tsx"]
RR["RequireRole.tsx"]
end
subgraph "Routing"
RT["main.tsx Routes"]
end
subgraph "State"
LSC["LiveSocketContext.tsx"]
ULS["useLiveSocket.ts"]
AUTH["auth.ts (localStorage)"]
end
subgraph "Integration"
API["REST API (auth.ts)"]
WS["WebSocket (LiveSocketContext.tsx)"]
end
RT --> PL
RT --> AL
RT --> GL
AL --> RL
GL --> RL
RR --> RT
RL --> AUTH
RL --> LSC
LSC --> WS
AUTH --> API
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)

## Detailed Component Analysis

### Routing and Layout System
- main.tsx defines three major route groups:
  - Public routes under PublicLayout.
  - Admin routes wrapped with LiveSocketProvider and AdminLayout.
  - Warehouse routes wrapped with LiveSocketProvider and GudangLayout.
  - Production route protected by RequireRole for roles ["produksi", "admin"].
- Layout composition:
  - PublicLayout.tsx conditionally hides the top bar for certain paths and renders Outlet.
  - AdminLayout.tsx and GudangLayout.tsx configure RoleLayout with role, brand, subtitle, main menu, and navigation groups.
  - RoleLayout.tsx handles:
    - Role authorization and session validation.
    - Sidebar collapse state persisted per role.
    - Mobile drawer with focus trapping and Escape key handling.
    - Command palette with keyboard shortcut Ctrl/Cmd+K.
    - Page title resolution and profile route detection.
    - Logout flow integrating backend logout and Firebase sign-out.

```mermaid
sequenceDiagram
participant Router as "main.tsx"
participant Layout as "RoleLayout.tsx"
participant Auth as "auth.ts"
participant WS as "LiveSocketContext.tsx"
Router->>Layout : Render role-scoped route
Layout->>Auth : checkSession()
Auth-->>Layout : role or null
Layout->>Layout : Redirect to /login if unauthorized
Layout->>WS : Provide LiveSocketContext
WS-->>Layout : isConnected flag
Layout->>Layout : Render Sidebar/Topbar/Outlet
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [RoleLayout.tsx:100-139](file://frontend/src/layouts/RoleLayout.tsx#L100-L139)
- [LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [auth.ts:235-250](file://frontend/src/api/auth.ts#L235-L250)

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)

### Access Control and Role-Based Navigation
- RequireRole.tsx enforces authentication and role membership before rendering protected content.
- RoleLayout.tsx validates allowedRoles against current user and navigates to login when unauthorized.
- homeForRole(auth.ts) maps roles to default landing routes.

```mermaid
flowchart TD
Start(["Route Guard"]) --> CheckAuth["Check isAuthenticated()"]
CheckAuth --> |No| ToLogin["Navigate to /login"]
CheckAuth --> |Yes| CheckRole["Check role in allowed roles"]
CheckRole --> |No| ToHome["Navigate to homeForRole(role)"]
CheckRole --> |Yes| RenderChildren["Render children"]
```

**Diagram sources**
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [auth.ts:319-327](file://frontend/src/api/auth.ts#L319-L327)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)

**Section sources**
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [auth.ts:319-327](file://frontend/src/api/auth.ts#L319-L327)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)

### Real-Time Socket Integration
- LiveSocketContext.tsx:
  - Establishes WebSocket connection using VITE_WS_URL.
  - Manages open/close/error events and auto-reconnect with delay.
  - Parses JSON messages and normalizes payload with type/message/data fields.
  - Provides subscribe(callback) for components to listen to events.
- useLiveSocket.ts:
  - Lightweight hook that connects to WebSocket and triggers callback for specific event prefixes (e.g., barang., product., variant.).

```mermaid
sequenceDiagram
participant Comp as "Component"
participant LSC as "LiveSocketContext.tsx"
participant WS as "WebSocket"
Comp->>LSC : subscribe(onMessage)
LSC->>WS : new WebSocket(SOCKET_URL)
WS-->>LSC : open/close/error/message
LSC-->>Comp : invoke callback(payload)
Note over LSC,WS : Auto-reconnect on close with delay
```

**Diagram sources**
- [LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

**Section sources**
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

### API Client Layer and Error Handling
- Centralized fetch wrapper authFetch in auth.ts:
  - Reports connection status via CustomEvent.
  - Normalizes network errors and HTTP errors using errors.ts helpers.
- Authentication flows:
  - login, loginWithGoogle, logout, updateProfile.
  - Session validation via checkSession.
  - Token and user persistence in localStorage.
  - Profile avatar retrieval/upload/delete with local cache.
- Error utilities:
  - getApiErrorMessage for TypeError fallback.
  - getHttpErrorMessage for server-side messages and status codes.
  - reportApiConnection dispatches window events for UI notices.

```mermaid
flowchart TD
CallAPI["authFetch(path, init)"] --> TryFetch["try fetch(VITE_API_URL + path)"]
TryFetch --> Success{"Response ok?"}
Success --> |Yes| ReportOK["reportApiConnection(null)"]
ReportOK --> ReturnResp["return Response"]
Success --> |No| HandleErr["getApiErrorMessage(error, fallback)"]
HandleErr --> ReportErr["reportApiConnection(message)"]
ReportErr --> ThrowErr["throw Error(message)"]
```

**Diagram sources**
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)

**Section sources**
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)

### Error Boundary and Global Error Handling
- AppErrorBoundary.tsx:
  - Catches render-time errors and displays a friendly message with reload and back-to-home actions.
  - Logs detailed error info to console for debugging.

**Section sources**
- [AppErrorBoundary.tsx:1-55](file://frontend/src/components/AppErrorBoundary.tsx#L1-L55)

## Dependency Analysis
Key dependencies and their roles:
- React 19 and React DOM for UI framework.
- react-router-dom for routing.
- Vite for build tooling and development server.
- Tailwind CSS for styling.
- Electron and Capacitor for desktop/mobile packaging.
- Firebase for Google authentication.
- Chart.js and related libraries for data visualization.
- jsPDF, xlsx, QRCode, Barcode for reporting and scanning features.

```mermaid
graph LR
React["React 19"] --> App["RSV Helmet Frontend"]
Router["react-router-dom"] --> App
Vite["Vite"] --> App
Tailwind["Tailwind CSS"] --> App
Electron["Electron"] --> App
Capacitor["Capacitor"] --> App
Firebase["Firebase"] --> App
Charts["Chart.js"] --> App
PDF["jsPDF/xlsx"] --> App
```

**Diagram sources**
- [package.json:62-120](file://frontend/package.json#L62-L120)

**Section sources**
- [package.json:1-122](file://frontend/package.json#L1-L122)

## Performance Considerations
- Build optimizations:
  - Manual chunks for large libraries (xlsx, vendor) to improve caching and load times.
  - React Compiler preset enabled via Babel plugin for optimized re-renders.
  - Optimized dependency inclusion for heavy libs.
- Runtime considerations:
  - Use memoization and stable references in components where appropriate.
  - Avoid unnecessary re-renders by leveraging context wisely and minimizing provider scope.
  - Prefer lazy loading for heavy pages if needed.
- Network efficiency:
  - Reuse authenticated headers and minimize redundant requests.
  - Cache avatars locally to reduce repeated downloads.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Backend unreachable:
  - The app reports connection status via CustomEvent; UI can display notices.
  - Verify VITE_API_URL and server availability.
- WebSocket connectivity:
  - Ensure VITE_WS_URL points to a running WebSocket server.
  - Check browser console for connection errors; auto-reconnect is implemented.
- Authentication failures:
  - On 401 responses, the app clears auth and redirects to login.
  - Clear localStorage if stuck in invalid state.
- Render errors:
  - AppErrorBoundary shows a recovery UI; reload or navigate home.

**Section sources**
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [auth.ts:139-153](file://frontend/src/api/auth.ts#L139-L153)
- [AppErrorBoundary.tsx:1-55](file://frontend/src/components/AppErrorBoundary.tsx#L1-L55)

## Conclusion
The RSV Helmet frontend is a well-structured React 19 application with clear separation of concerns across routing, layouts, components, API integration, and real-time communication. Role-based layouts and access control provide tailored experiences for admin, warehouse, and production users. The API client and error utilities offer consistent error handling and connection awareness. With Vite optimizations and responsive design patterns, the app supports web, desktop, and mobile environments effectively.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Guidelines for Responsive Design and Accessibility
- Responsive design:
  - Use Tailwind utility classes for breakpoints and flexible layouts.
  - Ensure touch-friendly controls and readable typography on small screens.
- Accessibility:
  - Include skip links and semantic landmarks.
  - Provide aria attributes for dialogs and menus.
  - Ensure keyboard navigation and focus management.

[No sources needed since this section provides general guidance]

### Examples: Adding New Pages, Components, and Integrating APIs

- Add a new page:
  - Create a page component under the appropriate folder (e.g., pages/admin/NewPage.tsx).
  - Register a route in main.tsx within the relevant layout group.
  - If the page requires authentication or role restrictions, wrap it with RequireRole.

- Add a shared component:
  - Place reusable UI components under components/ with descriptive names.
  - Export them from a barrel file if needed for cleaner imports.

- Integrate with backend APIs:
  - Create or extend a module in api/ for the domain (e.g., newItem.ts).
  - Use authFetch or helper functions from auth.ts for authenticated requests.
  - Handle errors using getHttpErrorMessage and reportApiConnection for connection feedback.

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)