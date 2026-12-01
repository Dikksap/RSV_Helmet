# Middleware Architecture

<cite>
**Referenced Files in This Document**
- [app.ts](file://backend/src/app.ts)
- [auth.ts](file://backend/src/middleware/auth.ts)
- [jwt.ts](file://backend/src/lib/jwt.ts)
- [tokenBlacklist.ts](file://backend/src/lib/tokenBlacklist.ts)
- [role.ts](file://backend/src/model/role/role.ts)
- [user.ts](file://backend/src/model/user/user.ts)
- [routes/auth.ts](file://backend/src/routes/auth.ts)
- [routes/barang.ts](file://backend/src/routes/barang.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [migration.sql](file://backend/prisma/migrations/20261012000000_add_rbac_role_permission/migration.sql)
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
9. [Guidelines for Creating New Middleware](#guidelines-for-creating-new-middleware)
10. [Security Considerations](#security-considerations)
11. [Conclusion](#conclusion)

## Introduction
This document explains the middleware architecture used by RSV Helmet’s backend. It focuses on:
- JWT-based authentication middleware that validates tokens and extracts user information.
- Role-based access control (RBAC) using roles, permissions, and status visibility matrices.
- Token revocation via a Redis-backed blacklist for logout.
- How middleware is registered in Express and the order of execution.
- Examples of custom middleware patterns for cross-cutting concerns such as logging, rate limiting, and request validation.
- Security considerations including CORS configuration, input sanitization, and sensitive data protection.

## Project Structure
The middleware layer lives under `backend/src/middleware`, while route-level registration happens in `backend/src/routes`. The application bootstrap wires global middleware and mounts routers under `/api/*` paths.

```mermaid
graph TB
Client["Client"] --> Express["Express App<br/>backend/src/app.ts"]
Express --> GlobalMW["Global Middleware<br/>CORS, JSON, URL-encoded"]
Express --> AuthRouter["Auth Router<br/>backend/src/routes/auth.ts"]
Express --> BarangRouter["Barang Router<br/>backend/src/routes/barang.ts"]
AuthRouter --> AuthMW["Authentication & RBAC Middleware<br/>backend/src/middleware/auth.ts"]
BarangRouter --> AuthMW
AuthMW --> JWT["JWT Utilities<br/>backend/src/lib/jwt.ts"]
AuthMW --> Blacklist["Token Blacklist<br/>backend/src/lib/tokenBlacklist.ts"]
AuthMW --> UserModel["User Model<br/>backend/src/model/user/user.ts"]
AuthMW --> RoleModel["Role & Permission Model<br/>backend/src/model/role/role.ts"]
```

**Diagram sources**
- [app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [routes/auth.ts:15-25](file://backend/src/routes/auth.ts#L15-L25)
- [routes/barang.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:14-20](file://backend/src/lib/jwt.ts#L14-L20)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)
- [user.ts:35-38](file://backend/src/model/user/user.ts#L35-L38)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

**Section sources**
- [app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [routes/auth.ts:15-25](file://backend/src/routes/auth.ts#L15-L25)
- [routes/barang.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)

## Core Components
- Authentication middleware: validates Bearer JWT, checks token revocation, attaches user payload to the request.
- Authorization middleware: loads role, permissions, and status visibility from the database and attaches them to the request.
- Permission gate: enforces required permission codes; admin bypasses permission checks.
- Role gate: enforces allowed roles; reads current role from the database per request.
- Token blacklist: stores revoked tokens in Redis with TTL equal to remaining token lifetime.

Key responsibilities:
- Keep authorization decisions fresh by reading roles and permissions from the database on each request.
- Provide composable middleware functions for route-level security.
- Fail open for Redis failures so logout and auth remain resilient when Redis is unavailable.

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:14-20](file://backend/src/lib/jwt.ts#L14-L20)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)
- [user.ts:35-38](file://backend/src/model/user/user.ts#L35-L38)

## Architecture Overview
The request flow through middleware is layered:
1. Global Express middleware parses requests and configures CORS.
2. Route-specific middleware first authenticates the request.
3. Authorization middleware loads role and permissions.
4. Permission or role gates enforce fine-grained access.
5. Controllers handle business logic.

```mermaid
sequenceDiagram
participant C as "Client"
participant E as "Express"
participant A as "authenticate()"
participant Z as "authorize()"
participant P as "requirePermission()"
participant R as "Controller"
C->>E : HTTP Request
E->>A : Parse Authorization header
A->>A : verifyToken()
A->>A : isTokenRevoked()
A-->>E : Attach req.user
E->>Z : Load role + permissions
Z-->>E : Attach req.access
E->>P : Check required permission(s)
P-->>E : Allow or deny
E->>R : Invoke controller
R-->>C : Response
```

**Diagram sources**
- [routes/auth.ts:19-24](file://backend/src/routes/auth.ts#L19-L24)
- [routes/barang.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:19-20](file://backend/src/lib/jwt.ts#L19-L20)
- [tokenBlacklist.ts:31-38](file://backend/src/lib/tokenBlacklist.ts#L31-L38)

## Detailed Component Analysis

### Authentication Middleware
Purpose:
- Validate the presence and format of the Bearer token.
- Verify the JWT signature and expiration.
- Reject revoked tokens.
- Attach decoded user payload to `req.user`.

Behavior highlights:
- Missing or malformed Authorization header returns 401.
- Invalid or expired token returns 401.
- Revoked token returns 401.
- On success, sets `req.user` and calls `next()`.

```mermaid
flowchart TD
Start(["authenticate()"]) --> CheckHeader["Check Authorization header"]
CheckHeader --> HasBearer{"Has 'Bearer ' prefix?"}
HasBearer -- No --> Unauthorized["Return 401"]
HasBearer -- Yes --> Extract["Extract token"]
Extract --> Verify["verifyToken()"]
Verify --> Valid{"Valid token?"}
Valid -- No --> Unauthorized
Valid -- Yes --> CheckRevoked["isTokenRevoked()"]
CheckRevoked --> Revoked{"Token revoked?"}
Revoked -- Yes --> Unauthorized
Revoked -- No --> AttachUser["Attach req.user"]
AttachUser --> Next["next()"]
```

**Diagram sources**
- [auth.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [jwt.ts:19-20](file://backend/src/lib/jwt.ts#L19-L20)
- [tokenBlacklist.ts:31-38](file://backend/src/lib/tokenBlacklist.ts#L31-L38)

**Section sources**
- [auth.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [jwt.ts:19-20](file://backend/src/lib/jwt.ts#L19-L20)
- [tokenBlacklist.ts:31-38](file://backend/src/lib/tokenBlacklist.ts#L31-L38)

### Role-Based Access Control (RBAC)
RBAC is implemented with three layers:
- Role gate (`requireRole`): ensures the user has one of the allowed roles.
- Authorization loader (`authorize`): loads role, permissions, and status visibility from the database and attaches them to the request.
- Permission gate (`requirePermission`): enforces required permission codes; admin role bypasses permission checks.

Data model:
- Roles, permissions, and grants are stored in relational tables.
- Admin role automatically receives all permissions and sees all statuses.
- Status visibility matrix controls which item statuses a role can view.

```mermaid
classDiagram
class RoleAccess {
+string role
+string[] permissions
+string[]|null statusView
+number|null divisiId
}
class RoleModel {
+getRoleAccess(userId) RoleAccess|null
+getAllRoles()
+setRolePermissions(roleId, kodes)
+setRoleBarangStatus(roleId, statusView)
}
class UserModel {
+getUserRole(id) string|null
}
class AuthMiddleware {
+authenticate(req,res,next)
+requireRole(...allowed)
+authorize(req,res,next)
+requirePermission(...allowed)
}
AuthMiddleware --> RoleModel : "loads access"
AuthMiddleware --> UserModel : "reads role"
RoleModel --> RoleAccess : "returns"
```

**Diagram sources**
- [role.ts:5-11](file://backend/src/model/role/role.ts#L5-L11)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)
- [user.ts:35-38](file://backend/src/model/user/user.ts#L35-L38)
- [auth.ts:44-123](file://backend/src/middleware/auth.ts#L44-L123)

**Section sources**
- [auth.ts:44-123](file://backend/src/middleware/auth.ts#L44-L123)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)
- [user.ts:35-38](file://backend/src/model/user/user.ts#L35-L38)
- [schema.prisma:166-207](file://backend/prisma/schema.prisma#L166-L207)
- [migration.sql:1-34](file://backend/prisma/migrations/20261012000000_add_rbac_role_permission/migration.sql#L1-L34)

### Token Blacklist Mechanism
Purpose:
- Support immediate logout by invalidating active tokens before their natural expiration.

Implementation details:
- Tokens are hashed using SHA-256 and stored in Redis under a prefixed key.
- TTL equals the remaining lifetime of the token, so entries expire automatically.
- Redis failures fail open: logout remains successful and auth continues without blocking.

```mermaid
flowchart TD
Start(["revokeToken(token, expSeconds)"]) --> ComputeTTL["Compute TTL = exp - now"]
ComputeTTL --> TTLValid{"TTL > 0?"}
TTLValid -- No --> EndNoop["Return (no-op)"]
TTLValid -- Yes --> Hash["SHA-256(token)"]
Hash --> SetRedis["redis.setex(prefix+hash, TTL, '1')"]
SetRedis --> Done(["Done"])
subgraph "Logout Flow"
Logout["POST /api/auth/logout"] --> Authenticate["authenticate()"]
Authenticate --> Revoke["revokeToken()"]
Revoke --> Respond["Return logout response"]
end
```

**Diagram sources**
- [tokenBlacklist.ts:17-28](file://backend/src/lib/tokenBlacklist.ts#L17-L28)
- [routes/auth.ts:24-24](file://backend/src/routes/auth.ts#L24-L24)

**Section sources**
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)
- [routes/auth.ts:24-24](file://backend/src/routes/auth.ts#L24-L24)

### Middleware Registration and Execution Order
Global middleware:
- CORS is enabled globally.
- JSON and URL-encoded body parsers are applied globally.

Route registration:
- Auth routes register `authenticate` and `authorize` where needed.
- Protected resource routes apply `authenticate` and `authorize` at router scope, then add permission gates per endpoint.

Execution order example for protected endpoints:
1. `authenticate()` validates token and revocation.
2. `authorize()` loads role and permissions.
3. `requirePermission(...)` checks required permissions.
4. Controller handles the request.

```mermaid
sequenceDiagram
participant Client as "Client"
participant App as "Express app"
participant Router as "Router"
participant MW as "Middleware chain"
participant Ctrl as "Controller"
Client->>App : POST /api/barang
App->>Router : Match route
Router->>MW : authenticate()
MW-->>Router : req.user set
Router->>MW : authorize()
MW-->>Router : req.access set
Router->>MW : requirePermission("BARANG_KELOLA")
MW-->>Router : allow/deny
Router->>Ctrl : createBarangHandler()
Ctrl-->>Client : 201 Created
```

**Diagram sources**
- [app.ts:43-45](file://backend/src/app.ts#L43-L45)
- [routes/barang.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)
- [routes/barang.ts:55-56](file://backend/src/routes/barang.ts#L55-L56)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)

**Section sources**
- [app.ts:43-86](file://backend/src/app.ts#L43-L86)
- [routes/auth.ts:17-24](file://backend/src/routes/auth.ts#L17-L24)
- [routes/barang.ts:32-112](file://backend/src/routes/barang.ts#L32-L112)

## Dependency Analysis
High-level dependencies among middleware components:

```mermaid
graph LR
AuthMW["middleware/auth.ts"] --> JWT["lib/jwt.ts"]
AuthMW --> Blacklist["lib/tokenBlacklist.ts"]
AuthMW --> UserModel["model/user/user.ts"]
AuthMW --> RoleModel["model/role/role.ts"]
RoutesAuth["routes/auth.ts"] --> AuthMW
RoutesBarang["routes/barang.ts"] --> AuthMW
```

**Diagram sources**
- [auth.ts:1-5](file://backend/src/middleware/auth.ts#L1-L5)
- [routes/auth.ts:12-24](file://backend/src/routes/auth.ts#L12-L24)
- [routes/barang.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)

**Section sources**
- [auth.ts:1-5](file://backend/src/middleware/auth.ts#L1-L5)
- [routes/auth.ts:12-24](file://backend/src/routes/auth.ts#L12-L24)
- [routes/barang.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)

## Performance Considerations
- Database reads per request:
  - `authorize()` performs a single Prisma query that includes role, permissions, and status visibility.
  - `requireRole()` performs an additional role lookup; consider caching if read volume is high.
- Redis operations:
  - Token revocation and revocation checks are O(1) hash lookups.
  - Fail-open behavior prevents Redis outages from blocking auth flows.
- Potential optimizations:
  - Cache role access per user with short TTL and invalidate on permission changes.
  - Batch permission checks where possible.
  - Use connection pooling and query optimization in Prisma.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and diagnostics:
- 401 “Token tidak ditemukan”:
  - Missing or malformed Authorization header.
  - Ensure clients send `Authorization: Bearer <token>`.
- 401 “Token sudah logout”:
  - Token was revoked via logout; client should re-authenticate.
- 401 “Token tidak valid atau kedaluwarsa”:
  - Expired or tampered token; refresh or re-login.
- 401 “Akun tidak ditemukan”:
  - User record missing or disabled; check user state.
- 403 “Akses ditolak...”:
  - Missing required role or permission; verify role assignments and permission grants.
- Redis-related failures:
  - Revocation checks fail open; logout still succeeds but revoked-token enforcement may be delayed until next restart or cache refresh.

Operational checks:
- Verify JWT secret and expiration environment variables.
- Confirm Redis connectivity for token blacklist.
- Inspect role and permission grants in the database.

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)

## Guidelines for Creating New Middleware
Patterns to follow:
- Signature:
  - Use `(req, res, next) => void | Promise<void>` for synchronous or asynchronous middleware.
- State attachment:
  - Extend `Express.Request` only when necessary; attach minimal, safe data like `user` and `access`.
- Error handling:
  - Return explicit 401/403 responses for auth failures.
  - Wrap DB calls in try/catch and return consistent error messages.
- Composition:
  - Place authentication first, then authorization, then feature-specific gates.
- Testing:
  - Test both allowed and denied cases.
  - Mock external services (Redis, Prisma) for deterministic tests.

Example patterns for cross-cutting concerns:
- Logging middleware:
  - Log method, path, user id (if present), duration, and status code.
  - Avoid logging sensitive payloads; sanitize headers and bodies.
- Rate limiting middleware:
  - Track requests per IP or user id using Redis or in-memory store.
  - Return 429 with retry-after when limit exceeded.
- Request validation middleware:
  - Validate schema against a validator library.
  - Return 400 with structured errors.

Registration tips:
- Register global middleware early in `app.ts`.
- Mount routers after global middleware.
- Apply route-scoped middleware at router level for shared chains.
- Add endpoint-specific gates immediately before handlers.

[No sources needed since this section provides general guidance]

## Security Considerations
- CORS configuration:
  - CORS is enabled globally; restrict origins, methods, and headers in production.
- Input sanitization:
  - Validate and sanitize all inputs in controllers and validation middleware.
  - Avoid trusting client-supplied roles or permissions.
- Sensitive data protection:
  - Do not log tokens, passwords, or secrets.
  - Exclude sensitive fields from responses.
- Token management:
  - Use strong secrets and appropriate expiration times.
  - Implement logout via token revocation with Redis TTL.
- Authorization freshness:
  - Read roles and permissions from the database per request to reflect immediate changes.
- Least privilege:
  - Grant minimal permissions per role.
  - Use permission gates even for read endpoints where visibility matters.

**Section sources**
- [app.ts:43-45](file://backend/src/app.ts#L43-L45)
- [jwt.ts:4-6](file://backend/src/lib/jwt.ts#L4-L6)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

## Conclusion
RSV Helmet’s middleware architecture separates authentication, authorization, and feature-specific access control into clear, composable units. JWT validation and revocation ensure secure sessions, while RBAC with roles, permissions, and status visibility provides fine-grained control. Redis-backed token blacklisting supports immediate logout. Following the established patterns makes it straightforward to add new middleware for logging, rate limiting, and validation while maintaining security and performance.