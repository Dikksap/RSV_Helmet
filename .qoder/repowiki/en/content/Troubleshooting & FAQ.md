# Troubleshooting & FAQ

<cite>
**Referenced Files in This Document**
- [app.ts](file://backend/src/app.ts)
- [socket.ts](file://backend/src/websocket/socket.ts)
- [prisma.ts](file://backend/src/lib/prisma.ts)
- [redis.ts](file://backend/src/lib/redis.ts)
- [auth.ts](file://backend/src/middleware/auth.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [package.json (backend)](file://backend/package.json)
- [main.tsx](file://frontend/src/main.tsx)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [AppErrorBoundary.tsx](file://frontend/src/components/AppErrorBoundary.tsx)
- [ApiConnectionNotice.tsx](file://frontend/src/components/ApiConnectionNotice.tsx)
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
This document is the central troubleshooting and FAQ guide for the RSV Helmet system. It covers common development, deployment, and operational issues across the backend API, frontend application, database layer, Redis pub/sub, WebSocket real-time communication, authentication, and reporting workflows. It also includes diagnostic techniques, performance guidance, escalation procedures, and support references.

## Project Structure
The RSV Helmet system consists of:
- A Node.js Express backend with Prisma ORM, MariaDB, Redis, and WebSocket support.
- A React frontend built with Vite, supporting web, Electron desktop, and Capacitor Android builds.
- A Telegram bot integration under `telegram_bot`.
- Database schema and migrations under `backend/prisma`.
- Frontend routing, live socket context, error boundaries, and API connection notices.

```mermaid
graph TB
subgraph "Frontend"
FE_Main["frontend/src/main.tsx"]
FE_Socket["frontend/src/lib/useLiveSocket.ts"]
FE_Error["frontend/src/components/AppErrorBoundary.tsx"]
FE_Notify["frontend/src/components/ApiConnectionNotice.tsx"]
end
subgraph "Backend"
BE_App["backend/src/app.ts"]
BE_WS["backend/src/websocket/socket.ts"]
BE_Prisma["backend/src/lib/prisma.ts"]
BE_Redis["backend/src/lib/redis.ts"]
BE_Auth["backend/src/middleware/auth.ts"]
end
subgraph "Infrastructure"
DB["MariaDB"]
REDIS["Redis"]
end
FE_Main --> BE_App
FE_Socket --> BE_WS
BE_App --> BE_Prisma
BE_App --> BE_Redis
BE_App --> BE_WS
BE_WS --> REDIS
BE_Prisma --> DB
```

**Diagram sources**
- [main.tsx:57-160](file://frontend/src/main.tsx#L57-L160)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [redis.ts:4-17](file://backend/src/lib/redis.ts#L4-L17)

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [main.tsx:57-160](file://frontend/src/main.tsx#L57-L160)

## Core Components
- Backend API entrypoint registers routes, CORS, JSON parsing, and health check.
- WebSocket server uses Redis pub/sub to broadcast events across instances.
- Prisma client connects to MariaDB using a driver adapter with a small connection pool.
- Redis helper provides a shared client for caching and background services.
- Authentication middleware validates JWTs, checks token revocation, refreshes roles from the database, and enforces role/permission access.
- Frontend app initializes routing, live socket provider, error boundary, and API connection notice.

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [redis.ts:4-17](file://backend/src/lib/redis.ts#L4-L17)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [main.tsx:144-160](file://frontend/src/main.tsx#L144-L160)

## Architecture Overview
The runtime architecture centers on an Express API that serves REST endpoints and exposes a WebSocket channel. Real-time updates are published through Redis so multiple backend instances can share event distribution. The frontend connects to both HTTP APIs and the WebSocket endpoint.

```mermaid
sequenceDiagram
participant Browser as "Browser / Desktop App"
participant FE as "Frontend App"
participant WS as "WebSocket Client"
participant API as "Express API"
participant Auth as "Auth Middleware"
participant DB as "MariaDB"
participant Pub as "Redis Publisher"
participant Sub as "Redis Subscriber"
participant WSS as "WebSocket Server"
Browser->>FE : Load application
FE->>API : HTTP request with Authorization header
API->>Auth : authenticate()
Auth-->>API : user + role
API->>DB : Query or mutation
DB-->>API : Result
API->>Pub : broadcast(event)
Pub-->>Sub : publish(channel, payload)
Sub->>WSS : message(channel, payload)
WSS->>WS : send(payload)
WS->>FE : message event
FE->>FE : Refresh UI based on event type
```

**Diagram sources**
- [app.ts:47-86](file://backend/src/app.ts#L47-L86)
- [auth.ts:16-36](file://backend/src/middleware/auth.ts#L16-L36)
- [socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [useLiveSocket.ts:24-49](file://frontend/src/lib/useLiveSocket.ts#L24-L49)

## Detailed Component Analysis

### Backend API Health and Routing
- The API root returns a simple health response.
- Routes are mounted under `/api/*` prefixes for auth, admin, barang, production orders, inventory, reports, quality, and more.
- CORS and body parsers are applied globally.

Common issues:
- 404 on known routes indicates missing route registration or incorrect prefix.
- CORS errors indicate frontend origin mismatch or missing CORS configuration.
- JSON parse failures indicate malformed request bodies.

Diagnostics:
- Call the root endpoint to verify the API is running.
- Inspect route mounting order and prefixes.
- Check browser network tab for CORS preflight responses.

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)

### WebSocket Real-Time Communication
- The WebSocket server subscribes to a Redis channel and broadcasts messages to local clients.
- Events include product, variant, and barang lifecycle changes.
- Clients receive messages and trigger UI refresh when event names match configured prefixes.

Common issues:
- WebSocket connection fails due to wrong URL, firewall, or reverse proxy misconfiguration.
- Events not received because Redis publisher/subscriber cannot connect.
- Duplicate or missing notifications if notification cache ID generation fails.

Diagnostics:
- Verify `VITE_WS_URL` in the frontend environment matches the deployed WebSocket host.
- Check Redis connectivity logs for publisher and subscriber errors.
- Confirm event payloads contain expected `type` or `event` fields.

```mermaid
flowchart TD
Start(["WebSocket Connection"]) --> Connect["Connect to ws://host"]
Connect --> Open{"Connection open?"}
Open --> |No| Retry["Retry after delay"]
Open --> |Yes| Listen["Listen for messages"]
Listen --> Parse["Parse JSON payload"]
Parse --> Match{"Event starts with 'barang.', 'product.', or 'variant.'?"}
Match --> |Yes| Refresh["Trigger UI refresh"]
Match --> |No| Ignore["Ignore non-live event"]
Refresh --> End(["Ready"])
Ignore --> End
Retry --> Connect
```

**Diagram sources**
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)

**Section sources**
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)

### Database Connectivity and Schema
- Prisma uses a MariaDB adapter with explicit host, port, user, password, database, and connection limit.
- The schema defines core entities such as User, Role, Permission, Item, Barang, ProductionOrder, and related models.

Common issues:
- Connection refused or authentication failure due to incorrect environment variables.
- Migration drift between schema and database state.
- Slow queries caused by missing indexes or unoptimized filters.

Diagnostics:
- Validate environment variables for database credentials.
- Run migration status and apply pending migrations.
- Enable Prisma query logging to inspect slow SQL statements.
- Review indexes defined in the schema for frequently filtered columns.

**Section sources**
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [schema.prisma:117-119](file://backend/prisma/schema.prisma#L117-L119)
- [schema.prisma:121-164](file://backend/prisma/schema.prisma#L121-L164)
- [schema.prisma:172-223](file://backend/prisma/schema.prisma#L172-L223)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)

### Authentication and Authorization
- The authenticate middleware validates Bearer tokens, checks token revocation, and attaches user payload.
- The authorize middleware reloads role and permissions from the database and attaches access metadata.
- Role-based and permission-based guards enforce access control.

Common issues:
- 401 responses due to missing, invalid, expired, or revoked tokens.
- 403 responses due to insufficient role or permission.
- Stale role data if token was issued before a role change.

Diagnostics:
- Inspect Authorization header format and token validity.
- Check token blacklist behavior during logout.
- Verify role and permission tables contain expected mappings.

**Section sources**
- [auth.ts:16-36](file://backend/src/middleware/auth.ts#L16-L36)
- [auth.ts:44-70](file://backend/src/middleware/auth.ts#L44-L70)
- [auth.ts:80-123](file://backend/src/middleware/auth.ts#L80-L123)

### Frontend Rendering and Error Handling
- The app wraps routes with LiveSocketProvider for real-time features.
- An error boundary catches rendering errors and shows a recovery UI.
- An API connection notice component displays connection-related alerts.

Common issues:
- Blank page or crash due to unhandled component errors.
- Missing real-time updates if WebSocket provider is not active.
- Persistent connection warnings if the backend is unreachable.

Diagnostics:
- Open browser console for stack traces from the error boundary.
- Ensure LiveSocketProvider wraps pages requiring live updates.
- Check network requests and WebSocket connections in developer tools.

**Section sources**
- [main.tsx:57-160](file://frontend/src/main.tsx#L57-L160)
- [AppErrorBoundary.tsx:11-54](file://frontend/src/components/AppErrorBoundary.tsx#L11-L54)
- [ApiConnectionNotice.tsx:4-35](file://frontend/src/components/ApiConnectionNotice.tsx#L4-L35)

## Dependency Analysis
Key runtime dependencies:
- Express for HTTP routing.
- Prisma client with MariaDB adapter for database access.
- ioredis for Redis pub/sub and caching.
- ws for WebSocket server.
- jsonwebtoken and bcryptjs for authentication.
- React, Vite, and related tooling for the frontend.

```mermaid
graph LR
Express["Express"] --> Routes["Route Handlers"]
Routes --> PrismaClient["Prisma Client"]
PrismaClient --> MariaDB["MariaDB"]
Routes --> Redis["ioredis"]
Routes --> WS["ws"]
WS --> Redis
Frontend["React Frontend"] --> Express
Frontend --> WS
```

**Diagram sources**
- [package.json (backend):22-36](file://backend/package.json#L22-L36)
- [package.json (frontend):62-119](file://frontend/package.json#L62-L119)
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)

**Section sources**
- [package.json (backend):22-36](file://backend/package.json#L22-L36)
- [package.json (frontend):62-119](file://frontend/package.json#L62-L119)

## Performance Considerations
- Database connection pool: The Prisma client uses a small connection limit. Under high load, consider tuning this value and monitoring connection saturation.
- Query performance: Use Prisma query logging to identify slow queries. Add appropriate indexes based on filter patterns in controllers and models.
- Redis latency: Redis operations should be fast; monitor connection errors and retry behavior.
- WebSocket scaling: Multiple backend instances rely on Redis pub/sub. Ensure Redis is colocated or low-latency relative to API instances.
- Frontend re-renders: Live events trigger UI refreshes. Avoid heavy work inside event handlers to prevent jank.

Recommendations:
- Enable Prisma query logging in development and staging environments.
- Profile critical report endpoints and batch operations.
- Monitor memory usage and garbage collection pauses in long-running processes.
- Cache read-heavy master data where safe, but keep write paths consistent with database state.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Backend API Issues
Symptoms:
- Route returns 404.
- CORS errors in the browser.
- JSON parse errors.
- Unexpected 500 errors.

Steps:
1. Verify the API root responds successfully.
2. Confirm the route path and prefix match the mounted router.
3. Check CORS settings and allowed origins.
4. Validate request body format and content type.
5. Inspect server logs for stack traces and middleware errors.

Relevant implementation points:
- Global JSON and URL-encoded parsers.
- Route mounting under `/api/*`.
- Health check at the root path.

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)

### Frontend Rendering Problems
Symptoms:
- Blank screen or white page.
- Error boundary shown.
- Real-time features not updating.
- API connection notice displayed.

Steps:
1. Open browser console for error boundary stack traces.
2. Reload the page or navigate back to home.
3. Ensure LiveSocketProvider wraps the relevant layout.
4. Check WebSocket URL and network connectivity.
5. Clear cached assets if build artifacts are stale.

Relevant implementation points:
- Error boundary catches render errors.
- ApiConnectionNotice listens for connection events.
- LiveSocketProvider enables real-time features.

**Section sources**
- [AppErrorBoundary.tsx:11-54](file://frontend/src/components/AppErrorBoundary.tsx#L11-L54)
- [ApiConnectionNotice.tsx:4-35](file://frontend/src/components/ApiConnectionNotice.tsx#L4-L35)
- [main.tsx:71-129](file://frontend/src/main.tsx#L71-L129)

### Database Connectivity Issues
Symptoms:
- Connection refused.
- Authentication failed.
- Migration errors.
- Slow or failing queries.

Steps:
1. Validate database host, port, user, password, and database name.
2. Ensure the database service is reachable from the backend container or host.
3. Apply pending migrations or reset schema safely in development.
4. Enable Prisma query logging to capture failing SQL.
5. Review schema indexes for hot query paths.

Relevant implementation points:
- Prisma client configuration with MariaDB adapter.
- Schema datasource and model definitions.

**Section sources**
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [schema.prisma:117-119](file://backend/prisma/schema.prisma#L117-L119)
- [schema.prisma:121-164](file://backend/prisma/schema.prisma#L121-L164)

### Real-Time Communication Failures
Symptoms:
- WebSocket connection fails.
- No live updates.
- Events not triggering UI refresh.

Steps:
1. Verify frontend WebSocket URL configuration.
2. Check backend WebSocket server startup and Redis subscription logs.
3. Confirm Redis publisher and subscriber are connected.
4. Validate event payload structure and event name prefixes.
5. Test WebSocket connectivity using browser developer tools or CLI tools.

Relevant implementation points:
- Frontend WebSocket hook with reconnect logic.
- Backend WebSocket server with Redis pub/sub.

**Section sources**
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [socket.ts:102-191](file://backend/src/websocket/socket.ts#L102-L191)

### Authentication and Authorization Errors
Symptoms:
- 401 unauthorized.
- 403 forbidden.
- Token already logged out.
- Stale role after role change.

Steps:
1. Ensure Authorization header uses Bearer token format.
2. Validate token signature and expiration.
3. Check token blacklist for logout behavior.
4. Re-fetch or refresh token after role changes.
5. Verify role and permission mappings in the database.

Relevant implementation points:
- Authenticate middleware validates tokens and revocation.
- Authorize middleware reloads role and permissions.
- Role and permission guards enforce access.

**Section sources**
- [auth.ts:16-36](file://backend/src/middleware/auth.ts#L16-L36)
- [auth.ts:44-70](file://backend/src/middleware/auth.ts#L44-L70)
- [auth.ts:80-123](file://backend/src/middleware/auth.ts#L80-L123)

### Redis and Caching Issues
Symptoms:
- Redis connection errors.
- Notifications not persisted or deduplicated.
- Background jobs failing.

Steps:
1. Check REDIS_URL or default Redis host/port.
2. Inspect Redis server availability and firewall rules.
3. Review Redis client error logs.
4. Validate lazy connection and retry configuration.

Relevant implementation points:
- Shared Redis client with error handling.
- WebSocket pub/sub channels.

**Section sources**
- [redis.ts:4-17](file://backend/src/lib/redis.ts#L4-L17)
- [socket.ts:102-151](file://backend/src/websocket/socket.ts#L102-L151)

### Performance Troubleshooting
Symptoms:
- Slow API responses.
- High CPU or memory usage.
- Database bottlenecks.
- WebSocket lag.

Steps:
1. Enable Prisma query logging and analyze slow queries.
2. Add or adjust indexes based on query patterns.
3. Tune database connection limits and pool sizing.
4. Monitor Redis latency and connection errors.
5. Profile frontend event handlers to avoid blocking renders.
6. Use load testing to identify scalability bottlenecks.

[No sources needed since this section provides general guidance]

### Diagnostic Tools and Log Analysis
- Backend logs: Look for Redis publisher/subscriber errors, WebSocket client connect/disconnect events, and authentication failures.
- Frontend logs: Check browser console for error boundary stacks and WebSocket connection states.
- Network tab: Inspect HTTP requests, CORS headers, and WebSocket frames.
- Database tools: Use Prisma Studio or database client to validate schema and run queries.
- Redis tools: Use Redis CLI to inspect pub/sub channels and connectivity.

**Section sources**
- [socket.ts:108-114](file://backend/src/websocket/socket.ts#L108-L114)
- [socket.ts:175-189](file://backend/src/websocket/socket.ts#L175-L189)
- [AppErrorBoundary.tsx:18-20](file://frontend/src/components/AppErrorBoundary.tsx#L18-L20)

### Escalation Procedures
When basic diagnostics do not resolve the issue:
1. Collect timestamps, request IDs, and affected endpoints.
2. Capture backend server logs, Redis logs, and database slow query logs.
3. Record frontend console output, network tab details, and WebSocket frame samples.
4. Reproduce steps in a minimal environment if possible.
5. Tag the responsible subsystem: API, WebSocket, Database, Redis, Frontend, or Integration.
6. Escalate to the platform or infrastructure team if it involves container networking, DNS, or external services.

[No sources needed since this section summarizes operational procedure]

### Support Resources
- Repository documentation: Refer to project README files and API documentation under `backend/dokumentasi-api.md` and `docs/`.
- Testing scripts: Use backend smoke tests and E2E scripts to verify critical flows.
- Docker utilities: Use provided compose commands to start and stop services consistently.

**Section sources**
- [package.json (backend):5-20](file://backend/package.json#L5-L20)

## Conclusion
Use this guide to systematically isolate issues across the RSV Helmet system. Start with connectivity and configuration, then move to authentication, database, real-time communication, and frontend rendering. Leverage logs, network inspection, and Prisma query logging to pinpoint root causes. For performance problems, focus on database indexing, connection pooling, Redis latency, and frontend event handling. When issues persist, follow the escalation procedure and gather comprehensive diagnostics before contacting support.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Frequently Asked Questions

- Why does my WebSocket connection fail?
  - Verify the frontend WebSocket URL, backend server availability, and Redis connectivity.

- Why am I getting 401 or 403 responses?
  - Check the Authorization header, token validity, token revocation, role, and permission mappings.

- Why are live updates not appearing?
  - Confirm the WebSocket connection is established, Redis pub/sub is working, and event names match the frontend prefixes.

- Why are database queries slow?
  - Enable Prisma query logging, review indexes, and optimize filters or joins.

- How do I recover from a frontend crash?
  - Use the error boundary recovery UI, reload the page, and inspect console errors.

- How do I verify the API is healthy?
  - Call the root endpoint and confirm a successful JSON response.

[No sources needed since this section provides general guidance]