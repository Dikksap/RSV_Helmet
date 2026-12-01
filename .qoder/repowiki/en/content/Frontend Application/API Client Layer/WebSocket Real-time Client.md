# WebSocket Real-time Client

<cite>
**Referenced Files in This Document**
- [LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [socket.ts](file://backend/src/websocket/socket.ts)
- [notificationCache.ts](file://backend/src/lib/notificationCache.ts)
- [crud.controller.ts](file://backend/src/controller/barang/crud.controller.ts)
- [product.ts](file://backend/src/controller/product/product.ts)
- [NotificationCenter.tsx](file://frontend/src/layouts/admin/NotificationCenter.tsx)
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
This document explains the real-time communication layer in RSV Helmet, focusing on the WebSocket client and server implementation. It covers:

- Socket connection lifecycle and automatic reconnection behavior
- Event subscription patterns through `LiveSocketProvider` and `useLiveSocket`
- Message handling and event-driven architecture for live updates
- Backend event publishing, Redis-based cross-process broadcasting, and notification persistence
- Practical examples for connecting to the WebSocket server, subscribing to events, handling notifications, and managing connection states

The system is split into a React frontend that manages WebSocket connections and a Node.js backend that publishes domain events over WebSocket using Redis Pub/Sub as a transport between processes.

## Project Structure
The real-time feature spans both frontend and backend:

- Frontend
  - Global socket state provider: `LiveSocketContext.tsx`
  - Lightweight per-feature hook: `useLiveSocket.ts`
  - Notification UI consuming live events: `NotificationCenter.tsx`
- Backend
  - WebSocket server and Redis integration: `socket.ts`
  - Notification persistence helper: `notificationCache.ts`
  - Controllers emitting domain events: `crud.controller.ts`, `product.ts`

```mermaid
graph TB
subgraph "Frontend"
Provider["LiveSocketContext.tsx<br/>Global socket provider"]
Hook["useLiveSocket.ts<br/>Feature-level live hook"]
UI["NotificationCenter.tsx<br/>Live notifications + toast"]
end
subgraph "Backend"
WS["socket.ts<br/>WebSocket server + Redis subscribe"]
Cache["notificationCache.ts<br/>Redis ZSET notification history"]
C1["crud.controller.ts<br/>Barang events"]
C2["product.ts<br/>Product/Variant events"]
end
Provider --> UI
Hook --> UI
C1 --> WS
C2 --> WS
WS --> Cache
WS --> Provider
WS --> Hook
```

**Diagram sources**
- [LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [useLiveSocket.ts:11-70](file://frontend/src/lib/useLiveSocket.ts#L11-L70)
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)
- [crud.controller.ts:61-65](file://backend/src/controller/barang/crud.controller.ts#L61-L65)
- [product.ts:62-66](file://backend/src/controller/product/product.ts#L62-L66)

**Section sources**
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [socket.ts:1-192](file://backend/src/websocket/socket.ts#L1-L192)
- [notificationCache.ts:1-71](file://backend/src/lib/notificationCache.ts#L1-L71)
- [crud.controller.ts:50-193](file://backend/src/controller/barang/crud.controller.ts#L50-L193)
- [product.ts:55-223](file://backend/src/controller/product/product.ts#L55-L223)
- [NotificationCenter.tsx:80-380](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L380)

## Core Components
- `LiveSocketProvider` (global):
  - Creates one WebSocket connection at app level
  - Manages `isConnected` state
  - Provides a `subscribe` function returning an unsubscribe callback
  - Broadcasts parsed messages to all subscribers
  - Implements automatic reconnection after close with a fixed delay
- `useLiveSocket` (feature-level):
  - Creates its own WebSocket connection
  - Filters events by known prefixes (`barang.`, `product.`, `variant.`)
  - Triggers a provided callback when matching events arrive
  - Also reconnects automatically
- Backend `broadcast`:
  - Persists the event to Redis notification history
  - Publishes the event payload to a Redis channel
- Backend WebSocket server:
  - Subscribes to the Redis channel
  - Forwards messages to all connected clients
  - Tracks client connections and logs lifecycle events

**Section sources**
- [LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [useLiveSocket.ts:11-70](file://frontend/src/lib/useLiveSocket.ts#L11-L70)
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)

## Architecture Overview
The real-time flow connects controllers to clients via WebSocket and Redis:

```mermaid
sequenceDiagram
participant Controller as "Controller<br/>crud.controller.ts / product.ts"
participant WS as "WebSocket Server<br/>socket.ts"
participant Redis as "Redis<br/>Pub/Sub + ZSET"
participant Provider as "LiveSocketProvider<br/>LiveSocketContext.tsx"
participant Hook as "useLiveSocket<br/>useLiveSocket.ts"
participant UI as "NotificationCenter<br/>NotificationCenter.tsx"
Controller->>WS : broadcast({ type, message, data })
WS->>Redis : pushNotif(event)
WS->>Redis : publish(channel, eventWithId)
Redis-->>WS : message(channel, eventWithId)
WS->>Provider : send(JSON event)
WS->>Hook : send(JSON event)
Provider-->>UI : notify(subscribers)
Hook-->>UI : trigger onEvent()
```

**Diagram sources**
- [crud.controller.ts:61-65](file://backend/src/controller/barang/crud.controller.ts#L61-L65)
- [product.ts:62-66](file://backend/src/controller/product/product.ts#L62-L66)
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)
- [LiveSocketContext.tsx:52-73](file://frontend/src/lib/LiveSocketContext.tsx#L52-L73)
- [useLiveSocket.ts:36-49](file://frontend/src/lib/useLiveSocket.ts#L36-L49)
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)

## Detailed Component Analysis

### LiveSocketProvider: Global Socket State Management
Responsibilities:
- Establishes a single WebSocket connection using `VITE_WS_URL` or a default URL
- Exposes `isConnected` boolean and a `subscribe(callback)` API
- Parses incoming JSON messages and normalizes them into a notification payload
- Notifies all subscribers whenever a valid event arrives
- Reconnects after close with a fixed delay
- Cleans up timers and sockets on unmount

Connection lifecycle:
- On mount: create WebSocket, attach listeners for open/close/error/message
- On open: set `isConnected = true`
- On close: set `isConnected = false`, schedule reconnection
- On error: set `isConnected = false`
- On message: parse JSON, extract event name from `event` or `type`, build payload, call all subscribers
- On cleanup: stop retry timer, close pending or active socket

Error handling:
- Non-JSON messages are ignored
- Disposal flag prevents state updates after component unmount
- Pending socket close is deferred until open to avoid browser warnings

```mermaid
flowchart TD
Start(["Mount"]) --> Create["Create WebSocket"]
Create --> Open{"open?"}
Open --> |Yes| SetConnected["Set isConnected=true"]
Open --> |No| Close{"close?"}
SetConnected --> Msg["message handler"]
Close --> Schedule["Schedule reconnect(RECONNECT_DELAY_MS)"]
Msg --> Parse["Parse JSON<br/>Extract event/type"]
Parse --> Valid{"Has event type?"}
Valid --> |No| Ignore["Ignore message"]
Valid --> |Yes| Notify["Call all subscribers(payload)"]
Notify --> End(["Idle"])
Schedule --> Create
```

**Diagram sources**
- [LiveSocketContext.tsx:34-92](file://frontend/src/lib/LiveSocketContext.tsx#L34-L92)
- [LiveSocketContext.tsx:52-73](file://frontend/src/lib/LiveSocketContext.tsx#L52-L73)

Usage example pattern:
- Wrap your application with `LiveSocketProvider`
- Use `useLiveSocketContext()` to get `isConnected` and `subscribe`
- Subscribe in components that need global notifications

**Section sources**
- [LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)

### useLiveSocket: Feature-Level Live Hook
Responsibilities:
- Creates a dedicated WebSocket connection for a specific feature
- Filters events by known prefixes: `barang.`, `product.`, `variant.`
- Calls a provided `onEvent` callback when a matching event arrives
- Returns `isConnected` for UI indicators
- Reconnects automatically on close

Filtering logic:
- Only events whose name starts with one of the configured prefixes trigger the callback
- Non-JSON messages are ignored

Use case:
- A page only needs to refresh when product or variant events occur; it can use this hook instead of subscribing globally

```mermaid
flowchart TD
Start(["Mount"]) --> Create["Create WebSocket"]
Create --> Open{"open?"}
Open --> |Yes| Connected["Set isConnected=true"]
Open --> |No| Close{"close?"}
Connected --> Msg["message handler"]
Close --> Schedule["Schedule reconnect(RECONNECT_DELAY_MS)"]
Msg --> Parse["Parse JSON"]
Parse --> Extract["Extract event/type"]
Extract --> Match{"StartsWith barang./product./variant.?"}
Match --> |Yes| Callback["Call onEvent()"]
Match --> |No| Ignore["Ignore"]
Callback --> End(["Idle"])
Schedule --> Create
```

**Diagram sources**
- [useLiveSocket.ts:19-68](file://frontend/src/lib/useLiveSocket.ts#L19-L68)
- [useLiveSocket.ts:7-9](file://frontend/src/lib/useLiveSocket.ts#L7-L9)

**Section sources**
- [useLiveSocket.ts:11-70](file://frontend/src/lib/useLiveSocket.ts#L11-L70)

### NotificationCenter: Real-time Notifications UI
Responsibilities:
- Subscribes to global live events via `useLiveSocketContext`
- Merges live events with persisted notification history
- Shows a badge count for new live events
- Renders a dropdown list of notifications
- Displays transient toasts for recent live events
- Deduplicates repeated toasts and duplicate IDs within a time window

Key behaviors:
- Uses server-provided `id` when available; otherwise generates negative IDs for local-only items
- Skips duplicate IDs within a short dedup window
- Updates notification list and badge count for live events
- Supports custom application toast events via `window.dispatchEvent("app:toast", ...)`

```mermaid
sequenceDiagram
participant Provider as "LiveSocketProvider"
participant UI as "NotificationCenter"
participant REST as "Notification API"
Provider-->>UI : subscribe(payload)
UI->>UI : normalize payload -> notif item
UI->>UI : prependNotif(list, notif)
UI->>UI : increment badge count
UI->>UI : show toast with dedup
UI->>REST : fetchNotifications()
REST-->>UI : history items
UI->>UI : merge history into list
```

**Diagram sources**
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)
- [NotificationCenter.tsx:388-432](file://frontend/src/layouts/admin/NotificationCenter.tsx#L388-L432)

**Section sources**
- [NotificationCenter.tsx:80-380](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L380)

### Backend WebSocket Server and Redis Integration
Responsibilities:
- Defines typed event structures for products, variants, and barang
- Persists each event to Redis ZSET via `pushNotif`
- Publishes the event to a Redis channel
- Subscribes to the Redis channel and broadcasts messages to all connected WebSocket clients
- Tracks connected clients and handles close/error events

Event types:
- Product: `product.created`, `product.updated`, `product.deleted`
- Variant: `variant.created`, `variant.updated`, `variant.deleted`
- Barang: `barang.generated`, `barang.status_updated`, `barang.created`, `barang.updated`, `barang.deleted`

Message format:
- Clients receive JSON objects containing fields such as `event`, `type`, `message`, `data`, and optionally `id`
- The server may include an `id` from Redis if available; otherwise, clients may generate their own ID

```mermaid
classDiagram
class AppEvent {
<<union>>
+string type
+string message
+unknown data
}
class ProductCreatedEvent {
+string type = "product.created"
+string message
+Product data
}
class ProductUpdatedEvent {
+string type = "product.updated"
+string message
+Product data
}
class ProductDeletedEvent {
+string type = "product.deleted"
+string message
+{ id : number } data
}
class VariantCreatedEvent {
+string type = "variant.created"
+string message
+ProductVariant data
}
class VariantUpdatedEvent {
+string type = "variant.updated"
+string message
+ProductVariant data
}
class VariantDeletedEvent {
+string type = "variant.deleted"
+string message
+{ id : number } data
}
class BarangGeneratedEvent {
+string type = "barang.generated"
+string message
+GenerateBarangResult data
}
class BarangStatusUpdatedEvent {
+string type = "barang.status_updated"
+string message
+Barang data
}
class BarangCreatedEvent {
+string type = "barang.created"
+string message
+Barang data
}
class BarangUpdatedEvent {
+string type = "barang.updated"
+string message
+Barang data
}
class BarangDeletedEvent {
+string type = "barang.deleted"
+string message
+{ id : number } data
}
AppEvent <|-- ProductCreatedEvent
AppEvent <|-- ProductUpdatedEvent
AppEvent <|-- ProductDeletedEvent
AppEvent <|-- VariantCreatedEvent
AppEvent <|-- VariantUpdatedEvent
AppEvent <|-- VariantDeletedEvent
AppEvent <|-- BarangGeneratedEvent
AppEvent <|-- BarangStatusUpdatedEvent
AppEvent <|-- BarangCreatedEvent
AppEvent <|-- BarangUpdatedEvent
AppEvent <|-- BarangDeletedEvent
```

**Diagram sources**
- [socket.ts:16-93](file://backend/src/websocket/socket.ts#L16-L93)

**Section sources**
- [socket.ts:16-93](file://backend/src/websocket/socket.ts#L16-L93)
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)

### Event Publishing from Controllers
Controllers emit domain events after successful database operations:

- Barang controller emits:
  - `barang.created`
  - `barang.updated`
  - `barang.deleted`
- Product controller emits:
  - `product.created`
  - `product.updated`
  - `product.deleted`
  - `variant.created`
  - `variant.updated`
  - `variant.deleted`

These events carry a human-readable `message` and structured `data`.

**Section sources**
- [crud.controller.ts:61-65](file://backend/src/controller/barang/crud.controller.ts#L61-L65)
- [crud.controller.ts:148-152](file://backend/src/controller/barang/crud.controller.ts#L148-L152)
- [crud.controller.ts:181-185](file://backend/src/controller/barang/crud.controller.ts#L181-L185)
- [product.ts:62-66](file://backend/src/controller/product/product.ts#L62-L66)
- [product.ts:89-93](file://backend/src/controller/product/product.ts#L89-L93)
- [product.ts:112-116](file://backend/src/controller/product/product.ts#L112-L116)
- [product.ts:160-164](file://backend/src/controller/product/product.ts#L160-L164)
- [product.ts:189-193](file://backend/src/controller/product/product.ts#L189-L193)
- [product.ts:212-216](file://backend/src/controller/product/product.ts#L212-L216)

### Notification Persistence
The backend persists events to Redis so they survive process restarts and can be read across devices:

- Uses a sequence key to generate unique IDs
- Stores each notification in a sorted set with timestamp score
- Applies TTL and max item limits
- Returns the generated ID to the WebSocket publisher; if Redis fails, the event still reaches clients via WebSocket

**Section sources**
- [notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)
- [notificationCache.ts:38-62](file://backend/src/lib/notificationCache.ts#L38-L62)

## Dependency Analysis
The real-time system has clear separation between frontend consumers and backend publishers:

```mermaid
graph LR
C1["crud.controller.ts"] --> B["broadcast(socket.ts)"]
C2["product.ts"] --> B
B --> N["notificationCache.ts"]
B --> R["Redis Pub/Sub"]
R --> S["WebSocketServer(socket.ts)"]
S --> F1["LiveSocketContext.tsx"]
S --> F2["useLiveSocket.ts"]
F1 --> U["NotificationCenter.tsx"]
F2 --> U
```

**Diagram sources**
- [crud.controller.ts:61-65](file://backend/src/controller/barang/crud.controller.ts#L61-L65)
- [product.ts:62-66](file://backend/src/controller/product/product.ts#L62-L66)
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)
- [LiveSocketContext.tsx:52-73](file://frontend/src/lib/LiveSocketContext.tsx#L52-L73)
- [useLiveSocket.ts:36-49](file://frontend/src/lib/useLiveSocket.ts#L36-L49)
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)

Coupling and cohesion:
- Backend controllers depend only on the `broadcast` function, keeping event emission decoupled from transport details
- Frontend providers/hooks encapsulate WebSocket lifecycle, making UI components independent of connection management
- Redis acts as a bridge for multi-instance deployments, improving scalability

Potential circular dependencies:
- None observed; controllers import `broadcast`, which imports Redis and WebSocket utilities

External dependencies:
- Frontend uses native `WebSocket`
- Backend uses `ws` for WebSocket server and `ioredis` for Redis

**Section sources**
- [socket.ts:1-10](file://backend/src/websocket/socket.ts#L1-L10)
- [socket.ts:102-114](file://backend/src/websocket/socket.ts#L102-L114)
- [LiveSocketContext.tsx:25-26](file://frontend/src/lib/LiveSocketContext.tsx#L25-L26)
- [useLiveSocket.ts:3-5](file://frontend/src/lib/useLiveSocket.ts#L3-L5)

## Performance Considerations
- Fixed reconnection delay: Both `LiveSocketProvider` and `useLiveSocket` use a constant 5-second delay. Consider exponential backoff under high failure rates.
- Single global connection vs per-feature connection:
  - `LiveSocketProvider` maintains one connection, reducing overhead
  - `useLiveSocket` creates additional connections; use it sparingly or consolidate subscriptions
- Message parsing: All messages are parsed as JSON; non-JSON messages are ignored. Ensure payloads are always valid JSON.
- Notification history limits: Redis stores up to a maximum number of notifications with TTL; this bounds memory usage.
- Toast deduplication: UI deduplicates toasts by content and by ID to prevent spamming users.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- WebSocket not connecting:
  - Verify `VITE_WS_URL` environment variable points to the correct backend WebSocket endpoint
  - Check network connectivity and CORS/firewall rules
  - Inspect browser console for WebSocket errors

- Events not received:
  - Confirm backend controllers call `broadcast` after successful operations
  - Ensure Redis is running and accessible
  - Check that the WebSocket server subscribes to the Redis channel

- Duplicate notifications:
  - The UI deduplicates by ID and by content within a time window
  - If duplicates persist, verify that the server includes stable IDs in events

- Connection state not updating:
  - Ensure components are wrapped with `LiveSocketProvider`
  - Avoid calling `useLiveSocketContext` outside the provider scope

- Cleanup issues:
  - Both providers/hooks clean up timers and sockets on unmount
  - If you see warnings about closing before open, the code defers close until open for pending sockets

**Section sources**
- [LiveSocketContext.tsx:34-92](file://frontend/src/lib/LiveSocketContext.tsx#L34-L92)
- [useLiveSocket.ts:19-68](file://frontend/src/lib/useLiveSocket.ts#L19-L68)
- [socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)
- [notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)

## Conclusion
RSV Helmet’s real-time layer combines a robust frontend WebSocket client with a scalable backend event bus. The global `LiveSocketProvider` offers centralized connection management and event distribution, while `useLiveSocket` enables focused, prefix-filtered subscriptions for specific features. The backend publishes domain events through controllers, persists notifications in Redis, and broadcasts them to all connected clients. Together, these components deliver reliable, event-driven updates for products, variants, and barang entities, with built-in reconnection, deduplication, and graceful error handling.

[No sources needed since this section summarizes without analyzing specific files]