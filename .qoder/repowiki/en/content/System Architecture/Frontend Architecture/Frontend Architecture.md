# Frontend Architecture

<cite>
**Referenced Files in This Document**
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [vite.config.ts](file://frontend/vite.config.ts)
- [package.json](file://frontend/package.json)
- [PublicLayout.tsx](file://frontend/src/layouts/PublicLayout.tsx)
- [AdminLayout.tsx](file://frontend/src/layouts/AdminLayout.tsx)
- [GudangLayout.tsx](file://frontend/src/layouts/GudangLayout.tsx)
- [RoleLayout.tsx](file://frontend/src/layouts/RoleLayout.tsx)
- [RequireRole.tsx](file://frontend/src/components/RequireRole.tsx)
- [auth.ts](file://frontend/src/api/auth.ts)
- [errors.ts](file://frontend/src/api/errors.ts)
- [LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [capacitor.config.ts](file://frontend/capacitor.config.ts)
- [main.cjs](file://frontend/electron/main.cjs)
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
This document describes the frontend architecture for a React 19 application built with Vite. The app uses a component-based structure, role-aware layouts, and an API client layer organized by domain modules. It supports multi-platform deployment to web browsers, desktop via Electron, and mobile via Capacitor. Real-time updates are provided through WebSocket integration. The layout system routes users based on roles such as admin, warehouse (gudang), production (produksi), and public-facing flows.

## Project Structure
The frontend is organized into clear layers:
- Entry point and routing configuration
- Layouts per role and shared shell components
- Domain-specific API modules
- Shared libraries for real-time features and utilities
- Platform-specific configurations for Electron and Capacitor

```mermaid
graph TB
A["Entry<br/>main.tsx"] --> B["Router & Routes"]
B --> C["PublicLayout"]
B --> D["AdminLayout"]
B --> E["GudangLayout"]
D --> F["RoleLayout"]
E --> F
F --> G["Shell: Sidebar, Topbar, CommandPalette"]
B --> H["RequireRole"]
H --> I["Auth Client<br/>api/auth.ts"]
I --> J["Error Helpers<br/>api/errors.ts"]
D -.-> K["LiveSocketProvider"]
E -.-> K
L["Electron Main<br/>electron/main.cjs"] --> A
M["Capacitor Config<br/>capacitor.config.ts"] --> A
N["Vite Config<br/>vite.config.ts"] --> A
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)

**Section sources**
- [main.tsx:1-164](file://frontend/src/main.tsx#L1-L164)
- [App.tsx:1-4](file://frontend/src/App.tsx#L1-L4)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [package.json:1-122](file://frontend/package.json#L1-L122)

## Core Components
- Routing and entrypoint:
  - main.tsx defines global routes, wraps protected sections with LiveSocketProvider, and selects HashRouter for Electron or BrowserRouter for web.
  - App.tsx re-exports PublicLayout for legacy imports.
- Layouts:
  - PublicLayout provides a minimal header and content area for public pages.
  - AdminLayout and GudangLayout compose RoleLayout with role-specific navigation groups.
  - RoleLayout implements authentication checks, sidebar state, command palette, and responsive drawer behavior.
- Authorization:
  - RequireRole guards route-level access based on user roles.
  - auth.ts manages token storage, session validation, profile/avatar operations, and permission helpers.
- Real-time:
  - LiveSocketContext provides a centralized WebSocket connection with subscription support.
  - useLiveSocket offers a lightweight hook for specific live event triggers.
- Error handling:
  - errors.ts centralizes network error messages and emits connection status events.

**Section sources**
- [main.tsx:57-164](file://frontend/src/main.tsx#L57-L164)
- [App.tsx:1-4](file://frontend/src/App.tsx#L1-L4)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

## Architecture Overview
The application follows a layered architecture:
- Presentation layer: React components and layouts
- Routing layer: react-router-dom with role-scoped route groups
- State layer: Local storage for auth/session, context providers for live socket
- API layer: Domain-specific modules using fetch with centralized error handling
- Platform adapters: Electron main process and Capacitor configuration

```mermaid
graph TB
subgraph "Presentation"
RL["RoleLayout"]
PL["PublicLayout"]
AL["AdminLayout"]
GL["GudangLayout"]
end
subgraph "Routing"
RT["Routes<br/>main.tsx"]
RR["RequireRole"]
end
subgraph "State"
LS["LiveSocketContext"]
US["useLiveSocket"]
end
subgraph "API"
AU["auth.ts"]
ER["errors.ts"]
end
subgraph "Platform"
EL["electron/main.cjs"]
CP["capacitor.config.ts"]
VT["vite.config.ts"]
end
RT --> PL
RT --> AL
RT --> GL
AL --> RL
GL --> RL
RT --> RR
RR --> AU
AU --> ER
AL -.-> LS
GL -.-> LS
LS --> US
EL --> RT
CP --> RT
VT --> RT
```

**Diagram sources**
- [main.tsx:57-164](file://frontend/src/main.tsx#L57-L164)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)

## Detailed Component Analysis

### Routing and Layout System
- Global routes are defined in main.tsx under three major sections:
  - Public routes under PublicLayout
  - Admin routes wrapped with LiveSocketProvider and AdminLayout
  - Warehouse routes wrapped with LiveSocketProvider and GudangLayout
- Role-based protection:
  - RequireRole guards individual routes and redirects unauthorized users to login or their role home.
- Layout composition:
  - RoleLayout renders a consistent shell with sidebar, topbar, and command palette, and enforces role authorization.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Router as "React Router"
participant Guard as "RequireRole"
participant Auth as "auth.ts"
participant Layout as "RoleLayout"
participant Page as "Page Component"
Browser->>Router : Navigate to /admin/*
Router->>Guard : Check roles
Guard->>Auth : isAuthenticated()
Auth-->>Guard : boolean
alt Unauthorized
Guard-->>Router : Redirect to /login
else Authorized
Router->>Layout : Render AdminLayout
Layout->>Layout : Validate allowedRoles
Layout->>Auth : checkSession()
Auth-->>Layout : current role
Layout-->>Router : Render Outlet
Router->>Page : Render target page
end
```

**Diagram sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [auth.ts:235-249](file://frontend/src/api/auth.ts#L235-L249)
- [RoleLayout.tsx:123-139](file://frontend/src/layouts/RoleLayout.tsx#L123-L139)

**Section sources**
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)

### Authentication and Authorization Flow
- Token and user data are persisted in localStorage.
- Session validation occurs on layout mount and route changes.
- Profile avatar fetching includes local caching and refresh events.
- Permission helpers allow fine-grained UI gating.

```mermaid
flowchart TD
Start(["Start"]) --> GetToken["Get token from localStorage"]
GetToken --> HasToken{"Has token?"}
HasToken --> |No| ClearAuth["Clear auth state"]
ClearAuth --> RedirectLogin["Redirect to /login"]
HasToken --> |Yes| FetchMe["Call /auth/me"]
FetchMe --> Ok{"Response OK?"}
Ok --> |No| Handle401["Handle 401 -> redirect login"]
Ok --> |Yes| UpdateStore["Update user + permissions in localStorage"]
UpdateStore --> DispatchEvent["Dispatch rsv:auth-updated"]
DispatchEvent --> End(["End"])
```

**Diagram sources**
- [auth.ts:235-249](file://frontend/src/api/auth.ts#L235-L249)
- [auth.ts:270-299](file://frontend/src/api/auth.ts#L270-L299)
- [auth.ts:311-327](file://frontend/src/api/auth.ts#L311-L327)

**Section sources**
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)

### Real-Time WebSocket Integration
- LiveSocketContext maintains a single WebSocket connection with automatic reconnection and subscriber management.
- useLiveSocket provides a simpler hook for components that only need to trigger updates on specific event prefixes.

```mermaid
sequenceDiagram
participant Provider as "LiveSocketProvider"
participant WS as "WebSocket"
participant Subscribers as "Subscribers Set"
participant Consumer as "Component using useLiveSocket"
Provider->>WS : Connect(SOCKET_URL)
WS-->>Provider : open
Provider->>Provider : setIsConnected(true)
WS-->>Provider : message(JSON)
Provider->>Subscribers : notify(payload)
Consumer->>Consumer : useEffect(onEvent)
Consumer->>WS : connect()
WS-->>Consumer : message(event.type starts with prefix)
Consumer->>Consumer : call onEvent()
```

**Diagram sources**
- [LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [useLiveSocket.ts:11-71](file://frontend/src/lib/useLiveSocket.ts#L11-L71)

**Section sources**
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

### Multi-Platform Deployment Strategy
- Web:
  - Vite dev server and build pipeline configured in vite.config.ts.
  - Uses BrowserRouter for standard web deployments.
- Desktop (Electron):
  - electron/main.cjs creates a BrowserWindow, loads built assets or dev server, handles auto-updates via electron-updater, and exposes IPC handlers.
  - main.tsx switches to HashRouter when running under file protocol.
- Mobile (Capacitor):
  - capacitor.config.ts sets app metadata and webDir; optional live reload via CAP_LIVE environment variable.

```mermaid
graph LR
Dev["Vite Dev Server"] --> Web["Web Browser"]
Build["Vite Build"] --> Electron["Electron App"]
Build --> Capacitor["Capacitor Android App"]
Electron --> Renderer["Renderer Process"]
Renderer --> Backend["Backend API"]
Capacitor --> WebView["Android WebView"]
WebView --> Backend
```

**Diagram sources**
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [main.cjs:87-148](file://frontend/electron/main.cjs#L87-L148)
- [main.cjs:213-237](file://frontend/electron/main.cjs#L213-L237)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [main.tsx:144-164](file://frontend/src/main.tsx#L144-L164)

**Section sources**
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [main.tsx:144-164](file://frontend/src/main.tsx#L144-L164)

### Responsive Design Patterns and Component Composition
- Layouts use Tailwind utility classes for responsive spacing, widths, and visibility toggles.
- RoleLayout provides a collapsible sidebar with hover-to-expand behavior and a mobile drawer overlay.
- PublicLayout conditionally hides the top bar for specific routes.
- Shell components (Sidebar, Topbar, CommandPalette) are reused across role layouts.

**Section sources**
- [RoleLayout.tsx:212-306](file://frontend/src/layouts/RoleLayout.tsx#L212-L306)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)

### API Client Layer Architecture
- Domain modules:
  - Each feature has a dedicated module under src/api (e.g., auth.ts, barang.ts, item.ts).
- Centralized HTTP helper:
  - authFetch wraps fetch calls, reports connection status, and throws standardized errors.
- Error handling:
  - errors.ts provides getApiErrorMessage and getHttpErrorMessage, and emits connection events.
- Auth flow:
  - login, logout, Google sign-in, session check, profile/avatar CRUD, and permission helpers.

```mermaid
flowchart TD
Call["Domain API Call"] --> Wrap["authFetch(path, init)"]
Wrap --> TryFetch["try { fetch }"]
TryFetch --> Success{"Success?"}
Success --> |Yes| ReportOK["reportApiConnection(null)"]
ReportOK --> ReturnResp["Return Response"]
Success --> |No| ReportErr["reportApiConnection(message)"]
ReportErr --> ThrowErr["Throw standardized Error"]
```

**Diagram sources**
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)

**Section sources**
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)

## Dependency Analysis
- main.tsx depends on:
  - Layouts (PublicLayout, AdminLayout, GudangLayout)
  - Pages (various feature pages)
  - Providers (LiveSocketProvider)
  - Utilities (RequireRole, AppErrorBoundary, ApiConnectionNotice)
- Layouts depend on:
  - RoleLayout for common shell behavior
  - Navigation definitions (admin/navigation.tsx, gudang/navigation.tsx)
- API layer depends on:
  - errors.ts for consistent error messaging
  - firebase.ts for Google sign-in/sign-out
- Platform configs:
  - vite.config.ts controls base path, plugins, and build output
  - package.json scripts orchestrate dev, build, Electron, and Capacitor workflows

```mermaid
graph TB
M["main.tsx"] --> L1["PublicLayout.tsx"]
M --> L2["AdminLayout.tsx"]
M --> L3["GudangLayout.tsx"]
L2 --> R["RoleLayout.tsx"]
L3 --> R
R --> S["Shell Components"]
M --> P["Pages"]
M --> U["RequireRole.tsx"]
U --> A["auth.ts"]
A --> E["errors.ts"]
V["vite.config.ts"] --> M
PKG["package.json"] --> M
```

**Diagram sources**
- [main.tsx:1-164](file://frontend/src/main.tsx#L1-L164)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [package.json:1-122](file://frontend/package.json#L1-L122)

**Section sources**
- [main.tsx:1-164](file://frontend/src/main.tsx#L1-L164)
- [package.json:1-122](file://frontend/package.json#L1-L122)

## Performance Considerations
- Code splitting:
  - manualChunks separates vendor and xlsx bundles to reduce initial load.
- Optimization:
  - optimizeDeps includes heavy dependencies like xlsx for faster cold start.
- Runtime:
  - StrictMode enabled during development to catch potential issues early.
- Platform-specific router:
  - HashRouter avoids SPA routing issues in Electron’s file protocol.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- API connectivity:
  - Use reportApiConnection to emit connection status events and display notices via ApiConnectionNotice.
- Authentication failures:
  - checkSession returns null on 401; RoleLayout redirects to login with session expired flag.
- WebSocket issues:
  - LiveSocketProvider automatically reconnects after delays; verify SOCKET_URL and backend availability.
- Electron packaging:
  - Ensure dist/app/index.html is loaded correctly and auto-update endpoints are reachable.

**Section sources**
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [auth.ts:235-249](file://frontend/src/api/auth.ts#L235-L249)
- [LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [main.cjs:213-237](file://frontend/electron/main.cjs#L213-L237)

## Conclusion
The frontend architecture combines a clear separation of concerns with robust role-based routing, centralized state and real-time capabilities, and a flexible API client layer. Multi-platform deployment is supported through Vite, Electron, and Capacitor, enabling consistent experiences across web, desktop, and mobile. Following the established patterns ensures maintainability, scalability, and predictable behavior across platforms.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Guidelines for Developing New Components
- Place feature-specific components under src/components/<feature>.
- For role-scoped pages, add routes under the appropriate layout group in main.tsx and protect them with RequireRole where necessary.
- Implement domain APIs in src/api/<domain>.ts using the centralized authFetch pattern and errors.ts helpers.
- If real-time updates are required:
  - Use LiveSocketProvider for global notifications or useLiveSocket for targeted event handling.
- Follow layout conventions:
  - Reuse RoleLayout for admin/warehouse shells; create new layouts only when distinct UX is required.
- Test thoroughly:
  - Add unit tests near implementation files and ensure error paths are covered.

[No sources needed since this section provides general guidance]