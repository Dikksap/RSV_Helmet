# Prisma ORM Integration Pattern

<cite>
**Referenced Files in This Document**
- [prisma.ts](file://backend/src/lib/prisma.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [barang.crud.ts](file://backend/src/model/barang/barang.crud.ts)
- [mutasiGudang.ts](file://backend/src/model/mutasiGudang/mutasiGudang.ts)
- [stokItem.ts](file://backend/src/controller/stokItem/stokItem.ts)
- [20261123030207_add_barang_rekap_index/migration.sql](file://backend/prisma/migrations/20261123030207_add_barang_rekap_index/migration.sql)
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
This document explains how RSV Helmet integrates Prisma as its ORM. It focuses on the shared Prisma client initialization, type-safe queries using generated types, transaction patterns for multi-table operations, relationship and aggregation queries, pagination, migration management, connection pooling, query optimization, error handling, and guidelines to avoid N+1 problems. The goal is to make the integration understandable for both developers and reviewers while providing concrete references to the codebase.

## Project Structure
RSV Helmet uses a backend-first structure with:
- A shared Prisma client module that initializes the adapter and exports a singleton instance.
- Domain model modules under `src/model` that encapsulate business logic and database interactions.
- Controllers under `src/controller` that handle HTTP requests and delegate to models.
- Prisma schema and migrations under `prisma`.

```mermaid
graph TB
subgraph "Backend"
Lib["Shared Library<br/>prisma.ts"]
Models["Domain Models<br/>src/model/*"]
Controllers["HTTP Controllers<br/>src/controller/*"]
Schema["Prisma Schema<br/>prisma/schema.prisma"]
Migrations["Migrations<br/>prisma/migrations/*"]
end
Controllers --> Models
Models --> Lib
Lib --> Schema
Schema --> Migrations
```

**Diagram sources**
- [prisma.ts:1-22](file://backend/src/lib/prisma.ts#L1-L22)
- [schema.prisma:1-119](file://backend/prisma/schema.prisma#L1-L119)

**Section sources**
- [prisma.ts:1-22](file://backend/src/lib/prisma.ts#L1-L22)
- [schema.prisma:1-119](file://backend/prisma/schema.prisma#L1-L119)

## Core Components
- Shared Prisma client: Initializes the MariaDB adapter, configures connection limits, and exports a single PrismaClient instance plus a typed transaction client alias.
- Domain models: Encapsulate complex operations such as creating items with auto-generated codes, updating batch totals, recording warehouse movements, and paginated listing.
- Controllers: Validate inputs, orchestrate transactions, and map domain errors to HTTP responses.

Key responsibilities:
- Connection lifecycle and pooling via the driver adapter.
- Type-safe queries through generated Prisma types.
- Transactional consistency across multiple tables.
- Pagination, filtering, and aggregation where needed.

**Section sources**
- [prisma.ts:1-22](file://backend/src/lib/prisma.ts#L1-L22)
- [barang.crud.ts:1-409](file://backend/src/model/barang/barang.crud.ts#L1-L409)
- [mutasiGudang.ts:1-205](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L205)
- [stokItem.ts:1-459](file://backend/src/controller/stokItem/stokItem.ts#L1-L459)

## Architecture Overview
The application follows a layered architecture:
- Controllers receive HTTP requests, validate parameters, and call model functions.
- Model functions perform business validation and use Prisma for data access.
- The shared Prisma client provides a single connection pool and typed API.
- Prisma schema defines entities, relations, indexes, and generators.

```mermaid
sequenceDiagram
participant Client as "HTTP Client"
participant Controller as "Controller"
participant Model as "Model Layer"
participant Prisma as "Prisma Client"
participant DB as "MariaDB"
Client->>Controller : "POST /items/ : id/stok (manual stock-in)"
Controller->>Controller : "Validate input & date"
Controller->>Model : "lockItem + postInventoryMovementInTransaction"
Model->>Prisma : "$transaction(async tx => {...})"
Prisma->>DB : "BEGIN, UPDATE StockBalance, INSERT Movement"
DB-->>Prisma : "OK"
Prisma-->>Model : "Commit or Rollback"
Model-->>Controller : "Result { movement, saldo }"
Controller-->>Client : "201 JSON"
```

**Diagram sources**
- [stokItem.ts:102-153](file://backend/src/controller/stokItem/stokItem.ts#L102-L153)
- [stokItem.ts:129-145](file://backend/src/controller/stokItem/stokItem.ts#L129-L145)

## Detailed Component Analysis

### Prisma Client Initialization and Configuration
- Uses an explicit MariaDB adapter with host, port, user, password, database, and connectionLimit.
- Exports a singleton PrismaClient instance and a transaction client type alias that excludes lifecycle methods from the transaction callback parameter.

```mermaid
flowchart TD
Start(["Process start"]) --> LoadEnv["Load environment variables"]
LoadEnv --> CreateAdapter["Create MariaDB adapter<br/>with connectionLimit"]
CreateAdapter --> NewClient["new PrismaClient({ adapter })"]
NewClient --> Export["Export prisma + PrismaTransactionClient"]
Export --> End(["Ready for use"])
```

**Diagram sources**
- [prisma.ts:1-22](file://backend/src/lib/prisma.ts#L1-L22)

**Section sources**
- [prisma.ts:1-22](file://backend/src/lib/prisma.ts#L1-L22)

### Type-Safe Database Queries Using Generated Types
- All queries are strongly typed by the generated Prisma client.
- Filters, includes, selects, orderings, and pagination options are validated at compile time.
- Example usage patterns include relation filters, count aggregations, and selective field projection.

Guidelines:
- Prefer `select` over `include` when you need only specific fields to reduce payload size.
- Use relation filters (`some`, `every`, `none`, `is`) to express complex conditions without manual joins.
- Use `_count` for lightweight relation counts.

**Section sources**
- [schema.prisma:1-119](file://backend/prisma/schema.prisma#L1-L119)
- [mutasiGudang.ts:156-186](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L156-L186)

### Transaction Handling Patterns
RSV Helmet consistently uses interactive transactions for multi-table writes:
- Creating items may update related history and batch counters atomically.
- Warehouse mutations update item location and append history rows within one transaction.
- Inventory operations lock items and record ledger entries inside transactions.

```mermaid
flowchart TD
Enter(["Enter transaction"]) --> ReadState["Read current state (e.g., barang, gudang)"]
ReadState --> Validate["Validate business rules"]
Validate --> WriteOps{"Writes required?"}
WriteOps --> |Yes| UpdateTables["Update multiple tables"]
WriteOps --> |No| ReturnData["Return read-only result"]
UpdateTables --> Commit["Commit transaction"]
ReturnData --> Exit(["Exit"])
Commit --> Exit
```

**Diagram sources**
- [barang.crud.ts:87-115](file://backend/src/model/barang/barang.crud.ts#L87-L115)
- [mutasiGudang.ts:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)
- [stokItem.ts:129-145](file://backend/src/controller/stokItem/stokItem.ts#L129-L145)

Examples:
- Multi-table create with history and batch counter updates.
- Atomic warehouse move with validation and history logging.
- Parallel count and list queries inside a transaction array.

**Section sources**
- [barang.crud.ts:87-115](file://backend/src/model/barang/barang.crud.ts#L87-L115)
- [barang.crud.ts:127-249](file://backend/src/model/barang/barang.crud.ts#L127-L249)
- [mutasiGudang.ts:34-76](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L34-L76)
- [mutasiGudang.ts:90-144](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L90-L144)
- [stokItem.ts:129-145](file://backend/src/controller/stokItem/stokItem.ts#L129-L145)

### Relationship Queries, Filtering, Pagination, and Aggregation
- Relationship queries: Use `include` or `select` with relations to fetch related data efficiently.
- Filtering: Combine scalar filters and relation filters; use date ranges and string contains.
- Pagination: Use `skip` and `take` with stable ordering.
- Aggregation: Use `count` for totals and `_count` for relation counts.

Patterns in the codebase:
- Paginated listing with total count returned in parallel via transaction arrays.
- Date range filters applied to timestamp fields.
- Relation-based filtering using OR conditions across foreign keys.

**Section sources**
- [mutasiGudang.ts:156-186](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L156-L186)
- [stokItem.ts:362-459](file://backend/src/controller/stokItem/stokItem.ts#L362-L459)

### Database Migrations Management and Application
- Migrations live under `prisma/migrations` and contain SQL statements for schema evolution.
- Indexes are added explicitly to support common query patterns.
- The generator outputs the Prisma client into `generated/prisma`.

Example:
- Adding composite indexes to optimize frequent filter combinations.

**Section sources**
- [schema.prisma:1-7](file://backend/prisma/schema.prisma#L1-L7)
- [20261123030207_add_barang_rekap_index/migration.sql:1-6](file://backend/prisma/migrations/20261123030207_add_barang_rekap_index/migration.sql#L1-L6)

### Connection Pooling, Query Optimization, and Performance Considerations
- Connection pooling: The adapter is configured with a fixed `connectionLimit` to cap concurrent connections.
- Query optimization:
  - Use targeted `select` projections to minimize payload.
  - Leverage existing indexes defined in the schema and migrations.
  - Avoid unnecessary nested includes; prefer separate queries when relationships are large.
- Transaction efficiency:
  - Keep transactions short and focused on database operations.
  - Use transaction arrays for independent reads/writes executed concurrently.

Best practices observed:
- Batched updates and bulk inserts within transactions.
- Locking strategies before mutating inventory balances.
- Caching invalidation after write operations.

**Section sources**
- [prisma.ts:10-17](file://backend/src/lib/prisma.ts#L10-L17)
- [mutasiGudang.ts:118-132](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L118-L132)
- [stokItem.ts:129-145](file://backend/src/controller/stokItem/stokItem.ts#L129-L145)

### Error Handling Strategies and Transformation to Application Errors
- Domain-specific errors:
  - `MutasiError` carries HTTP status codes for warehouse mutation failures.
  - `StokKurangError` indicates insufficient stock conditions.
  - `InventoryError` centralizes inventory-related error codes and messages.
- Controller-level mapping:
  - Controllers catch domain errors and return appropriate HTTP statuses and payloads.
  - Unknown exceptions are mapped to generic server errors.

```mermaid
flowchart TD
TryBlock["Try block in controller"] --> CallModel["Call model function"]
CallModel --> DomainErr{"Domain error thrown?"}
DomainErr --> |Yes| MapStatus["Map error.code to HTTP status"]
DomainErr --> |No| Success["Return success response"]
MapStatus --> Respond["Respond with JSON { code, message }"]
Success --> Respond
```

**Diagram sources**
- [mutasiGudang.ts:5-12](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L5-L12)
- [stokItem.ts:147-152](file://backend/src/controller/stokItem/stokItem.ts#L147-L152)
- [stokItem.ts:311-323](file://backend/src/controller/stokItem/stokItem.ts#L311-L323)

**Section sources**
- [mutasiGudang.ts:5-12](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L5-L12)
- [stokItem.ts:147-152](file://backend/src/controller/stokItem/stokItem.ts#L147-L152)
- [stokItem.ts:311-323](file://backend/src/controller/stokItem/stokItem.ts#L311-L323)

### Guidelines for Writing Efficient Queries and Avoiding N+1 Problems
- Prefer `include` or `select` with relations judiciously; avoid deep nesting unless necessary.
- For lists of parent records with child counts, use `_count` instead of fetching full relations.
- When reading many children, consider batching IDs and querying once per batch rather than per parent.
- Use relation filters (`some`, `every`, `none`) to push filtering to the database.
- Cache frequently accessed master data and invalidate caches after writes.

Observed patterns:
- Selective inclusion of related fields in history and movement listings.
- Bulk operations using `updateMany` and `createMany` to reduce round trips.

**Section sources**
- [mutasiGudang.ts:22-27](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L22-L27)
- [mutasiGudang.ts:118-132](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L118-L132)

## Dependency Analysis
The following diagram shows key runtime dependencies between controllers, models, and the shared Prisma client.

```mermaid
graph LR
StokController["stokItem.ts"] --> InvModel["inventory/inventory.ts"]
BarangModel["barang.crud.ts"] --> PrismaLib["lib/prisma.ts"]
MutasiModel["mutasiGudang.ts"] --> PrismaLib
StokController --> PrismaLib
PrismaLib --> Schema["schema.prisma"]
```

**Diagram sources**
- [stokItem.ts:1-16](file://backend/src/controller/stokItem/stokItem.ts#L1-L16)
- [barang.crud.ts:1-9](file://backend/src/model/barang/barang.crud.ts#L1-L9)
- [mutasiGudang.ts:1-3](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L3)
- [prisma.ts:1-22](file://backend/src/lib/prisma.ts#L1-L22)
- [schema.prisma:1-119](file://backend/prisma/schema.prisma#L1-L119)

**Section sources**
- [stokItem.ts:1-16](file://backend/src/controller/stokItem/stokItem.ts#L1-L16)
- [barang.crud.ts:1-9](file://backend/src/model/barang/barang.crud.ts#L1-L9)
- [mutasiGudang.ts:1-3](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L1-L3)
- [prisma.ts:1-22](file://backend/src/lib/prisma.ts#L1-L22)

## Performance Considerations
- Connection pooling: Tune `connectionLimit` based on workload and database capacity. Monitor active connections and adjust accordingly.
- Query shape:
  - Use `select` to limit transferred columns.
  - Avoid eager-loading heavy relations unless required.
  - Use indexes defined in schema and migrations to speed up filters and sorts.
- Transactions:
  - Keep them minimal and focused.
  - Use transaction arrays for independent operations to improve throughput.
- Caching:
  - Invalidate caches after writes to maintain consistency.
- Raw queries:
  - Use raw queries sparingly for locking or specialized operations; ensure proper parameterization.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Unique constraint violations: Check unique indexes and business rules before writes.
- Insufficient stock: Ensure pre-checks and locking occur before deductions.
- Location not found: Validate default locations and existence of warehouses before operations.
- Transaction timeouts: Shorten transaction duration and avoid long-running computations inside transactions.

Actionable steps:
- Inspect domain error codes and HTTP status mappings in controllers.
- Review transaction boundaries and ensure all dependent writes are included.
- Verify indexes exist for filtered columns used in production queries.

**Section sources**
- [stokItem.ts:147-152](file://backend/src/controller/stokItem/stokItem.ts#L147-L152)
- [stokItem.ts:311-323](file://backend/src/controller/stokItem/stokItem.ts#L311-L323)
- [mutasiGudang.ts:5-12](file://backend/src/model/mutasiGudang/mutasiGudang.ts#L5-L12)

## Conclusion
RSV Helmet’s Prisma integration emphasizes a shared, pooled client, strong typing, and robust transactional patterns. Domain models encapsulate complex multi-table operations, while controllers translate domain errors into clear HTTP responses. By leveraging generated types, targeted projections, indexes, and careful transaction design, the system achieves correctness and performance. Following the guidelines here will help maintain consistency, avoid N+1 pitfalls, and keep database interactions efficient and reliable.

[No sources needed since this section summarizes without analyzing specific files]