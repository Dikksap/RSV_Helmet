# Layered Architecture Pattern

<cite>
**Referenced Files in This Document**   
- [app.ts](file://backend/src/app.ts)
- [barang.ts](file://backend/src/routes/barang.ts)
- [crud.controller.ts](file://backend/src/controller/barang/crud.controller.ts)
- [helpers.ts](file://backend/src/controller/barang/helpers.ts)
- [barang.ts](file://backend/src/model/barang/barang.ts)
- [barang.crud.ts](file://backend/src/model/barang/barang.crud.ts)
- [prisma.ts](file://backend/src/lib/prisma.ts)
- [auth.ts](file://backend/src/middleware/auth.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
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
This document explains how RSV Helmet implements a layered architecture pattern for its backend API. The system is organized into four clear layers:

- **Routes**: Map HTTP endpoints to controller handlers and apply permission middleware.
- **Controllers**: Handle HTTP request parsing, validation, response formatting, broadcasting, and error mapping.
- **Models**: Contain business logic, data transformation, transaction orchestration, and Prisma-based data access.
- **Database**: Managed by Prisma with a MariaDB adapter; schema and migrations define the source of truth.

The primary example used throughout this document is the `barangs` (items) domain. It demonstrates how a typical CRUD operation flows from an HTTP endpoint through all layers, including authentication, authorization, validation, database transactions, cache invalidation, and real-time broadcasting.

## Project Structure
RSV Helmet’s backend follows a feature-oriented layout under `backend/src`:

- `src/app.ts` registers global middleware and mounts routers.
- `src/routes/` contains Express routers that map URLs to controllers.
- `src/controller/` contains handler functions per feature.
- `src/model/` contains business logic and data access per feature.
- `src/lib/` contains shared infrastructure such as Prisma client configuration.
- `src/middleware/` contains authentication and authorization logic.
- `prisma/schema.prisma` defines models, relations, indexes, and constraints.

```mermaid
graph TB
Client["HTTP Client"] --> App["Express App<br/>Global Middleware"]
App --> Routes["Router<br/>URL Mapping + Permissions"]
Routes --> Controller["Controller<br/>Validation + Response"]
Controller --> Model["Model<br/>Business Logic + Transactions"]
Model --> Prisma["Prisma Client<br/>MariaDB Adapter"]
Prisma --> DB["Database Schema<br/>Barang + Relations"]
```

**Diagram sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [barang.ts:34-112](file://backend/src/routes/barang.ts#L34-L112)
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.ts:95-153](file://backend/src/model/barang/barang.ts#L95-L153)
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [schema.prisma:451-489](file://backend/prisma/schema.prisma#L451-L489)

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [schema.prisma:451-489](file://backend/prisma/schema.prisma#L451-L489)

## Core Components
The layered pattern separates responsibilities so each component has a single purpose:

| Layer | Responsibility | Example in Barang Domain |
|---|---|---|
| Routes | URL registration, method binding, permission gating | `POST /api/barang`, `PUT /api/barang/:id`, `DELETE /api/barang/:id` |
| Controllers | Request parsing, input validation, status codes, response shape, broadcasting | `createBarangHandler`, `updateBarangHandler`, `deleteBarangHandler` |
| Models | Business rules, validation, transactions, caching, Prisma queries | `createBarang`, `updateBarang`, `deleteBarang`, `listBarang`, `getBarangById` |
| Database | Data persistence, constraints, relations, indexes | `Barang`, `ProductVariant`, `ProductionBatch`, `RiwayatBarang`, `StatusTransition` |

Key benefits:

- **Testability**: Controllers can be tested with mocked models; models can be tested with mocked Prisma clients.
- **Maintainability**: Changes to database schema or business rules stay in models; route changes stay isolated.
- **Clear boundaries**: HTTP concerns never leak into business logic; database details never leak into routes.

**Section sources**
- [barang.ts:34-112](file://backend/src/routes/barang.ts#L34-L112)
- [crud.controller.ts:16-193](file://backend/src/controller/barang/crud.controller.ts#L16-L193)
- [barang.ts:95-328](file://backend/src/model/barang/barang.ts#L95-L328)
- [barang.crud.ts:44-409](file://backend/src/model/barang/barang.crud.ts#L44-L409)

## Architecture Overview
The barang request flow demonstrates the full lifecycle of a CRUD operation.

```mermaid
sequenceDiagram
participant Client as "HTTP Client"
participant App as "Express App"
participant Router as "Barang Router"
participant Auth as "Auth Middleware"
participant Controller as "Barang Controller"
participant Model as "Barang Model"
participant Prisma as "Prisma Client"
participant DB as "Database"
Client->>App : "POST /api/barang"
App->>Router : "Mount router"
Router->>Auth : "authenticate + authorize + requirePermission"
Auth-->>Router : "Access granted"
Router->>Controller : "createBarangHandler(req, res)"
Controller->>Controller : "Validate body fields"
Controller->>Model : "createBarang(input)"
Model->>Prisma : "Query variant/batch/status"
Prisma->>DB : "Execute query"
DB-->>Prisma : "Return rows"
Prisma-->>Model : "Data"
Model->>Prisma : "$transaction(create barang + riwayat + batch update)"
Prisma->>DB : "Write transaction"
DB-->>Prisma : "Success"
Prisma-->>Model : "Created barang"
Model-->>Controller : "Barang object"
Controller->>Controller : "Broadcast real-time event"
Controller-->>Client : "201 Created + barang JSON"
```

**Diagram sources**
- [app.ts:51-56](file://backend/src/app.ts#L51-L56)
- [barang.ts:55-56](file://backend/src/routes/barang.ts#L55-L56)
- [auth.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)
- [prisma.ts:19-21](file://backend/src/lib/prisma.ts#L19-L21)

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [auth.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)

## Detailed Component Analysis

### Routes Layer
The routes layer maps HTTP methods and paths to controller handlers and applies permission checks. For barangs:

- `POST /api/barang` creates a new item.
- `GET /api/barang` lists items with filtering and pagination.
- `GET /api/barang/:id` retrieves a single item.
- `PUT /api/barang/:id` updates an item.
- `DELETE /api/barang/:id` deletes an item.
- Additional endpoints support scanning, export, statistics, history, and public queries.

Permissions are enforced using `requirePermission`. Common permissions include viewing, scanning, updating status, generating barcodes, and managing items.

```mermaid
flowchart TD
Start["HTTP Request"] --> Match["Route Matching"]
Match --> Permission{"Permission Allowed?"}
Permission --> |No| Deny["401/403 Response"]
Permission --> |Yes| Handler["Call Controller Handler"]
Handler --> End["Response"]
```

**Diagram sources**
- [barang.ts:34-112](file://backend/src/routes/barang.ts#L34-L112)
- [auth.ts:107-123](file://backend/src/middleware/auth.ts#L107-L123)

**Section sources**
- [barang.ts:34-112](file://backend/src/routes/barang.ts#L34-L112)

### Controllers Layer
Controllers are responsible for:

- Parsing `req.body`, `req.params`, and `req.query`.
- Performing local validation before calling models.
- Returning consistent HTTP status codes.
- Broadcasting real-time events after successful mutations.
- Converting model errors into user-friendly responses.

For create, update, and delete operations, the controller validates inputs, calls the corresponding model function, broadcasts events, and formats responses. Errors are mapped using helper utilities that convert messages into appropriate status codes.

```mermaid
flowchart TD
Entry["Controller Entry"] --> Validate["Validate Input"]
Validate --> Valid{"Input Valid?"}
Valid --> |No| BadRequest["400 Bad Request"]
Valid --> |Yes| CallModel["Call Model Function"]
CallModel --> Success{"Operation Success?"}
Success --> |No| MapError["Map Error to Status Code"]
MapError --> ErrorResponse["Error Response"]
Success --> Broadcast["Broadcast Real-Time Event"]
Broadcast --> SuccessResponse["201/200 Success Response"]
```

**Diagram sources**
- [crud.controller.ts:16-77](file://backend/src/controller/barang/crud.controller.ts#L16-L77)
- [crud.controller.ts:85-165](file://backend/src/controller/barang/crud.controller.ts#L85-L165)
- [crud.controller.ts:172-193](file://backend/src/controller/barang/crud.controller.ts#L172-L193)

**Section sources**
- [crud.controller.ts:16-193](file://backend/src/controller/barang/crud.controller.ts#L16-L193)

### Models Layer
Models encapsulate business logic and data access. For barangs:

- `createBarang` handles barcode generation, batch allocation, counter management, status validation, and transactional writes.
- `updateBarang` validates transitions, updates related entities, records history, and adjusts batch totals.
- `deleteBarang` removes history first, then the item, and decrements batch totals when needed.
- Query helpers like `listBarang`, `getBarangById`, `searchBarangByKode`, and `scanBarang` provide reusable data access patterns.

Transactions ensure consistency across multiple tables such as `barang`, `riwayatBarang`, and `productionBatch`. Cache invalidation is performed after mutations to keep cached data fresh.

```mermaid
flowchart TD
Start["Model Function"] --> Validate["Validate Inputs"]
Validate --> CheckRefs["Check Related Entities"]
CheckRefs --> BuildWhere["Build Where Clause"]
BuildWhere --> Transaction{"Needs Transaction?"}
Transaction --> |Yes| TxStart["$transaction()"]
TxStart --> WriteOps["Create/Update/Delete"]
WriteOps --> History["Record History"]
History --> BatchAdjust["Adjust Batch Totals"]
BatchAdjust --> TxEnd["Commit Transaction"]
Transaction --> |No| DirectQuery["Direct Query"]
TxEnd --> InvalidateCache["Invalidate Cache"]
InvalidateCache --> ReturnResult["Return Result"]
DirectQuery --> ReturnResult
```

**Diagram sources**
- [barang.crud.ts:44-253](file://backend/src/model/barang/barang.crud.ts#L44-L253)
- [barang.crud.ts:268-379](file://backend/src/model/barang/barang.crud.ts#L268-L379)
- [barang.crud.ts:385-409](file://backend/src/model/barang/barang.crud.ts#L385-L409)
- [barang.ts:95-153](file://backend/src/model/barang/barang.ts#L95-L153)

**Section sources**
- [barang.crud.ts:44-409](file://backend/src/model/barang/barang.crud.ts#L44-L409)
- [barang.ts:95-328](file://backend/src/model/barang/barang.ts#L95-L328)

### Database Layer
The database layer is defined by Prisma and the MariaDB adapter. Key aspects:

- `src/lib/prisma.ts` configures a single Prisma client instance with connection settings.
- `prisma/schema.prisma` defines models, relations, enums, and indexes.
- Migrations manage schema evolution over time.
- Views and complex queries are used for reporting and aggregation.

For barangs, important relationships include:

- `Barang` belongs to `ProductVariant`, `ProductionBatch`, and `BarangGroup`.
- `Barang` has many `RiwayatBarang` entries for status history.
- `StatusBarang` defines allowed statuses and visibility scopes.
- `StatusTransition` controls allowed status changes.

```mermaid
erDiagram
BARANG {
int id PK
string kodeBarang UK
int variantId FK
int batchId FK
date tanggal
enum status
datetime createdAt
datetime updatedAt
}
PRODUCT_VARIANT {
int id PK
string kodeVariant
}
PRODUCTION_BATCH {
int id PK
int nomorBatch
int totalProduksi
int kapasitas
enum status
}
RIWAYAT_BARANG {
int id PK
int barangId FK
enum status
text keterangan
datetime tanggal
}
STATUS_BARANG {
int id PK
string kode UK
string nama
boolean isActive
}
STATUS_TRANSITION {
int id PK
string fromKode
string toKode
}
BARANG ||--o{ RIWAYAT_BARANG : "has history"
BARANG }o--|| PRODUCT_VARIANT : "belongs to"
BARANG }o--|| PRODUCTION_BATCH : "belongs to"
STATUS_BARANG ||--o{ STATUS_TRANSITION : "transition rules"
```

**Diagram sources**
- [schema.prisma:451-489](file://backend/prisma/schema.prisma#L451-L489)
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)

**Section sources**
- [prisma.ts:10-21](file://backend/src/lib/prisma.ts#L10-L21)
- [schema.prisma:451-489](file://backend/prisma/schema.prisma#L451-L489)

## Dependency Analysis
The dependency direction follows the layered pattern:

- Routes depend on controllers and middleware.
- Controllers depend on models and utility helpers.
- Models depend on Prisma and shared libraries such as cache and WebSocket broadcast.
- Prisma depends on environment configuration and the database.

```mermaid
graph LR
Routes["routes/barang.ts"] --> Controllers["controller/barang/crud.controller.ts"]
Controllers --> Helpers["controller/barang/helpers.ts"]
Controllers --> Models["model/barang/barang.ts"]
Models --> CrudModel["model/barang/barang.crud.ts"]
CrudModel --> PrismaLib["lib/prisma.ts"]
PrismaLib --> Schema["prisma/schema.prisma"]
```

**Diagram sources**
- [barang.ts:1-31](file://backend/src/routes/barang.ts#L1-L31)
- [crud.controller.ts:1-8](file://backend/src/controller/barang/crud.controller.ts#L1-L8)
- [barang.ts:1-48](file://backend/src/model/barang/barang.ts#L1-L48)
- [barang.crud.ts:1-8](file://backend/src/model/barang/barang.crud.ts#L1-L8)
- [prisma.ts:1-21](file://backend/src/lib/prisma.ts#L1-L21)

**Section sources**
- [barang.ts:1-31](file://backend/src/routes/barang.ts#L1-L31)
- [crud.controller.ts:1-8](file://backend/src/controller/barang/crud.controller.ts#L1-L8)
- [barang.ts:1-48](file://backend/src/model/barang/barang.ts#L1-L48)
- [barang.crud.ts:1-8](file://backend/src/model/barang/barang.crud.ts#L1-L8)
- [prisma.ts:1-21](file://backend/src/lib/prisma.ts#L1-L21)

## Performance Considerations
- **Transaction batching**: Critical write paths use `$transaction` to reduce round trips and maintain consistency.
- **Selective includes**: Queries use `include` and `select` to avoid fetching unnecessary relations.
- **Pagination**: List endpoints compute total counts separately and return metadata for UI paging.
- **Cache invalidation**: Mutations invalidate caches to prevent stale reads.
- **Connection pooling**: Prisma is configured with a connection limit suitable for the deployment environment.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their handling strategies:

| Symptom | Likely Cause | Handling Strategy |
|---|---|---|
| 401 Unauthorized | Missing or invalid token | Middleware returns `401` with message about missing or expired token. |
| 403 Forbidden | Missing permission | Route-level `requirePermission` denies access when required permission is absent. |
| 400 Bad Request | Invalid input fields | Controllers validate types, ranges, and dates before calling models. |
| 404 Not Found | Resource not found | Models throw descriptive errors; controllers map them to `404`. |
| 409 Conflict | Duplicate unique constraint | Controllers detect duplicate-related messages and return `409`. |
| 500 Internal Server Error | Unexpected failure | Fallback error mapping returns `500` when no specific status matches. |

Error propagation typically follows this path:

1. Model throws a typed or descriptive error.
2. Controller catches the error and extracts a message.
3. Helper utilities map messages to HTTP status codes.
4. Controller returns a JSON response with a human-readable message.

```mermaid
flowchart TD
ModelError["Model Throws Error"] --> Catch["Controller Try/Catch"]
Catch --> Message["Extract Message"]
Message --> Status["Map Status Code"]
Status --> Response["JSON Error Response"]
```

**Diagram sources**
- [crud.controller.ts:68-77](file://backend/src/controller/barang/crud.controller.ts#L68-L77)
- [crud.controller.ts:155-165](file://backend/src/controller/barang/crud.controller.ts#L155-L165)
- [crud.controller.ts:188-193](file://backend/src/controller/barang/crud.controller.ts#L188-L193)

**Section sources**
- [auth.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [auth.ts:80-123](file://backend/src/middleware/auth.ts#L80-L123)
- [crud.controller.ts:68-77](file://backend/src/controller/barang/crud.controller.ts#L68-L77)
- [crud.controller.ts:155-165](file://backend/src/controller/barang/crud.controller.ts#L155-L165)
- [crud.controller.ts:188-193](file://backend/src/controller/barang/crud.controller.ts#L188-L193)

## Conclusion
RSV Helmet’s layered architecture cleanly separates routing, HTTP handling, business logic, and data access. The barang domain illustrates how a request moves from Express routes through authenticated controllers into transactional model operations backed by Prisma. This separation improves testability, maintainability, and clarity of responsibility. Error handling propagates consistently from models to controllers, and response formatting remains predictable across endpoints. As the system grows, keeping these boundaries intact will help teams extend functionality without introducing coupling or ambiguity.

[No sources needed since this section summarizes without analyzing specific files]