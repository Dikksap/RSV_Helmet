# Core Entities

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [role.ts](file://backend/src/model/role/role.ts)
- [user.ts](file://backend/src/model/user/user.ts)
- [role.controller.ts](file://backend/src/controller/role/role.ts)
- [user.controller.ts](file://backend/src/controller/user/user.ts)
- [auth.middleware.ts](file://backend/src/middleware/auth.ts)
- [seed.ts](file://backend/prisma/seed.ts)
- [migration.sql](file://backend/prisma/migrations/20261012000000_add_rbac_role_permission/migration.sql)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Entities](#core-entities)
4. [RBAC Architecture Overview](#rbac-architecture-overview)
5. [Detailed Entity Analysis](#detailed-entity-analysis)
6. [Authorization Flows and Patterns](#authorization-flows-and-patterns)
7. [Dependency Analysis](#dependency-analysis)
8. [Performance Considerations](#performance-considerations)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Conclusion](#conclusion)

## Introduction
This document explains the core data model for identity and access control, focusing on User, Role, Permission, RolePermission, and RoleBarangStatusPermission. It documents how role-based access control is implemented, including permission matrices, status visibility controls, user authentication fields, avatar management, division assignments, activity tracking, and authorization patterns used across the system.

## Project Structure
The RBAC-related entities are defined in the Prisma schema and consumed by backend models and controllers:
- Data model definitions live in the Prisma schema.
- Runtime behavior for roles and permissions lives in the role model and controller.
- User lifecycle and profile operations live in the user model and controller.
- Middleware enforces authentication and authorization using role and permission checks.
- Seed scripts initialize master roles, permissions, and default grants.

```mermaid
graph TB
subgraph "Data Layer"
Schema["Prisma Schema<br/>User, Role, Permission,<br/>RolePermission, RoleBarangStatusPermission"]
end
subgraph "Service Layer"
UserModel["User Model<br/>create/update/find/avatar/divisi"]
RoleModel["Role Model<br/>getRoleAccess,<br/>setRolePermissions,<br/>setRoleBarangStatus"]
end
subgraph "API Layer"
UserController["User Controller<br/>CRUD + role normalization"]
RoleController["Role Controller<br/>list/create/permissions/status"]
end
subgraph "Security Layer"
AuthMiddleware["Auth Middleware<br/>authenticate, authorize,<br/>requireRole, adminOnly"]
end
subgraph "Initialization"
Seed["Seed Script<br/>roles, permissions,<br/>grants, statusView"]
end
Schema --> UserModel
Schema --> RoleModel
UserModel --> UserController
RoleModel --> RoleController
RoleModel --> AuthMiddleware
Seed --> Schema
```

**Diagram sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [user.controller.ts:1-208](file://backend/src/controller/user/user.ts#L1-L208)
- [role.controller.ts:1-139](file://backend/src/controller/role/role.ts#L1-L139)
- [auth.middleware.ts:1-120](file://backend/src/middleware/auth.ts#L1-L120)
- [seed.ts:67-181](file://backend/prisma/seed.ts#L67-L181)

**Section sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [user.controller.ts:1-208](file://backend/src/controller/user/user.ts#L1-L208)
- [role.controller.ts:1-139](file://backend/src/controller/role/role.ts#L1-L139)
- [auth.middleware.ts:1-120](file://backend/src/middleware/auth.ts#L1-L120)
- [seed.ts:67-181](file://backend/prisma/seed.ts#L67-L181)

## Core Entities
This section summarizes the primary RBAC entities and their responsibilities.

- User
  - Represents an authenticated account with a role reference, optional division assignment, avatar path, and timestamps.
  - Used as actor for many audit and workflow records.

- Role
  - Master role definition identified by a normalized kode (lowercase).
  - Holds display name and links to permissions and status visibility grants.

- Permission
  - Master action-level permission with a grouping field for categorization.

- RolePermission
  - Junction table granting one or more permissions to a role.

- RoleBarangStatusPermission
  - Fine-grained visibility matrix controlling which product statuses a role can view.

**Section sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)

## RBAC Architecture Overview
The system implements RBAC through:
- A normalized role identifier stored in lowercase.
- A permission catalog grouped by domain.
- A grant matrix linking roles to permissions.
- A status visibility matrix controlling per-status access.
- An admin bypass that grants all permissions and ignores the status matrix.

```mermaid
classDiagram
class User {
+id
+name
+email
+password
+avatarPath
+role
+isActive
+divisiId
+createdAt
+updatedAt
}
class Role {
+id
+kode
+nama
+createdAt
+updatedAt
}
class Permission {
+id
+kode
+nama
+kelompok
+createdAt
+updatedAt
}
class RolePermission {
+roleId
+permissionId
+createdAt
}
class RoleBarangStatusPermission {
+roleId
+statusKode
+canView
+createdAt
+updatedAt
}
User --> Role : "role -> Role.kode"
Role --> RolePermission : "has many"
Permission --> RolePermission : "has many"
Role --> RoleBarangStatusPermission : "visibility matrix"
```

**Diagram sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)

**Section sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [role.ts:1-50](file://backend/src/model/role/role.ts#L1-L50)

## Detailed Entity Analysis

### User Model
Responsibilities:
- Authentication data: email and hashed password.
- Profile and identity: name, isActive, avatarPath.
- Role linkage: role references Role.kode.
- Division assignment: divisiId links to organizational scope.
- Activity tracking: referenced by many audit and workflow tables.

Key behaviors:
- Password hashing before persistence.
- Optional avatar path update.
- Division validation when creating or updating users.
- Public field selection excludes sensitive data.

```mermaid
flowchart TD
Start(["Create/Update User"]) --> ValidateInput["Validate input fields"]
ValidateInput --> NormalizeRole["Normalize role to lowercase<br/>and validate against Role.kode"]
NormalizeRole --> HashPassword{"Password provided?"}
HashPassword --> |Yes| Hash["Hash password"]
HashPassword --> |No| SkipHash["Skip password update"]
Hash --> Persist["Persist user record"]
SkipHash --> Persist
Persist --> ReturnResult["Return public user fields"]
```

**Diagram sources**
- [user.ts:84-116](file://backend/src/model/user/user.ts#L84-L116)
- [user.controller.ts:73-111](file://backend/src/controller/user/user.ts#L73-L111)
- [user.controller.ts:135-176](file://backend/src/controller/user/user.ts#L135-L176)

**Section sources**
- [schema.prisma:121-164](file://backend/prisma/schema.prisma#L121-L164)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [user.controller.ts:1-208](file://backend/src/controller/user/user.ts#L1-L208)

### Role Model
Responsibilities:
- Define roles with normalized kode and human-readable nama.
- Provide role listing and detail retrieval with permissions and status visibility.
- Support bulk permission assignment and status visibility matrix updates.

Key behaviors:
- Admin role bypass: getRoleAccess returns all permissions and null statusView for admin.
- Permission assignment replaces existing grants atomically.
- Status visibility assignment validates against known StatusBarang codes.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Role Controller"
participant Service as "Role Model"
participant DB as "Database"
Client->>Controller : GET /api/roles/ : id
Controller->>Service : getRoleById(id)
Service->>DB : Query Role + Permissions + StatusVisibility
DB-->>Service : Role data
Service-->>Controller : Role payload
Controller-->>Client : JSON response
Client->>Controller : PUT /api/roles/ : id/permissions
Controller->>Service : setRolePermissions(roleId, kodes)
Service->>DB : Delete old grants, insert new grants
DB-->>Service : Saved permission codes
Service-->>Controller : Saved list
Controller-->>Client : JSON response
```

**Diagram sources**
- [role.controller.ts:46-103](file://backend/src/controller/role/role.ts#L46-L103)
- [role.ts:66-116](file://backend/src/model/role/role.ts#L66-L116)

**Section sources**
- [schema.prisma:172-182](file://backend/prisma/schema.prisma#L172-L182)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [role.controller.ts:1-139](file://backend/src/controller/role/role.ts#L1-L139)

### Permission Model
Responsibilities:
- Catalog of granular actions with grouping (kelompok) for organization.
- Used by seed to define domain-scoped permissions such as inventory, quality, repair, and item management.

Key behaviors:
- Permissions are upserted during seeding to ensure consistent naming and grouping.
- Controllers validate requested permission codes against the catalog.

**Section sources**
- [schema.prisma:184-193](file://backend/prisma/schema.prisma#L184-L193)
- [seed.ts:125-154](file://backend/prisma/seed.ts#L125-L154)
- [role.controller.ts:78-103](file://backend/src/controller/role/role.ts#L78-L103)

### RolePermission Junction Table
Responsibilities:
- Many-to-many relationship between Role and Permission.
- Cascade deletion ensures referential integrity when roles or permissions are removed.

Key behaviors:
- Bulk assignment via transactional delete-then-insert pattern.
- Seed populates grants based on predefined role-permission mappings.

**Section sources**
- [schema.prisma:195-207](file://backend/prisma/schema.prisma#L195-L207)
- [role.ts:101-116](file://backend/src/model/role/role.ts#L101-L116)
- [seed.ts:160-169](file://backend/prisma/seed.ts#L160-L169)

### RoleBarangStatusPermission Model
Responsibilities:
- Controls per-role visibility of product statuses.
- Default deny: missing rows mean canView=false.
- Admin bypass: admin role ignores this matrix and sees all statuses.

Key behaviors:
- Bulk update validates against known StatusBarang codes.
- Seed sets default visibility per role (e.g., warehouse limited to specific statuses).

```mermaid
flowchart TD
Start(["Set Role Status Visibility"]) --> ValidateBody["Validate statusView object"]
ValidateBody --> FetchKnown["Fetch known StatusBarang codes"]
FetchKnown --> FilterEntries["Filter entries to known codes"]
FilterEntries --> Transaction["Transaction:<br/>delete old grants<br/>insert new grants"]
Transaction --> ReturnSaved["Return saved statusView entries"]
```

**Diagram sources**
- [role.controller.ts:105-139](file://backend/src/controller/role/role.ts#L105-L139)
- [role.ts:118-143](file://backend/src/model/role/role.ts#L118-L143)

**Section sources**
- [schema.prisma:209-223](file://backend/prisma/schema.prisma#L209-L223)
- [role.ts:118-143](file://backend/src/model/role/role.ts#L118-L143)
- [seed.ts:115-123](file://backend/prisma/seed.ts#L115-L123)

## Authorization Flows and Patterns

### Role-Based Access Control Flow
The middleware loads role access per request, enabling immediate effect of permission changes without caching at the request boundary.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Routes as "Express Routes"
participant Auth as "Auth Middleware"
participant RoleSvc as "Role Model"
participant DB as "Database"
Client->>Routes : Request protected endpoint
Routes->>Auth : authenticate()
Auth->>Auth : verify token and attach req.user
Routes->>Auth : authorize()
Auth->>RoleSvc : getRoleAccess(req.user.id)
RoleSvc->>DB : Load user.roleRef.permissions + statusView
DB-->>RoleSvc : RoleAccess
Auth-->>Routes : Allow or Deny
Routes-->>Client : Response
```

**Diagram sources**
- [auth.middleware.ts:1-120](file://backend/src/middleware/auth.ts#L1-L120)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

**Section sources**
- [auth.middleware.ts:1-120](file://backend/src/middleware/auth.ts#L1-L120)
- [role.ts:1-50](file://backend/src/model/role/role.ts#L1-L50)

### Permission Checking Pattern
- requireRole checks if the current user’s role is in the allowed list.
- adminOnly is a convenience wrapper around requireRole("admin").
- authorize integrates permission checks derived from RoleAccess.

Usage examples:
- Restrict endpoints to specific roles like admin, gudang, produksi.
- Combine authorize with requireRole for layered security.

**Section sources**
- [auth.middleware.ts:44-120](file://backend/src/middleware/auth.ts#L44-L120)

### Role Assignment Scenarios
- Creating a user assigns a valid role code; invalid codes are rejected after normalization.
- Updating a user can change role, isActive, and divisiId with validation.
- Seed initializes example users with predefined roles.

**Section sources**
- [user.controller.ts:73-111](file://backend/src/controller/user/user.ts#L73-L111)
- [user.controller.ts:135-176](file://backend/src/controller/user/user.ts#L135-L176)
- [seed.ts:24-48](file://backend/prisma/seed.ts#L24-L48)

### Status Visibility Scenarios
- Warehouse role restricted to finish good and return statuses.
- Production, QC, and user roles granted full visibility by seed.
- Admin role bypasses the matrix entirely.

**Section sources**
- [seed.ts:115-123](file://backend/prisma/seed.ts#L115-L123)
- [role.ts:39-49](file://backend/src/model/role/role.ts#L39-L49)

## Dependency Analysis
The RBAC subsystem depends on:
- Prisma schema for entity definitions and relations.
- Role model for runtime access resolution and mutation.
- User model for profile and role assignment.
- Middleware for enforcing authentication and authorization.
- Seed script for initializing master data and grants.

```mermaid
graph LR
Schema["schema.prisma"] --> RoleModel["role.ts"]
Schema --> UserModel["user.ts"]
RoleModel --> AuthMiddleware["auth.middleware.ts"]
UserModel --> UserController["user.controller.ts"]
RoleModel --> RoleController["role.controller.ts"]
Seed["seed.ts"] --> Schema
```

**Diagram sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [auth.middleware.ts:1-120](file://backend/src/middleware/auth.ts#L1-L120)
- [user.controller.ts:1-208](file://backend/src/controller/user/user.ts#L1-L208)
- [role.controller.ts:1-139](file://backend/src/controller/role/role.ts#L1-L139)
- [seed.ts:67-181](file://backend/prisma/seed.ts#L67-L181)

**Section sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [auth.middleware.ts:1-120](file://backend/src/middleware/auth.ts#L1-L120)
- [user.controller.ts:1-208](file://backend/src/controller/user/user.ts#L1-L208)
- [role.controller.ts:1-139](file://backend/src/controller/role/role.ts#L1-L139)
- [seed.ts:67-181](file://backend/prisma/seed.ts#L67-L181)

## Performance Considerations
- Role access is loaded per request to reflect immediate permission changes.
- For high-throughput scenarios, consider Redis caching of RoleAccess with invalidation on grant updates.
- Use selective field projection to reduce payload size for user listings.
- Batch permission and status visibility updates via transactions to minimize round trips.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Invalid role code during user creation/update:
  - Ensure the role exists in Role.kode and matches the normalized lowercase format.
- Duplicate email error:
  - The database enforces unique email; handle conflict responses appropriately.
- Unknown permission codes:
  - Validate requested permission codes against the Permission catalog before assignment.
- Unknown status codes in status visibility matrix:
  - Only known StatusBarang codes are accepted; unknown codes are filtered out.
- Admin role restrictions:
  - Admin cannot have its status visibility matrix modified; it always sees all statuses.

**Section sources**
- [user.controller.ts:113-131](file://backend/src/controller/user/user.ts#L113-L131)
- [user.controller.ts:135-189](file://backend/src/controller/user/user.ts#L135-L189)
- [role.controller.ts:78-103](file://backend/src/controller/role/role.ts#L78-L103)
- [role.controller.ts:105-139](file://backend/src/controller/role/role.ts#L105-L139)

## Conclusion
The RBAC implementation centers on normalized roles, categorized permissions, explicit grant matrices, and fine-grained status visibility controls. The User model supports authentication, avatar management, division scoping, and extensive activity tracking. The Role model provides robust APIs for managing permissions and status visibility, while the middleware enforces secure access patterns. Seed data establishes baseline roles, permissions, and visibility rules, ensuring consistent behavior across environments.

[No sources needed since this section summarizes without analyzing specific files]