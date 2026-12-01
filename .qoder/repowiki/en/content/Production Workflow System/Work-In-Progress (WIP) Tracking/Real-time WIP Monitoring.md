# Real-time WIP Monitoring

<cite>
**Referenced Files in This Document**   
- [socket.ts](file://backend/src/websocket/socket.ts)
- [api/index.ts](file://backend/api/index.ts)
- [status.controller.ts](file://backend/src/controller/barang/status.controller.ts)
- [barang.generate.ts](file://backend/src/model/barang/barang.generate.ts)
- [LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [LiveView.tsx](file://frontend/src/pages/public/LiveView.tsx)
- [NotificationCenter.tsx](file://frontend/src/layouts/admin/NotificationCenter.tsx)
- [wip.ts](file://backend/src/model/wip/wip.ts)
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
This document explains the real-time Work-In-Progress (WIP) monitoring system used to track production items across stages and divisions. The system combines:
- A Node.js backend WebSocket server that broadcasts domain events through Redis Pub/Sub.
- Frontend React components that connect to the WebSocket, subscribe to live updates, and refresh dashboards or display notifications.
- Backend controllers that emit events after successful database operations such as status changes or item generation.

The current implementation focuses on product, variant, and barang-level events. Barang status updates are directly relevant to WIP visibility because barang records represent tracked production items whose status reflects their stage in the production flow.

## Project Structure
The real-time WIP monitoring feature spans both backend and frontend:

| Area | Responsibility | Key Files |
|---|---|---|
| Backend WebSocket layer | Manages connections, Redis Pub/Sub, and event broadcasting | `backend/src/websocket/socket.ts`, `backend/api/index.ts` |
| Backend controllers | Emit events after WIP-relevant mutations | `backend/src/controller/barang/status.controller.ts`, `backend/src/model/barang/barang.generate.ts` |
| Frontend global socket provider | Creates and manages WebSocket connection with reconnection logic | `frontend/src/lib/LiveSocketContext.tsx` |
| Frontend lightweight hook | Provides a simple live-event trigger for polling-based refresh | `frontend/src/lib/useLiveSocket.ts` |
| Public dashboard | Displays live counts and recent activity for production stages | `frontend/src/pages/public/LiveView.tsx` |
| Admin notification center | Receives structured live events, deduplicates them, and shows toast/history | `frontend/src/layouts/admin/NotificationCenter.tsx` |
| WIP data model | Aggregates WIP rows by division and item using production-related tables | `backend/src/model/wip/wip.ts` |

```mermaid
graph TB
Client["Frontend Browser"]
WSClient["WebSocket Client<br/>LiveSocketContext / useLiveSocket"]
WSServer["WebSocket Server<br/>ws + Node HTTP"]
RedisPub["Redis Publisher"]
RedisSub["Redis Subscriber"]
Controller["Backend Controller"]
DB["Database"]
Client --> WSClient
WSClient --> WSServer
Controller --> DB
Controller --> RedisPub
RedisPub --> RedisSub
RedisSub --> WSServer
WSServer --> Client
```

**Diagram sources**
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [api/index.ts:10-20](file://backend/api/index.ts#L10-L20)
- [status.controller.ts:26-34](file://backend/src/controller/barang/status.controller.ts#L26-L34)
- [LiveSocketContext.tsx:28-92](file://frontend/src/lib/LiveSocketContext.tsx#L28-L92)
- [useLiveSocket.ts:19-52](file://frontend/src/lib/useLiveSocket.ts#L19-L52)

**Section sources**
- [socket.ts:1-192](file://backend/src/websocket/socket.ts#L1-L192)
- [api/index.ts:1-23](file://backend/api/index.ts#L1-L23)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

## Core Components
The real-time WIP monitoring system is built around five core components:

1. **WebSocket server**: Accepts browser connections, tracks clients, and broadcasts messages received from Redis.
2. **Redis Pub/Sub channel**: Enables multi-instance event distribution under the `product-events` channel.
3. **Event broadcaster**: Central function used by controllers to publish typed events with message text and payload data.
4. **Frontend socket provider**: Manages connection lifecycle, automatic reconnection, and subscriber callbacks.
5. **Dashboard/notification consumers**: Use either a lightweight event hook or the full context to refresh UI state.

Key responsibilities:
- Connection management is handled by the frontend; the backend currently does not authenticate WebSocket connections.
- Event types are strongly typed on the backend but loosely parsed on the frontend.
- WIP visibility is primarily driven by barang status updates and generated barang records.

**Section sources**
- [socket.ts:16-93](file://backend/src/websocket/socket.ts#L16-L93)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)
- [LiveSocketContext.tsx:11-25](file://frontend/src/lib/LiveSocketContext.tsx#L11-L25)
- [useLiveSocket.ts:3-9](file://frontend/src/lib/useLiveSocket.ts#L3-L9)

## Architecture Overview
The architecture follows a publish-subscribe pattern over WebSocket and Redis:

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant WS as "WebSocket Server"
participant RP as "Redis Publisher"
participant RS as "Redis Subscriber"
participant CTRL as "Controller"
participant DB as "Database"
FE->>WS : Connect ws : //host : 8000
WS-->>FE : { message : "WebSocket terhubung" }
FE->>CTRL : PATCH /api/barang/{id}
CTRL->>DB : Update barang status
DB-->>CTRL : Updated barang
CTRL->>RP : broadcast({ type : "barang.status_updated", data })
RP->>RS : Publish event on "product-events"
RS->>WS : Message from Redis
WS-->>FE : JSON event payload
FE->>FE : Refresh dashboard or show notification
```

**Diagram sources**
- [socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)
- [status.controller.ts:26-34](file://backend/src/controller/barang/status.controller.ts#L26-L34)
- [api/index.ts:10-20](file://backend/api/index.ts#L10-L20)

### WebSocket Event Types
The backend defines a union of application events. Relevant WIP-related events include:

| Event Type | Data Shape | Production Meaning |
|---|---|---|
| `product.created` | Product object | New product master created |
| `product.updated` | Product object | Product metadata changed |
| `product.deleted` | `{ id }` | Product removed |
| `variant.created` | ProductVariant object | New product variant added |
| `variant.updated` | ProductVariant object | Variant metadata changed |
| `variant.deleted` | `{ id }` | Variant removed |
| `barang.generated` | GenerateBarangResult | Batch of tracked items created |
| `barang.status_updated` | Barang object | Item moved to a new production stage |
| `barang.created` | Barang object | Single item created |
| `barang.updated` | Barang object | Item metadata updated |
| `barang.deleted` | `{ id }` | Item removed |

The frontend treats the event name as either `event` or `type`. The notification center also uses an optional numeric `id` returned by the notification cache to deduplicate live events against REST history.

**Section sources**
- [socket.ts:16-93](file://backend/src/websocket/socket.ts#L16-L93)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)
- [LiveSocketContext.tsx:52-73](file://frontend/src/lib/LiveSocketContext.tsx#L52-L73)
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)

### Message Format
A typical WebSocket message is a JSON object containing:
- `type` or `event`: The event identifier.
- `message`: Human-readable description.
- `data`: Domain payload such as a Barang, Product, ProductVariant, or batch generation result.
- `id`: Optional numeric ID from the notification cache for deduplication between REST history and live events.

Example conceptual payloads:
- Status update: `{ type: "barang.status_updated", message: "...", data: Barang }`
- Generated batch: `{ type: "barang.generated", message: "...", data: GenerateBarangResult }`
- Initial connection greeting: `{ message: "WebSocket terhubung" }`

**Section sources**
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)
- [socket.ts:175-179](file://backend/src/websocket/socket.ts#L175-L179)
- [LiveSocketContext.tsx:52-73](file://frontend/src/lib/LiveSocketContext.tsx#L52-L73)

## Detailed Component Analysis

### Backend WebSocket Server
The WebSocket server:
- Subscribes to the Redis channel `product-events`.
- Maintains a set of active WebSocket clients.
- Broadcasts every Redis message to all local WebSocket clients.
- Sends a greeting message when a client connects.
- Removes clients on close or error.

Important characteristics:
- No authentication or authorization on the WebSocket layer.
- No per-client subscriptions; all clients receive all events.
- Redis errors are logged but do not stop the server.
- Broadcasting failures are caught and logged without rejecting the publisher.

```mermaid
flowchart TD
Start(["initializeWebSocket"]) --> Subscribe["Subscribe Redis channel 'product-events'"]
Subscribe --> OnMessage["On Redis message → broadcastLocal"]
OnMessage --> Broadcast["Send to all open WebSocket clients"]
Start --> CreateServer["Create WebSocketServer on Node HTTP server"]
CreateServer --> OnConnection["On client connection"]
OnConnection --> AddClient["Add client to Set"]
AddClient --> Greet["Send greeting message"]
Greet --> HandleClose["Handle close/error → remove client"]
```

**Diagram sources**
- [socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)

**Section sources**
- [socket.ts:95-191](file://backend/src/websocket/socket.ts#L95-L191)

### Event Broadcasting and Controllers
Controllers call the shared `broadcast` function after successful database mutations. For WIP monitoring, the most important path is barang status updates:

- Single status update: controller validates input, updates the database, then broadcasts `barang.status_updated`.
- Bulk status update: controller validates each item, performs bulk update, and broadcasts one event per successful item.

The broadcaster also writes to the notification cache so the frontend can correlate live events with persisted notification history.

```mermaid
sequenceDiagram
participant API as "Status Controller"
participant Model as "Barang Model"
participant Notif as "Notification Cache"
participant Redis as "Redis Publisher"
participant WS as "WebSocket Server"
participant FE as "Frontend"
API->>Model : updateBarangStatus(id, status, keterangan)
Model-->>API : Barang
API->>Notif : pushNotif({ type, message, data })
Notif-->>API : id or null
API->>Redis : publish("product-events", event)
Redis->>WS : message
WS-->>FE : JSON event
FE->>FE : Refresh or notify
```

**Diagram sources**
- [status.controller.ts:10-34](file://backend/src/controller/barang/status.controller.ts#L10-L34)
- [status.controller.ts:43-89](file://backend/src/controller/barang/status.controller.ts#L43-L89)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

**Section sources**
- [status.controller.ts:1-105](file://backend/src/controller/barang/status.controller.ts#L1-L105)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

### Barang Generation and WIP Visibility
Barang generation creates tracked production items in batches. Each generated item starts with a production status, typically `REGISTER`, which makes it visible in WIP dashboards. The generation process:
- Validates quantity limits.
- Finds or creates an active production batch.
- Allocates sequential numbers per batch and variant.
- Creates barang records with status `REGISTER`.
- Records history entries.
- Emits `barang.generated` via the WebSocket broadcaster.

```mermaid
flowchart TD
GenStart["generateBarangBulkInTransaction"] --> Validate["Validate jumlah 1..50000"]
Validate --> FindVariant["Load ProductVariant"]
FindVariant --> GetBatch["Get or create active ProductionBatch"]
GetBatch --> Allocate["Allocate nomorUrut per batch+variant+date"]
Allocate --> CreateBarang["Create many Barang with status REGISTER"]
CreateBarang --> RecordHistory["Create RiwayatBarang entries"]
RecordHistory --> EmitEvent["Emit 'barang.generated'"]
EmitEvent --> GenEnd["Return GenerateBarangResult"]
```

**Diagram sources**
- [barang.generate.ts:142-200](file://backend/src/model/barang/barang.generate.ts#L142-L200)
- [socket.ts:52-56](file://backend/src/websocket/socket.ts#L52-L56)

**Section sources**
- [barang.generate.ts:1-200](file://backend/src/model/barang/barang.generate.ts#L1-L200)
- [socket.ts:52-56](file://backend/src/websocket/socket.ts#L52-L56)

### Frontend Live Socket Provider
The `LiveSocketProvider` component:
- Reads the WebSocket URL from environment variables, defaulting to `ws://localhost:8000`.
- Creates a WebSocket connection on mount.
- Tracks connection state (`isConnected`).
- Reconnects after a fixed delay when the connection closes.
- Parses incoming messages and forwards them to subscribers.
- Cleans up timers and sockets on unmount.

Reconnection strategy:
- Fixed 5-second delay.
- Uses a disposed flag to avoid state updates after component unmount.
- Clears pending reconnect timers during cleanup.

```mermaid
stateDiagram-v2
[*] --> Disconnected
Disconnected --> Connecting : "new WebSocket(SOCKET_URL)"
Connecting --> Connected : "open"
Connected --> Disconnected : "close"
Connected --> Disconnected : "error"
Disconnected --> Connecting : "RECONNECT_DELAY_MS timeout"
```

**Diagram sources**
- [LiveSocketContext.tsx:25-92](file://frontend/src/lib/LiveSocketContext.tsx#L25-L92)

**Section sources**
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)

### Frontend Lightweight Live Hook
The `useLiveSocket` hook provides a simpler interface for components that only need to know when a live event occurs. It:
- Connects independently from the global provider.
- Filters events by prefixes: `barang.`, `product.`, `variant.`.
- Calls a provided callback when a matching event arrives.
- Exposes connection state.

This hook is useful for pages that poll the REST API and refresh when any WIP-related event arrives.

```mermaid
flowchart TD
HookStart["useLiveSocket(onEvent)"] --> Connect["Connect WebSocket"]
Connect --> Listen["Listen for message"]
Listen --> Parse["Parse JSON"]
Parse --> CheckPrefix{"Event starts with<br/>barang., product., or variant.?"}
CheckPrefix --> |Yes| Trigger["Call onEvent()"]
CheckPrefix --> |No| Ignore["Ignore event"]
Trigger --> Listen
Ignore --> Listen
```

**Diagram sources**
- [useLiveSocket.ts:3-49](file://frontend/src/lib/useLiveSocket.ts#L3-L49)

**Section sources**
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

### Public Live Dashboard
The public `LiveView` page demonstrates a production-stage monitoring dashboard:
- Fetches barang data from the REST API.
- Uses `useLiveSocket` to refresh data whenever a live event arrives.
- Polls the API every 30 seconds as a fallback.
- Shows today’s items grouped by status.
- Highlights newly added items for a short period.
- Displays connection status visually.

This dashboard is suitable for shop-floor displays where operators need to see real-time counts and recent activity.

```mermaid
sequenceDiagram
participant Page as "LiveView"
participant API as "GET /api/barang"
participant Hook as "useLiveSocket"
participant WS as "WebSocket"
Page->>API : Load initial barang list
API-->>Page : Barang[]
Page->>Hook : Subscribe to live events
Hook->>WS : Connect
WS-->>Hook : Event payload
Hook->>Page : refresh()
Page->>API : Reload barang list
API-->>Page : Updated Barang[]
Page->>Page : Recompute counts and activity
```

**Diagram sources**
- [LiveView.tsx:90-118](file://frontend/src/pages/public/LiveView.tsx#L90-L118)
- [LiveView.tsx:120-143](file://frontend/src/pages/public/LiveView.tsx#L120-L143)
- [useLiveSocket.ts:19-52](file://frontend/src/lib/useLiveSocket.ts#L19-L52)

**Section sources**
- [LiveView.tsx:1-260](file://frontend/src/pages/public/LiveView.tsx#L1-L260)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

### Admin Notification Center
The admin notification center integrates live events with persisted notification history:
- Subscribes to the global `LiveSocketContext`.
- Converts live events into notification items.
- Deduplicates events by server-provided ID.
- Shows toast notifications with automatic dismissal.
- Renders a dropdown list of recent notifications.
- Loads historical notifications from the backend.

This component is appropriate for supervisors and administrators who need both immediate alerts and an audit-style history.

```mermaid
flowchart TD
Subscribe["subscribe(payload)"] --> Normalize["Normalize id, type, message, data"]
Normalize --> DedupId{"Has positive server id?"}
DedupId --> |Yes| CheckSeen["Check recentIdsRef"]
DedupId --> |No| CreateItem["Create notification item"]
CheckSeen --> Seen{"Seen within DEDUP_MS?"}
Seen --> |Yes| Skip["Skip duplicate"]
Seen --> |No| CreateItem
CreateItem --> AppendList["Prepend to notifList"]
AppendList --> Badge["Increment badge count"]
Badge --> Toast["Show toast"]
```

**Diagram sources**
- [NotificationCenter.tsx:234-294](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L294)
- [NotificationCenter.tsx:156-232](file://frontend/src/layouts/admin/NotificationCenter.tsx#L156-L232)

**Section sources**
- [NotificationCenter.tsx:1-841](file://frontend/src/layouts/admin/NotificationCenter.tsx#L1-L841)

### WIP Data Model
The WIP model aggregates stock-like balances per division and item. It reads from:
- `PemakaianMaterialItem`: receipts, manual usage, and related transfer allocations.
- `HasilProduksiPemakaian`: consumption linked to daily production results.
- Division and item metadata.

It computes:
- Opening balance before the requested date range.
- Inflows (`masuk`) and outflows (`keluar`) within the range.
- Closing balance (`saldoAkhir`).

This model is useful for offline or snapshot-based WIP views, while the WebSocket layer provides near-real-time triggers to refresh those views.

```mermaid
erDiagram
DIVISI ||--o{ PEMAKAIAN_MATERIAL : "divisiId"
ITEM ||--o{ PEMAKAIAN_MATERIAL_ITEM : "itemId"
PEMAKAIAN_MATERIAL ||--o{ PEMAKAIAN_MATERIAL_ITEM : "pemakaianId"
PRODUKSI_HARIAN ||--o{ HASIL_PRODUKSI_PEMAKAIAN : "hasilProduksiHarianId"
PEMAKAIAN_MATERIAL_ITEM ||--o{ HASIL_PRODUKSI_PEMAKAIAN : "pemakaianMaterialItemId"
PEMAKAIAN_MATERIAL_ITEM ||--o{ WIP_TRANSFER_ALOKASI : "pemakaianMaterialItemId"
```

**Diagram sources**
- [wip.ts:47-106](file://backend/src/model/wip/wip.ts#L47-L106)
- [wip.ts:145-201](file://backend/src/model/wip/wip.ts#L145-L201)

**Section sources**
- [wip.ts:1-254](file://backend/src/model/wip/wip.ts#L1-L254)

## Dependency Analysis
The real-time WIP monitoring system has clear separation between transport, event publishing, and UI consumption:

```mermaid
graph LR
StatusCtrl["status.controller.ts"] --> Broadcast["websocket.socket.ts::broadcast"]
GenerateModel["barang.generate.ts"] --> Broadcast
Broadcast --> Redis["Redis Pub/Sub"]
Redis --> WSInit["websocket.socket.ts::initializeWebSocket"]
WSInit --> Clients["Set<WebSocket>"]
Clients --> LiveCtx["LiveSocketContext.tsx"]
Clients --> LiveHook["useLiveSocket.ts"]
LiveCtx --> NotificationCenter["NotificationCenter.tsx"]
LiveHook --> LiveView["LiveView.tsx"]
```

**Diagram sources**
- [status.controller.ts:6-34](file://backend/src/controller/barang/status.controller.ts#L6-L34)
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [LiveSocketContext.tsx:28-92](file://frontend/src/lib/LiveSocketContext.tsx#L28-L92)
- [useLiveSocket.ts:19-52](file://frontend/src/lib/useLiveSocket.ts#L19-L52)
- [LiveView.tsx:98-118](file://frontend/src/pages/public/LiveView.tsx#L98-L118)
- [NotificationCenter.tsx:80-81](file://frontend/src/layouts/admin/NotificationCenter.tsx#L80-L81)

### Coupling and Cohesion
- Controllers depend only on the `broadcast` function, keeping business logic separate from transport details.
- The WebSocket module encapsulates Redis and client management.
- Frontend components depend on React hooks/context rather than raw WebSocket code.
- The WIP model is independent of the WebSocket layer and can be used for reports or snapshots.

### External Dependencies
- `ws` for WebSocket server functionality.
- `ioredis` for Redis Pub/Sub.
- Prisma client for database access.
- React context and hooks for frontend state management.

**Section sources**
- [socket.ts:1-10](file://backend/src/websocket/socket.ts#L1-L10)
- [api/index.ts:1-20](file://backend/api/index.ts#L1-L20)

## Performance Considerations
For high-volume production environments, consider the following:

| Concern | Current Behavior | Recommendation |
|---|---|---|
| Fan-out to all clients | Every connected client receives every event | Add room/channel subscription by division, stage, or role |
| Reconnection delay | Fixed 5 seconds | Add exponential backoff with jitter and max retries |
| Message parsing | Frontend parses all messages | Filter at the network level or add event filtering |
| Dashboard refresh | Public dashboard polls every 30 seconds | Prefer event-driven refresh with debounced polling fallback |
| Notification deduplication | Uses server ID and time window | Extend dedup scope across sessions if needed |
| Redis failure | Errors are logged; broadcast may fail silently | Add retry, queueing, or fallback to local-only mode |
| Large payloads | Barang objects sent over WebSocket | Consider delta updates or pagination for large lists |
| Offline sync | No offline queue implemented | Store pending actions locally and replay on reconnect |

The current design is simple and effective for small to medium production floors. Scaling beyond that requires event routing, rate limiting, and possibly a dedicated event bus.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### WebSocket Does Not Connect
Symptoms:
- Frontend shows disconnected state.
- No greeting message appears.
- Console shows connection errors.

Checks:
- Verify `VITE_WS_URL` points to the correct host and port.
- Ensure the backend is running outside Vercel, because WebSocket initialization is skipped in Vercel runtime.
- Confirm the Node HTTP server is listening on the expected port.

**Section sources**
- [LiveSocketContext.tsx:25-40](file://frontend/src/lib/LiveSocketContext.tsx#L25-L40)
- [api/index.ts:10-20](file://backend/api/index.ts#L10-L20)

### Events Are Not Received
Symptoms:
- Dashboard does not refresh.
- Notification center does not show new events.
- Backend logs no Redis errors.

Checks:
- Confirm the controller calls `broadcast` after successful mutation.
- Verify Redis is reachable and the `product-events` channel exists.
- Check whether the frontend filters events; `useLiveSocket` only reacts to `barang.`, `product.`, and `variant.` prefixes.
- Inspect whether the message contains a valid `type` or `event` field.

**Section sources**
- [status.controller.ts:30-34](file://backend/src/controller/barang/status.controller.ts#L30-L34)
- [socket.ts:168-170](file://backend/src/websocket/socket.ts#L168-L170)
- [useLiveSocket.ts:3-9](file://frontend/src/lib/useLiveSocket.ts#L3-L9)
- [LiveSocketContext.tsx:52-73](file://frontend/src/lib/LiveSocketContext.tsx#L52-L73)

### Duplicate Notifications
Symptoms:
- Same event appears multiple times.
- Toasts repeat rapidly.

Checks:
- The notification center deduplicates by server-provided ID within a time window.
- If the server does not return an ID, duplicates may still appear.
- Avoid emitting the same event twice from different controllers.

**Section sources**
- [NotificationCenter.tsx:234-258](file://frontend/src/layouts/admin/NotificationCenter.tsx#L234-L258)
- [socket.ts:143-151](file://backend/src/websocket/socket.ts#L143-L151)

### High CPU or Memory Usage
Symptoms:
- Dashboard becomes sluggish.
- Many WebSocket clients cause heavy broadcasting.

Checks:
- Limit the number of connected clients.
- Avoid sending large payloads for every event.
- Use targeted subscriptions instead of broadcasting everything.
- Debounce rapid status updates.

**Section sources**
- [socket.ts:126-136](file://backend/src/websocket/socket.ts#L126-L136)
- [LiveView.tsx:110-118](file://frontend/src/pages/public/LiveView.tsx#L110-L118)

## Conclusion
The real-time WIP monitoring system provides a practical foundation for live tracking of production items. The backend publishes typed events after database mutations, Redis distributes those events across instances, and the frontend consumes them through a robust socket provider and lightweight hook.

For production-grade scaling, the system should evolve toward:
- Authenticated and scoped WebSocket channels.
- Event filtering by division, stage, or user role.
- Resilient reconnection with backoff.
- Offline action queuing and reconciliation.
- Rate-limited broadcasting and payload optimization.

Until then, the current architecture supports shop-floor dashboards, supervisor notifications, and operational awareness of WIP movement across production stages.