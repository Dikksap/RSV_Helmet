# Backend API Documentation

<cite>
**Referenced Files in This Document**
- [app.ts](file://backend/src/app.ts)
- [api/index.ts](file://backend/api/index.ts)
- [README.md](file://backend/README.md)
- [auth.ts](file://backend/src/routes/auth.ts)
- [admin.ts](file://backend/src/routes/admin.ts)
- [barang.ts](file://backend/src/routes/barang.ts)
- [production-orders.ts](file://backend/src/routes/production-orders.ts)
- [inventory.ts](file://backend/src/routes/inventory.ts)
- [quality.ts](file://backend/src/routes/quality.ts)
- [reports.ts](file://backend/src/routes/reports.ts)
- [notifications.ts](file://backend/src/routes/notifications.ts)
- [auth-middleware.ts](file://backend/src/middleware/auth.ts)
- [socket.ts](file://backend/src/websocket/socket.ts)
- [query.controller.ts](file://backend/src/controller/barang/query.controller.ts)
- [listQuery.ts](file://backend/src/controller/barang/listQuery.ts)
- [barang.model.ts](file://backend/src/model/barang/barang.ts)
</cite>

## Update Summary
**Changes Made**
- Enhanced Barang (Product Item) Management section with comprehensive query parameter documentation
- Added detailed filtering and sorting capabilities for the /api/barang endpoint
- Updated examples to reflect new centralized query parsing system
- Added documentation for advanced filtering options including entity filters and date ranges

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
This document describes the backend REST and WebSocket APIs for the RSV Helmet system. It covers authentication, master data management, production operations, inventory control, quality management, reporting, notifications, and real-time updates. The backend is an Express application with TypeScript, Prisma, MariaDB, Redis, and WebSocket support. All routes are registered under a common `/api` prefix, and access control uses JWT-based authentication combined with role and permission checks.

## Project Structure
The backend entry point initializes the Express application, registers CORS, JSON parsing, and all domain routers. In non-Vercel environments, it also starts an HTTP server and initializes WebSocket support.

```mermaid
graph TB
Entry["API Runtime<br/>backend/api/index.ts"] --> App["Express App<br/>backend/src/app.ts"]
App --> AuthRoutes["Auth Routes<br/>backend/src/routes/auth.ts"]
App --> AdminRoutes["Admin Routes<br/>backend/src/routes/admin.ts"]
App --> BarangRoutes["Barang Routes<br/>backend/src/routes/barang.ts"]
App --> ProdOrders["Production Orders<br/>backend/src/routes/production-orders.ts"]
App --> InventoryRoutes["Inventory Routes<br/>backend/src/routes/inventory.ts"]
App --> QualityRoutes["Quality Routes<br/>backend/src/routes/quality.ts"]
App --> ReportsRoutes["Reports Routes<br/>backend/src/routes/reports.ts"]
App --> NotificationsRoutes["Notifications Routes<br/>backend/src/routes/notifications.ts"]
Entry --> WS["WebSocket Server<br/>backend/src/websocket/socket.ts"]
```

**Diagram sources**
- [api/index.ts:1-23](file://backend/api/index.ts#L1-L23)
- [app.ts:1-90](file://backend/src/app.ts#L1-L90)
- [auth.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [admin.ts:1-10](file://backend/src/routes/admin.ts#L1-L10)
- [barang.ts:1-113](file://backend/src/routes/barang.ts#L1-L113)
- [production-orders.ts:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [inventory.ts:1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [reports.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [notifications.ts:1-16](file://backend/src/routes/notifications.ts#L1-L16)
- [socket.ts:1-192](file://backend/src/websocket/socket.ts#L1-L192)

**Section sources**
- [api/index.ts:1-23](file://backend/api/index.ts#L1-L23)
- [app.ts:1-90](file://backend/src/app.ts#L1-L90)
- [README.md:107-190](file://backend/README.md#L107-L190)

## Core Components
- Authentication and user profile endpoints under `/api/auth`.
- Admin-only dashboard endpoint under `/api/admin`.
- Master data and production item lifecycle under `/api/barang`.
- Production order planning and scheduling under `/api/production-orders`.
- Inventory ledger, balances, movements, and adjustments under `/api/inventory`.
- Quality inspection, routing, and WIP reject repair under `/api/quality`.
- Reporting endpoints under `/api/reports`.
- Notification history under `/api/notifications`.
- Real-time event broadcasting over WebSocket.

Authentication is enforced through middleware that validates JWT tokens, checks token revocation, loads roles and permissions from the database, and enforces role or permission requirements per route.

**Section sources**
- [auth.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [admin.ts:1-10](file://backend/src/routes/admin.ts#L1-L10)
- [barang.ts:1-113](file://backend/src/routes/barang.ts#L1-L113)
- [production-orders.ts:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [inventory.ts:1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [reports.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [notifications.ts:1-16](file://backend/src/routes/notifications.ts#L1-L16)
- [auth-middleware.ts:1-124](file://backend/src/middleware/auth.ts#L1-L124)

## Architecture Overview
The API follows a layered structure:
- Routes define URL patterns and attach middleware.
- Controllers implement request handling logic.
- Models encapsulate Prisma data access and business operations.
- Middleware handles cross-cutting concerns such as authentication, authorization, and image upload validation.
- WebSocket integration publishes events to Redis and broadcasts them to connected clients.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Express as "Express App"
participant Router as "Domain Router"
participant MW as "Auth Middleware"
participant Controller as "Controller"
participant Model as "Model / Database"
participant WS as "WebSocket + Redis"
Client->>Express : HTTP Request
Express->>Router : Route match
Router->>MW : authenticate()
MW-->>Router : req.user set or error
Router->>MW : authorize()
MW-->>Router : req.access set or error
Router->>Controller : Handle request
Controller->>Model : Data operation
Model-->>Controller : Result
Controller-->>Router : Response
Router-->>Client : HTTP Response
Note over Controller,WS : On success, controller may publish event
WS->>WS : broadcast(event)
WS->>Client : WebSocket message
```

**Diagram sources**
- [app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [auth-middleware.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)

## Detailed Component Analysis

### Authentication and User Management
- Base path: `/api/auth`
- Endpoints:
  - `POST /api/auth/login`
  - `POST /api/auth/google`
  - `GET /api/auth/me`
  - `PUT /api/auth/me`
  - `GET /api/auth/me/avatar`
  - `POST /api/auth/me/avatar`
  - `DELETE /api/auth/me/avatar`
  - `POST /api/auth/logout`
- Authentication:
  - Login and Google login do not require prior authentication.
  - Me, update me, avatar operations, and logout require a valid Bearer token.
- Authorization:
  - Profile endpoints use role and permission loading after authentication.
- Error responses:
  - Missing or invalid token returns 401.
  - Revoked token returns 401.
  - Role or permission mismatch returns 403.
- Example call:
  - Request: `POST /api/auth/login` with email and password.
  - Response: Returns session token; subsequent requests include `Authorization: Bearer <token>`.

**Section sources**
- [auth.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [auth-middleware.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)

### Admin Dashboard
- Base path: `/api/admin`
- Endpoints:
  - `GET /api/admin/dashboard`
- Authentication: Requires Bearer token.
- Authorization: Admin role only.
- Response: Returns admin dashboard message and current user context.
- Example call:
  - Request: `GET /api/admin/dashboard` with admin token.
  - Response: `{ message: "Admin dashboard", user: {...} }`.

**Section sources**
- [admin.ts:1-10](file://backend/src/routes/admin.ts#L1-L10)
- [auth-middleware.ts:44-72](file://backend/src/middleware/auth.ts#L44-L72)

### Barang (Product Item) Management
- Base path: `/api/barang`
- Authentication: Required on all routes.
- Authorization: Permission-based using granular permissions such as `BARANG_LIHAT`, `BARANG_STATISTIK_LIHAT`, `BARANG_SCAN`, `BARANG_UBAH_STATUS`, `BARANG_GENERATE`, `BARANG_KELOLA`.
- Key endpoints:
  - `GET /api/barang/generate-info`
  - `POST /api/barang/generate`
  - `POST /api/barang`
  - `GET /api/barang`
  - `GET /api/barang/status-summary`
  - `GET /api/barang/stats`
  - `GET /api/barang/batch-rentang-tanggal`
  - `GET /api/barang/finishgood-per-bulan`
  - `GET /api/barang/search?q=...`
  - `GET /api/barang/export?format=csv|json`
  - `GET /api/barang/hari-ini`
  - `GET /api/barang/rekap-variant`
  - `GET /api/barang/scan/:kodeBarang`
  - `POST /api/barang/scan/bulk`
  - `POST /api/barang/bulk-status`
  - `PUT /api/barang/:id`
  - `DELETE /api/barang/:id`
  - `PATCH /api/barang/:id/status`
  - `GET /api/barang/summary`
  - `GET /api/barang/:id/riwayat`
  - `GET /api/barang/:id`

#### Enhanced Query Parameters for GET /api/barang

**Updated** The barang listing endpoint now supports a comprehensive centralized query parsing system with advanced filtering and sorting capabilities.

##### Query Parameters

**Pagination:**
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 20, max: 200). Use `all` or `0` for unlimited results.

**Search & Sorting:**
- `q`: Search by kodeBarang (max 100 characters)
- `sort`: Sort options: `terbaru`, `terlama`, `tanggal_desc`, `tanggal_asc`, `kode_asc`, `kode_desc`

**Entity Filters:**
- `variantId`: Filter by variant ID
- `batchId`: Filter by batch ID
- `groupId`: Filter by group ID (for dus packaging)
- `gudangId`: Filter by warehouse ID
- `styleId`: Filter by style ID
- `colorId`: Filter by color ID
- `sizeId`: Filter by size ID

**Date Range Filters:**
- `tanggal`: Single date filter (applies to both tanggalAwal and tanggalAkhir)
- `tanggalAwal`: Start date (YYYY-MM-DD format)
- `tanggalAkhir`: End date (YYYY-MM-DD format)

**Boolean Filters:**
- `pernahRetur`: Filter items that have been returned
- `tanpaDus`: Filter items without packaging group (only when groupId is not specified)
- `tanpaGudang`: Filter items without warehouse assignment (only when gudangId is not specified)

**Status Filter:**
- `status`: Filter by status (subject to role-based visibility)

##### Supported Sort Options
- `terbaru`: Most recently created items
- `terlama`: Oldest items first
- `tanggal_desc`: Descending by tanggal field
- `tanggal_asc`: Ascending by tanggal field
- `kode_asc`: Ascending by kodeBarang
- `kode_desc`: Descending by kodeBarang

##### Example Requests

Basic listing with pagination:
```
GET /api/barang?page=1&limit=20
```

Advanced filtering with multiple criteria:
```
GET /api/barang?variantId=1&batchId=5&status=PRODUKSI&tanggalAwal=2024-01-01&tanggalAkhir=2024-12-31&sort=tanggal_desc
```

Search with sorting:
```
GET /api/barang?q=HELMET-001&sort=kode_asc
```

Filter by entity relationships:
```
GET /api/barang?styleId=10&colorId=5&sizeId=3&pernahRetur=true
```

##### Error Responses
- 400: Invalid query parameters (e.g., invalid sort option, malformed dates)
- 403: Insufficient permission for requested status
- 404: Resource not found
- 422: Validation errors

**Section sources**
- [barang.ts:1-113](file://backend/src/routes/barang.ts#L1-L113)
- [query.controller.ts:26-39](file://backend/src/controller/barang/query.controller.ts#L26-L39)
- [listQuery.ts:47-133](file://backend/src/controller/barang/listQuery.ts#L47-L133)
- [barang.model.ts:82-174](file://backend/src/model/barang/barang.ts#L82-L174)
- [auth-middleware.ts:102-124](file://backend/src/middleware/auth.ts#L102-L124)

### Production Orders
- Base path: `/api/production-orders`
- Authentication: Required.
- Authorization: Admin role required for all endpoints.
- Key endpoints:
  - `GET /api/production-orders`
  - `GET /api/production-orders/:id`
  - `POST /api/production-orders`
  - `PUT /api/production-orders/:id`
  - `DELETE /api/production-orders/:id`
  - `POST /api/production-orders/:id/items`
  - `PUT /api/production-orders/:id/items/:itemId`
  - `DELETE /api/production-orders/:id/items/:itemId`
  - `GET /api/production-orders/:id/capacities`
  - `PUT /api/production-orders/:id/capacities`
  - `GET /api/production-orders/:id/schedule`
  - `PUT /api/production-orders/:id/schedule/targets`
  - `PUT /api/production-orders/:id/schedule/allocs`
  - `GET /api/production-orders/:id/realisasi`
  - `PUT /api/production-orders/:id/realisasi`
- Error responses:
  - 401 for missing or invalid token.
  - 403 for non-admin users.
  - 404 for missing orders or items.
  - 422 for validation errors.
- Example calls:
  - Create order: `POST /api/production-orders` with order body.
  - Save schedule allocation: `PUT /api/production-orders/:id/schedule/allocs` with allocation payload.

**Section sources**
- [production-orders.ts:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [auth-middleware.ts:44-72](file://backend/src/middleware/auth.ts#L44-L72)

### Inventory Control
- Base path: `/api/inventory`
- Authentication: Required.
- Authorization: Permission-based using `INVENTORY_VIEW`, `INVENTORY_MOVE`, `INVENTORY_ADJUST`, `INVENTORY_ADJUST_APPROVE`, `INVENTORY_LOCATION_MANAGE`.
- Key endpoints:
  - `GET /api/inventory/locations`
  - `POST /api/inventory/locations/warehouse`
  - `POST /api/inventory/locations/division`
  - `GET /api/inventory/items/unmapped-legacy`
  - `PUT /api/inventory/items/:itemId/default-location`
  - `GET /api/inventory/balances`
  - `POST /api/inventory/items/summary`
  - `POST /api/inventory/items/totals`
  - `GET /api/inventory/movements`
  - `POST /api/inventory/movements`
  - `POST /api/inventory/movements/:id/reverse`
  - `GET /api/inventory/adjustments`
  - `POST /api/inventory/adjustments`
  - `POST /api/inventory/adjustments/:id/approve`
  - `POST /api/inventory/adjustments/:id/reject`
- Error responses:
  - 401 for missing or invalid token.
  - 403 for insufficient permission.
  - 404 for missing locations, items, or movements.
  - 422 for validation errors.
- Example calls:
  - Post movement: `POST /api/inventory/movements` with `fromLocationId`, `toLocationId`, `quantity`, `idempotencyKey`, and `reason`.
  - Approve adjustment: `POST /api/inventory/adjustments/:id/approve`.

**Section sources**
- [inventory.ts:1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [auth-middleware.ts:102-124](file://backend/src/middleware/auth.ts#L102-L124)

### Quality Management
- Base path: `/api/quality`
- Authentication: Required.
- Authorization: Permission-based using `QUALITY_INSPECT`, `QUALITY_VIEW`, `REPAIR_WORK`, `QUALITY_FINALIZE`, `QUALITY_ROUTING_MANAGE`, `BOM_KELOLA`.
- Key endpoints:
  - `GET /api/quality/wip-rejects/options`
  - `GET /api/quality/wip-rejects/reasons`
  - `POST /api/quality/wip-rejects/reasons`
  - `GET /api/quality/wip-rejects`
  - `POST /api/quality/wip-rejects`
  - `POST /api/quality/wip-rejects/:id/claim`
  - `POST /api/quality/wip-rejects/:id/attempts`
  - `POST /api/quality/wip-rejects/:id/attempts/:attemptId/review`
  - `GET /api/quality/routings`
  - `PUT /api/quality/routings`
- Error responses:
  - 401 for missing or invalid token.
  - 403 for insufficient permission.
  - 404 for missing rejects, reasons, attempts, or routings.
  - 422 for validation errors.
- Example calls:
  - Create reject: `POST /api/quality/wip-rejects` with WIP reference and reason.
  - Review repair attempt: `POST /api/quality/wip-rejects/:id/attempts/:attemptId/review`.

**Section sources**
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [auth-middleware.ts:102-124](file://backend/src/middleware/auth.ts#L102-L124)

### Reporting
- Base path: `/api/reports`
- Authentication: Required.
- Authorization: Requires one of `BARANG_STATISTIK_LIHAT`, `INVENTORY_VIEW`, or `QUALITY_VIEW`.
- Key endpoints:
  - `GET /api/reports/finished-goods/summary`
  - `GET /api/reports/material-consumption`
  - `GET /api/reports/traceability`
  - `GET /api/reports/reconciliation`
- Error responses:
  - 401 for missing or invalid token.
  - 403 for insufficient permission.
  - 422 for invalid query parameters.
- Example calls:
  - Finished goods summary: `GET /api/reports/finished-goods/summary`.
  - Traceability: `GET /api/reports/traceability` with trace identifiers.

**Section sources**
- [reports.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [auth-middleware.ts:102-124](file://backend/src/middleware/auth.ts#L102-L124)

### Notifications
- Base path: `/api/notifications`
- Authentication: Required.
- Authorization: Listing requires authentication; clearing requires admin role.
- Key endpoints:
  - `GET /api/notifications`
  - `DELETE /api/notifications`
- Error responses:
  - 401 for missing or invalid token.
  - 403 for non-admin users attempting to clear notifications.
- Example calls:
  - List notifications: `GET /api/notifications`.
  - Clear notifications: `DELETE /api/notifications` with admin token.

**Section sources**
- [notifications.ts:1-16](file://backend/src/routes/notifications.ts#L1-L16)
- [auth-middleware.ts:44-72](file://backend/src/middleware/auth.ts#L44-L72)

### WebSocket Real-Time Events
- Protocol: WebSocket
- Initialization:
  - Non-Vercel runtime creates an HTTP server and attaches WebSocket support.
  - Clients receive a welcome message upon connection.
- Event publishing:
  - Application code publishes events via `broadcast(event)`.
  - Events are persisted into notification cache and published to Redis channel `product-events`.
  - All local WebSocket clients receive the same event stream.
- Supported event types:
  - Product created, updated, deleted.
  - Variant created, updated, deleted.
  - Barang generated, status updated, created, updated, deleted.
- Error handling:
  - Redis publisher/subscriber errors are logged.
  - WebSocket client errors remove disconnected clients.
- Example flow:
  - Client connects to WebSocket.
  - Server sends initial connection message.
  - Server publishes event to Redis.
  - All connected clients receive event payload.

```mermaid
sequenceDiagram
participant Client as "WebSocket Client"
participant WSS as "WebSocketServer"
participant Pub as "Redis Publisher"
participant Sub as "Redis Subscriber"
participant Cache as "Notification Cache"
Client->>WSS : Connect
WSS-->>Client : { message : "WebSocket terhubung" }
Note over WSS : Register client
Client->>WSS : Close
WSS-->>Client : Disconnect
Note over WSS : Remove client
WSS->>Sub : Subscribe("product-events")
Sub-->>WSS : Message from Redis
WSS->>Client : Broadcast event payload
Note over Pub,Cache : broadcast(event) persists and publishes event
```

**Diagram sources**
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [api/index.ts:12-20](file://backend/api/index.ts#L12-L20)

**Section sources**
- [socket.ts:1-192](file://backend/src/websocket/socket.ts#L1-L192)
- [api/index.ts:1-23](file://backend/api/index.ts#L1-L23)

## Dependency Analysis
The following diagram shows how routes depend on middleware and controllers, and how WebSocket integrates with Redis.

```mermaid
graph LR
AuthRoutes["/api/auth"] --> AuthMW["authenticate(), authorize()"]
AdminRoutes["/api/admin"] --> AuthMW
BarangRoutes["/api/barang"] --> PermMW["requirePermission(...)"]
ProdOrders["/api/production-orders"] --> AdminMW["adminOnly"]
InventoryRoutes["/api/inventory"] --> PermMW
QualityRoutes["/api/quality"] --> PermMW
ReportsRoutes["/api/reports"] --> PermMW
NotificationsRoutes["/api/notifications"] --> AuthMW
Socket["WebSocket"] --> RedisPub["Redis Publisher"]
Socket --> RedisSub["Redis Subscriber"]
```

**Diagram sources**
- [auth.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [admin.ts:1-10](file://backend/src/routes/admin.ts#L1-L10)
- [barang.ts:1-113](file://backend/src/routes/barang.ts#L1-L113)
- [production-orders.ts:1-42](file://backend/src/routes/production-orders.ts#L1-L42)
- [inventory.ts:1-61](file://backend/src/routes/inventory.ts#L1-L61)
- [quality.ts:1-45](file://backend/src/routes/quality.ts#L1-L45)
- [reports.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [notifications.ts:1-16](file://backend/src/routes/notifications.ts#L1-L16)
- [auth-middleware.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)

**Section sources**
- [app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [auth-middleware.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)

## Performance Considerations
- Use pagination and filtering where available to reduce payload size.
- Prefer batch operations such as bulk scan or bulk status updates for high-throughput scenarios.
- Avoid frequent polling by using WebSocket events for real-time updates.
- Cache read-heavy master data at the client layer when appropriate.
- Ensure idempotency keys are used for inventory movements to prevent duplicate writes.
- Monitor Redis connectivity; publisher/subscriber errors are logged but should be investigated if they occur frequently.
- **New**: Leverage the centralized query parsing system for efficient filtering and sorting on the barang listing endpoint.
- **New**: Use boolean filters like `tanpaDus` and `tanpaGudang` to optimize queries when specific entity IDs are not provided.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- 401 Unauthorized:
  - Missing or malformed `Authorization: Bearer <token>` header.
  - Token revoked due to logout; re-authenticate.
- 403 Forbidden:
  - Insufficient role or permission for the endpoint.
  - Verify user role and assigned permissions.
- 404 Not Found:
  - Requested resource ID does not exist.
  - Validate IDs and ensure related records exist.
- 422 Validation Error:
  - Invalid request body or query parameters.
  - Check required fields and allowed values.
- WebSocket connection failures:
  - Ensure non-Vercel runtime is used for local development.
  - Confirm Redis is reachable and configured via `REDIS_URL`.
  - Check logs for Redis publisher/subscriber errors.
- **New**: Barang query parameter errors:
  - Invalid sort options return 400 with supported options listed.
  - Date range validation ensures `tanggalAwal` is not greater than `tanggalAkhir`.
  - Boolean filters like `tanpaDus` and `tanpaGudang` only work when their corresponding entity IDs are not specified.

**Section sources**
- [auth-middleware.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [auth-middleware.ts:44-72](file://backend/src/middleware/auth.ts#L44-L72)
- [auth-middleware.ts:80-124](file://backend/src/middleware/auth.ts#L80-L124)
- [socket.ts:108-114](file://backend/src/websocket/socket.ts#L108-L114)
- [socket.ts:186-191](file://backend/src/websocket/socket.ts#L186-L191)
- [listQuery.ts:73-79](file://backend/src/controller/barang/listQuery.ts#L73-L79)
- [listQuery.ts:125-127](file://backend/src/controller/barang/listQuery.ts#L125-L127)

## Conclusion
The RSV Helmet backend provides a comprehensive set of REST endpoints organized by functional domains, secured by JWT authentication and fine-grained role/permission checks. Real-time updates are supported through WebSocket events published via Redis. The enhanced barang listing API now features a centralized query parsing system with advanced filtering and sorting capabilities, making it easier to retrieve and manipulate product data efficiently. Clients should handle authentication, respect permission boundaries, use idempotency for write operations, and prefer WebSocket for live updates. For further details on setup, migrations, and environment configuration, consult the backend README.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Versioning and Rate Limiting Guidance
- Versioning:
  - Prefix routes with version segments (for example, `/api/v1/...`) when introducing breaking changes.
  - Maintain backward compatibility by deprecating old routes gradually.
- Rate limiting:
  - Apply rate limiting at the reverse proxy or Express level based on IP, user, or endpoint.
  - Return standard 429 responses with retry-after headers.
- Best practices:
  - Use consistent error response shapes.
  - Validate inputs early and return descriptive messages.
  - Log audit trails for sensitive operations.

[No sources needed since this section provides general guidance]

### Practical Integration Patterns
- Authentication flow:
  - Call login or Google login to obtain token.
  - Attach token to every authenticated request.
  - Refresh token strategy can be implemented around token expiration.
- Real-time updates:
  - Connect WebSocket on app startup.
  - Listen for event types and update UI accordingly.
  - Reconnect on close or error with exponential backoff.
- Inventory operations:
  - Always provide idempotency key for movements.
  - Reverse movements instead of deleting to preserve audit trail.
- Quality workflows:
  - Create WIP rejects before repair attempts.
  - Review repair attempts to finalize quality decisions.
- **New**: Barang listing optimization:
  - Use the centralized query parsing system for complex filtering scenarios.
  - Combine entity filters (variantId, batchId, groupId, etc.) with date ranges for precise data retrieval.
  - Utilize boolean filters like `pernahRetur`, `tanpaDus`, and `tanpaGudang` for optimized queries.
  - Implement proper pagination with reasonable limit values to avoid performance issues.

[No sources needed since this section provides general guidance]