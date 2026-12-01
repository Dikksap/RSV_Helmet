# System Architecture

<cite>
**Referenced Files in This Document**
- [app.ts](file://backend/src/app.ts)
- [auth.ts](file://backend/src/middleware/auth.ts)
- [jwt.ts](file://backend/src/lib/jwt.ts)
- [user.ts](file://backend/src/model/user/user.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [package.json](file://backend/package.json)
- [main.tsx](file://frontend/src/main.tsx)
- [auth.ts](file://frontend/src/api/auth.ts)
- [main.cjs](file://frontend/electron/main.cjs)
- [capacitor.config.ts](file://frontend/capacitor.config.ts)
- [bot.ts](file://telegram_bot/src/bot.ts)
- [package.json](file://telegram_bot/package.json)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Security Architecture](#security-architecture)
9. [Deployment Architecture](#deployment-architecture)
10. [Troubleshooting Guide](#troubleshooting-guide)
11. [Conclusion](#conclusion)

## Introduction
RSV Helmet is a full-stack manufacturing execution system that coordinates production planning, work-in-progress tracking, inventory management, quality control, and reporting for helmet manufacturing. The system exposes an Express.js backend API, a React frontend application, and a Telegram bot service. The backend follows a layered architecture with routes, controllers, models, and Prisma ORM. Business logic is organized by domain areas such as production, inventory, quality control, and master data. The frontend supports web, desktop via Electron, and mobile via Capacitor. External integrations include Google OAuth through Firebase and ERP-related journal integration endpoints.

## Project Structure
The repository contains three primary runtime services:

- Backend API: Express.js application under `backend/`, using TypeScript, Prisma, JWT authentication, WebSocket support, Redis, and MySQL/MariaDB.
- Frontend Application: React application under `frontend/`, built with Vite, supporting Electron desktop packaging and Capacitor mobile builds.
- Telegram Bot Service: Node.js service under `telegram_bot/` using Telegraf for command-based interaction and optional AI chat flows.

```mermaid
graph TB
subgraph "Client Platforms"
Web["Web Browser"]
Desktop["Electron Desktop App"]
Mobile["Capacitor Mobile App"]
end
subgraph "Backend Services"
ExpressAPI["Express.js API<br/>Routes / Controllers / Models / Prisma"]
Database["MySQL / MariaDB"]
Cache["Redis"]
Storage["File Storage"]
end
subgraph "External Systems"
GoogleOAuth["Google OAuth via Firebase"]
ERP["ERP Journal Integration"]
end
subgraph "Telegram Service"
TelegramBot["Telegram Bot<br/>Telegraf + Cron"]
end
Web --> ExpressAPI
Desktop --> ExpressAPI
Mobile --> ExpressAPI
TelegramBot --> ExpressAPI
ExpressAPI --> Database
ExpressAPI --> Cache
ExpressAPI --> Storage
Web --> GoogleOAuth
ExpressAPI --> ERP
```

**Diagram sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [main.tsx:144-163](file://frontend/src/main.tsx#L144-L163)
- [main.cjs:87-119](file://frontend/electron/main.cjs#L87-L119)
- [capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)
- [bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [main.tsx:144-163](file://frontend/src/main.tsx#L144-L163)
- [main.cjs:87-119](file://frontend/electron/main.cjs#L87-L119)
- [capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)
- [bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

## Core Components
The system consists of three main components:

- Express.js Backend API
  - Central application entry point registers CORS, JSON parsing, URL-encoded parsing, and mounts domain-specific routers under `/api`.
  - Routers cover authentication, products, items, variants, production orders, inventory, stocktaking, material usage, BOM, quality, reports, WIP transfer, and more.
  - Middleware provides JWT authentication, role checks, permission checks, and token revocation handling.
  - Models encapsulate business logic and database access using Prisma.
  - Prisma schema defines the relational data model including users, roles, permissions, production entities, inventory, quality, and master data.

- React Frontend Application
  - Entry point configures routing, layouts, role-gated pages, live socket context, and platform-specific router behavior.
  - Authentication API client handles login, Google OAuth exchange, profile updates, avatar upload, session validation, and permission caching.
  - Electron main process manages window lifecycle, auto-updates, IPC handlers, and print integration.
  - Capacitor configuration enables Android builds and optional live reload for development.

- Telegram Bot Service
  - Initializes Telegraf bot with environment token.
  - Registers commands for help, barang lookup, AI model selection, history clearing, and text-based chat.
  - Uses cron scheduling and external AI service integration through dedicated services.

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:4-20](file://backend/src/lib/jwt.ts#L4-L20)
- [user.ts:28-120](file://backend/src/model/user/user.ts#L28-L120)
- [schema.prisma:117-164](file://backend/prisma/schema.prisma#L117-L164)
- [main.tsx:57-163](file://frontend/src/main.tsx#L57-L163)
- [auth.ts:6-327](file://frontend/src/api/auth.ts#L6-L327)
- [main.cjs:23-237](file://frontend/electron/main.cjs#L23-L237)
- [capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)
- [bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

## Architecture Overview
The backend uses a layered architecture pattern:

- Routes layer: HTTP route definitions mapping URLs to controller functions.
- Controller layer: Request handling, input validation, and orchestration of use cases.
- Model layer: Domain logic, business rules, and Prisma queries.
- ORM layer: Prisma client interacting with the relational database.

Domain-driven organization groups code by business domains:

- Production: production orders, work orders, realization, capacity, schedule edits, daily production, routing stages.
- Inventory: items, stock balances, warehouse locations, mutations, stocktaking, adjustments.
- Quality Control: inspections, defects, rejects, repair attempts, routing permissions.
- Master Data: products, styles, colors, sizes, variants, divisions, users, roles, permissions.

```mermaid
classDiagram
class Routes {
"+Mounts Express routers"
"+Defines URL paths"
}
class Controllers {
"+Handle HTTP requests"
"+Validate inputs"
"+Call models"
}
class Models {
"+Business logic"
"+Prisma queries"
"+Domain rules"
}
class PrismaORM {
"+Type-safe database client"
"+Schema-driven types"
}
class Database {
"+Relational tables"
"+Indexes"
"+Constraints"
}
Routes --> Controllers : "delegates"
Controllers --> Models : "uses"
Models --> PrismaORM : "queries"
PrismaORM --> Database : "executes SQL"
```

**Diagram sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [schema.prisma:117-164](file://backend/prisma/schema.prisma#L117-L164)

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [schema.prisma:117-164](file://backend/prisma/schema.prisma#L117-L164)

## Detailed Component Analysis

### Backend API Layering and Domain Organization
The backend application initializes middleware and mounts routers for each domain. Each router corresponds to a feature area such as authentication, products, items, production orders, inventory, quality, and reports. Controllers are grouped by domain folders under `controller/`, while reusable business logic resides under `model/`.

Key implementation patterns:
- Centralized app setup with CORS, JSON parsing, and URL decoding.
- Route grouping under `/api/*` namespaces.
- Middleware pipeline for authentication and authorization.
- Domain-scoped controllers and models.

```mermaid
flowchart TD
Start(["Request arrives"]) --> Parse["Parse body and headers"]
Parse --> Auth["Authenticate JWT"]
Auth --> RoleCheck["Check role and permissions"]
RoleCheck --> RouteMatch{"Route matches domain?"}
RouteMatch --> |Yes| Controller["Controller handles request"]
RouteMatch --> |No| NotFound["Return not found or fallback"]
Controller --> Model["Model executes business logic"]
Model --> Prisma["Prisma query database"]
Prisma --> Response["Send JSON response"]
```

**Diagram sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)

**Section sources**
- [app.ts:41-89](file://backend/src/app.ts#L41-L89)

### Authentication and Authorization Flow
Authentication uses JWT tokens signed with a secret and expiration configured via environment variables. The middleware verifies tokens, checks token revocation, attaches user payload to requests, and enforces role-based and permission-based access.

```mermaid
sequenceDiagram
participant Client as "Frontend"
participant API as "Express API"
participant JWT as "JWT Library"
participant DB as "Database"
participant Blacklist as "Token Blacklist"
Client->>API : POST /api/auth/login
API->>DB : Validate credentials
DB-->>API : User record
API->>JWT : signToken(payload)
JWT-->>API : JWT string
API-->>Client : {token, user}
Client->>API : GET /api/auth/me (Bearer token)
API->>JWT : verifyToken(token)
JWT-->>API : Payload
API->>Blacklist : Check if revoked
Blacklist-->>API : Not revoked
API->>DB : getUserRole(id)
DB-->>API : Role
API-->>Client : {user, permissions}
```

**Diagram sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:4-20](file://backend/src/lib/jwt.ts#L4-L20)
- [auth.ts:17-24](file://backend/src/routes/auth.ts#L17-L24)

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:4-20](file://backend/src/lib/jwt.ts#L4-L20)
- [auth.ts:17-24](file://backend/src/routes/auth.ts#L17-L24)

### Frontend Platform Support
The frontend supports multiple platforms:

- Web: Uses `BrowserRouter` for standard web routing.
- Desktop: Detects Electron packaging and switches to `HashRouter` for file protocol compatibility.
- Mobile: Capacitor configuration points to the built web directory and optionally enables live reload during development.

```mermaid
flowchart TD
Init["App initialization"] --> DetectPlatform{"Is Electron packaged?"}
DetectPlatform --> |Yes| HashRouter["Use HashRouter"]
DetectPlatform --> |No| BrowserRouter["Use BrowserRouter"]
HashRouter --> Render["Render routes and layouts"]
BrowserRouter --> Render
Render --> LiveSocket["LiveSocketProvider for real-time updates"]
```

**Diagram sources**
- [main.tsx:144-163](file://frontend/src/main.tsx#L144-L163)
- [capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)

**Section sources**
- [main.tsx:144-163](file://frontend/src/main.tsx#L144-L163)
- [capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)

### Telegram Bot Service
The Telegram bot initializes with a required environment token, registers command handlers, and listens for text messages. It integrates with the backend API through dedicated services and supports AI chat interactions.

```mermaid
sequenceDiagram
participant User as "Telegram User"
participant Bot as "Telegraf Bot"
participant Handlers as "Command Handlers"
participant API as "Backend API"
User->>Bot : /start
Bot->>Handlers : start handler
Handlers-->>User : Welcome message
User->>Bot : /barang
Bot->>Handlers : barang handler
Handlers->>API : Fetch item data
API-->>Handlers : Item response
Handlers-->>User : Barang information
User->>Bot : Text message
Bot->>Handlers : chat handler
Handlers->>API : Optional AI request
API-->>Handlers : AI response
Handlers-->>User : Chat reply
```

**Diagram sources**
- [bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

**Section sources**
- [bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

## Dependency Analysis
The backend depends on Express, Prisma, JWT, bcrypt, Redis, WebSocket, and image processing libraries. The frontend depends on React, Vite, Electron, Capacitor, Firebase, and UI libraries. The Telegram bot depends on Telegraf and cron scheduling.

```mermaid
graph LR
Backend["Backend package.json"] --> Express["express"]
Backend --> Prisma["@prisma/client"]
Backend --> JWT["jsonwebtoken"]
Backend --> Redis["ioredis"]
Backend --> WS["ws"]
Frontend["Frontend package.json"] --> React["react"]
Frontend --> Vite["vite"]
Frontend --> Electron["electron"]
Frontend --> Capacitor["@capacitor/core"]
Frontend --> Firebase["firebase"]
Telegram["Telegram package.json"] --> Telegraf["telegraf"]
Telegram --> Cron["node-cron"]
```

**Diagram sources**
- [package.json](file://backend/package.json)
- [package.json](file://frontend/package.json)
- [package.json](file://telegram_bot/package.json)

**Section sources**
- [package.json](file://backend/package.json)
- [package.json](file://frontend/package.json)
- [package.json](file://telegram_bot/package.json)

## Performance Considerations
- Use Prisma indexes defined in the schema for frequent queries on status, dates, and foreign keys.
- Leverage Redis for caching where appropriate, especially for frequently accessed master data or session-related lookups.
- Avoid over-fetching in the frontend; use pagination and selective field retrieval from backend APIs.
- For real-time features, ensure WebSocket connections are managed efficiently and reconnection logic is robust.
- Image uploads should be validated and optimized before storage to reduce bandwidth and storage costs.

[No sources needed since this section provides general guidance]

## Security Architecture
Security is implemented through multiple layers:

- JWT Authentication: Tokens are signed with a secret and expiration time. Verification occurs on protected routes.
- Token Revocation: A blacklist mechanism prevents revoked tokens from being accepted.
- Role-Based Access Control: Roles are read from the database per request to ensure immediate effect of role changes.
- Permission-Based Access Control: Fine-grained permissions are checked against the authenticated user’s role.
- Password Protection: Passwords are hashed using bcrypt before storage.
- Session Management: Frontend stores tokens and user profiles securely and clears them on logout.

```mermaid
flowchart TD
Login["Login request"] --> Verify["Verify credentials"]
Verify --> Sign["Sign JWT token"]
Sign --> Store["Store token in frontend"]
Store --> Protected["Protected API call"]
Protected --> VerifyToken["Verify token"]
VerifyToken --> CheckRevoked{"Token revoked?"}
CheckRevoked --> |Yes| Deny["Deny access"]
CheckRevoked --> |No| LoadAccess["Load role and permissions"]
LoadAccess --> CheckPermission{"Has permission?"}
CheckPermission --> |No| Deny
CheckPermission --> |Yes| Allow["Allow access"]
```

**Diagram sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:4-20](file://backend/src/lib/jwt.ts#L4-L20)
- [user.ts:84-116](file://backend/src/model/user/user.ts#L84-L116)

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [jwt.ts:4-20](file://backend/src/lib/jwt.ts#L4-L20)
- [user.ts:84-116](file://backend/src/model/user/user.ts#L84-L116)

## Deployment Architecture
The deployment supports three platforms:

- Web: Served through a web server hosting the Vite-built frontend and Express API.
- Desktop: Electron main process loads the built web assets and provides native capabilities like fullscreen, auto-updates, and IPC.
- Mobile: Capacitor wraps the built web assets into an Android application, with optional live reload for development.

```mermaid
graph TB
subgraph "Production Environment"
WebServer["Web Server"]
APIServer["API Server"]
Database["Database"]
RedisServer["Redis Server"]
end
subgraph "Desktop Distribution"
ElectronApp["Electron App"]
AutoUpdater["Auto Updater"]
end
subgraph "Mobile Distribution"
AndroidAPK["Android APK"]
CapacitorRuntime["Capacitor Runtime"]
end
WebServer --> APIServer
APIServer --> Database
APIServer --> RedisServer
ElectronApp --> WebServer
AndroidAPK --> CapacitorRuntime
CapacitorRuntime --> WebServer
AutoUpdater --> ElectronApp
```

**Diagram sources**
- [main.cjs:87-119](file://frontend/electron/main.cjs#L87-L119)
- [capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)

**Section sources**
- [main.cjs:87-119](file://frontend/electron/main.cjs#L87-L119)
- [capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)

## Troubleshooting Guide
Common issues and resolutions:

- Authentication failures: Ensure JWT secret and expiration are correctly configured. Verify token revocation list is accessible.
- Role or permission errors: Confirm user roles and permissions are updated in the database and reflected in the current session.
- Frontend connection errors: Check API URL configuration and network connectivity. Use the connection notice component to diagnose server reachability.
- Electron auto-update issues: Verify update server configuration and network access. Check logs for update events.
- Telegram bot startup errors: Ensure `TELEGRAM_BOT_TOKEN` is set and valid. Review command handler registrations.

**Section sources**
- [auth.ts:16-123](file://backend/src/middleware/auth.ts#L16-L123)
- [auth.ts:6-327](file://frontend/src/api/auth.ts#L6-L327)
- [main.cjs:23-237](file://frontend/electron/main.cjs#L23-L237)
- [bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

## Conclusion
RSV Helmet is a comprehensive manufacturing execution system combining a structured backend API, a multi-platform frontend, and a Telegram bot service. Its layered architecture, domain-driven design, and robust security mechanisms provide a scalable foundation for production operations, inventory management, quality control, and reporting. The deployment strategy supports web, desktop, and mobile platforms, enabling flexible access across different environments.

[No sources needed since this section summarizes without analyzing specific files]