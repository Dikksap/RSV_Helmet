# Shared Components

<cite>
**Referenced Files in This Document**
- [ApiConnectionNotice.tsx](file://frontend/src/components/ApiConnectionNotice.tsx)
- [AppErrorBoundary.tsx](file://frontend/src/components/AppErrorBoundary.tsx)
- [DevWatermark.tsx](file://frontend/src/components/DevWatermark.tsx)
- [HomeTiles.tsx](file://frontend/src/components/HomeTiles.tsx)
- [RequireRole.tsx](file://frontend/src/components/RequireRole.tsx)
- [errors.ts](file://frontend/src/api/errors.ts)
- [main.tsx](file://frontend/src/main.tsx)
- [Homepage.tsx](file://frontend/src/pages/admin/Homepage.tsx)
- [RoleLayout.tsx](file://frontend/src/layouts/RoleLayout.tsx)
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
This document explains the shared UI components used across the RSV Helmet frontend application. It focuses on five reusable components:

- ApiConnectionNotice: displays API connectivity status using a global event.
- AppErrorBoundary: catches rendering errors and shows a user-friendly recovery screen.
- DevWatermark: marks development builds with a non-intrusive watermark.
- HomeTiles: renders dashboard navigation tiles and module sections.
- RequireRole: enforces authentication and role-based access for routes.

The documentation covers component responsibilities, props, usage patterns, Tailwind CSS styling approach, integration points, extension guidelines, and consistency rules.

## Project Structure
These shared components live under `frontend/src/components`. They are consumed by the application entry point, routing configuration, layout system, and dashboard pages.

```mermaid
graph TB
Main["Application Entry<br/>frontend/src/main.tsx"] --> ErrorBoundary["AppErrorBoundary"]
Main --> Watermark["DevWatermark"]
Main --> Notice["ApiConnectionNotice"]
Main --> Router["React Router Routes"]
Router --> RoleGuard["RequireRole"]
RoleGuard --> Pages["Feature Pages"]
Homepage["Admin Homepage<br/>frontend/src/pages/admin/Homepage.tsx"] --> Tiles["HomeTiles"]
Layout["RoleLayout<br/>frontend/src/layouts/RoleLayout.tsx"] --> Tiles
```

**Diagram sources**
- [main.tsx:51-55](file://frontend/src/main.tsx#L51-L55)
- [main.tsx:146-163](file://frontend/src/main.tsx#L146-L163)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [HomeTiles.tsx:1-53](file://frontend/src/components/HomeTiles.tsx#L1-L53)
- [Homepage.tsx:1-41](file://frontend/src/pages/admin/Homepage.tsx#L1-L41)
- [RoleLayout.tsx:1-27](file://frontend/src/layouts/RoleLayout.tsx#L1-L27)

**Section sources**
- [main.tsx:51-55](file://frontend/src/main.tsx#L51-L55)
- [main.tsx:146-163](file://frontend/src/main.tsx#L146-L163)

## Core Components
This section summarizes each shared component’s purpose, props, behavior, and styling approach.

### ApiConnectionNotice
- Purpose: Shows a dismissible alert when the backend is unreachable or connection state changes.
- Behavior: Subscribes to a global custom event carrying a message string; hides itself when no message is present.
- Props: None.
- Styling: Uses Tailwind utility classes for fixed positioning, responsive width, border, background, text color, shadow, and accessible alert semantics.
- Integration: Consumed at the root of both HashRouter and BrowserRouter in the application entry point.

Key implementation references:
- Event subscription and dismissal logic.
- Global event constant and dispatcher helper.

**Section sources**
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)
- [errors.ts:1-9](file://frontend/src/api/errors.ts#L1-L9)
- [main.tsx:146-163](file://frontend/src/main.tsx#L146-L163)

### AppErrorBoundary
- Purpose: Catches React rendering errors and prevents the entire app from crashing.
- Behavior: Sets an error state when a child throws during render; logs details and returns a fallback UI with reload and home actions.
- Props: Only children.
- Styling: Centered card with Tailwind utilities, accessible alert region, and action buttons styled with brand colors.
- Integration: Wrapped around the entire route tree in the application entry point.

Key implementation references:
- Class-based boundary lifecycle methods.
- Fallback UI structure and actions.

**Section sources**
- [AppErrorBoundary.tsx:1-55](file://frontend/src/components/AppErrorBoundary.tsx#L1-L55)
- [main.tsx:146-163](file://frontend/src/main.tsx#L146-L163)

### DevWatermark
- Purpose: Displays a subtle “Development Mode” badge only in development builds.
- Behavior: Renders nothing in production builds based on the build environment flag.
- Props: None.
- Styling: Fixed-position badge with low-opacity borders and background, hidden in print output, and marked as invisible to assistive technology.
- Integration: Rendered once near the root after the error boundary.

Key implementation references:
- Environment check and conditional rendering.
- Non-intrusive visual style.

**Section sources**
- [DevWatermark.tsx:1-15](file://frontend/src/components/DevWatermark.tsx#L1-L15)
- [main.tsx:146-163](file://frontend/src/main.tsx#L146-L163)

### HomeTiles
- Purpose: Provides reusable building blocks for dashboard navigation.
- Exports:
  - ModuleSection: renders a grouped section header, description, and grid of tiles.
  - MenuTile: renders a navigable tile with icon, label, hover effects, and focus ring.
- Props:
  - ModuleSection: title, description, items array.
  - MenuTile: item object containing navigation target, label, and icon.
- Data contract: Items follow the navigation item type defined in the layout layer.
- Styling: Responsive grids, consistent spacing, brand-aligned colors, hover transitions, and focus-visible rings.
- Integration: Used by dashboard pages and layouts to render module navigation.

Key implementation references:
- Section and tile components.
- Navigation item type dependency.

**Section sources**
- [HomeTiles.tsx:1-53](file://frontend/src/components/HomeTiles.tsx#L1-L53)
- [RoleLayout.tsx:14-16](file://frontend/src/layouts/RoleLayout.tsx#L14-L16)
- [Homepage.tsx:1-41](file://frontend/src/pages/admin/Homepage.tsx#L1-L41)

### RequireRole
- Purpose: Guards routes by checking authentication and required roles.
- Behavior:
  - Redirects unauthenticated users to login.
  - Redirects authenticated users without required roles to their role-specific home page.
  - Renders protected content when allowed.
- Props:
  - roles: optional list of allowed roles.
  - children: protected UI.
- Integration: Applied directly to route elements in the router configuration.

Key implementation references:
- Authentication and role checks.
- Navigation helpers for login and role home.

**Section sources**
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)

## Architecture Overview
The shared components form a layered foundation:

- Application shell: error boundary wraps everything; dev watermark is rendered early; connection notice listens globally.
- Routing layer: RequireRole protects routes before feature pages load.
- Dashboard layer: HomeTiles provides consistent navigation tiles for dashboards.

```mermaid
sequenceDiagram
participant Root as "Root Renderer"
participant Boundary as "AppErrorBoundary"
participant Router as "React Router"
participant Guard as "RequireRole"
participant Page as "Protected Page"
participant Notice as "ApiConnectionNotice"
Root->>Boundary : Render tree
Boundary-->>Root : Children or fallback UI
Root->>Router : Create routes
Router->>Guard : Match route
Guard->>Guard : Check auth and roles
alt Allowed
Guard-->>Page : Render protected content
else Not allowed
Guard-->>Router : Navigate to login or role home
end
Root->>Notice : Subscribe to connection events
Notice-->>Root : Show or hide alert
```

**Diagram sources**
- [main.tsx:146-163](file://frontend/src/main.tsx#L146-L163)
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)

## Detailed Component Analysis

### ApiConnectionNotice
Responsibilities:
- Listen for a global connection event.
- Update local state with the event message.
- Render a dismissible alert when a message exists.

Data flow:
- A central API client dispatches a custom event with a message string when connection state changes.
- The component subscribes to that event and updates its internal message state.
- When the message is null, the component renders nothing.

Styling approach:
- Fixed top banner with responsive inset values.
- Accessible alert role and aria-label for the close button.
- Tailwind classes for color, spacing, typography, and shadows.

Extension guidance:
- Add new connection states by emitting different messages through the same event channel.
- Keep the component stateless beyond the current message to avoid stale alerts.

```mermaid
flowchart TD
Start(["Component Mount"]) --> Subscribe["Subscribe to global connection event"]
Subscribe --> Event{"Event received?"}
Event --> |Yes| SetMessage["Set message state from event detail"]
Event --> |No| Idle["Remain hidden"]
SetMessage --> Render{"Message present?"}
Render --> |Yes| Alert["Render dismissible alert"]
Render --> |No| Hide["Return null"]
Alert --> Dismiss["User clicks close"]
Dismiss --> SetNull["Clear message state"]
SetNull --> Hide
Idle --> End(["Unmount"])
Hide --> End
```

**Diagram sources**
- [ApiConnectionNotice.tsx:7-15](file://frontend/src/components/ApiConnectionNotice.tsx#L7-L15)
- [ApiConnectionNotice.tsx:17-34](file://frontend/src/components/ApiConnectionNotice.tsx#L17-L34)
- [errors.ts:1-9](file://frontend/src/api/errors.ts#L1-L9)

**Section sources**
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)
- [errors.ts:1-9](file://frontend/src/api/errors.ts#L1-L9)

### AppErrorBoundary
Responsibilities:
- Catch synchronous and asynchronous rendering errors thrown by descendants.
- Log error details for debugging.
- Provide a safe fallback UI with recovery actions.

Behavioral notes:
- Uses class component lifecycle methods to detect errors.
- Reloads the page or navigates to the home route depending on runtime context.

Styling approach:
- Full-height centered layout with a bordered card.
- Clear hierarchy for error heading, description, and actions.
- Brand-consistent button styles.

Extension guidance:
- Avoid changing the fallback UI structure unless improving accessibility or localization.
- Keep logging minimal and non-blocking.

```mermaid
classDiagram
class AppErrorBoundary {
+state hasError
+getDerivedStateFromError()
+componentDidCatch(error, errorInfo)
+render()
}
```

**Diagram sources**
- [AppErrorBoundary.tsx:11-20](file://frontend/src/components/AppErrorBoundary.tsx#L11-L20)
- [AppErrorBoundary.tsx:22-53](file://frontend/src/components/AppErrorBoundary.tsx#L22-L53)

**Section sources**
- [AppErrorBoundary.tsx:1-55](file://frontend/src/components/AppErrorBoundary.tsx#L1-L55)

### DevWatermark
Responsibilities:
- Render a small badge indicating development mode.
- Remain invisible in production builds.

Behavioral notes:
- Reads the build-time environment flag.
- Marks itself as hidden from assistive technology and print media.

Styling approach:
- Fixed position at the bottom center.
- Low-opacity backdrop and border for subtlety.
- Small uppercase badge with wide letter-spacing.

Extension guidance:
- Do not add interactive controls to this component.
- If additional build metadata is needed, keep it non-interactive and visually minimal.

**Section sources**
- [DevWatermark.tsx:1-15](file://frontend/src/components/DevWatermark.tsx#L1-L15)

### HomeTiles
Responsibilities:
- Group navigation items into labeled sections.
- Render responsive tile grids.
- Provide empty-state visuals when no items exist.

Props and data model:
- ModuleSection receives title, description, and an array of navigation items.
- MenuTile receives a single navigation item with link target, label, and icon.
- Navigation items use the same shape as the layout navigation types.

Styling approach:
- Grid layouts adapt from two columns to five columns depending on viewport.
- Hover and focus-visible states improve discoverability.
- Icons and labels follow consistent sizing and color tokens.

Usage patterns:
- Dashboard pages define module groups and pass them to section components.
- Layouts can reuse the same tile pattern for quick-access menus.

```mermaid
classDiagram
class ModuleSection {
+title
+description
+items
}
class MenuTile {
+item
}
class NavItem {
+to
+label
+icon
}
ModuleSection --> NavItem : "renders many"
MenuTile --> NavItem : "consumes one"
```

**Diagram sources**
- [HomeTiles.tsx:6-52](file://frontend/src/components/HomeTiles.tsx#L6-L52)
- [RoleLayout.tsx:14-16](file://frontend/src/layouts/RoleLayout.tsx#L14-L16)

**Section sources**
- [HomeTiles.tsx:1-53](file://frontend/src/components/HomeTiles.tsx#L1-L53)
- [RoleLayout.tsx:14-16](file://frontend/src/layouts/RoleLayout.tsx#L14-L16)
- [Homepage.tsx:1-41](file://frontend/src/pages/admin/Homepage.tsx#L1-L41)

### RequireRole
Responsibilities:
- Protect routes by enforcing authentication and role membership.
- Redirect to login when unauthenticated.
- Redirect to the appropriate role home when the user lacks required roles.

Props:
- roles: optional array of allowed roles.
- children: protected UI.

Integration examples:
- Wrap route elements with RequireRole and pass the allowed roles.
- Combine with layout-level authorization for defense in depth.

```mermaid
flowchart TD
Enter(["Route Render"]) --> AuthCheck{"Authenticated?"}
AuthCheck --> |No| Login["Navigate to /login"]
AuthCheck --> |Yes| RoleCheck{"Has required role?"}
RoleCheck --> |No| RoleHome["Navigate to role home"]
RoleCheck --> |Yes| RenderChildren["Render protected children"]
```

**Diagram sources**
- [RequireRole.tsx:5-16](file://frontend/src/components/RequireRole.tsx#L5-L16)

**Section sources**
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)

## Dependency Analysis
The following diagram maps how the shared components depend on routing, API error utilities, and layout types.

```mermaid
graph LR
ApiConnectionNotice["ApiConnectionNotice.tsx"] --> Errors["api/errors.ts"]
RequireRole["RequireRole.tsx"] --> Router["react-router-dom"]
RequireRole --> Auth["api/auth (imports)"]
HomeTiles["HomeTiles.tsx"] --> Router
HomeTiles --> LayoutTypes["layouts/RoleLayout.tsx"]
AppErrorBoundary["AppErrorBoundary.tsx"] --> React["React"]
DevWatermark["DevWatermark.tsx"] --> ViteEnv["import.meta.env"]
Main["main.tsx"] --> All["All shared components"]
```

**Diagram sources**
- [ApiConnectionNotice.tsx:1-3](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L3)
- [errors.ts:1-9](file://frontend/src/api/errors.ts#L1-L9)
- [RequireRole.tsx:1-4](file://frontend/src/components/RequireRole.tsx#L1-L4)
- [HomeTiles.tsx:1-5](file://frontend/src/components/HomeTiles.tsx#L1-L5)
- [RoleLayout.tsx:14-16](file://frontend/src/layouts/RoleLayout.tsx#L14-L16)
- [DevWatermark.tsx:1-2](file://frontend/src/components/DevWatermark.tsx#L1-L2)
- [main.tsx:51-55](file://frontend/src/main.tsx#L51-L55)

**Section sources**
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [RequireRole.tsx:1-18](file://frontend/src/components/RequireRole.tsx#L1-L18)
- [HomeTiles.tsx:1-53](file://frontend/src/components/HomeTiles.tsx#L1-L53)
- [RoleLayout.tsx:14-16](file://frontend/src/layouts/RoleLayout.tsx#L14-L16)
- [DevWatermark.tsx:1-15](file://frontend/src/components/DevWatermark.tsx#L1-L15)
- [main.tsx:51-55](file://frontend/src/main.tsx#L51-L55)

## Performance Considerations
- ApiConnectionNotice uses a single event listener and minimal state; it re-renders only when the message changes.
- AppErrorBoundary avoids heavy work in error paths; it simply swaps the UI tree.
- DevWatermark conditionally renders based on build-time flags, so production bundles do not include extra logic.
- HomeTiles relies on static navigation arrays; large lists should be paginated or virtualized at the page level rather than inside the shared component.
- RequireRole performs lightweight checks and redirects; avoid passing expensive computed values as props.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- Connection notice does not appear:
  - Ensure the API layer dispatches the global connection event with a string message.
  - Verify the component is mounted inside the router tree.
  - Confirm the event name matches the exported constant.

- Error boundary shows fallback unexpectedly:
  - Check the browser console for the logged error stack.
  - Inspect recently changed components for rendering exceptions.
  - Use the reload button to recover from transient errors.

- Development watermark missing:
  - Confirm the build is running in development mode.
  - Verify the component is rendered near the root.

- Protected routes redirect unexpectedly:
  - Check whether the user is authenticated.
  - Verify the required roles include the current user role.
  - Ensure the role home navigation helper resolves correctly.

- Tile links do not navigate:
  - Confirm the navigation item contains a valid route path.
  - Ensure the route is registered in the router configuration.

**Section sources**
- [ApiConnectionNotice.tsx:7-15](file://frontend/src/components/ApiConnectionNotice.tsx#L7-L15)
- [errors.ts:1-9](file://frontend/src/api/errors.ts#L1-L9)
- [AppErrorBoundary.tsx:18-20](file://frontend/src/components/AppErrorBoundary.tsx#L18-L20)
- [DevWatermark.tsx:1-2](file://frontend/src/components/DevWatermark.tsx#L1-L2)
- [RequireRole.tsx:5-16](file://frontend/src/components/RequireRole.tsx#L5-L16)
- [HomeTiles.tsx:37-52](file://frontend/src/components/HomeTiles.tsx#L37-L52)
- [main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)

## Conclusion
These shared components provide essential cross-cutting concerns for the RSV Helmet frontend:

- ApiConnectionNotice centralizes API connectivity feedback.
- AppErrorBoundary stabilizes the application against rendering failures.
- DevWatermark clarifies the active build environment.
- HomeTiles standardizes dashboard navigation presentation.
- RequireRole enforces secure route access consistently.

Adopting these components improves reliability, accessibility, and visual consistency across the application.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Styling Guidelines with Tailwind CSS
- Prefer utility-first classes over custom CSS for shared components.
- Use semantic roles such as alert for status banners and error screens.
- Maintain consistent spacing, typography scale, and color tokens.
- Include focus-visible outlines for keyboard accessibility.
- Keep brand colors and neutral tones aligned with existing layout styles.

[No sources needed since this section provides general guidance]

### Extension Checklist
When extending shared components:
- Keep props minimal and strongly typed.
- Preserve existing accessibility attributes.
- Avoid embedding business logic in shared UI components.
- Test edge cases such as empty states, long labels, and network failures.
- Align new styles with the existing Tailwind utility patterns.

[No sources needed since this section provides general guidance]