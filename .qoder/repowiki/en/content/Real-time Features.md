# Real-time Features

<cite>
**Referenced Files in This Document**
- [backend/api/index.ts](file://backend/api/index.ts)
- [backend/src/app.ts](file://backend/src/app.ts)
- [backend/src/websocket/socket.ts](file://backend/src/websocket/socket.ts)
- [backend/src/lib/notificationCache.ts](file://backend/src/lib/notificationCache.ts)
- [backend/src/controller/product/product.ts](file://backend/src/controller/product/product.ts)
- [backend/src/controller/barang/crud.controller.ts](file://backend/src/controller/barang/crud.controller.ts)
- [frontend/src/lib/LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [frontend/src/lib/useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [frontend/src/layouts/admin/NotificationCenter.tsx](file://frontend/src/layouts/admin/NotificationCenter.tsx)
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
This document explains the real-time features implemented in RSV Helmet. It focuses on the WebSocket architecture using the ws library, event-driven live notifications, production status updates, and collaborative UI patterns. It also documents socket connection management, authentication considerations, error handling strategies, frontend implementation with React Context and custom hooks, examples of emitting and subscribing to events, connection lifecycle handling, real-time dashboard usage, and scalability and monitoring approaches for production deployments.

## Project Structure
The real-time system spans backend HTTP server initialization, WebSocket setup, Redis pub/sub distribution, controller event emission, and frontend connection management plus notification UI.

```mermaid
graph TB
subgraph "Backend"
API["Express App<br/>HTTP routes"]
WS["WebSocket Server<br/>ws + Redis"]
Controllers["Controllers<br/>Product / Barang"]
NotifCache["Notification Cache<br/>Redis ZSET"]
end
subgraph "Frontend"
Provider["LiveSocketProvider<br/>React Context"]
Hook["useLiveSocket<br/>Custom hook"]
UI["NotificationCenter<br/>Toast + History"]
end
Client["Browser Clients"] --> API
Client --> WS
Controllers --> WS
WS --> NotifCache
Provider --> UI
Hook --> UI
```

**Diagram sources**
- [backend/src/app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [backend/api/index.ts:10-21](file://backend/api/index.ts#L10-L21)
- [backend/src/websocket/socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)
- [backend/src/lib/notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)
- [frontend/src/lib/LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [frontend/src/lib/useLiveSocket.ts:11-71](file://frontend/src/lib/useLiveSocket.ts#L11-L71)
- [frontend/src/layouts/admin/NotificationCenter.tsx:80-380](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L380)

**Section sources**
- [backend/src/app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [backend/api/index.ts:10-21](file://backend/api/index.ts#L10-L21)

## Core Components
- Backend WebSocket server: Initializes a ws server attached to the Node HTTP server, subscribes to a Redis channel, maintains a local client registry, and broadcasts messages to connected clients.
- Event emitter: Controllers call a shared broadcast function after successful database operations. The broadcast function persists notifications to Redis and publishes an event to Redis for cross-process delivery.
- Frontend connection provider: A React Context provider manages WebSocket lifecycle, automatic reconnection, message parsing, and subscriber callbacks.
- Frontend hook: A lightweight custom hook that connects to the WebSocket and triggers a callback when specific live event prefixes are received.
- Notification UI: Consumes the context to render live toasts, maintain a history list, deduplicate events, and integrate with persisted notification history from the backend.

Key responsibilities:
- Connection lifecycle: open/close/error handling, reconnect backoff, cleanup on unmount.
- Event routing: Normalize payload fields (event/type), parse JSON safely, dispatch to subscribers.
- Persistence and deduplication: Use Redis-backed notification IDs for stable dedup across REST and live channels.

**Section sources**
- [backend/src/websocket/socket.ts:1-191](file://backend/src/websocket/socket.ts#L1-L191)
- [backend/src/lib/notificationCache.ts:1-71](file://backend/src/lib/notificationCache.ts#L1-L71)
- [frontend/src/lib/LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [frontend/src/lib/useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [frontend/src/layouts/admin/NotificationCenter.tsx:1-380](file://frontend/src/layouts/admin/NotificationCenter.tsx#L1-L380)

## Architecture Overview
The system uses an event-driven model where controllers emit domain events after data mutations. These events are published to Redis and distributed to all WebSocket clients in the current process. The frontend listens for these events and updates dashboards, toasts, and notification histories in real time.

```mermaid
sequenceDiagram
participant Client as "Browser Client"
participant HTTP as "Express App"
participant Ctrl as "Controller"
participant WS as "WebSocket Server"
participant Redis as "Redis Pub/Sub"
participant Notif as "Notification Cache"
Client->>HTTP : POST /api/products or PATCH /api/barang
HTTP->>Ctrl : Route handler
Ctrl->>Ctrl : Persist to database
Ctrl->>Notif : pushNotif(event)
Notif-->>Ctrl : id or null
Ctrl->>WS : broadcast({type,message,data,id?})
WS->>Redis : publish("product-events", payload)
Note over WS,Redis : Cross-process fan-out via Redis
Redis-->>WS : message(payload)
WS->>Client : send(JSON payload)
Client->>Client : Parse, dedupe, update UI
```

**Diagram sources**
- [backend/src/controller/product/product.ts:52-72](file://backend/src/controller/product/product.ts#L52-L72)
- [backend/src/controller/barang/crud.controller.ts:52-77](file://backend/src/controller/barang/crud.controller.ts#L52-L77)
- [backend/src/websocket/socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)
- [backend/src/websocket/socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)
- [backend/src/lib/notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)

## Detailed Component Analysis

### Backend WebSocket Server
Responsibilities:
- Initialize ws server on top of the Node HTTP server.
- Subscribe to Redis channel and forward messages to local clients.
- Maintain a Set of active WebSocket connections.
- Provide a broadcast function used by controllers.

Important behaviors:
- On connection, sends a greeting message and tracks client count.
- On close/error, removes the client from the registry.
- Broadcasts include optional notification ID for client-side deduplication.

```mermaid
flowchart TD
Start(["initializeWebSocket(server)"]) --> Sub["Subscribe Redis channel"]
Sub --> Msg["On Redis message -> broadcastLocal()"]
Msg --> ForEach["Iterate clients"]
ForEach --> Send{"client.readyState === OPEN?"}
Send --> |Yes| Emit["client.send(payload)"]
Send --> |No| Skip["Skip closed client"]
Emit --> Next["Next client"]
Skip --> Next
Next --> End(["Done"])
```

**Diagram sources**
- [backend/src/websocket/socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)

**Section sources**
- [backend/src/websocket/socket.ts:1-191](file://backend/src/websocket/socket.ts#L1-L191)

### Event Emission from Controllers
Controllers emit events after successful writes:
- Product endpoints emit product.created, product.updated, product.deleted.
- Variant endpoints emit variant.created, variant.updated, variant.deleted.
- Barang endpoints emit barang.created, barang.updated, barang.deleted, and barang.status_updated.

Emission pattern:
- Perform DB mutation.
- Call broadcast with typed event object.
- Return HTTP response.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Controller"
participant Broadcast as "broadcast()"
participant Notif as "pushNotif()"
participant Redis as "Redis"
participant WS as "WebSocketServer"
Client->>Controller : Mutation request
Controller->>Controller : Validate & persist
Controller->>Broadcast : broadcast(event)
Broadcast->>Notif : pushNotif(event)
Notif-->>Broadcast : id or null
Broadcast->>Redis : publish(channel, payload)
Redis-->>WS : message(payload)
WS-->>Client : send(payload)
```

**Diagram sources**
- [backend/src/controller/product/product.ts:52-72](file://backend/src/controller/product/product.ts#L52-L72)
- [backend/src/controller/barang/crud.controller.ts:52-77](file://backend/src/controller/barang/crud.controller.ts#L52-L77)
- [backend/src/websocket/socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

**Section sources**
- [backend/src/controller/product/product.ts:1-223](file://backend/src/controller/product/product.ts#L1-L223)
- [backend/src/controller/barang/crud.controller.ts:1-193](file://backend/src/controller/barang/crud.controller.ts#L1-L193)

### Frontend Live Socket Provider
Responsibilities:
- Manage a single WebSocket connection per app instance.
- Handle open/close/error events.
- Reconnect after failures with a fixed delay.
- Normalize incoming payloads and notify subscribers.
- Expose subscribe(callback) returning an unsubscribe function.

Connection lifecycle highlights:
- On close, schedule reconnect unless component is disposed.
- On unmount, cancel timers and close pending sockets gracefully.
- Message parser tolerates non-JSON messages.

```mermaid
stateDiagram-v2
[*] --> Connecting
Connecting --> Connected : "open"
Connected --> Disconnected : "close/error"
Disconnected --> Connecting : "reconnect timer"
Connecting --> [*] : "unmount/dispose"
Connected --> [*] : "unmount/dispose"
```

**Diagram sources**
- [frontend/src/lib/LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)

**Section sources**
- [frontend/src/lib/LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

### Frontend useLiveSocket Hook
Responsibilities:
- Lightweight hook for components that only need to know when a relevant live event occurs.
- Filters events by prefix set (e.g., barang.*, product.*, variant.*).
- Returns connection state boolean.

Use cases:
- Refreshing a dashboard table when any related entity changes.
- Triggering refetch or optimistic updates without consuming full payload.

**Section sources**
- [frontend/src/lib/useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

### Frontend NotificationCenter UI
Responsibilities:
- Consume LiveSocketProvider to receive live events.
- Merge live events with persisted notification history.
- Deduplicate events by ID and by type+message within a short window.
- Render toast notifications with auto-dismiss and animated exit.
- Provide a dropdown list of notifications with detail modal.

Deduplication strategy:
- Prefer server-provided id for stable dedup across REST and live channels.
- If no id, generate negative ids for local-only items.
- Time-based cache for recent duplicates.

```mermaid
flowchart TD
In["Incoming WS payload"] --> Parse["Normalize type/message/data/id"]
Parse --> DedupID{"Has numeric id > 0?"}
DedupID --> |Yes| CheckSeen["Check recentIdsRef[id]"]
DedupID --> |No| LocalId["Assign negative id"]
CheckSeen --> Seen{"Within DEDUP_MS?"}
Seen --> |Yes| Drop["Drop duplicate"]
Seen --> |No| Update["Update notifList + badge"]
LocalId --> Update
Update --> Toast["Show toast with auto-dismiss"]
Drop --> End(["End"])
Toast --> End
```

**Diagram sources**
- [frontend/src/layouts/admin/NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)

**Section sources**
- [frontend/src/layouts/admin/NotificationCenter.tsx:1-380](file://frontend/src/layouts/admin/NotificationCenter.tsx#L1-L380)

## Dependency Analysis
The following diagram shows how backend modules depend on each other and on Redis, and how frontend modules depend on the WebSocket provider.

```mermaid
graph LR
ProdCtrl["product.ts"] --> WS["socket.ts"]
BarangCtrl["crud.controller.ts"] --> WS
WS --> Notif["notificationCache.ts"]
WS --> Redis["Redis Pub/Sub"]
APIIndex["api/index.ts"] --> WS
Provider["LiveSocketContext.tsx"] --> UI["NotificationCenter.tsx"]
Hook["useLiveSocket.ts"] --> UI
```

**Diagram sources**
- [backend/src/controller/product/product.ts:1-223](file://backend/src/controller/product/product.ts#L1-L223)
- [backend/src/controller/barang/crud.controller.ts:1-193](file://backend/src/controller/barang/crud.controller.ts#L1-L193)
- [backend/src/websocket/socket.ts:1-191](file://backend/src/websocket/socket.ts#L1-L191)
- [backend/src/lib/notificationCache.ts:1-71](file://backend/src/lib/notificationCache.ts#L1-L71)
- [backend/api/index.ts:1-21](file://backend/api/index.ts#L1-L21)
- [frontend/src/lib/LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [frontend/src/lib/useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [frontend/src/layouts/admin/NotificationCenter.tsx:1-380](file://frontend/src/layouts/admin/NotificationCenter.tsx#L1-L380)

**Section sources**
- [backend/src/websocket/socket.ts:1-191](file://backend/src/websocket/socket.ts#L1-L191)
- [backend/src/lib/notificationCache.ts:1-71](file://backend/src/lib/notificationCache.ts#L1-L71)
- [backend/api/index.ts:1-21](file://backend/api/index.ts#L1-L21)
- [frontend/src/lib/LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [frontend/src/lib/useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [frontend/src/layouts/admin/NotificationCenter.tsx:1-380](file://frontend/src/layouts/admin/NotificationCenter.tsx#L1-L380)

## Performance Considerations
- Redis separation: Two separate Redis connections are used for publishing and subscribing to avoid blocking one operation with another. This improves throughput and stability under load.
- Local client broadcasting: Iterating over a Set of WebSocket connections is efficient for moderate concurrency; ensure client counts remain reasonable per process.
- Fail-open behavior: Notification persistence failures return null but do not block event delivery, keeping the UI responsive even if Redis is temporarily unavailable.
- Frontend reconnect backoff: Fixed reconnect delay prevents thundering herds during outages. Consider exponential backoff with jitter for large-scale rollouts.
- Event filtering: The useLiveSocket hook filters by event prefixes to minimize unnecessary work in consumers.
- UI deduplication: Both server id-based and time-window deduplication reduce redundant renders and toast spam.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- WebSocket not available on Vercel: The runtime initializes WebSocket only outside Vercel serverless mode. Ensure deployment targets support persistent processes or configure a dedicated WebSocket host.
- No events received: Verify Redis connectivity and channel subscription logs. Check that controllers call broadcast after successful mutations.
- Duplicate toasts: Confirm that server returns stable ids via pushNotif. Frontend deduplicates by id within a time window; missing ids will fall back to negative ids.
- Connection flapping: Inspect network errors and verify environment variables for WebSocket URL. Ensure the provider’s dispose logic clears timers and closes sockets.
- Stale notification history: The backend trims old entries and limits size; confirm TTL and max item settings align with expected retention.

Operational checks:
- Monitor Redis publisher/subscriber errors.
- Track WebSocket client counts and error rates.
- Log failed pushNotif calls to detect Redis issues.
- Observe frontend reconnect frequency and dropped messages.

**Section sources**
- [backend/src/websocket/socket.ts:108-114](file://backend/src/websocket/socket.ts#L108-L114)
- [backend/src/websocket/socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)
- [backend/src/lib/notificationCache.ts:23-36](file://backend/src/lib/notificationCache.ts#L23-L36)
- [backend/api/index.ts:10-21](file://backend/api/index.ts#L10-L21)
- [frontend/src/lib/LiveSocketContext.tsx:34-92](file://frontend/src/lib/LiveSocketContext.tsx#L34-L92)

## Conclusion
RSV Helmet implements a robust real-time layer using ws and Redis pub/sub. Controllers emit domain events after successful writes, which are distributed to all connected clients. The frontend uses a React Context provider for connection management and a custom hook for lightweight event listening. The NotificationCenter UI integrates live events with persisted history, providing toasts, badges, and detailed views. For production, prioritize Redis reliability, monitor connection metrics, and consider scaling strategies such as horizontal process scaling with Redis bridging, connection pooling at the gateway level, and structured logging/metrics for observability.

[No sources needed since this section summarizes without analyzing specific files]