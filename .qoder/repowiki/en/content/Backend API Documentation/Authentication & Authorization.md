# Authentication & Authorization

<cite>
**Referenced Files in This Document**
- [auth.ts](file://backend/src/routes/auth.ts)
- [auth.ts](file://backend/src/controller/auth/auth.ts)
- [auth.ts](file://backend/src/middleware/auth.ts)
- [jwt.ts](file://backend/src/lib/jwt.ts)
- [firebase.ts](file://backend/src/lib/firebase.ts)
- [tokenBlacklist.ts](file://backend/src/lib/tokenBlacklist.ts)
- [redis.ts](file://backend/src/lib/redis.ts)
- [user.ts](file://backend/src/model/user/user.ts)
- [role.ts](file://backend/src/model/role/role.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [dokumentasi-api.md](file://backend/dokumentasi-api.md)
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
This document describes the RSV Helmet backend authentication and authorization system. It covers:
- Email/password login and Google OAuth login via Firebase Admin SDK.
- JWT token issuance, validation, revocation, and logout behavior.
- Role-based access control with permission matrices and status visibility scopes.
- Request middleware for authentication, role checks, and permission checks.
- Security considerations, error handling patterns, and client-side guidance.

The system intentionally separates identity verification from authorization:
- Identity is verified by email/password or Google ID tokens.
- Authorization (role, permissions, status visibility) is always read from the database at request time, not trusted from the JWT payload.

## Project Structure
Authentication-related code lives under `backend/src`:
- Routes define public and protected endpoints.
- Controllers implement login, profile, avatar, and logout flows.
- Middleware validates tokens and enforces roles/permissions.
- Libraries handle JWT signing/verification, Firebase Admin SDK integration, and Redis-backed token blacklisting.
- Models provide user and RBAC data access.
- Prisma schema defines users, roles, permissions, and status visibility grants.

```mermaid
graph TB
Client["Client App"] --> Routes["Auth Routes<br/>src/routes/auth.ts"]
Routes --> Controller["Auth Controller<br/>src/controller/auth/auth.ts"]
Controller --> JwtLib["JWT Library<br/>src/lib/jwt.ts"]
Controller --> FirebaseLib["Firebase Admin SDK<br/>src/lib/firebase.ts"]
Controller --> UserModel["User Model<br/>src/model/user/user.ts"]
Controller --> TokenBlacklist["Token Blacklist<br/>src/lib/tokenBlacklist.ts"]
TokenBlacklist --> Redis["Redis Client<br/>src/lib/redis.ts"]
Controller --> RoleModel["Role & Permissions<br/>src/model/role/role.ts"]
RoleModel --> Schema["Prisma Schema<br/>backend/prisma/schema.prisma"]
```

**Diagram sources**
- [auth.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [auth.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)
- [jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)

**Section sources**
- [auth.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [dokumentasi-api.md:192-249](file://backend/dokumentasi-api.md#L192-L249)

## Core Components
- Auth routes: `/api/auth/login`, `/api/auth/google`, `/api/auth/me`, `/api/auth/me/avatar`, `/api/auth/logout`.
- Auth controller: validates credentials, verifies Google ID tokens, issues RSV JWTs, manages profile and avatar, and handles logout.
- Middleware: `authenticate`, `authorize`, `requireRole`, `adminOnly`, `requirePermission`.
- JWT library: signs and verifies tokens using environment secrets and expiry.
- Firebase integration: verifies Google ID tokens, checks issuer/audience, provider, and email verification.
- Token blacklist: Redis-backed revocation for logout without waiting for token expiry.
- User model: user lookup, password hashing, avatar path management.
- Role model: role access loading, admin shortcut, permission and status visibility management.
- Prisma schema: `User`, `Role`, `Permission`, `RolePermission`, `RoleBarangStatusPermission`.

**Section sources**
- [auth.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [auth.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)
- [auth.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)
- [jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)

## Architecture Overview
The authentication flow uses a layered approach:
1. Route layer selects handlers and applies middleware.
2. Middleware validates the JWT and checks revocation.
3. Authorization middleware loads role, permissions, and status view scope from the database.
4. Controller performs business logic and returns consistent responses.
5. Logout adds the current token to a Redis blacklist until its natural expiration.

```mermaid
sequenceDiagram
participant C as "Client"
participant R as "Auth Routes"
participant M as "Middleware"
participant J as "JWT Library"
participant F as "Firebase Admin SDK"
participant U as "User Model"
participant RB as "Role Model"
participant T as "Token Blacklist"
participant D as "Database"
participant S as "Redis"
Note over C,R : Login Flow
C->>R : POST /api/auth/login {email,password}
R->>U : findUserByEmail(email)
U-->>R : User record
R->>R : bcrypt.compare(password)
R->>J : signToken({id,email,name,role})
J-->>R : JWT
R-->>C : 200 {message,token,user}
Note over C,R : Google OAuth Flow
C->>R : POST /api/auth/google {idToken}
R->>F : verifyIdToken(idToken, checkRevoked=true)
F-->>R : identity {uid,email,emailVerified,signInProvider}
R->>U : findUserByEmail(email)
U-->>R : User record
R->>J : signToken({id,email,name,role})
J-->>R : JWT
R-->>C : 200 {message,token,user}
Note over C,R : Protected Request
C->>R : GET /api/auth/me
R->>M : authenticate()
M->>J : verifyToken(token)
J-->>M : payload
M->>T : isTokenRevoked(token)
T->>S : redis.exists(hash(token))
S-->>T : boolean
T-->>M : revoked?
M->>RB : getRoleAccess(userId)
RB->>D : query role, permissions, statusView
D-->>RB : access object
RB-->>M : req.access
M-->>R : next()
R-->>C : 200 {user,permissions,statusView,exp}
Note over C,R : Logout
C->>R : POST /api/auth/logout
R->>M : authenticate()
M-->>R : next()
R->>T : revokeToken(token, exp)
T->>S : redis.setex(hash(token), ttl, "1")
S-->>T : ok
R-->>C : 200 {message : "Logout berhasil"}
```

**Diagram sources**
- [auth.ts:1-26](file://backend/src/routes/auth.ts#L1-L26)
- [auth.ts:48-138](file://backend/src/controller/auth/auth.ts#L48-L138)
- [auth.ts:145-172](file://backend/src/controller/auth/auth.ts#L145-L172)
- [auth.ts:307-314](file://backend/src/controller/auth/auth.ts#L307-L314)
- [auth.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)
- [jwt.ts:14-21](file://backend/src/lib/jwt.ts#L14-L21)
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)
- [redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [user.ts:28-33](file://backend/src/model/user/user.ts#L28-L33)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

## Detailed Component Analysis

### Authentication Endpoints
| Endpoint | Method | Auth | Description | Success Response | Error Responses |
|---|---:|---|---|---|---|
| `/api/auth/login` | POST | None | Email/password login; issues RSV JWT. | `200 { message, token, user }` | `400` missing fields; `401` wrong credentials; `403` inactive account; `500` server error. |
| `/api/auth/google` | POST | None | Google OAuth via Firebase Admin SDK; issues RSV JWT. | `200 { message, token, user }` | `400` missing `idToken`; `401` invalid/expired/revoked token; `403` unverified email, non-Google provider, unregistered user, inactive account; `503` Firebase config unavailable; `500` unexpected error. |
| `/api/auth/me` | GET | `authenticate`, `authorize` | Returns current user, permissions, status view scope, and token expiry. | `200 { user, permissions, statusView, exp }` | `401` missing token, invalid token, revoked token, user not found; `500` server error. |
| `/api/auth/me` | PUT | `authenticate`, `authorize` | Updates name, email, or password. Requires current password when changing password. | `200 { message, user }` | `400` validation errors; `401` user not found; `404` user not found; `409` email already registered; `500` server error. |
| `/api/auth/me/avatar` | GET | `authenticate` | Returns avatar file if present. | `200 image/webp` | `404` no avatar; `500` server error. |
| `/api/auth/me/avatar` | POST | `authenticate` | Uploads avatar; normalizes to WebP and replaces old file. | `200 { message, avatarUrl }` | `400` no file or invalid image; `404` user not found; `500` server error. |
| `/api/auth/me/avatar` | DELETE | `authenticate` | Removes avatar and deletes stored file. | `200 { message }` | `500` server error. |
| `/api/auth/logout` | POST | `authenticate` | Revokes current JWT in Redis until expiry. | `200 { message }` | `401` missing/invalid/revoked token. |

**Section sources**
- [auth.ts:17-24](file://backend/src/routes/auth.ts#L17-L24)
- [auth.ts:48-80](file://backend/src/controller/auth/auth.ts#L48-L80)
- [auth.ts:87-138](file://backend/src/controller/auth/auth.ts#L87-L138)
- [auth.ts:145-172](file://backend/src/controller/auth/auth.ts#L145-L172)
- [auth.ts:175-230](file://backend/src/controller/auth/auth.ts#L175-L230)
- [auth.ts:233-305](file://backend/src/controller/auth/auth.ts#L233-L305)
- [auth.ts:307-314](file://backend/src/controller/auth/auth.ts#L307-L314)
- [dokumentasi-api.md:206-239](file://backend/dokumentasi-api.md#L206-L239)

### Google OAuth Integration with Firebase Admin SDK
- The client sends a Firebase ID token to `/api/auth/google`.
- Server verifies the token using Firebase Admin SDK with revocation checking enabled.
- The server validates:
  - Provider is Google.
  - Email exists and is verified.
  - Audience and issuer match the configured Firebase project.
  - User exists in the RSV database and is active.
- On success, the server issues an RSV JWT containing minimal identity and role information.

```mermaid
flowchart TD
Start(["POST /api/auth/google"]) --> ValidateBody["Validate idToken field"]
ValidateBody --> VerifyFirebase["verifyFirebaseIdToken(idToken)"]
VerifyFirebase --> CheckProvider{"signInProvider == 'google.com'?"}
CheckProvider --> |No| RejectProvider["403: Use Google login"]
CheckProvider --> |Yes| CheckEmail{"emailVerified && email present?"}
CheckEmail --> |No| RejectUnverified["403: Unverified email"]
CheckEmail --> NormalizeEmail["Normalize email to lowercase"]
NormalizeEmail --> FindUser["findUserByEmail(email)"]
FindUser --> UserExists{"User exists?"}
UserExists --> |No| RejectNotRegistered["403: Not registered"]
UserExists --> IsActive{"isActive == true?"}
IsActive --> |No| RejectInactive["403: Inactive account"]
IsActive --> IssueToken["signToken({id,email,name,role})"]
IssueToken --> Respond["200 {message,token,user}"]
RejectProvider --> End(["End"])
RejectUnverified --> End
RejectNotRegistered --> End
RejectInactive --> End
Respond --> End
```

**Diagram sources**
- [auth.ts:87-138](file://backend/src/controller/auth/auth.ts#L87-L138)
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [user.ts:28-33](file://backend/src/model/user/user.ts#L28-L33)

**Section sources**
- [auth.ts:87-138](file://backend/src/controller/auth/auth.ts#L87-L138)
- [firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)
- [dokumentasi-api.md:221-233](file://backend/dokumentasi-api.md#L221-L233)

### JWT Token Management
- Tokens are signed with `jsonwebtoken` using `JWT_SECRET` and `JWT_EXPIRES_IN`.
- Default expiry is eight hours unless overridden by environment variables.
- Payload includes `id`, `email`, `name`, and `role`.
- Verification occurs in middleware before accessing protected routes.
- Logout does not invalidate the token immediately through cryptographic means; instead, the token is added to a Redis blacklist until its natural expiration.

```mermaid
classDiagram
class JwtLibrary {
+signToken(payload) string
+verifyToken(token) TokenPayload
}
class TokenPayload {
+number id
+string email
+string name
+string role
}
class TokenBlacklist {
+revokeToken(token, expSeconds) void
+isTokenRevoked(token) boolean
}
class RedisClient {
+setex(key, ttl, value) Promise~void~
+exists(key) Promise~number~
}
JwtLibrary --> TokenPayload : "produces"
TokenBlacklist --> RedisClient : "uses"
```

**Diagram sources**
- [jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)

**Section sources**
- [jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [dokumentasi-api.md:192-203](file://backend/dokumentasi-api.md#L192-L203)

### Session Handling and Logout
- There is no traditional server-side session store.
- Statelessness is achieved with JWT plus optional Redis-backed revocation.
- Logout calls `revokeToken(token, exp)` which stores a hashed token key in Redis with TTL equal to remaining token lifetime.
- Subsequent requests check `isTokenRevoked`; if Redis reports the token is revoked, the request is rejected even if the JWT signature is still valid.

```mermaid
flowchart TD
Start(["POST /api/auth/logout"]) --> ExtractHeader["Extract Bearer token"]
ExtractHeader --> Revoke["revokeToken(token, exp)"]
Revoke --> ComputeTTL["Compute TTL = exp - now"]
ComputeTTL --> TTLValid{"TTL > 0?"}
TTLValid --> |No| RespondOk["200 {message:'Logout berhasil'}"]
TTLValid --> |Yes| SetRedis["redis.setex(blacklist:hash(token), TTL, '1')"]
SetRedis --> RespondOk
```

**Diagram sources**
- [auth.ts:307-314](file://backend/src/controller/auth/auth.ts#L307-L314)
- [tokenBlacklist.ts:17-28](file://backend/src/lib/tokenBlacklist.ts#L17-L28)

**Section sources**
- [auth.ts:307-314](file://backend/src/controller/auth/auth.ts#L307-L314)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)

### Role-Based Access Control and Permission Matrix
The RBAC system consists of:
- Roles: stored in the `Role` table with a unique `kode`.
- Permissions: stored in the `Permission` table with a unique `kode` and optional grouping.
- Role-to-permission grants: stored in `RolePermission`.
- Status visibility: stored in `RoleBarangStatusPermission`, allowing fine-grained visibility per product status.
- Admin shortcut: the `admin` role automatically receives all permissions and bypasses status visibility restrictions.

```mermaid
erDiagram
USER {
int id PK
string name
string email UK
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
string kode PK
string nama
}
ROLE_STATUS_PERMISSION {
int roleId FK
string statusKode FK
boolean canView
}
USER ||--o{ ROLE : "has role"
ROLE ||--o{ ROLE_PERMISSION : "grants"
PERMISSION ||--o{ ROLE_PERMISSION : "assigned to"
ROLE ||--o{ ROLE_STATUS_PERMISSION : "visibility"
STATUS_BARANG ||--o{ ROLE_STATUS_PERMISSION : "visible to role"
```

**Diagram sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)

**Section sources**
- [schema.prisma:121-223](file://backend/prisma/schema.prisma#L121-L223)
- [role.ts:1-144](file://backend/src/model/role/role.ts#L1-L144)

### Middleware Architecture for Request Validation
The middleware pipeline provides three layers:
1. `authenticate`: validates JWT format, signature, expiry, and revocation.
2. `authorize`: reloads role, permissions, and status view scope from the database and attaches them to the request.
3. `requireRole` / `adminOnly` / `requirePermission`: enforce explicit role or permission requirements.

```mermaid
flowchart TD
Request["Incoming Request"] --> Authenticate["authenticate()"]
Authenticate --> ValidToken{"Valid JWT and not revoked?"}
ValidToken --> |No| Unauthorized["401"]
ValidToken --> |Yes| Authorize["authorize()"]
Authorize --> LoadAccess["getRoleAccess(userId)"]
LoadAccess --> HasAccess{"Access loaded?"}
HasAccess --> |No| Unauthorized
HasAccess --> |Yes| NextHandler["Route Handler"]
NextHandler --> RequireRole{"requireRole(...)?"}
RequireRole --> |No| Done["Response"]
RequireRole --> |Yes| RoleAllowed{"Role allowed?"}
RoleAllowed --> |No| Forbidden["403"]
RoleAllowed --> |Yes| RequirePermission{"requirePermission(...)?"}
RequirePermission --> |No| Done
RequirePermission --> |Yes| PermAllowed{"Permission allowed?"}
PermAllowed --> |No| Forbidden
PermAllowed --> |Yes| Done
```

**Diagram sources**
- [auth.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)
- [role.ts:20-50](file://backend/src/model/role/role.ts#L20-L50)

**Section sources**
- [auth.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)

### Security Headers and Safe Image Handling
Avatar endpoints set security headers and validate image storage operations:
- Avatar retrieval sets `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.
- Avatar upload normalizes images to WebP and cleans up old files.
- Errors during file deletion are logged but do not fail the primary operation where appropriate.

**Section sources**
- [auth.ts:233-305](file://backend/src/controller/auth/auth.ts#L233-L305)

## Dependency Analysis
Authentication depends on several libraries and services:
- `jsonwebtoken` for signing and verifying RSV JWTs.
- `firebase-admin` for verifying Google ID tokens.
- `ioredis` for token revocation and existence checks.
- Prisma for user, role, permission, and status visibility queries.

```mermaid
graph LR
Routes["Auth Routes"] --> Controller["Auth Controller"]
Controller --> Jwt["jsonwebtoken"]
Controller --> Firebase["firebase-admin"]
Controller --> Prisma["Prisma Client"]
Controller --> Redis["ioredis"]
Controller --> Bcrypt["bcryptjs"]
```

**Diagram sources**
- [auth.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)
- [jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)

**Section sources**
- [auth.ts:1-314](file://backend/src/controller/auth/auth.ts#L1-L314)
- [jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)
- [tokenBlacklist.ts:1-39](file://backend/src/lib/tokenBlacklist.ts#L1-L39)
- [redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [user.ts:1-121](file://backend/src/model/user/user.ts#L1-L121)

## Performance Considerations
- JWT verification is fast and stateless.
- Authorization reloads role and permissions from the database on each request; this ensures immediate effect of role/permission changes but adds a database query per protected request.
- Token blacklist uses Redis with TTL equal to remaining token lifetime, avoiding background cleanup jobs.
- Redis failures are handled in a fail-open manner for blacklist checks to avoid blocking authentication.
- Avatar uploads normalize images to WebP, reducing storage size and bandwidth.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their causes:
- Missing or malformed `Authorization` header: ensure requests include `Authorization: Bearer <token>`.
- Invalid or expired JWT: re-authenticate via `/api/auth/login` or `/api/auth/google`.
- Token already logged out: the token was revoked; obtain a new token after successful login.
- Google OAuth configuration unavailable: check Firebase service account JSON or path and project ID configuration.
- Google ID token invalid, expired, revoked, or from another project: verify the client-side Firebase configuration and project settings.
- Google email not verified: require email verification in Firebase before calling `/api/auth/google`.
- Google user not registered in RSV: administrator must create the user account before login.
- Inactive account: administrator must activate the user.
- Profile update conflicts: duplicate email returns conflict; invalid current password prevents password change.
- Redis connectivity issues: blacklist checks fail open; logout may not immediately revoke tokens, but existing tokens remain usable until expiry.

**Section sources**
- [auth.ts:16-36](file://backend/src/middleware/auth.ts#L16-L36)
- [auth.ts:48-80](file://backend/src/controller/auth/auth.ts#L48-L80)
- [auth.ts:87-138](file://backend/src/controller/auth/auth.ts#L87-L138)
- [auth.ts:175-230](file://backend/src/controller/auth/auth.ts#L175-L230)
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [tokenBlacklist.ts:17-38](file://backend/src/lib/tokenBlacklist.ts#L17-L38)

## Conclusion
RSV Helmet’s authentication and authorization system combines:
- Stateless JWT sessions with optional Redis-backed revocation.
- Strong identity verification through email/password and Google OAuth via Firebase Admin SDK.
- Database-driven RBAC with role, permission, and status visibility controls.
- Clear middleware boundaries for authentication, authorization, and permission enforcement.

For production deployments, ensure:
- `JWT_SECRET` is strong and rotated periodically.
- Firebase service account credentials are secure and correctly scoped.
- Redis is available for reliable logout revocation.
- Clients store tokens securely and refresh them only through supported login flows.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Practical Authentication Flows

#### Email/Password Login
1. Client sends `POST /api/auth/login` with `email` and `password`.
2. Server validates input, looks up user, compares password hash, checks account activation.
3. Server issues JWT and returns user metadata.
4. Client stores the token and includes it in subsequent requests.

**Section sources**
- [auth.ts:48-80](file://backend/src/controller/auth/auth.ts#L48-L80)
- [jwt.ts:14-21](file://backend/src/lib/jwt.ts#L14-L21)

#### Google OAuth Login
1. Client authenticates with Firebase and obtains an ID token.
2. Client sends `POST /api/auth/google` with `idToken`.
3. Server verifies the token with Firebase Admin SDK, checks provider and email verification.
4. Server maps the Google email to an RSV user and issues an RSV JWT.

**Section sources**
- [auth.ts:87-138](file://backend/src/controller/auth/auth.ts#L87-L138)
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)

#### Token Refresh Mechanism
- The API does not expose a dedicated token refresh endpoint.
- Clients should treat the JWT as short-lived and re-authenticate when needed.
- If logout has been called, the token is blacklisted until its natural expiration.

**Section sources**
- [auth.ts:307-314](file://backend/src/controller/auth/auth.ts#L307-L314)
- [tokenBlacklist.ts:17-28](file://backend/src/lib/tokenBlacklist.ts#L17-L28)

### Secure Client-Side Authentication Guidance
- Store tokens in secure storage appropriate to the platform:
  - Browser: prefer HTTP-only cookies when possible; otherwise use secure, same-site storage.
  - Mobile/desktop: use platform secure storage APIs.
- Always send tokens via the `Authorization: Bearer` header for protected endpoints.
- Handle `401` responses by clearing local state and prompting re-login.
- Do not trust token payloads for permissions; rely on server responses such as `/api/auth/me`.
- Implement retry logic with exponential backoff for transient network errors.
- Avoid logging sensitive tokens or user credentials.

[No sources needed since this section provides general guidance]