# Backend Architecture Patterns

<cite>
**Referenced Files in This Document**
- [app.ts](file://backend/src/app.ts)
- [auth.ts](file://backend/src/middleware/auth.ts)
- [jwt.ts](file://backend/src/lib/jwt.ts)
- [tokenBlacklist.ts](file://backend/src/lib/tokenBlacklist.ts)
- [prisma.ts](file://backend/src/lib/prisma.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [barang.ts](file://backend/src/routes/barang.ts)
- [crud.controller.ts](file://backend/src/controller/barang/crud.controller.ts)
- [barang.ts](file://backend/src/model/barang/barang.ts)
- [barang.crud.ts](file://backend/src/model/barang/barang.crud.ts)
- [user.ts](file://backend/src/model/user/user.ts)
- [role.ts](file://backend/src/model/role/role.ts)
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
9. [Guidelines for Adding New Features](#guidelines-for-adding-new-features)
10. [Conclusion](#conclusion)

## Introduction
This document explains the backend architecture patterns used by RSV Helmet. It focuses on a layered architecture with routes, controllers, models, and database layers; domain-driven organization around business domains such as production, inventory, quality control, and master data; controller-model separation; middleware for authentication, authorization, and logging; Prisma ORM integration; error handling strategies; validation approaches; and security middleware for JWT authentication and role-based access control. Concrete examples are drawn from the actual codebase to show how a typical request flows through the system.

## Project Structure
The backend is an Express application that wires routers under `/api/*` paths. Each router composes permission-aware handlers and delegates business logic to domain-scoped model modules. The database layer is implemented via Prisma with a MariaDB adapter.

```mermaid
graph TB
Client["Client"] --> App["Express App<br/>src/app.ts"]
App --> Routes["Routes<br/>src/routes/*"]
Routes --> Middleware["Middleware<br/>src/middleware/auth.ts"]
Routes --> Controllers["Controllers<br/>src/controller/*"]
Controllers --> Models["Models<br/>src/model/*"]
Models --> Prisma["Prisma Client<br/>src/lib/prisma.ts"]
Prisma --> DB["MariaDB Database<br/>prisma/schema.prisma"]
```

**Diagram sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [schema.prisma:117-119](file://backend/prisma/schema.prisma#L117-L119)

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)

## Core Components
- Application bootstrap and route mounting: central Express app mounts feature routers under `/api`.
- Security middleware: JWT verification, token revocation check, role loading, permission checks.
- Domain models: encapsulate business rules, validations, transactions, and Prisma queries.
- Controllers: validate HTTP input, call models, and return responses.
- Data access: Prisma client configured with MariaDB adapter.

Key responsibilities:
- Routes define endpoints and attach permission guards.
- Controllers parse and validate requests, then delegate to models.
- Models implement domain logic, enforce state transitions, and manage transactions.
- Prisma provides type-safe database access.

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)

## Architecture Overview
RSV Helmet follows a layered architecture pattern:
- Routes → Controllers → Models → Database (Prisma).
- Cross-cutting concerns (authentication, authorization, permissions) are handled by middleware.
- Business domains are organized by folders under `controller`, `model`, and `routes` (e.g., barang, inventory, quality, production-order, user, role).

```mermaid
sequenceDiagram
participant Client as "Client"
participant App as "Express App"
participant Router as "Barang Router"
participant MW as "Auth Middleware"
participant Ctrl as "CRUD Controller"
participant Model as "Barang Model"
participant DB as "Prisma/MariaDB"
Client->>App : HTTP Request
App->>Router : Route match
Router->>MW : authenticate + authorize
MW-->>Router : req.user + req.access
Router->>Ctrl : Handler(req,res)
Ctrl->>Model : create/update/delete
Model->>DB : Prisma transaction/query
DB-->>Model : Result
Model-->>Ctrl : Domain result
Ctrl-->>Client : JSON Response
```

**Diagram sources**
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)
- [barang.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)

## Detailed Component Analysis

### Layered Architecture Pattern
- Routes declare endpoints and apply permission guards before invoking handlers.
- Controllers handle HTTP concerns: parameter parsing, basic validation, broadcasting events, and mapping errors to status codes.
- Models contain business logic: entity creation, updates, deletions, status transition rules, batch allocation, counters, and transactions.
- Database layer uses Prisma with a MariaDB adapter; schema defines entities, relations, enums, and indexes.

Example flow: creating a barang item
- Route `/api/barang` POST requires `BARANG_KELOLA` permission.
- Controller validates fields, calls model `createBarang`, broadcasts event, and returns response.
- Model performs validation, resolves variant/batch, generates barcode or uses provided code, writes records in a transaction, updates batch totals, and clears cache.

```mermaid
flowchart TD
Start(["POST /api/barang"]) --> Validate["Controller validates body"]
Validate --> CallModel["Call model.createBarang()"]
CallModel --> ResolveRefs["Resolve variant/batch references"]
ResolveRefs --> GenerateCode{"Barcode provided?"}
GenerateCode --> |Yes| ManualCreate["Insert Barang + Riwayat + Batch increment"]
GenerateCode --> |No| AutoFlow["Find/Create active batch<br/>Allocate counter<br/>Generate BC code"]
ManualCreate --> TxCommit["Transaction commit"]
AutoFlow --> TxCommit
TxCommit --> CacheClear["Clear barang cache"]
CacheClear --> Broadcast["Broadcast created event"]
Broadcast --> End(["201 Created"])
```

**Diagram sources**
- [barang.ts:55-56](file://backend/src/routes/barang.ts#L55-L56)
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)

**Section sources**
- [barang.ts:32-56](file://backend/src/routes/barang.ts#L32-L56)
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)

### Domain-Driven Design Organization
Business domains are grouped into feature folders:
- Master data: product, style, color, size, item, gudang (warehouse), divisi (division), user, role.
- Production: production-order, produksiHarian, hasilProduksiHarian, wipTransfer, bom, subassembly.
- Inventory: stokItem, stokOpname, mutasiGudang, inventory.
- Quality: quality, wipReject, routing.
- Barang (finished goods): CRUD, scanning, status transitions, statistics.

Each domain has corresponding routes, controllers, and models. For example, barang is split across query, scan, status, export, and CRUD controllers, with a barrel model exposing functions like `createBarang`, `updateBarang`, `deleteBarang`, `bulkScanBarang`, and statistics helpers.

**Section sources**
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)
- [barang.ts:1-113](file://backend/src/routes/barang.ts#L1-L113)
- [barang.ts:1-42](file://backend/src/model/barang/barang.ts#L1-L42)

### Controller-Model Separation Pattern
- Controllers focus on HTTP concerns: input validation, error mapping, broadcasting, and response formatting.
- Models encapsulate domain rules: reference resolution, state transitions, transactions, and side effects like cache invalidation.

Example: update barang
- Controller validates parameters and fields, calls `updateBarang`, broadcasts updated event, and maps errors to appropriate status codes.
- Model enforces field constraints, validates status transitions using allowed transitions, adjusts batch totals when batchId changes, writes history, and clears cache.

```mermaid
classDiagram
class CrudController {
+createBarangHandler(req,res)
+updateBarangHandler(req,res)
+deleteBarangHandler(req,res)
}
class BarangModel {
+createBarang(input)
+updateBarang(id,input)
+deleteBarang(id)
}
class PrismaClient {
+$transaction(fn)
+barang.*()
}
CrudController --> BarangModel : "delegates"
BarangModel --> PrismaClient : "queries/transactions"
```

**Diagram sources**
- [crud.controller.ts:16-193](file://backend/src/controller/barang/crud.controller.ts#L16-L193)
- [barang.crud.ts:44-409](file://backend/src/model/barang/barang.crud.ts#L44-L409)

**Section sources**
- [crud.controller.ts:85-165](file://backend/src/controller/barang/crud.controller.ts#L85-L165)
- [barang.crud.ts:268-379](file://backend/src/model/barang/barang.crud.ts#L268-L379)

### Middleware Architecture for Authentication, Authorization, Logging
Authentication and authorization are implemented as middleware:
- `authenticate`: verifies Bearer JWT, checks token revocation via Redis blacklist, attaches `req.user`.
- `authorize`: reloads role and permissions from database, attaches `req.access` including role, permissions, and status visibility scope.
- `requireRole` and `requirePermission`: guard routes based on roles and fine-grained permissions. Admin bypasses permission matrix and sees all statuses.

```mermaid
flowchart TD
A["Request arrives"] --> B["authenticate()"]
B --> C{"Valid JWT?"}
C --> |No| E401["401 Unauthorized"]
C --> |Yes| D["isTokenRevoked(token)?"]
D --> |Yes| E401
D --> |No| F["attach req.user"]
F --> G["authorize()"]
G --> H["getRoleAccess(userId)"]
H --> I["attach req.access"]
I --> J["requirePermission(...)"]
J --> K{"Has permission?"}
K --> |No| E403["403 Forbidden"]
K --> |Yes| L["next()"]
```

**Diagram sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:14-21](file://backend/src/lib/jwt.ts#L14-L21)
- [tokenBlacklist.ts:18-38](file://backend/src/lib/tokenBlacklist.ts#L18-L38)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:14-21](file://backend/src/lib/jwt.ts#L14-L21)
- [tokenBlacklist.ts:18-38](file://backend/src/lib/tokenBlacklist.ts#L18-L38)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

### Prisma ORM Integration Pattern
- Prisma client is configured with a MariaDB adapter and environment variables for connection settings.
- Schema defines entities, relations, enums, and indexes.
- Models use Prisma queries and transactions to ensure consistency.
- Generated client types are imported for type safety.

```mermaid
graph LR
Env["Environment Variables"] --> Adapter["Prisma MariaDB Adapter"]
Adapter --> Client["PrismaClient Instance"]
Client --> Queries["Domain Queries/Transactions"]
Queries --> Schema["Schema Entities & Relations"]
```

**Diagram sources**
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [schema.prisma:117-119](file://backend/prisma/schema.prisma#L117-L119)

**Section sources**
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [schema.prisma:117-119](file://backend/prisma/schema.prisma#L117-L119)

### Error Handling Strategies
- Controllers wrap handler logic in try/catch blocks.
- Errors are normalized via helper utilities to produce consistent messages and status codes.
- Specific cases (e.g., duplicate unique constraints, not found) are mapped to appropriate HTTP status codes.
- Domain models throw typed errors or descriptive messages that controllers translate into responses.

```mermaid
flowchart TD
Try["try block"] --> Success["Return success response"]
Try --> Catch["catch(error)"]
Catch --> Normalize["Normalize message/status"]
Normalize --> MapCase{"Specific case?"}
MapCase --> |Duplicate| Conflict["409 Conflict"]
MapCase --> |Not Found| NotFound["404 Not Found"]
MapCase --> |Other| ServerErr["500 Internal Error"]
```

**Diagram sources**
- [crud.controller.ts:68-77](file://backend/src/controller/barang/crud.controller.ts#L68-L77)
- [crud.controller.ts:155-165](file://backend/src/controller/barang/crud.controller.ts#L155-L165)

**Section sources**
- [crud.controller.ts:68-77](file://backend/src/controller/barang/crud.controller.ts#L68-L77)
- [crud.controller.ts:155-165](file://backend/src/controller/barang/crud.controller.ts#L155-L165)

### Validation Approaches
- Controllers perform input validation: required fields, numeric checks, date parsing, string constraints, and status enumeration checks.
- Models enforce domain-level validation: existence of referenced entities (variant, batch), active status checks, and transition rules.
- Status transitions are validated against allowed transitions defined in the domain.

```mermaid
flowchart TD
In["Input payload"] --> CV["Controller validation"]
CV --> DV["Domain validation"]
DV --> TR["Transition rules"]
TR --> OK["Proceed to persistence"]
CV --> Err["Return 400 Bad Request"]
DV --> Err
```

**Diagram sources**
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.crud.ts:44-74](file://backend/src/model/barang/barang.crud.ts#L44-L74)
- [barang.crud.ts:316-332](file://backend/src/model/barang/barang.crud.ts#L316-L332)

**Section sources**
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.crud.ts:44-74](file://backend/src/model/barang/barang.crud.ts#L44-L74)
- [barang.crud.ts:316-332](file://backend/src/model/barang/barang.crud.ts#L316-L332)

### Security Middleware Implementation
- JWT signing and verification are centralized in a dedicated module.
- Token revocation is supported via Redis blacklist; revoked tokens are rejected during authentication.
- Role-based access control reads roles and permissions per request to reflect immediate changes without waiting for token expiry.
- Permission matrix includes granular permissions and status visibility scopes.

```mermaid
sequenceDiagram
participant Client as "Client"
participant AuthMW as "authenticate()"
participant JWT as "verifyToken()"
participant BL as "isTokenRevoked()"
participant RoleModel as "getRoleAccess()"
participant Req as "req.user/access"
Client->>AuthMW : Bearer token
AuthMW->>JWT : verifyToken(token)
JWT-->>AuthMW : payload
AuthMW->>BL : isTokenRevoked(token)
BL-->>AuthMW : boolean
AuthMW->>Req : attach user
AuthMW->>RoleModel : getRoleAccess(userId)
RoleModel-->>AuthMW : role + permissions + statusView
AuthMW->>Req : attach access
AuthMW-->>Client : next()
```

**Diagram sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:14-21](file://backend/src/lib/jwt.ts#L14-L21)
- [tokenBlacklist.ts:18-38](file://backend/src/lib/tokenBlacklist.ts#L18-L38)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:14-21](file://backend/src/lib/jwt.ts#L14-L21)
- [tokenBlacklist.ts:18-38](file://backend/src/lib/tokenBlacklist.ts#L18-L38)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

## Dependency Analysis
High-level dependencies:
- Routes depend on controllers and middleware.
- Controllers depend on models and optional services (e.g., WebSocket broadcast).
- Models depend on Prisma client and domain-specific utilities (cache, status rules).
- Middleware depends on JWT utilities, token blacklist, and role model.

```mermaid
graph TB
Routes["Routes"] --> Controllers["Controllers"]
Routes --> Middleware["Auth Middleware"]
Controllers --> Models["Models"]
Models --> Prisma["Prisma Client"]
Middleware --> JWT["JWT Utils"]
Middleware --> Blacklist["Token Blacklist"]
Middleware --> RoleModel["Role Model"]
```

**Diagram sources**
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [crud.controller.ts:1-8](file://backend/src/controller/barang/crud.controller.ts#L1-L8)
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)

**Section sources**
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [crud.controller.ts:1-8](file://backend/src/controller/barang/crud.controller.ts#L1-L8)
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)

## Performance Considerations
- Use Prisma transactions for multi-step operations to maintain consistency and reduce round trips.
- Prefer selective field inclusion (`include`/`select`) to minimize payload size.
- Leverage pagination and filtering at the model layer to avoid over-fetching.
- Clear caches after mutations to keep read paths fast and consistent.
- Fail-open patterns for non-critical services (e.g., Redis blacklist) to avoid blocking responses.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Authentication failures:
  - Missing or malformed Authorization header: ensure Bearer token format.
  - Invalid or expired token: verify JWT secret and expiration configuration.
  - Revoked token: check Redis blacklist and ensure logout flow revokes tokens.
- Authorization failures:
  - Missing permissions: confirm role-permission grants and status visibility matrix.
  - Role not found: verify user record and role assignment.
- Data integrity errors:
  - Duplicate unique constraints: adjust input or handle conflict responses.
  - Referential integrity violations: ensure referenced entities exist before mutation.
- Validation errors:
  - Incorrect field types or dates: validate inputs in controllers and normalize in models.

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [crud.controller.ts:68-77](file://backend/src/controller/barang/crud.controller.ts#L68-L77)
- [crud.controller.ts:155-165](file://backend/src/controller/barang/crud.controller.ts#L155-L165)

## Guidelines for Adding New Features
Follow these steps to add new features consistently:
1. Define routes:
   - Create a new route file under `src/routes` and mount it in `app.ts`.
   - Apply `authenticate` and `authorize` globally for the router.
   - Attach `requirePermission` guards per endpoint.
2. Implement controllers:
   - Place handlers under `src/controller/<domain>`.
   - Validate inputs and map errors to appropriate HTTP status codes.
   - Delegate business logic to models.
3. Implement models:
   - Place domain logic under `src/model/<domain>`.
   - Enforce business rules, reference validation, and state transitions.
   - Use Prisma transactions for atomic operations.
   - Clear caches and emit events where applicable.
4. Update schema if needed:
   - Add or modify entities in `prisma/schema.prisma`.
   - Run migrations to apply changes.
5. Test thoroughly:
   - Write unit tests for models and integration tests for routes/controllers.
   - Verify authentication and authorization flows.

**Section sources**
- [app.ts:51-86](file://backend/src/app.ts#L51-L86)
- [barang.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)

## Conclusion
RSV Helmet’s backend adheres to a clear layered architecture with strong domain boundaries, robust middleware for security, and disciplined controller-model separation. Prisma ensures type-safe database interactions, while comprehensive validation and error handling improve reliability. Following the established patterns enables scalable growth and maintainable code as new features are added across production, inventory, quality control, and master data domains.

[No sources needed since this section summarizes without analyzing specific files]