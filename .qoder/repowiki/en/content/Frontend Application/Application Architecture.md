# Application Architecture

<cite>
**Referenced Files in This Document**
- [package.json](file://frontend/package.json)
- [vite.config.ts](file://frontend/vite.config.ts)
- [tsconfig.json](file://frontend/tsconfig.json)
- [tsconfig.app.json](file://frontend/tsconfig.app.json)
- [main.tsx](file://frontend/src/main.tsx)
- [App.tsx](file://frontend/src/App.tsx)
- [PublicLayout.tsx](file://frontend/src/layouts/PublicLayout.tsx)
- [AdminLayout.tsx](file://frontend/src/layouts/AdminLayout.tsx)
- [GudangLayout.tsx](file://frontend/src/layouts/GudangLayout.tsx)
- [RoleLayout.tsx](file://frontend/src/layouts/RoleLayout.tsx)
- [Sidebar.tsx](file://frontend/src/layouts/shell/Sidebar.tsx)
- [Topbar.tsx](file://frontend/src/layouts/shell/Topbar.tsx)
- [RequireRole.tsx](file://frontend/src/components/RequireRole.tsx)
- [LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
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
This document explains the RSV Helmet React frontend architecture. The application is built with React 19, Vite, and TypeScript, and supports multiple user roles (admin, warehouse/gudang, production/produksi, QC, operator/user, supervisor) and device contexts (web, desktop via Electron, mobile via Capacitor). It uses a role-based layout system, declarative routing, and a live WebSocket context for real-time updates.

## Project Structure
The frontend is organized into:
- Build and configuration: package scripts, Vite config, and TypeScript configs
- App entry and routing: main.tsx defines routes and root providers
- Layouts: PublicLayout for public pages; AdminLayout and GudangLayout for authenticated workspaces; RoleLayout provides shared shell (sidebar, topbar, command palette)
- UI shell components: Sidebar and Topbar
- Routing guards: RequireRole for per-route authorization
- Realtime layer: LiveSocketProvider and useLiveSocketContext

```mermaid
graph TB
A["package.json<br/>scripts & dependencies"] --> B["vite.config.ts<br/>build & dev server"]
B --> C["main.tsx<br/>routing & providers"]
C --> D["PublicLayout.tsx"]
C --> E["AdminLayout.tsx"]
C --> F["GudangLayout.tsx"]
E --> G["RoleLayout.tsx"]
F --> G
G --> H["Sidebar.tsx"]
G --> I["Topbar.tsx"]
C --> J["RequireRole.tsx"]
C --> K["LiveSocketContext.tsx"]
```

**Diagram sources**
- [package.json:9-30](file://frontend/package.json#L9-L30)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [main.tsx:57-163](file://frontend/src/main.tsx#L57-L163)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [Sidebar.tsx:1-337](file://frontend/src/layouts/shell/Sidebar.tsx#L1-L337)
- [Topbar.tsx:1-126](file://frontend/src/layouts/shell/Topbar.tsx#L1-L126)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

**Section sources**
- [package.json:1-122](file://frontend/package.json#L1-L122)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [tsconfig.json:1-8](file://frontend/tsconfig.json#L1-L8)
- [tsconfig.app.json:1-27](file://frontend/tsconfig.app.json#L1-L27)
- [main.tsx:1-164](file://frontend/src/main.tsx#L1-L164)

## Core Components
- Entry point and routing: main.tsx sets up StrictMode, error boundary, router selection (HashRouter for Electron, BrowserRouter for web), and route definitions grouped by layout.
- Public layout: PublicLayout.tsx renders a minimal header for public pages and an Outlet for page content.
- Role layouts: AdminLayout.tsx and GudangLayout.tsx compose RoleLayout.tsx with role-specific navigation groups and labels.
- Shell: RoleLayout.tsx manages auth checks, sidebar state, command palette, and renders Topbar and Sidebar.
- Guards: RequireRole.tsx protects routes based on user role.
- Realtime: LiveSocketContext.tsx provides a WebSocket connection with auto-reconnect and subscription API.

Key responsibilities:
- Routing and environment detection are centralized in main.tsx.
- Layout composition separates concerns between public vs. authenticated experiences.
- Role-based access control is enforced both at route level (RequireRole) and layout level (RoleLayout).
- Realtime updates are provided through a context provider wrapping authenticated shells.

**Section sources**
- [main.tsx:57-163](file://frontend/src/main.tsx#L57-L163)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:61-312](file://frontend/src/layouts/RoleLayout.tsx#L61-L312)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [LiveSocketContext.tsx:28-117](file://frontend/src/lib/LiveSocketContext.tsx#L28-L117)

## Architecture Overview
The app bootstraps React 19 with createRoot, wraps the app in an error boundary and development watermark, then selects the router based on environment. Routes are grouped under layouts that provide consistent chrome (sidebar/topbar) and role-based access.

```mermaid
sequenceDiagram
participant Browser as "Browser/Electron"
participant Main as "main.tsx"
participant Router as "react-router-dom"
participant Layout as "Layouts"
participant Page as "Page Components"
Browser->>Main : Load entry
Main->>Main : Detect Electron (file : )
alt Electron
Main->>Router : HashRouter
else Web
Main->>Router : BrowserRouter
end
Router->>Layout : Match route + layout
Layout->>Layout : Auth check & session validation
Layout->>Page : Render matched page
Note over Layout,Page : LiveSocketProvider active inside authenticated shells
```

**Diagram sources**
- [main.tsx:144-163](file://frontend/src/main.tsx#L144-L163)
- [RoleLayout.tsx:100-139](file://frontend/src/layouts/RoleLayout.tsx#L100-L139)

## Detailed Component Analysis

### Routing and Environment Detection
- main.tsx declares all routes under three layout groups:
  - Public routes under PublicLayout
  - Admin routes under AdminLayout (wrapped with LiveSocketProvider)
  - Warehouse (gudang) routes under GudangLayout (wrapped with LiveSocketProvider)
- Production routes are protected by RequireRole for specific roles.
- Router selection:
  - HashRouter when running from file: protocol (Electron packaged)
  - BrowserRouter otherwise (web)

```mermaid
flowchart TD
Start(["App start"]) --> Detect["Detect environment<br/>file: protocol?"]
Detect --> |Yes| UseHash["Use HashRouter"]
Detect --> |No| UseBasename["Use BrowserRouter"]
UseHash --> MountRoutes["Mount <Routes>"]
UseBasename --> MountRoutes
MountRoutes --> Public["PublicLayout routes"]
MountRoutes --> Admin["AdminLayout routes"]
MountRoutes --> Gudang["GudangLayout routes"]
MountRoutes --> Produksi["Produksi routes (role-gated)"]
```

**Diagram sources**
- [main.tsx:57-163](file://frontend/src/main.tsx#L57-L163)

**Section sources**
- [main.tsx:57-163](file://frontend/src/main.tsx#L57-L163)

### Layout System and Role-Based Access
- PublicLayout.tsx:
  - Renders a simple header for non-public pages and an Outlet for content.
- AdminLayout.tsx and GudangLayout.tsx:
  - Provide role-specific brand, subtitle, main menu, and navigation groups to RoleLayout.
- RoleLayout.tsx:
  - Validates allowed roles and performs session checks.
  - Manages sidebar collapse state, group expansion, and keyboard shortcuts (Ctrl+K for command palette).
  - Renders Topbar and Sidebar and handles logout flow.

```mermaid
classDiagram
class RoleLayout {
+string role
+string[] allowedRoles
+string brand
+string subtitle
+NavItem[] main
+NavGroup[] groups
+render()
}
class AdminLayout {
+render()
}
class GudangLayout {
+render()
}
class Sidebar {
+brand
+subtitle
+main
+groups
+collapsed
+openGroups
+onToggleGroup()
+onOpenPalette()
}
class Topbar {
+pageTitle
+groupLabel
+roleLabel
+collapsed
+onToggleCollapsed()
+onOpenDrawer()
+onOpenPalette()
}
AdminLayout --> RoleLayout : "composes"
GudangLayout --> RoleLayout : "composes"
RoleLayout --> Sidebar : "renders"
RoleLayout --> Topbar : "renders"
```

**Diagram sources**
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:17-312](file://frontend/src/layouts/RoleLayout.tsx#L17-L312)
- [Sidebar.tsx:17-337](file://frontend/src/layouts/shell/Sidebar.tsx#L17-L337)
- [Topbar.tsx:15-126](file://frontend/src/layouts/shell/Topbar.tsx#L15-L126)

**Section sources**
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:61-312](file://frontend/src/layouts/RoleLayout.tsx#L61-L312)
- [Sidebar.tsx:150-337](file://frontend/src/layouts/shell/Sidebar.tsx#L150-L337)
- [Topbar.tsx:31-126](file://frontend/src/layouts/shell/Topbar.tsx#L31-L126)

### Authentication and Authorization Flow
- RequireRole.tsx:
  - Redirects unauthenticated users to login.
  - Redirects unauthorized users to their role-appropriate home.
- RoleLayout.tsx:
  - On mount, validates allowed roles and calls backend session check.
  - Clears local auth and redirects to login if session expired or role not allowed.
  - Provides logout that calls backend logout and clears local state.

```mermaid
sequenceDiagram
participant User as "User"
participant Route as "Route Guard"
participant Layout as "RoleLayout"
participant API as "Auth API"
participant Router as "react-router-dom"
User->>Route : Navigate to protected route
Route->>Route : Check isAuthenticated()
alt Not authenticated
Route->>Router : Navigate("/login")
else Authenticated
Route->>Layout : Render layout
Layout->>API : checkSession()
API-->>Layout : Session valid/invalid
alt Invalid/expired
Layout->>Router : Navigate("/login?session=expired")
else Valid
Layout->>Layout : Render shell (Sidebar/Topbar)
end
end
```

**Diagram sources**
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [RoleLayout.tsx:100-139](file://frontend/src/layouts/RoleLayout.tsx#L100-L139)

**Section sources**
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [RoleLayout.tsx:100-139](file://frontend/src/layouts/RoleLayout.tsx#L100-L139)

### Realtime Layer (WebSocket)
- LiveSocketContext.tsx:
  - Establishes a WebSocket connection using an environment variable URL.
  - Auto-reconnects after failures with a delay.
  - Exposes isConnected and subscribe(callback) to consumers.
- Wrapped around AdminLayout and GudangLayout so authenticated areas receive live events.

```mermaid
flowchart TD
Start(["LiveSocketProvider mount"]) --> Connect["Create WebSocket"]
Connect --> Open{"Connection open?"}
Open --> |Yes| SetConnected["Set isConnected=true"]
Open --> |No| Retry["Schedule reconnect"]
SetConnected --> Listen["Listen for messages"]
Listen --> Parse["Parse JSON payload"]
Parse --> Notify["Notify subscribers"]
Retry --> Connect
```

**Diagram sources**
- [LiveSocketContext.tsx:28-117](file://frontend/src/lib/LiveSocketContext.tsx#L28-L117)

**Section sources**
- [LiveSocketContext.tsx:28-117](file://frontend/src/lib/LiveSocketContext.tsx#L28-L117)

### Build Process and Development Workflow
- Scripts:
  - dev: Vite dev server
  - dev:host: Vite dev server exposed to host
  - dev:mobile: Vite dev server with SSL for mobile testing
  - build: TypeScript build + Vite production build
  - build:electron: Electron mode build
  - electron-*: Electron packaging targets
  - android-*: Capacitor Android workflow
- Vite configuration:
  - Base path differs for Electron vs web
  - Plugins: React, Babel React Compiler preset, Tailwind CSS, optional basic SSL for mobile
  - Output directory dist/app
  - Manual chunks for xlsx and vendor bundles
  - Dev server port 5173 with strict port and allowed hosts

```mermaid
flowchart TD
Dev["npm run dev / dev:host / dev:mobile"] --> Vite["Vite dev server"]
Build["npm run build / build:electron"] --> TSC["TypeScript build"]
TSC --> ViteBuild["Vite build"]
ViteBuild --> Dist["dist/app"]
ElectronBuild["npm run electron-build*"] --> Pack["electron-builder"]
CapAndroid["npm run android:*"] --> Sync["Capacitor sync"]
```

**Diagram sources**
- [package.json:9-30](file://frontend/package.json#L9-L30)
- [vite.config.ts:6-45](file://frontend/vite.config.ts#L6-L45)

**Section sources**
- [package.json:9-30](file://frontend/package.json#L9-L30)
- [vite.config.ts:6-45](file://frontend/vite.config.ts#L6-L45)

### TypeScript Configuration
- Root tsconfig.json references app and node projects.
- tsconfig.app.json:
  - Target ES2023, module esnext, bundler resolution
  - JSX react-jsx
  - noEmit true (handled by Vite)
  - Strict linting options enabled

**Section sources**
- [tsconfig.json:1-8](file://frontend/tsconfig.json#L1-L8)
- [tsconfig.app.json:1-27](file://frontend/tsconfig.app.json#L1-L27)

### Adding New Features
To integrate a new feature following the existing architecture:
- Add a page component under the appropriate namespace (e.g., src/pages/admin or src/pages/gudang).
- Register a route in main.tsx under the correct layout group.
- If the route requires role protection, wrap it with RequireRole.
- If the feature needs live updates, place it within a layout wrapped by LiveSocketProvider and consume useLiveSocketContext.
- For admin/warehouse navigation, add entries to the corresponding navigation configuration referenced by AdminLayout or GudangLayout.

```mermaid
flowchart TD
Create["Create page component"] --> Route["Add route in main.tsx"]
Route --> Protect{"Requires role?"}
Protect --> |Yes| Guard["Wrap with RequireRole"]
Protect --> |No| SkipGuard["Skip guard"]
Guard --> Deploy["Deploy"]
SkipGuard --> Deploy
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Dependency Analysis
High-level dependency relationships among core modules:

```mermaid
graph LR
Main["main.tsx"] --> Public["PublicLayout.tsx"]
Main --> Admin["AdminLayout.tsx"]
Main --> Gudang["GudangLayout.tsx"]
Admin --> Role["RoleLayout.tsx"]
Gudang --> Role
Role --> Sidebar["Sidebar.tsx"]
Role --> Topbar["Topbar.tsx"]
Main --> Guard["RequireRole.tsx"]
Admin --> Live["LiveSocketContext.tsx"]
Gudang --> Live
```

**Diagram sources**
- [main.tsx:57-163](file://frontend/src/main.tsx#L57-L163)
- [PublicLayout.tsx:1-36](file://frontend/src/layouts/PublicLayout.tsx#L1-L36)
- [AdminLayout.tsx:1-21](file://frontend/src/layouts/AdminLayout.tsx#L1-L21)
- [GudangLayout.tsx:1-18](file://frontend/src/layouts/GudangLayout.tsx#L1-L18)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)
- [Sidebar.tsx:1-337](file://frontend/src/layouts/shell/Sidebar.tsx#L1-L337)
- [Topbar.tsx:1-126](file://frontend/src/layouts/shell/Topbar.tsx#L1-L126)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

**Section sources**
- [main.tsx:57-163](file://frontend/src/main.tsx#L57-L163)
- [RoleLayout.tsx:1-312](file://frontend/src/layouts/RoleLayout.tsx#L1-L312)

## Performance Considerations
- Code splitting:
  - manualChunks splits large libraries like xlsx into a separate chunk and vendors into another.
- Optimizations:
  - optimizeDeps includes xlsx to improve dev startup.
  - React Compiler preset via Babel can reduce re-renders.
- Bundle output:
  - outDir dist/app keeps Electron and web builds isolated.
- Dev server:
  - Strict port and allowedHosts ensure stable local development.

Recommendations:
- Keep third-party heavy libraries lazy-loaded where possible.
- Prefer route-level code splitting for large pages.
- Monitor bundle size growth when adding features.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Login loops or immediate redirects:
  - Ensure session is valid; RoleLayout redirects to /login when session expires or role is not allowed.
- WebSocket not receiving events:
  - Verify VITE_WS_URL and network connectivity; LiveSocketProvider auto-reconnects but may show disconnected state.
- Electron routing issues:
  - Confirm HashRouter is used when running from file: protocol.
- Mobile development HTTPS:
  - Use dev:mobile script which enables basic SSL for secure connections.

**Section sources**
- [RoleLayout.tsx:100-139](file://frontend/src/layouts/RoleLayout.tsx#L100-L139)
- [LiveSocketContext.tsx:28-117](file://frontend/src/lib/LiveSocketContext.tsx#L28-L117)
- [main.tsx:144-163](file://frontend/src/main.tsx#L144-L163)
- [package.json:9-17](file://frontend/package.json#L9-L17)

## Conclusion
The RSV Helmet frontend follows a clear, role-based architecture with strong separation between public and authenticated experiences. Routing is centralized, layouts encapsulate shared chrome, and authorization is enforced at both route and layout levels. The realtime layer is cleanly abstracted behind a context provider. The build system supports web, desktop (Electron), and mobile (Capacitor) workflows with sensible defaults and optimizations.

## Appendices

### Build and Deployment Configurations
- Web:
  - npm run dev for local development
  - npm run build for production assets
- Desktop (Electron):
  - npm run build:electron to produce Electron-ready assets
  - npm run electron-build(-win|-mac|-linux) to package distributables
- Mobile (Android via Capacitor):
  - npm run android:sync to sync web build
  - npm run android:open to open Android Studio project
  - npm run android:build to assemble debug APK
  - npm run android:install to install on device
  - npm run android:run to launch on device

**Section sources**
- [package.json:9-30](file://frontend/package.json#L9-L30)