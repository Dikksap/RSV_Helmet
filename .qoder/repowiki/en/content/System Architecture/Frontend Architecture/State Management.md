# State Management

<cite>
**Referenced Files in This Document**
- [main.tsx](file://frontend/src/main.tsx)
- [LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [NotificationCenter.tsx](file://frontend/src/layouts/admin/NotificationCenter.tsx)
- [LiveView.tsx](file://frontend/src/pages/public/LiveView.tsx)
- [auth.ts](file://frontend/src/api/auth.ts)
- [errors.ts](file://frontend/src/api/errors.ts)
- [barang.ts](file://frontend/src/api/barang.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)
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
This document explains the frontend state management strategy used by the application. It focuses on a hybrid approach:
- Global state for cross-cutting concerns such as authentication and WebSocket connectivity is provided through React Context.
- Local component state uses `useState` and `useReducer` patterns inside components and pages.
- Real-time updates are handled via WebSocket connections exposed through `LiveSocketContext` and a dedicated hook `useLiveSocket`.
- The API client layer is organized by business domain, including auth, barang (items), and production orders.

The goal is to keep global state minimal, avoid prop drilling, and provide predictable synchronization between server data and the UI while supporting real-time updates and robust error handling.

## Project Structure
The relevant frontend structure for state management includes:
- Application bootstrap and routing that wraps route groups with `LiveSocketProvider`.
- A global WebSocket context for event distribution.
- Domain-specific API modules under `src/api`.
- Pages and layout components that consume both local state and global contexts.

```mermaid
graph TB
App["App Bootstrap<br/>main.tsx"] --> Router["Routes & Layouts"]
Router --> AdminRoutes["Admin Routes<br/>wrapped by LiveSocketProvider"]
Router --> GudangRoutes["Gudang Routes<br/>wrapped by LiveSocketProvider"]
Router --> PublicRoutes["Public Routes"]
AdminRoutes --> NotificationCenter["NotificationCenter.tsx"]
PublicRoutes --> LiveView["LiveView.tsx"]
LiveSocketContext["LiveSocketContext.tsx"] --> NotificationCenter
LiveSocketContext --> LiveView
AuthAPI["auth.ts"] --> NotificationCenter
BarangAPI["barang.ts"] --> LiveView
ProductionAPI["productionOrders.ts"] --> AdminRoutes
```

**Diagram sources**
- [main.tsx:57-140](file://frontend/src/main.tsx#L57-L140)
- [LiveSocketContext.tsx:28-105](file://frontend/src/lib/LiveSocketContext.tsx#L28-L105)
- [NotificationCenter.tsx:80-81](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L81)
- [LiveView.tsx:90-109](file://frontend/src/pages/public/LiveView.tsx#L90-L109)
- [auth.ts:1-16](file://frontend/src/api/auth.ts#L1-L16)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)
- [productionOrders.ts:1-3](file://frontend/src/api/productionOrders.ts#L1-L3)

**Section sources**
- [main.tsx:57-140](file://frontend/src/main.tsx#L57-L140)

## Core Components
This section summarizes the core pieces of the state management system.

- Authentication and session persistence:
  - Token, user profile, and permissions are stored in `localStorage`.
  - HTTP requests attach JWT headers automatically.
  - Session validation and redirection are centralized.

- WebSocket connectivity:
  - `LiveSocketProvider` manages a single WebSocket connection per provider instance.
  - Subscribers receive normalized payloads with type, message, and optional id/data.
  - Reconnection logic is built-in with exponential backoff disabled; fixed delay is used.

- Domain API clients:
  - `auth.ts`: login, logout, profile, avatar caching, permissions, helpers for token/user access.
  - `barang.ts`: list, search, stats, export, CRUD operations, bulk status changes, history.
  - `productionOrders.ts`: order lifecycle, scheduling, capacity, realization endpoints.

- Error handling utilities:
  - Centralized HTTP error messages and network failure detection.
  - Custom events broadcast connection status to UI components.

**Section sources**
- [auth.ts:18-36](file://frontend/src/api/auth.ts#L18-L36)
- [auth.ts:38-55](file://frontend/src/api/auth.ts#L38-L55)
- [auth.ts:93-105](file://frontend/src/api/auth.ts#L93-L105)
- [auth.ts:117-137](file://frontend/src/api/auth.ts#L117-L137)
- [auth.ts:155-191](file://frontend/src/api/auth.ts#L155-L191)
- [auth.ts:235-249](file://frontend/src/api/auth.ts#L235-L249)
- [auth.ts:267-309](file://frontend/src/api/auth.ts#L267-L309)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [LiveSocketContext.tsx:18-23](file://frontend/src/lib/LiveSocketContext.tsx#L18-L23)
- [LiveSocketContext.tsx:28-105](file://frontend/src/lib/LiveSocketContext.tsx#L28-L105)
- [useLiveSocket.ts:11-71](file://frontend/src/lib/useLiveSocket.ts#L11-L71)
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [barang.ts:581-611](file://frontend/src/api/barang.ts#L581-L611)
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)
- [productionOrders.ts:72-89](file://frontend/src/api/productionOrders.ts#L72-L89)

## Architecture Overview
The application uses a layered architecture:
- Presentation layer: React components and pages manage local UI state.
- Context layer: Global providers expose shared capabilities like live socket subscriptions.
- API layer: Domain-specific modules encapsulate HTTP calls and error normalization.
- Persistence layer: `localStorage` stores tokens, user profiles, and cached avatars.

```mermaid
sequenceDiagram
participant UI as "UI Component"
participant Ctx as "LiveSocketContext"
participant WS as "WebSocket"
participant API as "Domain API Client"
participant LS as "localStorage"
UI->>Ctx : subscribe(callback)
Ctx->>WS : connect(SOCKET_URL)
WS-->>Ctx : open/close/error/message
Ctx-->>UI : payload {type,message,id,data}
UI->>API : fetch/update (HTTP)
API->>LS : read/write token,user,permissions
API-->>UI : response or error
```

**Diagram sources**
- [LiveSocketContext.tsx:34-92](file://frontend/src/lib/LiveSocketContext.tsx#L34-L92)
- [LiveSocketContext.tsx:94-105](file://frontend/src/lib/LiveSocketContext.tsx#L94-L105)
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)
- [auth.ts:267-309](file://frontend/src/api/auth.ts#L267-L309)

## Detailed Component Analysis

### LiveSocketContext Implementation
`LiveSocketContext` provides:
- Connection lifecycle management with automatic reconnection after close or error.
- A subscriber registry that forwards normalized payloads to all listeners.
- Safe cleanup on unmount to prevent memory leaks and pending connection logs.

Key behaviors:
- Uses environment variable `VITE_WS_URL` with fallback.
- Emits a boolean `isConnected` flag to consumers.
- Normalizes incoming messages to `{id?, type, message, data}`.

```mermaid
flowchart TD
Start(["Provider Mount"]) --> Connect["Create WebSocket"]
Connect --> OnOpen{"open?"}
OnOpen --> |Yes| SetConnected["Set isConnected = true"]
OnOpen --> |No| WaitClose["Wait for close/error"]
WaitClose --> OnClose{"close?"}
OnClose --> |Yes| ScheduleRetry["Schedule reconnect after delay"]
OnClose --> |No| OnError["Set isConnected = false"]
OnError --> WaitClose
ScheduleRetry --> Connect
Connect --> OnMessage["Parse JSON payload"]
OnMessage --> NotifySubscribers["Invoke all subscribers"]
NotifySubscribers --> End(["Idle until next event"])
```

**Diagram sources**
- [LiveSocketContext.tsx:34-92](file://frontend/src/lib/LiveSocketContext.tsx#L34-L92)

**Section sources**
- [LiveSocketContext.tsx:18-23](file://frontend/src/lib/LiveSocketContext.tsx#L18-L23)
- [LiveSocketContext.tsx:28-105](file://frontend/src/lib/LiveSocketContext.tsx#L28-L105)

### useLiveSocket Hook
`useLiveSocket` is a lightweight hook for components that only need to react to specific live event prefixes:
- Filters events by prefix (`barang.`, `product.`, `variant.`).
- Manages its own WebSocket connection and reconnection logic.
- Returns `isConnected` boolean for UI indicators.

Use cases:
- Dashboard displays that refresh when item statuses change.
- Public live view screens polling for new items.

```mermaid
flowchart TD
HookStart(["Hook Mount"]) --> CreateWS["Create WebSocket"]
CreateWS --> ListenOpen["on open -> set connected"]
CreateWS --> ListenClose["on close -> schedule reconnect"]
CreateWS --> ListenError["on error -> set disconnected"]
CreateWS --> ListenMessage["on message -> parse JSON"]
ListenMessage --> CheckPrefix{"event starts with known prefix?"}
CheckPrefix --> |Yes| InvokeCallback["Call onEvent()"]
CheckPrefix --> |No| Ignore["Ignore message"]
InvokeCallback --> Idle["Idle until next event"]
Ignore --> Idle
```

**Diagram sources**
- [useLiveSocket.ts:11-71](file://frontend/src/lib/useLiveSocket.ts#L11-L71)

**Section sources**
- [useLiveSocket.ts:1-71](file://frontend/src/lib/useLiveSocket.ts#L1-L71)

### NotificationCenter Integration
The notification center demonstrates how global live events integrate with local UI state:
- Subscribes to live socket events and adds them to an in-memory list.
- Deduplicates notifications by id and toast content within time windows.
- Displays toasts with auto-dismiss and animation states.
- Fetches historical notifications from the API and merges them into the list.

```mermaid
sequenceDiagram
participant Ctx as "LiveSocketContext"
participant NC as "NotificationCenter"
participant API as "notification API"
participant UI as "Toast + List"
NC->>Ctx : subscribe(handler)
Ctx-->>NC : payload {id,type,message,data}
NC->>NC : deduplicate by id and toast key
NC->>UI : update list + badge count
NC->>UI : show toast with timer
NC->>API : fetchNotifications()
API-->>NC : history items
NC->>UI : merge history into list
```

**Diagram sources**
- [NotificationCenter.tsx:80-81](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L81)
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)
- [NotificationCenter.tsx:388-432](file://frontend/src/layouts/admin/NotificationCenter.tsx#L388-L432)

**Section sources**
- [NotificationCenter.tsx:80-81](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L81)
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)
- [NotificationCenter.tsx:388-432](file://frontend/src/layouts/admin/NotificationCenter.tsx#L388-L432)

### LiveView Usage of useLiveSocket
The public live view page:
- Uses `useLiveSocket` to trigger a full data refresh when live events arrive.
- Periodically polls the API to refresh the dataset.
- Highlights newly added items for a short duration.

```mermaid
sequenceDiagram
participant LV as "LiveView"
participant Hook as "useLiveSocket"
participant API as "barang API"
LV->>Hook : useLiveSocket(refresh)
Hook-->>LV : isConnected
LV->>API : getBarang()
API-->>LV : barang[]
LV->>LV : compute counts + highlight new ids
```

**Diagram sources**
- [LiveView.tsx:90-109](file://frontend/src/pages/public/LiveView.tsx#L90-L109)
- [LiveView.tsx:111-118](file://frontend/src/pages/public/LiveView.tsx#L111-L118)
- [LiveView.tsx:125-143](file://frontend/src/pages/public/LiveView.tsx#L125-L143)

**Section sources**
- [LiveView.tsx:90-109](file://frontend/src/pages/public/LiveView.tsx#L90-L109)
- [LiveView.tsx:111-118](file://frontend/src/pages/public/LiveView.tsx#L111-L118)
- [LiveView.tsx:125-143](file://frontend/src/pages/public/LiveView.tsx#L125-L143)

### API Client Layer Architecture
The API layer is organized by domain:

- Auth module:
  - Handles login, Google login, logout, profile updates, avatar upload/delete.
  - Persists token, user, and permissions in `localStorage`.
  - Provides helpers for header injection and role-based redirects.

- Barang module:
  - Exposes functions for listing, searching, exporting, statistics, and CRUD operations.
  - Includes bulk operations and history retrieval.

- Production Orders module:
  - Covers order creation, updates, deletion, item management.
  - Provides scheduling, capacity management, and realization endpoints.

```mermaid
classDiagram
class AuthAPI {
+login(credentials)
+loginWithGoogle()
+logout(token)
+updateProfile(body)
+getProfileAvatar()
+uploadProfileAvatar(file)
+deleteProfileAvatar()
+checkSession()
+getUserPermissions()
+hasPermission(kode)
+setAuth(token, user)
+clearAuth()
+getToken()
+getUser()
+isAuthenticated()
+isAdmin()
+authHeaders(extra)
+redirectToLogin()
+homeForRole(role)
}
class BarangAPI {
+getBarangPage(params)
+searchBarang(q, limit, pernahRetur)
+exportBarang(params)
+getBarangStats(params)
+getBarangSummary()
+getStatusSummary()
+createBarang(payload)
+getBarangById(id)
+updateBarang(id, payload)
+deleteBarang(id)
+bulkStatusBarang(items)
+getRiwayatBarang(id)
}
class ProductionOrdersAPI {
+getProductionOrders()
+createOrder(body)
+updateOrder(id, body)
+deleteOrder(id)
+addOrderItem(orderId, body)
+updateOrderItem(orderId, itemId, body)
+deleteOrderItem(orderId, itemId)
+getProductionOrderSummary(id)
+getProductionCapacities(orderId)
+getProductionSchedule(orderId, sampai)
+saveScheduleTarget(orderId, body)
+saveScheduleAlloc(orderId, body)
+getRealisasi(orderId, awal, akhir)
+saveRealisasi(orderId, tanggal, items, tahapan)
+replaceProductionCapacities(orderId, items)
}
AuthAPI <.. BarangAPI : "uses authHeaders()"
AuthAPI <.. ProductionOrdersAPI : "uses authHeaders()"
```

**Diagram sources**
- [auth.ts:18-36](file://frontend/src/api/auth.ts#L18-L36)
- [auth.ts:38-55](file://frontend/src/api/auth.ts#L38-L55)
- [auth.ts:93-105](file://frontend/src/api/auth.ts#L93-L105)
- [auth.ts:117-137](file://frontend/src/api/auth.ts#L117-L137)
- [auth.ts:155-191](file://frontend/src/api/auth.ts#L155-L191)
- [auth.ts:235-249](file://frontend/src/api/auth.ts#L235-L249)
- [auth.ts:267-309](file://frontend/src/api/auth.ts#L267-L309)
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [barang.ts:581-611](file://frontend/src/api/barang.ts#L581-L611)
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)
- [productionOrders.ts:72-89](file://frontend/src/api/productionOrders.ts#L72-L89)

**Section sources**
- [auth.ts:18-36](file://frontend/src/api/auth.ts#L18-L36)
- [auth.ts:38-55](file://frontend/src/api/auth.ts#L38-L55)
- [auth.ts:93-105](file://frontend/src/api/auth.ts#L93-L105)
- [auth.ts:117-137](file://frontend/src/api/auth.ts#L117-L137)
- [auth.ts:155-191](file://frontend/src/api/auth.ts#L155-L191)
- [auth.ts:235-249](file://frontend/src/api/auth.ts#L235-L249)
- [auth.ts:267-309](file://frontend/src/api/auth.ts#L267-L309)
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [barang.ts:581-611](file://frontend/src/api/barang.ts#L581-L611)
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)
- [productionOrders.ts:72-89](file://frontend/src/api/productionOrders.ts#L72-L89)

## Dependency Analysis
The following diagram shows how components depend on contexts and API modules:

```mermaid
graph LR
Main["main.tsx"] --> LSP["LiveSocketProvider"]
LSP --> NC["NotificationCenter.tsx"]
LSP --> LV["LiveView.tsx"]
NC --> NotifAPI["notification API"]
LV --> BarangAPI["barang.ts"]
NC --> AuthAPI["auth.ts"]
LV --> Errors["errors.ts"]
```

**Diagram sources**
- [main.tsx:57-140](file://frontend/src/main.tsx#L57-L140)
- [LiveSocketContext.tsx:28-105](file://frontend/src/lib/LiveSocketContext.tsx#L28-L105)
- [NotificationCenter.tsx:80-81](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L81)
- [LiveView.tsx:90-109](file://frontend/src/pages/public/LiveView.tsx#L90-L109)
- [auth.ts:1-16](file://frontend/src/api/auth.ts#L1-L16)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)

**Section sources**
- [main.tsx:57-140](file://frontend/src/main.tsx#L57-L140)

## Performance Considerations
- WebSocket reconnection:
  - Fixed delay reconnection avoids aggressive retry storms.
  - Cleanup prevents pending connection logs and memory leaks.

- Event filtering:
  - `useLiveSocket` filters by event prefixes to reduce unnecessary work.
  - `NotificationCenter` deduplicates toasts and events to avoid UI thrashing.

- Data fetching:
  - `LiveView` combines live triggers with periodic polling to ensure eventual consistency.
  - `barang.ts` paginates large datasets and deduplicates by id.

- Avatar caching:
  - Avatars are cached in `localStorage` as data URLs to reduce repeated network requests.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- Backend unreachable:
  - Network errors are converted to a consistent message and broadcast via a custom event.
  - UI can listen for `rsv:api-connection` to display connection notices.

- WebSocket not connecting:
  - Verify `VITE_WS_URL` configuration.
  - Check browser console for WebSocket errors and ensure provider is mounted around routes that need it.

- Notifications not appearing:
  - Ensure `LiveSocketProvider` wraps the route group where `NotificationCenter` lives.
  - Confirm server emits events with `event` or `type` fields.

- Authentication redirect loops:
  - Check token presence and validity using `getToken()` and `checkSession()`.
  - Use `redirectToLogin()` to clear stale sessions and navigate to login.

**Section sources**
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [auth.ts:235-249](file://frontend/src/api/auth.ts#L235-L249)
- [auth.ts:311-317](file://frontend/src/api/auth.ts#L311-L317)
- [LiveSocketContext.tsx:25-26](file://frontend/src/lib/LiveSocketContext.tsx#L25-L26)

## Conclusion
The frontend state management combines React Context for global concerns and local hooks for component-level state. Real-time communication is abstracted behind `LiveSocketContext` and `useLiveSocket`, enabling both broad event distribution and targeted event handling. The API client layer is cleanly separated by domain, with consistent error handling and authentication integration. This design supports scalable growth, minimizes prop drilling, and maintains a clear separation between UI state and server synchronization.

[No sources needed since this section summarizes without analyzing specific files]