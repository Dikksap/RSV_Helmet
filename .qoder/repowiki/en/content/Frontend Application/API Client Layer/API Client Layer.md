# API Client Layer

<cite>
**Referenced Files in This Document**   
- [auth.ts](file://frontend/src/api/auth.ts)
- [errors.ts](file://frontend/src/api/errors.ts)
- [ApiConnectionNotice.tsx](file://frontend/src/components/ApiConnectionNotice.tsx)
- [barang.ts](file://frontend/src/api/barang.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)
- [notification.ts](file://frontend/src/api/notification.ts)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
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
This document explains the RSV Helmet frontend API client layer. It covers:
- HTTP client implementation for RESTful API communication
- Request and response handling patterns
- Error management and user-facing connection notices
- Authentication integration, including token storage, permission checks, and Google sign-in flow
- WebSocket client for real-time updates, connection lifecycle, and event handling
- Service layer organization and API abstraction patterns
- Caching strategies used by the authentication module
- Practical examples for making API calls, handling errors, implementing real-time updates, and testing integrations

The goal is to help developers understand how the frontend communicates with the backend, how errors are surfaced, and how real-time features are wired into React components.

## Project Structure
The API client layer lives under `frontend/src/api`, with supporting utilities under `frontend/src/lib` and a small UI component for connection status.

```mermaid
graph TB
subgraph "API Services"
A["auth.ts"]
B["barang.ts"]
C["productionOrders.ts"]
D["notification.ts"]
E["errors.ts"]
end
subgraph "Realtime"
F["useLiveSocket.ts"]
G["LiveSocketContext.tsx"]
end
subgraph "UI"
H["ApiConnectionNotice.tsx"]
end
B --> A
C --> A
D --> A
H --> E
F --> |WebSocket URL| F
G --> |WebSocket URL| G
```

**Diagram sources**
- [auth.ts:1-16](file://frontend/src/api/auth.ts#L1-L16)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)
- [productionOrders.ts:1-66](file://frontend/src/api/productionOrders.ts#L1-L66)
- [notification.ts:1-22](file://frontend/src/api/notification.ts#L1-L22)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)

**Section sources**
- [auth.ts:1-16](file://frontend/src/api/auth.ts#L1-L16)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

## Core Components
- Authentication service: login, logout, profile operations, permissions, session validation, and token storage.
- Shared error utilities: network error detection, HTTP error message normalization, and connection event reporting.
- Domain API services: feature-specific modules such as barang and production orders that wrap fetch calls with auth headers and typed responses.
- Realtime layer: a lightweight hook and a React context for managing WebSocket connections and broadcasting events.
- Connection notice UI: displays user-friendly messages when the backend is unreachable.

Key responsibilities:
- Centralize base URL configuration via environment variables.
- Inject Authorization headers consistently.
- Normalize and surface errors to users.
- Provide typed interfaces for request payloads and responses.
- Manage WebSocket lifecycle and event subscriptions.

**Section sources**
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [barang.ts:1-650](file://frontend/src/api/barang.ts#L1-L650)
- [productionOrders.ts:1-296](file://frontend/src/api/productionOrders.ts#L1-L296)
- [notification.ts:1-32](file://frontend/src/api/notification.ts#L1-L32)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)

## Architecture Overview
The API client layer follows a layered approach:
- Environment-driven base URLs for REST and WebSocket endpoints.
- Auth-aware fetch wrappers that inject tokens and handle 401 redirects.
- Feature modules encapsulating domain APIs with typed requests and responses.
- Error utilities that translate low-level failures into user-friendly messages and broadcast connection state.
- Realtime hooks and contexts that manage WebSocket connections and propagate events to subscribers.

```mermaid
sequenceDiagram
participant UI as "React Component"
participant BarangService as "barang.ts"
participant Auth as "auth.ts"
participant Errors as "errors.ts"
participant Backend as "Backend API"
UI->>BarangService : getBarangPage(params)
BarangService->>Auth : authHeaders()
Auth-->>BarangService : {Authorization}
BarangService->>Backend : GET /api/barang?query
Backend-->>BarangService : Response
BarangService->>BarangService : validate response.ok
BarangService-->>UI : Typed data or throw Error
Note over BarangService,Errors : Non-ok responses include normalized messages
```

**Diagram sources**
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [auth.ts:306-309](file://frontend/src/api/auth.ts#L306-L309)
- [errors.ts:23-37](file://frontend/src/api/errors.ts#L23-L37)

## Detailed Component Analysis

### Authentication Service
Responsibilities:
- Base URL resolution and secure fetch wrapper.
- Login/logout flows, including Google OAuth exchange.
- Profile update and avatar upload/delete with local caching.
- Session validation and permission retrieval.
- Token and user storage in localStorage.
- Permission helpers and role-based navigation.

Key behaviors:
- `authFetch` wraps fetch, reports connection status, and throws normalized errors.
- `loginWithGoogle` exchanges Firebase ID token for backend JWT and cleans up on failure.
- `checkSession` validates token, refreshes stored user and permissions, and emits an auth-updated event.
- Avatar operations cache images in localStorage as data URLs keyed by user id.
- `redirectToLogin` clears auth state and navigates to login.

```mermaid
flowchart TD
Start(["Call login(credentials)"]) --> Fetch["authFetch('/auth/login')"]
Fetch --> Ok{"response.ok?"}
Ok --> |No| ThrowErr["Throw normalized error"]
Ok --> |Yes| Parse["Parse JSON to LoginResponse"]
Parse --> Return(["Return {token,user}"])
```

**Diagram sources**
- [auth.ts:38-55](file://frontend/src/api/auth.ts#L38-L55)

**Section sources**
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)

### Error Management and Connection Notices
Responsibilities:
- Detect network unavailability (TypeError).
- Normalize HTTP error messages based on status codes and server payload.
- Broadcast connection status through a custom window event.

Integration:
- `reportApiConnection` dispatches `rsv:api-connection`.
- `ApiConnectionNotice` listens to this event and renders a dismissible alert.

```mermaid
flowchart TD
NetworkError["Network error or non-ok response"] --> Normalize["getHttpErrorMessage(status,message,fallback)"]
Normalize --> Report["reportApiConnection(message)"]
Report --> UI["ApiConnectionNotice shows alert"]
```

**Diagram sources**
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)

**Section sources**
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)

### Domain API Services

#### Barang Service
Responsibilities:
- Paginated listing, search, export, stats, summaries, generate barcode items, scan operations, CRUD, bulk status changes, and history.
- Uses a shared `apiFetch` that merges auth headers.
- Normalizes errors per endpoint and returns typed results.

Patterns:
- Query parameter construction using `URLSearchParams`.
- Parallel page fetching for full dataset retrieval.
- Local deduplication by id before returning aggregated lists.

```mermaid
classDiagram
class BarangService {
+getBarangPage(params)
+searchBarang(q, limit, pernahRetur)
+exportBarang(params)
+getBarangStats(params)
+generateBarang(variantId, jumlah)
+bulkScanBarang(kodeBarang, status, keterangan)
+createBarang(payload)
+updateBarang(id, payload)
+deleteBarang(id)
}
```

**Diagram sources**
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [barang.ts:495-508](file://frontend/src/api/barang.ts#L495-L508)
- [barang.ts:581-611](file://frontend/src/api/barang.ts#L581-L611)

**Section sources**
- [barang.ts:1-650](file://frontend/src/api/barang.ts#L1-L650)

#### Production Orders Service
Responsibilities:
- List, create, update, delete orders and order items.
- Fetch schedule, capacities, and realization data.
- Save schedule targets and allocations.
- Replace production capacities.

Patterns:
- Small internal `request` and `mutate` helpers that attach auth headers and normalize errors.
- Strongly typed request/response models.

```mermaid
sequenceDiagram
participant UI as "Component"
participant PO as "productionOrders.ts"
participant Backend as "Backend API"
UI->>PO : createOrder(body)
PO->>Backend : POST /production-orders
Backend-->>PO : OrderDetail
PO-->>UI : OrderDetail
```

**Diagram sources**
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)
- [productionOrders.ts:91-95](file://frontend/src/api/productionOrders.ts#L91-L95)

**Section sources**
- [productionOrders.ts:1-296](file://frontend/src/api/productionOrders.ts#L1-L296)

#### Notification Service
Responsibilities:
- Fetch notifications list and clear them.
- Attaches auth headers and normalizes errors.

**Section sources**
- [notification.ts:1-32](file://frontend/src/api/notification.ts#L1-L32)

### WebSocket Client and Realtime Events

#### Lightweight Hook: useLiveSocket
Responsibilities:
- Connect to WebSocket URL from environment.
- Auto-reconnect after a delay.
- Emit a callback when live events matching known prefixes arrive.
- Clean up timers and socket on unmount.

Behavior:
- Tracks connection state (`isConnected`).
- Filters events by prefix to avoid unnecessary re-renders.

```mermaid
flowchart TD
Init["useEffect mounts"] --> Connect["new WebSocket(SOCKET_URL)"]
Connect --> Open{"open?"}
Open --> |Yes| SetConnected["setIsConnected(true)"]
Open --> |No| Retry["setTimeout(connect, RECONNECT_DELAY_MS)"]
SetConnected --> Message["message handler"]
Message --> Filter{"event starts with known prefix?"}
Filter --> |Yes| Callback["onEvent()"]
Filter --> |No| Ignore["ignore"]
```

**Diagram sources**
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

**Section sources**
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

#### Context Provider: LiveSocketProvider
Responsibilities:
- Manage a single WebSocket instance at app level.
- Broadcast parsed notification payloads to all subscribers.
- Expose `subscribe(callback)` for components to receive realtime events.
- Handle reconnect logic and cleanup.

```mermaid
sequenceDiagram
participant App as "App Root"
participant Provider as "LiveSocketProvider"
participant WS as "WebSocket"
participant Sub as "Subscribers"
App->>Provider : mount
Provider->>WS : connect()
WS-->>Provider : open/close/error/message
Provider->>Sub : notify(payload)
App->>Provider : subscribe(cb)
Provider-->>App : unsubscribe()
```

**Diagram sources**
- [LiveSocketContext.tsx:28-117](file://frontend/src/lib/LiveSocketContext.tsx#L28-L117)

**Section sources**
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

## Dependency Analysis
The API client layer has clear separation between concerns:
- `auth.ts` provides shared auth utilities consumed by other services.
- Domain services like `barang.ts` and `productionOrders.ts` depend on `auth.ts` for headers.
- `errors.ts` is a utility used across services and UI.
- Realtime modules are independent of REST services but share environment configuration.

```mermaid
graph LR
Auth["auth.ts"] --> Barang["barang.ts"]
Auth --> Prod["productionOrders.ts"]
Auth --> Notif["notification.ts"]
Errors["errors.ts"] --> UI["ApiConnectionNotice.tsx"]
UseWS["useLiveSocket.ts"] -.-> Env["VITE_WS_URL"]
LSCtx["LiveSocketContext.tsx"] -.-> Env
```

**Diagram sources**
- [auth.ts:1-16](file://frontend/src/api/auth.ts#L1-L16)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)
- [productionOrders.ts:1-66](file://frontend/src/api/productionOrders.ts#L1-L66)
- [notification.ts:1-22](file://frontend/src/api/notification.ts#L1-L22)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

**Section sources**
- [auth.ts:1-327](file://frontend/src/api/auth.ts#L1-L327)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [barang.ts:1-650](file://frontend/src/api/barang.ts#L1-L650)
- [productionOrders.ts:1-296](file://frontend/src/api/productionOrders.ts#L1-L296)
- [notification.ts:1-32](file://frontend/src/api/notification.ts#L1-L32)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

## Performance Considerations
- Pagination and parallel fetching: The barang service fetches multiple pages concurrently and deduplicates results by id to reduce memory overhead.
- Local avatar caching: Avatars are cached as data URLs in localStorage to avoid repeated network requests; cache is invalidated on avatar change.
- Event filtering: The realtime hook filters events by prefix to minimize unnecessary UI updates.
- Reconnect backoff: WebSocket reconnects after a fixed delay to avoid thundering herds.

Recommendations:
- Prefer paginated endpoints over full-list endpoints where possible.
- Debounce or throttle frequent realtime events if they trigger heavy UI work.
- Consider invalidating caches explicitly when mutations occur.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Backend unreachable:
  - Symptoms: User sees a connection notice; API calls throw normalized errors.
  - Causes: Server down, wrong `VITE_API_URL`, CORS/network policy.
  - Actions: Verify environment variables, ensure backend is running, check browser console for TypeError.
- Unauthorized access:
  - Symptoms: Redirect to login after profile/avatar requests.
  - Causes: Expired or missing token.
  - Actions: Ensure `checkSession` runs on app start; verify token persistence and expiration handling.
- WebSocket not connecting:
  - Symptoms: `isConnected` remains false; no realtime updates.
  - Causes: Wrong `VITE_WS_URL`, firewall/proxy blocking ws/wss.
  - Actions: Validate environment variable, inspect browser DevTools Network tab for WebSocket handshake.

Operational tips:
- Use `reportApiConnection` to surface connection issues globally.
- Wrap API calls in try/catch and display user-friendly messages derived from normalized errors.
- For realtime features, subscribe via `LiveSocketProvider.subscribe` and filter by event type.

**Section sources**
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)
- [auth.ts:139-153](file://frontend/src/api/auth.ts#L139-L153)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

## Conclusion
The RSV Helmet frontend API client layer provides a consistent, typed, and error-aware interface to the backend. Authentication is centralized, domain services encapsulate business endpoints, and realtime capabilities are delivered through robust WebSocket abstractions. By following the patterns described here—environment-driven configuration, auth header injection, normalized error handling, and explicit caching—you can extend the client layer safely and maintain predictable behavior across the application.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Examples

- Making a REST call:
  - Use a domain service function such as `getBarangPage` or `getProductionOrders`. These functions attach auth headers and return typed data or throw normalized errors.
  - Reference paths:
    - [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
    - [productionOrders.ts:68-70](file://frontend/src/api/productionOrders.ts#L68-L70)

- Handling errors:
  - Catch thrown errors from API functions and present user-friendly messages.
  - For network failures, rely on normalized messages from error utilities.
  - Reference paths:
    - [errors.ts:23-37](file://frontend/src/api/errors.ts#L23-L37)
    - [ApiConnectionNotice.tsx:1-36](file://frontend/src/components/ApiConnectionNotice.tsx#L1-L36)

- Implementing real-time updates:
  - Use `useLiveSocket(onEvent)` for simple cases where you only need to know that a relevant event occurred.
  - Use `LiveSocketProvider` and `subscribe` to receive structured payloads and filter by event type.
  - Reference paths:
    - [useLiveSocket.ts:11-70](file://frontend/src/lib/useLiveSocket.ts#L11-L70)
    - [LiveSocketContext.tsx:94-117](file://frontend/src/lib/LiveSocketContext.tsx#L94-L117)

- Testing API integrations:
  - Mock `fetch` to simulate success and failure responses for domain services.
  - For auth flows, mock `localStorage` and Firebase methods to control token and user state.
  - For realtime, mock WebSocket events to test subscription behavior.
  - Reference paths:
    - [auth.test.ts](file://frontend/src/api/auth.test.ts)
    - [errors.test.ts](file://frontend/src/api/errors.test.ts)
    - [reports.test.ts](file://frontend/src/api/reports.test.ts)