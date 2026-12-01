# Real-time APIs

<cite>
**Referenced Files in This Document**
- [socket.ts](file://backend/src/websocket/socket.ts)
- [redis.ts](file://backend/src/lib/redis.ts)
- [notificationCache.ts](file://backend/src/lib/notificationCache.ts)
- [notification.ts](file://backend/src/controller/notification/notification.ts)
- [notifications.ts](file://backend/src/routes/notifications.ts)
- [crud.controller.ts](file://backend/src/controller/barang/crud.controller.ts)
- [product.ts](file://backend/src/controller/product/product.ts)
- [LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [notification.ts](file://frontend/src/api/notification.ts)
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
This document describes the real-time API layer for live notifications and WebSocket-based event delivery. It covers connection establishment, message protocol, notification persistence, client-side connection management, reconnection strategies, error handling, and scalability considerations. The system broadcasts production-related events such as product, variant, and barang lifecycle changes to connected clients through a Redis-backed pub/sub channel. Clients receive live updates and can also fetch persisted notification history over REST.

## Project Structure
The real-time feature spans backend WebSocket infrastructure, Redis pub/sub, notification persistence, controllers that emit events, and frontend components that connect, reconnect, and render live notifications.

```mermaid
graph TB
subgraph "Backend"
WS["WebSocket Server<br/>socket.ts"]
PUBSUB["Redis Pub/Sub Channel<br/>product-events"]
CACHE["Notification Cache (ZSET)<br/>notificationCache.ts"]
ROUTES["REST Notification Routes<br/>routes/notifications.ts"]
CTRL_PROD["Product Controllers<br/>product.ts"]
CTRL_BARANG["Barang Controllers<br/>crud.controller.ts"]
end
subgraph "Frontend"
LSC["LiveSocketContext<br/>LiveSocketContext.tsx"]
USELS["useLiveSocket Hook<br/>useLiveSocket.ts"]
NC["NotificationCenter UI<br/>NotificationCenter.tsx"]
API_NOTIF["Notification REST Client<br/>api/notification.ts"]
end
CTRL_PROD --> WS
CTRL_BARANG --> WS
WS --> PUBSUB
WS --> CACHE
ROUTES --> CACHE
LSC --> WS
USELS --> WS
NC --> LSC
NC --> API_NOTIF
```

**Diagram sources**
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [notificationCache.ts:8-36](file://backend/src/lib/notificationCache.ts#L8-L36)
- [notifications.ts:10-13](file://backend/src/routes/notifications.ts#L10-L13)
- [product.ts:62-116](file://backend/src/controller/product/product.ts#L62-L116)
- [crud.controller.ts:61-185](file://backend/src/controller/barang/crud.controller.ts#L61-L185)
- [LiveSocketContext.tsx:25-92](file://frontend/src/lib/LiveSocketContext.tsx#L25-L92)
- [useLiveSocket.ts:3-70](file://frontend/src/lib/useLiveSocket.ts#L3-L70)
- [notification.ts:24-31](file://frontend/src/api/notification.ts#L24-L31)
- [NotificationCenter.tsx:80-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L294)

**Section sources**
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [notificationCache.ts:8-36](file://backend/src/lib/notificationCache.ts#L8-L36)
- [notifications.ts:10-13](file://backend/src/routes/notifications.ts#L10-L13)
- [product.ts:62-116](file://backend/src/controller/product/product.ts#L62-L116)
- [crud.controller.ts:61-185](file://backend/src/controller/barang/crud.controller.ts#L61-L185)
- [LiveSocketContext.tsx:25-92](file://frontend/src/lib/LiveSocketContext.tsx#L25-L92)
- [useLiveSocket.ts:3-70](file://frontend/src/lib/useLiveSocket.ts#L3-L70)
- [notification.ts:24-31](file://frontend/src/api/notification.ts#L24-L31)
- [NotificationCenter.tsx:80-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L294)

## Core Components
- WebSocket server and local client registry: manages connections, subscribes to Redis channel, and broadcasts messages locally.
- Redis pub/sub: separate publisher and subscriber instances for reliability; one channel named `product-events`.
- Notification cache: persists recent notifications with TTL and sequence IDs for deduplication between REST and live streams.
- REST notification endpoints: list and clear persisted notifications.
- Frontend WebSocket context: connects, handles open/close/error, and provides subscription API with automatic reconnection.
- Frontend hook: lightweight socket usage for pages that only need to refresh on specific event prefixes.
- Notification UI: merges live events with persisted history, shows toasts, and supports clearing.

**Section sources**
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [notificationCache.ts:8-36](file://backend/src/lib/notificationCache.ts#L8-L36)
- [notifications.ts:10-13](file://backend/src/routes/notifications.ts#L10-L13)
- [LiveSocketContext.tsx:25-92](file://frontend/src/lib/LiveSocketContext.tsx#L25-L92)
- [useLiveSocket.ts:3-70](file://frontend/src/lib/useLiveSocket.ts#L3-L70)
- [NotificationCenter.tsx:80-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L294)

## Architecture Overview
The system uses a publish-subscribe model where controllers emit domain events after successful database operations. Events are persisted to Redis ZSET for history and published to a Redis channel. All WebSocket servers subscribe to the same channel and broadcast to their local clients. Frontend clients connect via WebSocket, handle reconnection automatically, and merge live events with REST-fetched history.

```mermaid
sequenceDiagram
participant Client as "Browser Client"
participant WS as "WebSocket Server"
participant RedisPub as "Redis Publisher"
participant RedisSub as "Redis Subscriber"
participant Cache as "Notification Cache"
participant UI as "NotificationCenter UI"
Client->>WS : "Connect WebSocket"
WS-->>Client : "Connection established"
Note over WS,RedisSub : "Subscribe to 'product-events'"
Client->>Client : "Perform mutation (e.g., create barang)"
Client->>WS : "HTTP request to controller"
WS->>Cache : "Persist event with ID"
WS->>RedisPub : "Publish event payload"
RedisSub-->>WS : "Message from channel"
WS-->>Client : "Broadcast JSON event"
Client->>UI : "Render toast + update list"
```

**Diagram sources**
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)

## Detailed Component Analysis

### WebSocket Server and Broadcast Pipeline
- Connection lifecycle: registers clients, sends initial greeting, removes clients on close or error.
- Redis integration: creates separate publisher and subscriber connections, logs errors, subscribes to `product-events`, and forwards messages to all local clients.
- Broadcast function: persists event to notification cache, then publishes serialized event to Redis channel. If persistence fails, it still proceeds to broadcast without an ID.

```mermaid
flowchart TD
Start(["Controller calls broadcast(event)"]) --> Persist["Push event to notification cache"]
Persist --> Publish["Publish event to Redis channel"]
Publish --> LocalClients["Iterate local WebSocket clients"]
LocalClients --> Send["Send JSON payload to each open client"]
Send --> End(["Done"])
```

**Diagram sources**
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)
- [socket.ts:126-136](file://backend/src/websocket/socket.ts#L126-L136)

**Section sources**
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)

### Event Types and Message Protocol
- Event types include product lifecycle events (`product.created`, `product.updated`, `product.deleted`), variant lifecycle events (`variant.created`, `variant.updated`, `variant.deleted`), and barang lifecycle events (`barang.generated`, `barang.status_updated`, `barang.created`, `barang.updated`, `barang.deleted`).
- Each event carries:
  - `type`: event name string.
  - `message`: human-readable message.
  - `data`: domain object or identifier.
  - Optional `id`: persisted notification ID used by clients for deduplication across REST and live streams.

```mermaid
classDiagram
class AppEvent {
<<union>>
+string type
+string message
+unknown data
+number id?
}
class ProductCreatedEvent {
+string type = "product.created"
+string message
+Product data
}
class BarangUpdatedEvent {
+string type = "barang.updated"
+string message
+Barang data
}
AppEvent <|-- ProductCreatedEvent
AppEvent <|-- BarangUpdatedEvent
```

**Diagram sources**
- [socket.ts:16-93](file://backend/src/websocket/socket.ts#L16-L93)

**Section sources**
- [socket.ts:16-93](file://backend/src/websocket/socket.ts#L16-L93)

### Notification Persistence and History
- Uses Redis ZSET keyed by timestamp score to maintain ordered, time-bounded history.
- Sequence key increments to assign stable IDs for deduplication.
- TTL ensures entries expire after 24 hours; max items trimmed to limit memory.
- REST endpoints allow authenticated clients to list and clear notifications.

```mermaid
flowchart TD
Push["pushNotif(event)"] --> Incr["Incr sequence key"]
Incr --> AddZSet["Add member to ZSET with timestamp score"]
AddZSet --> Expire["Set TTL on ZSET"]
Expire --> ReturnId["Return ID or null on failure"]
```

**Diagram sources**
- [notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)

**Section sources**
- [notificationCache.ts:8-71](file://backend/src/lib/notificationCache.ts#L8-L71)
- [notifications.ts:10-13](file://backend/src/routes/notifications.ts#L10-L13)

### Controllers Emitting Live Events
- Product controllers emit product and variant lifecycle events after mutations.
- Barang controllers emit barang creation, update, and deletion events.
- These calls ensure clients receive immediate feedback while REST responses confirm state changes.

```mermaid
sequenceDiagram
participant HTTP as "HTTP Client"
participant Controller as "Controller"
participant DB as "Database"
participant WS as "broadcast()"
participant Redis as "Redis"
participant Browser as "WebSocket Client"
HTTP->>Controller : "POST /products or /barang"
Controller->>DB : "Create/Update/Delete"
DB-->>Controller : "Success"
Controller->>WS : "broadcast({type,message,data})"
WS->>Redis : "Publish event"
Redis-->>Browser : "Event payload"
Controller-->>HTTP : "HTTP response"
```

**Diagram sources**
- [product.ts:62-116](file://backend/src/controller/product/product.ts#L62-L116)
- [crud.controller.ts:61-185](file://backend/src/controller/barang/crud.controller.ts#L61-L185)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

**Section sources**
- [product.ts:62-116](file://backend/src/controller/product/product.ts#L62-L116)
- [crud.controller.ts:61-185](file://backend/src/controller/barang/crud.controller.ts#L61-L185)

### Frontend WebSocket Context and Reconnection Strategy
- Provides a global context exposing `isConnected` and `subscribe(callback)`.
- Connects to configured WebSocket URL, emits connection state changes, and schedules reconnection on close.
- Normalizes incoming messages, extracts event type from either `event` or `type`, and dispatches payloads to subscribers.
- Cleans up timers and sockets on unmount to prevent leaks.

```mermaid
stateDiagram-v2
[*] --> Connecting
Connecting --> Connected : "open"
Connected --> Disconnected : "close"
Disconnected --> Connecting : "reconnect timer"
Connecting --> Disconnected : "error"
```

**Diagram sources**
- [LiveSocketContext.tsx:25-92](file://frontend/src/lib/LiveSocketContext.tsx#L25-L92)

**Section sources**
- [LiveSocketContext.tsx:25-116](file://frontend/src/lib/LiveSocketContext.tsx#L25-L116)

### Lightweight Hook for Event Filtering
- A simpler hook that connects to WebSocket and triggers a callback when event names match known prefixes like `barang.`, `product.`, or `variant.`.
- Suitable for pages that only need to refresh data rather than process full payloads.

**Section sources**
- [useLiveSocket.ts:3-70](file://frontend/src/lib/useLiveSocket.ts#L3-L70)

### Notification UI Integration
- Subscribes to live events via context, merges them into the notification list, increments badge count, and shows toasts.
- Deduplicates toasts by content within a short window and deduplicates events by server-assigned ID.
- Fetches persisted notifications from REST and integrates them into the list without affecting live badge counts.
- Supports clearing both live toasts and persisted history.

```mermaid
flowchart TD
OnMessage["Receive live event"] --> DedupID{"Has server ID?"}
DedupID --> |Yes| CheckSeen["Check seen IDs within DEDUP_MS"]
DedupID --> |No| CreateItem["Create item with negative ID"]
CheckSeen --> Seen{"Already seen?"}
Seen --> |Yes| Skip["Skip duplicate"]
Seen --> |No| CreateItem
CreateItem --> UpdateList["Prepend to notification list"]
UpdateList --> IncrementBadge["Increment badge count"]
IncrementBadge --> ShowToast["Show toast with dedup by type+message"]
```

**Diagram sources**
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)

**Section sources**
- [NotificationCenter.tsx:80-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L294)
- [notification.ts:24-31](file://frontend/src/api/notification.ts#L24-L31)

## Dependency Analysis
- Backend dependencies:
  - WebSocket server depends on Redis pub/sub for cross-instance broadcasting.
  - Broadcast pipeline depends on notification cache for persistent history and ID generation.
  - Controllers depend on broadcast to emit events after DB mutations.
- Frontend dependencies:
  - LiveSocketContext abstracts connection lifecycle and exposes subscription API.
  - useLiveSocket provides a minimal interface for event-driven refresh.
  - NotificationCenter composes live events with REST history and user interactions.

```mermaid
graph LR
CTRL_PROD["product.ts"] --> WS["socket.ts"]
CTRL_BARANG["crud.controller.ts"] --> WS
WS --> REDIS["redis.ts"]
WS --> CACHE["notificationCache.ts"]
ROUTES["routes/notifications.ts"] --> CACHE
LSC["LiveSocketContext.tsx"] --> WS
USELS["useLiveSocket.ts"] --> WS
NC["NotificationCenter.tsx"] --> LSC
NC --> API_NOTIF["api/notification.ts"]
```

**Diagram sources**
- [product.ts:62-116](file://backend/src/controller/product/product.ts#L62-L116)
- [crud.controller.ts:61-185](file://backend/src/controller/barang/crud.controller.ts#L61-L185)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [redis.ts:4-17](file://backend/src/lib/redis.ts#L4-L17)
- [notificationCache.ts:8-36](file://backend/src/lib/notificationCache.ts#L8-L36)
- [notifications.ts:10-13](file://backend/src/routes/notifications.ts#L10-L13)
- [LiveSocketContext.tsx:25-92](file://frontend/src/lib/LiveSocketContext.tsx#L25-L92)
- [useLiveSocket.ts:3-70](file://frontend/src/lib/useLiveSocket.ts#L3-L70)
- [notification.ts:24-31](file://frontend/src/api/notification.ts#L24-L31)
- [NotificationCenter.tsx:80-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L294)

**Section sources**
- [product.ts:62-116](file://backend/src/controller/product/product.ts#L62-L116)
- [crud.controller.ts:61-185](file://backend/src/controller/barang/crud.controller.ts#L61-L185)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [redis.ts:4-17](file://backend/src/lib/redis.ts#L4-L17)
- [notificationCache.ts:8-36](file://backend/src/lib/notificationCache.ts#L8-L36)
- [notifications.ts:10-13](file://backend/src/routes/notifications.ts#L10-L13)
- [LiveSocketContext.tsx:25-92](file://frontend/src/lib/LiveSocketContext.tsx#L25-L92)
- [useLiveSocket.ts:3-70](file://frontend/src/lib/useLiveSocket.ts#L3-L70)
- [notification.ts:24-31](file://frontend/src/api/notification.ts#L24-L31)
- [NotificationCenter.tsx:80-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L294)

## Performance Considerations
- Separate Redis connections:
  - Publisher and subscriber instances avoid contention between cache operations and pub/sub subscriptions.
- Fail-open design:
  - Notification cache failures return null ID but do not block WebSocket broadcasting.
- Local broadcast loop:
  - Iterates over active WebSocket clients; consider adding backpressure checks for very high concurrency.
- Notification history limits:
  - ZSET TTL and max item trimming reduce memory growth.
- Frontend reconnection:
  - Fixed delay reconnection prevents thundering herds; consider exponential backoff for large-scale deployments.
- Event filtering:
  - useLiveSocket filters by prefix to minimize processing overhead on pages that only need refresh signals.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- WebSocket connection issues:
  - Verify environment variable for WebSocket URL and ensure server is running.
  - Check browser console for connection errors and reconnection attempts.
- Missing events:
  - Confirm Redis is reachable and the `product-events` channel is subscribed.
  - Ensure controllers call broadcast after successful mutations.
- Duplicate notifications:
  - Rely on server-assigned IDs for deduplication; UI also deduplicates toasts by content within a short window.
- Stale history:
  - Use REST endpoints to list and clear notifications if needed.
- High CPU or memory usage:
  - Monitor Redis memory and ZSET size; adjust TTL and max items if necessary.
  - Reduce number of connected clients or implement client-side throttling.

**Section sources**
- [socket.ts:108-114](file://backend/src/websocket/socket.ts#L108-L114)
- [notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)
- [LiveSocketContext.tsx:43-51](file://frontend/src/lib/LiveSocketContext.tsx#L43-L51)
- [NotificationCenter.tsx:156-232](file://frontend/src/layouts/admin/NotificationCenter.tsx#L156-L232)

## Conclusion
The real-time API combines WebSocket broadcasting with Redis pub/sub and a persistent notification cache to deliver low-latency updates to clients. Controllers emit structured events for product, variant, and barang lifecycle changes. Frontend components manage connections, handle reconnections, and present live notifications alongside persisted history. For high-concurrency environments, monitor Redis performance, consider client-side throttling, and evaluate scaling strategies such as horizontal scaling of WebSocket servers sharing the same Redis channel.

[No sources needed since this section summarizes without analyzing specific files]