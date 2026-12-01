# Authentication & Authorization

<cite>
**Referenced Files in This Document**
- [auth.ts](file://backend/src/middleware/auth.ts)
- [jwt.ts](file://backend/src/lib/jwt.ts)
- [firebase.ts](file://backend/src/lib/firebase.ts)
- [tokenBlacklist.ts](file://backend/src/lib/tokenBlacklist.ts)
- [role.ts](file://backend/src/model/role/role.ts)
- [user.ts](file://backend/src/model/user/user.ts)
- [auth.controller.ts](file://backend/src/controller/auth/auth.ts)
- [auth.routes.ts](file://backend/src/routes/auth.ts)
- [barang.routes.ts](file://backend/src/routes/barang.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [RBAC migration](file://backend/prisma/migrations/20261012000000_add_rbac_role_permission/migration.sql)
- [seed-permissions](file://backend/prisma/seed.ts)
- [API documentation](file://backend/dokumentasi-api.md)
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
This document explains the authentication and authorization system implemented in the backend. It covers:
- JWT-based authentication for email/password and Google OAuth via Firebase Admin SDK.
- Role-based access control with permission matrices and resource-level authorization.
- Middleware architecture for protecting routes and enforcing policies.
- Token lifecycle, including refresh behavior, token blacklisting, and session handling.
- Security best practices, password policies, account management, and external identity provider integration.

The system is designed so that roles, permissions, and visibility scopes are always read from the database at request time rather than trusted from tokens. This ensures immediate effect when roles or permissions change and prevents privilege escalation through tampered tokens.

## Project Structure
Authentication and authorization logic is primarily located under `backend/src`:
- Controllers handle HTTP endpoints and business validation.
- Middleware validates tokens and enforces role/permission policies.
- Libraries provide JWT signing/verification, Firebase ID token verification, and Redis-backed token blacklisting.
- Models encapsulate Prisma queries for users, roles, and permissions.
- Routes wire controllers to middleware.
- Prisma schema defines the RBAC data model.

```mermaid
graph TB
Client["Client App"] --> Router["Express Router<br/>src/routes/auth.ts"]
Router --> Controller["Auth Controller<br/>src/controller/auth/auth.ts"]
Controller --> JWT["JWT Library<br/>src/lib/jwt.ts"]
Controller --> Firebase["Firebase Admin SDK<br/>src/lib/firebase.ts"]
Controller --> UserModel["User Model<br/>src/model/user/user.ts"]
Controller --> Blacklist["Token Blacklist<br/>src/lib/tokenBlacklist.ts"]
Middleware["Auth Middleware<br/>src/middleware/auth.ts"] --> RoleModel["Role Model<br/>src/model/role/role.ts"]
RoleModel --> DB["Database<br/>Prisma Schema"]
Blacklist --> Redis["Redis"]
```

**Diagram sources**
- [auth.routes.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [auth.controller.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)
- [jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [auth.ts:1-124](file://backend/src/middleware/auth.ts#L1-L124)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)

**Section sources**
- [auth.routes.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [auth.controller.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)
- [auth.ts:1-124](file://backend/src/middleware/auth.ts#L1-L124)
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)

## Core Components
- **JWT library**: Signs and verifies server-side JWTs using environment variables for secret and expiration. The payload includes user identity fields plus role.
- **Firebase integration**: Verifies Google ID tokens using Firebase Admin SDK, checks issuer and audience, and returns a normalized identity object.
- **Token blacklist**: Uses Redis to revoke tokens after logout; checks happen during authentication.
- **Auth middleware**: Validates Bearer tokens, checks revocation, loads fresh role and permissions from the database, and provides role- and permission-based guards.
- **Role model**: Loads role, permissions, and status visibility scope per user; admin gets all permissions and unrestricted status view.
- **User model**: Provides user lookup, avatar path helpers, and password hashing utilities.
- **Auth controller**: Implements login, Google login, profile retrieval/update, avatar upload/delete, and logout.

**Section sources**
- [jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [auth.ts:1-124](file://backend/src/middleware/auth.ts#L1-L124)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [auth.controller.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)

## Architecture Overview
The authentication flow supports two entry points:
- Email/password login issues a JWT signed by the backend.
- Google login verifies the client’s Firebase ID token via Firebase Admin SDK, then issues a backend JWT based on the existing local user record.

Authorization uses a layered approach:
- `authenticate` validates the JWT and rejects revoked tokens.
- `authorize` reloads role and permissions from the database and attaches them to the request.
- `requireRole` restricts access by role.
- `requirePermission` restricts access by fine-grained permission codes.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Router as "Auth Router"
participant Controller as "Auth Controller"
participant Firebase as "Firebase Admin SDK"
participant JWT as "JWT Library"
participant Redis as "Redis"
participant DB as "Database"
Client->>Router : POST /api/auth/google {idToken}
Router->>Controller : googleLogin()
Controller->>Firebase : verifyIdToken(idToken)
Firebase-->>Controller : Identity(uid,email,verified)
Controller->>DB : findUserByEmail(email)
DB-->>Controller : Local user record
Controller->>JWT : signToken(user)
JWT-->>Controller : JWT
Controller-->>Client : {token,user}
Note over Client,DB : Subsequent requests use Bearer JWT
Client->>Router : GET /api/auth/me (Bearer JWT)
Router->>Controller : me()
Controller->>DB : getUserById(id)
DB-->>Controller : User + divisi
Controller-->>Client : {user,permissions,statusView,exp}
```

**Diagram sources**
- [auth.controller.ts:82-138](file://backend/src/controller/auth/auth.ts#L82-L138)
- [firebase.ts:154-191](file://backend/src/lib/firebase.ts#L154-L191)
- [jwt.ts:14-21](file://backend/src/lib/jwt.ts#L14-L21)
- [user.ts:28-33](file://backend/src/model/user/user.ts#L28-L33)
- [auth.routes.ts:17-24](file://backend/src/routes/auth.ts#L17-L24)

## Detailed Component Analysis

### JWT-Based Authentication Flow
- Login endpoint validates credentials, checks account activation, and signs a JWT containing user identity and role.
- Google login endpoint verifies the Firebase ID token, ensures it comes from Google and has a verified email, finds the matching local user, and issues a backend JWT.
- The `/me` endpoint reads the current user from the database and returns profile data along with permissions and status view scope loaded by `authorize`.

```mermaid
flowchart TD
Start(["Request"]) --> CheckHeader["Check Authorization header"]
CheckHeader --> HasBearer{"Has 'Bearer'?"}
HasBearer --> |No| Unauthorized["401 Token tidak ditemukan"]
HasBearer --> |Yes| VerifyJWT["verifyToken()"]
VerifyJWT --> Valid{"Valid?"}
Valid --> |No| Expired["401 Token tidak valid atau kedaluwarsa"]
Valid --> |Yes| CheckRevoked["isTokenRevoked()"]
CheckRevoked --> Revoked{"Revoked?"}
Revoked --> |Yes| LogoutUsed["401 Token sudah logout"]
Revoked --> |No| LoadAccess["Load role + permissions from DB"]
LoadAccess --> Attach["Attach req.user + req.access"]
Attach --> Next["Call next handler"]
```

**Diagram sources**
- [auth.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [auth.ts:80-100](file://backend/src/middleware/auth.ts#L80-L100)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)

**Section sources**
- [auth.controller.ts:48-80](file://backend/src/controller/auth/auth.ts#L48-L80)
- [auth.controller.ts:82-138](file://backend/src/controller/auth/auth.ts#L82-L138)
- [auth.controller.ts:145-172](file://backend/src/controller/auth/auth.ts#L145-L172)
- [auth.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [auth.ts:80-100](file://backend/src/middleware/auth.ts#L80-L100)

### Google OAuth Integration via Firebase Admin SDK
- The service account configuration is loaded from either an inline JSON string or a file path, validated, and cached.
- ID token verification checks error codes, issuer, audience, and UID presence.
- Google login requires the sign-in provider to be Google and the email to be verified.
- If Firebase configuration is invalid, the endpoint returns a service unavailable response; if the token is invalid, it returns unauthorized.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "googleLogin()"
participant Firebase as "verifyFirebaseIdToken()"
participant DB as "findUserByEmail()"
participant JWT as "signToken()"
Client->>Controller : idToken
Controller->>Firebase : verifyIdToken(idToken)
Firebase-->>Controller : Identity
Controller->>DB : findUserByEmail(email)
DB-->>Controller : User
Controller->>JWT : signToken(user)
JWT-->>Controller : JWT
Controller-->>Client : {token,user}
```

**Diagram sources**
- [auth.controller.ts:82-138](file://backend/src/controller/auth/auth.ts#L82-L138)
- [firebase.ts:61-125](file://backend/src/lib/firebase.ts#L61-L125)
- [firebase.ts:154-191](file://backend/src/lib/firebase.ts#L154-L191)
- [jwt.ts:14-21](file://backend/src/lib/jwt.ts#L14-L21)

**Section sources**
- [firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)
- [auth.controller.ts:82-138](file://backend/src/controller/auth/auth.ts#L82-L138)

### Role-Based Access Control and Permission Matrices
The RBAC system is database-driven:
- Roles have unique codes and names.
- Permissions are master entries grouped by domain.
- Role-to-permission grants are stored in a join table.
- Status visibility is controlled per role via a matrix linking roles to status codes and boolean flags.
- Admin role bypasses permission checks and sees all statuses.

```mermaid
erDiagram
USER {
int id PK
string name
string email UK
string password
string role
boolean isActive
int divisiId FK
}
ROLE {
int id PK
string kode UK
string nama
}
PERMISSION {
int id PK
string kode UK
string nama
string kelompok
}
ROLE_PERMISSION {
int roleId FK
int permissionId FK
}
STATUS_BARANG {
int id PK
string kode UK
string nama
}
ROLE_BARANG_STATUS_PERMISSION {
int roleId FK
string statusKode FK
boolean canView
}
USER ||--o{ ROLE : "roleRef"
ROLE ||--o{ ROLE_PERMISSION : "grants"
PERMISSION ||--o{ ROLE_PERMISSION : "granted_to"
ROLE ||--o{ ROLE_BARANG_STATUS_PERMISSION : "status_view"
STATUS_BARANG ||--o{ ROLE_BARANG_STATUS_PERMISSION : "visible_to"
```

**Diagram sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [role.ts:5-11](file://backend/src/model/role/role.ts#L5-L11)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

**Section sources**
- [schema.prisma:166-223](file://backend/prisma/schema.prisma#L166-L223)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [RBAC migration:1-34](file://backend/prisma/migrations/20261012000000_add_rbac_role_permission/migration.sql#L1-L34)
- [seed-permissions:146-179](file://backend/prisma/seed.ts#L146-L179)

### Middleware Architecture for Protecting Routes
- `authenticate`: Extracts Bearer token, verifies signature, checks blacklist, attaches payload.
- `authorize`: Reloads role and permissions from DB, sets `req.user.role`, and attaches `req.access`.
- `requireRole`: Restricts route access to specific roles.
- `requirePermission`: Restricts route access to specific permission codes; admin bypasses this check.

Routes typically apply `authenticate` first, then `authorize`, then feature-specific guards like `requirePermission("BARANG_LIHAT")`.

```mermaid
flowchart TD
Route["Route Handler"] --> RequirePerm["requirePermission(...)"]
RequirePerm --> HasAccess{"Admin or has permission?"}
HasAccess --> |No| Forbidden["403 Akses ditolak"]
HasAccess --> |Yes| Handle["Handle Request"]
subgraph "Middleware Chain"
A["authenticate"] --> B["authorize"] --> C["requireRole / requirePermission"]
end
```

**Diagram sources**
- [auth.ts:44-70](file://backend/src/middleware/auth.ts#L44-L70)
- [auth.ts:107-123](file://backend/src/middleware/auth.ts#L107-L123)
- [barang.routes.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [barang.routes.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)
- [API documentation:121-132](file://backend/dokumentasi-api.md#L121-L132)

### Token Management: Refresh Tokens, Blacklisting, and Sessions
- The backend issues short-lived JWTs configured via environment variables.
- There is no explicit refresh token endpoint in the auth routes; clients should re-authenticate or rely on application-level refresh strategies.
- Logout calls `revokeToken`, which stores a hashed token in Redis with TTL equal to remaining lifetime.
- On subsequent requests, `isTokenRevoked` checks Redis; failures are fail-open to avoid blocking responses.

```mermaid
flowchart TD
Logout["POST /api/auth/logout"] --> Revoke["revokeToken(token, exp)"]
Revoke --> RedisSet["Redis SETEX blacklist:<sha256(token)> TTL"]
NextReq["Next request"] --> Auth["authenticate()"]
Auth --> Check["isTokenRevoked()"]
Check --> Found{"Found in Redis?"}
Found --> |Yes| Reject["401 Token sudah logout"]
Found --> |No| Allow["Proceed"]
```

**Diagram sources**
- [auth.controller.ts:307-314](file://backend/src/controller/auth/auth.ts#L307-L314)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)
- [auth.ts:25-36](file://backend/src/middleware/auth.ts#L25-L36)

**Section sources**
- [jwt.ts:4-6](file://backend/src/lib/jwt.ts#L4-L6)
- [auth.controller.ts:307-314](file://backend/src/controller/auth/auth.ts#L307-L314)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [auth.ts:25-36](file://backend/src/middleware/auth.ts#L25-L36)

### Protected Routes and Permission Examples
- Auth routes protect profile endpoints with `authenticate` and `authorize`.
- Feature routes such as barang use `authenticate`, `authorize`, and `requirePermission` per action.
- Admin-only routes use `adminOnly`.

Examples:
- Profile retrieval: `GET /api/auth/me` protected by `authenticate` and `authorize`.
- Barang listing: guarded by `BARANG_LIHAT`.
- Barang status update: guarded by `BARANG_UBAH_STATUS`.
- Role management: guarded by `ROLE_KELOLA`.

**Section sources**
- [auth.routes.ts:17-24](file://backend/src/routes/auth.ts#L17-L24)
- [barang.routes.ts:32-43](file://backend/src/routes/barang.ts#L32-L43)
- [API documentation:121-132](file://backend/dokumentasi-api.md#L121-L132)
- [API documentation:250-280](file://backend/dokumentasi-api.md#L250-L280)

### Account Management Features
- Users can update their own profile fields: name, email, and password.
- Password changes require the current password and enforce a minimum length.
- Avatar upload normalizes images to WebP, stores optimized files, updates the user’s avatar path, and cleans up old files.
- Avatar retrieval serves private content only to authenticated users.

**Section sources**
- [auth.controller.ts:174-230](file://backend/src/controller/auth/auth.ts#L174-L230)
- [auth.controller.ts:232-305](file://backend/src/controller/auth/auth.ts#L232-L305)
- [user.ts:68-82](file://backend/src/model/user/user.ts#L68-L82)

### External Identity Providers and Single Sign-On
- Google OAuth is integrated via Firebase Admin SDK.
- The backend does not auto-register users; the email must already exist in the local database.
- Only Google sign-in providers are accepted for the Google login endpoint.
- The system can be extended to other providers by adding similar verification steps and mapping identities to local users.

**Section sources**
- [auth.controller.ts:82-138](file://backend/src/controller/auth/auth.ts#L82-L138)
- [firebase.ts:154-191](file://backend/src/lib/firebase.ts#L154-L191)

## Dependency Analysis
Key dependencies:
- Express router wires controllers and middleware.
- Auth controller depends on JWT, Firebase, user model, and token blacklist.
- Middleware depends on JWT verification, token blacklist, user role lookup, and role access loading.
- Role model depends on Prisma and loads role, permissions, and status visibility.
- User model depends on Prisma and bcrypt for password hashing.

```mermaid
graph LR
Routes["routes/*.ts"] --> Controllers["controller/auth/auth.ts"]
Controllers --> LibJWT["lib/jwt.ts"]
Controllers --> LibFirebase["lib/firebase.ts"]
Controllers --> UserModel["model/user/user.ts"]
Controllers --> LibBlacklist["lib/tokenBlacklist.ts"]
Middleware["middleware/auth.ts"] --> LibJWT
Middleware --> LibBlacklist
Middleware --> UserModel
Middleware --> RoleModel["model/role/role.ts"]
RoleModel --> Prisma["Prisma Client"]
```

**Diagram sources**
- [auth.routes.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [auth.controller.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)
- [auth.ts:1-124](file://backend/src/middleware/auth.ts#L1-L124)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)

**Section sources**
- [auth.routes.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [auth.controller.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)
- [auth.ts:1-124](file://backend/src/middleware/auth.ts#L1-L124)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)

## Performance Considerations
- Role and permission loading occurs on every request to ensure immediate policy updates. For high-throughput scenarios, consider caching role access in Redis with invalidation on grant changes.
- Token blacklist operations are lightweight Redis commands with TTL-based cleanup; failures are fail-open to avoid impacting availability.
- Firebase ID token verification is performed server-side and includes strict issuer/audience checks.
- Image uploads normalize to WebP and optimize storage; cleanup of old avatars is best-effort to avoid blocking responses.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing or malformed Authorization header: Ensure requests include `Authorization: Bearer <token>`.
- Invalid or expired JWT: Regenerate token via login or Google login.
- Token revoked after logout: Wait for Redis TTL expiry or re-authenticate.
- Firebase configuration errors: Verify service account JSON and project ID match.
- Google token rejected: Ensure the token is issued by Google and the email is verified.
- Permission denied: Confirm the user’s role has the required permission code; admin bypasses permission checks.

**Section sources**
- [auth.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [auth.ts:44-70](file://backend/src/middleware/auth.ts#L44-L70)
- [auth.ts:107-123](file://backend/src/middleware/auth.ts#L107-L123)
- [auth.controller.ts:123-137](file://backend/src/controller/auth/auth.ts#L123-L137)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)

## Conclusion
The authentication and authorization system combines JWT-based session tokens with Firebase Admin SDK for Google OAuth, backed by a robust RBAC model stored in the database. Middleware enforces authentication, role checks, and permission checks on each request, while token blacklisting provides immediate logout enforcement. The design prioritizes security by never trusting roles or permissions from tokens and by validating external identity providers thoroughly. Extending the system to additional identity providers or implementing refresh tokens can follow the established patterns.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Endpoints Summary
- `POST /api/auth/login`: Email/password login.
- `POST /api/auth/google`: Google OAuth login.
- `GET /api/auth/me`: Current user profile with permissions and status view.
- `PUT /api/auth/me`: Update profile fields.
- `GET /api/auth/me/avatar`: Retrieve avatar.
- `POST /api/auth/me/avatar`: Upload avatar.
- `DELETE /api/auth/me/avatar`: Delete avatar.
- `POST /api/auth/logout`: Revoke current token.

**Section sources**
- [auth.routes.ts:17-24](file://backend/src/routes/auth.ts#L17-L24)
- [API documentation:121-132](file://backend/dokumentasi-api.md#L121-L132)

### Security Best Practices
- Use strong secrets for JWT signing and configure appropriate expiration times.
- Validate Firebase service account credentials and project IDs.
- Enforce email verification for Google OAuth.
- Store passwords securely using bcrypt.
- Apply least-privilege permissions and review role grants regularly.
- Monitor Redis availability for token blacklisting; implement fallbacks where necessary.

[No sources needed since this section provides general guidance]