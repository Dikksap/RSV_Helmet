# Overall System Design

<cite>
**Referenced Files in This Document**
- [backend/src/app.ts](file://backend/src/app.ts)
- [backend/package.json](file://backend/package.json)
- [backend/prisma/schema.prisma](file://backend/prisma/schema.prisma)
- [backend/src/websocket/socket.ts](file://backend/src/websocket/socket.ts)
- [backend/src/lib/firebase.ts](file://backend/src/lib/firebase.ts)
- [backend/src/lib/redis.ts](file://backend/src/lib/redis.ts)
- [backend/src/lib/mekari.ts](file://backend/src/lib/mekari.ts)
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/src/lib/LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [frontend/src/lib/useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [frontend/src/lib/firebase.ts](file://frontend/src/lib/firebase.ts)
- [frontend/electron/main.cjs](file://frontend/electron/main.cjs)
- [frontend/capacitor.config.ts](file://frontend/capacitor.config.ts)
- [frontend/package.json](file://frontend/package.json)
- [telegram_bot/src/bot.ts](file://telegram_bot/src/bot.ts)
- [telegram_bot/package.json](file://telegram_bot/package.json)
- [docker-compose.prod.yml](file://docker-compose.prod.yml)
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
RSV Helmet is a full-stack manufacturing execution and inventory management system designed for production planning, work-in-progress tracking, finished goods handling, quality control, warehouse operations, and ERP integration. The system exposes a REST API, provides real-time updates through WebSockets, supports multiple user interfaces including web, desktop via Electron, mobile via Capacitor, and an operational Telegram bot.

The architecture follows a modular monolith pattern: the Express.js backend organizes business domains as separate modules (for example, barang, inventory, production orders, quality, reports), while still sharing a single database and process boundary. This approach balances maintainability and scalability without the operational complexity of fully distributed microservices.

## Project Structure
At a high level, the repository contains three main service areas:
- Backend API: Express.js application with domain-based controllers, models, routes, Prisma schema, WebSocket server, Redis pub/sub, Firebase Admin authentication, and Mekari Jurnal integration.
- Frontend Application: React application supporting web, desktop (Electron), and mobile (Capacitor). It includes routing, role-based layouts, live socket context, Google OAuth login, and platform-specific packaging scripts.
- Telegram Bot Service: Node.js bot using Telegraf that exposes commands to query backend data and interact with AI model selection.

```mermaid
graph TB
subgraph "Clients"
Web["Web Browser"]
Desktop["Desktop App<br/>Electron"]
Mobile["Mobile App<br/>Capacitor"]
Telegram["Telegram Users"]
end
subgraph "RSV Helmet Services"
FE["Frontend Build<br/>React + Vite"]
BE["Backend API<br/>Express.js"]
BOT["Telegram Bot<br/>Telegraf"]
end
subgraph "Data & External Systems"
DB["MariaDB"]
REDIS["Redis"]
FIREBASE["Firebase Auth<br/>(Google OAuth)"]
MEKARI["Mekari Jurnal API"]
end
Web --> FE
Desktop --> FE
Mobile --> FE
Telegram --> BOT
FE --> BE
BOT --> BE
BE --> DB
BE --> REDIS
BE --> FIREBASE
BE --> MEKARI
```

**Diagram sources**
- [backend/src/app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [frontend/src/main.tsx:144-160](file://frontend/src/main.tsx#L144-L160)
- [frontend/electron/main.cjs:87-119](file://frontend/electron/main.cjs#L87-L119)
- [frontend/capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)
- [telegram_bot/src/bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)
- [docker-compose.prod.yml:9-53](file://docker-compose.prod.yml#L9-L53)

**Section sources**
- [backend/src/app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [frontend/src/main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [frontend/electron/main.cjs:87-119](file://frontend/electron/main.cjs#L87-L119)
- [frontend/capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)
- [telegram_bot/src/bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

## Core Components
The system consists of three primary components:

- Express.js Backend API
  - Domain-driven route organization under `/api/*` endpoints.
  - Authentication via Firebase Admin ID tokens and internal JWT issuance.
  - Real-time event broadcasting over WebSockets using Redis pub/sub.
  - Data persistence through Prisma and MariaDB.
  - Optional integrations with Redis cache and Mekari Jurnal accounting API.

- React Frontend Application
  - Multi-platform support:
    - Web via Vite development and build pipeline.
    - Desktop via Electron with auto-updater, IPC handlers, and fullscreen mode.
    - Mobile via Capacitor configuration for Android builds.
  - Role-based layouts and protected routes.
  - Live socket connection for real-time UI updates.
  - Google OAuth login flow using Firebase client SDK.

- Telegram Bot Service
  - Command-based interface for querying items and interacting with AI model selection.
  - Background scheduling capability via node-cron.
  - Communication with the backend API for operational data retrieval.

**Section sources**
- [backend/src/app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [backend/src/lib/firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [backend/src/websocket/socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [frontend/src/main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [frontend/src/lib/LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [frontend/electron/main.cjs:23-79](file://frontend/electron/main.cjs#L23-L79)
- [frontend/capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)
- [telegram_bot/src/bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

## Architecture Overview
The system uses a modular monolith backend with clear separation between business domains. Clients communicate through REST APIs and WebSockets. External systems are integrated through dedicated libraries rather than tight coupling.

```mermaid
sequenceDiagram
participant Client as "Client"
participant FE as "Frontend"
participant BE as "Backend API"
participant FB as "Firebase Auth"
participant DB as "MariaDB"
participant RS as "Redis"
participant WS as "WebSocket Server"
Client->>FE : Open application
FE->>FB : Sign in with Google
FB-->>FE : ID token
FE->>BE : POST /api/auth with ID token
BE->>FB : Verify ID token
FB-->>BE : Identity payload
BE->>DB : Create or find user
BE-->>FE : JWT response
FE->>WS : Connect WebSocket
WS-->>FE : Connection ready
Note over FE,WS : Real-time events broadcast via Redis
```

**Diagram sources**
- [frontend/src/lib/firebase.ts:122-145](file://frontend/src/lib/firebase.ts#L122-L145)
- [backend/src/lib/firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [backend/src/websocket/socket.ts:157-191](file://backend/src/websocket/socket.ts#L157-L191)

## Detailed Component Analysis

### Backend API Architecture
The backend is an Express.js application that registers domain routers for products, items, production orders, inventory, quality, reports, users, roles, and more. Middleware includes CORS, JSON parsing, URL-encoded parsing, and authentication guards. The application also initializes WebSocket connections and integrates Redis for pub/sub event distribution.

```mermaid
flowchart TD
Start(["Request Received"]) --> Parse["Parse Request Body"]
Parse --> Route["Route to Domain Controller"]
Route --> AuthCheck{"Authentication Required?"}
AuthCheck --> |Yes| ValidateToken["Validate Firebase ID Token or JWT"]
AuthCheck --> |No| SkipAuth["Skip Auth"]
ValidateToken --> BusinessLogic["Execute Business Logic"]
SkipAuth --> BusinessLogic
BusinessLogic --> Persist["Persist via Prisma"]
Persist --> EventPublish{"Event Needed?"}
EventPublish --> |Yes| Publish["Broadcast via Redis Pub/Sub"]
EventPublish --> |No| ReturnResponse["Return Response"]
Publish --> ReturnResponse
```

**Diagram sources**
- [backend/src/app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [backend/src/websocket/socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)

**Section sources**
- [backend/src/app.ts:41-89](file://backend/src/app.ts#L41-L89)
- [backend/package.json:22-37](file://backend/package.json#L22-L37)
- [backend/prisma/schema.prisma:117-164](file://backend/prisma/schema.prisma#L117-L164)

### Frontend Application Architecture
The frontend is a React application built with Vite. Routing defines public pages, admin dashboards, warehouse views, and production pages. Role-based layouts wrap protected routes. A live socket provider manages WebSocket reconnection and event subscription. Platform detection switches between BrowserRouter and HashRouter depending on whether the app runs in Electron.

```mermaid
classDiagram
class MainApp {
+routes
+isElectronPackaged
+render()
}
class PublicLayout {
+landingPage
+login
+publicPages
}
class AdminLayout {
+dashboard
+masterData
+productionPlanning
+reports
}
class GudangLayout {
+warehouseHomepage
+inventoryOperations
}
class LiveSocketProvider {
+isConnected
+subscribe(callback)
}
MainApp --> PublicLayout : "renders"
MainApp --> AdminLayout : "renders"
MainApp --> GudangLayout : "renders"
AdminLayout --> LiveSocketProvider : "wraps"
GudangLayout --> LiveSocketProvider : "wraps"
```

**Diagram sources**
- [frontend/src/main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [frontend/src/lib/LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)

**Section sources**
- [frontend/src/main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [frontend/src/lib/LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [frontend/src/lib/useLiveSocket.ts:11-70](file://frontend/src/lib/useLiveSocket.ts#L11-L70)

### Desktop Support via Electron
The Electron main process creates a BrowserWindow, loads either the development server or packaged HTML, enables fullscreen toggling, and configures auto-update behavior. IPC handlers expose native capabilities such as fullscreen toggle and update checks/installation.

```mermaid
sequenceDiagram
participant Renderer as "Renderer Process"
participant Main as "Main Process"
participant Updater as "Auto Updater"
Renderer->>Main : Check for update
Main->>Updater : checkForUpdates()
Updater-->>Main : Update available or not
Main-->>Renderer : Update result
Renderer->>Main : Install update
Main->>Updater : quitAndInstall()
```

**Diagram sources**
- [frontend/electron/main.cjs:169-205](file://frontend/electron/main.cjs#L169-L205)

**Section sources**
- [frontend/electron/main.cjs:87-119](file://frontend/electron/main.cjs#L87-L119)
- [frontend/electron/main.cjs:156-205](file://frontend/electron/main.cjs#L156-L205)

### Mobile Support via Capacitor
Capacitor configuration points to the web build directory and optionally enables live reload during development by setting a dev server URL. This allows the same React codebase to be packaged into an Android application.

**Section sources**
- [frontend/capacitor.config.ts:3-17](file://frontend/capacitor.config.ts#L3-L17)
- [frontend/package.json:24-29](file://frontend/package.json#L24-L29)

### Telegram Bot Service
The Telegram bot initializes with a token, responds to start and help commands, and registers handlers for item queries, AI model selection, chat messages, and history clearing. It serves as a lightweight operational interface for quick lookups and interactions.

```mermaid
flowchart TD
StartBot["Bot Starts"] --> Commands["Register Commands"]
Commands --> Help["Help Menu"]
Commands --> Barang["Item Query Handler"]
Commands --> Model["Model Selection Handler"]
Commands --> Clear["Clear Chat History"]
Commands --> Chat["Text Message Handler"]
Chat --> BackendCall["Call Backend API"]
BackendCall --> Reply["Reply to User"]
```

**Diagram sources**
- [telegram_bot/src/bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)

**Section sources**
- [telegram_bot/src/bot.ts:14-49](file://telegram_bot/src/bot.ts#L14-L49)
- [telegram_bot/package.json:13-17](file://telegram_bot/package.json#L13-L17)

### Authentication and Authorization Flow
The frontend uses Firebase client SDK to sign in with Google and obtain an ID token. The backend verifies the token using Firebase Admin SDK, validates issuer and audience, and issues an internal JWT for subsequent API access. Roles and permissions are modeled in the database to enforce access control across domains.

```mermaid
sequenceDiagram
participant FE as "Frontend"
participant FB as "Firebase Auth"
participant BE as "Backend API"
participant DB as "Database"
FE->>FB : signInWithGoogle()
FB-->>FE : ID token
FE->>BE : Authenticate with ID token
BE->>FB : verifyIdToken(idToken)
FB-->>BE : Decoded identity
BE->>DB : Find or create user
BE-->>FE : JWT response
```

**Diagram sources**
- [frontend/src/lib/firebase.ts:122-145](file://frontend/src/lib/firebase.ts#L122-L145)
- [backend/src/lib/firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [backend/prisma/schema.prisma:172-200](file://backend/prisma/schema.prisma#L172-L200)

**Section sources**
- [frontend/src/lib/firebase.ts:122-145](file://frontend/src/lib/firebase.ts#L122-L145)
- [backend/src/lib/firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [backend/prisma/schema.prisma:172-200](file://backend/prisma/schema.prisma#L172-L200)

### Real-Time Updates via WebSocket and Redis
The backend publishes events after successful database operations and broadcasts them to connected WebSocket clients. Redis pub/sub ensures multi-instance consistency. The frontend subscribes to live events and triggers UI refreshes based on event prefixes.

```mermaid
sequenceDiagram
participant Client as "Frontend Client"
participant WS as "WebSocket Server"
participant RS as "Redis"
participant API as "Domain Controller"
Client->>WS : Connect
WS-->>Client : Connected
API->>RS : Publish event
RS-->>WS : Event message
WS-->>Client : Broadcast event
Client->>Client : Trigger UI refresh
```

**Diagram sources**
- [backend/src/websocket/socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [frontend/src/lib/LiveSocketContext.tsx:52-73](file://frontend/src/lib/LiveSocketContext.tsx#L52-L73)
- [frontend/src/lib/useLiveSocket.ts:36-49](file://frontend/src/lib/useLiveSocket.ts#L36-L49)

**Section sources**
- [backend/src/websocket/socket.ts:143-191](file://backend/src/websocket/socket.ts#L143-L191)
- [frontend/src/lib/LiveSocketContext.tsx:28-106](file://frontend/src/lib/LiveSocketContext.tsx#L28-L106)
- [frontend/src/lib/useLiveSocket.ts:11-70](file://frontend/src/lib/useLiveSocket.ts#L11-L70)

### External Integrations
- Google OAuth via Firebase:
  - Frontend uses Firebase client SDK for Google sign-in.
  - Backend uses Firebase Admin SDK to verify ID tokens and extract identity information.
- Redis:
  - Used for WebSocket event distribution and optional caching.
- Mekari Jurnal:
  - Minimal HMAC-SHA256 client for reading external accounting data.

**Section sources**
- [frontend/src/lib/firebase.ts:24-42](file://frontend/src/lib/firebase.ts#L24-L42)
- [backend/src/lib/firebase.ts:61-95](file://backend/src/lib/firebase.ts#L61-L95)
- [backend/src/lib/redis.ts:4-17](file://backend/src/lib/redis.ts#L4-L17)
- [backend/src/lib/mekari.ts:6-38](file://backend/src/lib/mekari.ts#L6-L38)

## Dependency Analysis
The following diagram shows runtime dependencies among services and infrastructure components.

```mermaid
graph LR
FE["Frontend"] --> BE["Backend API"]
BOT["Telegram Bot"] --> BE
BE --> DB["MariaDB"]
BE --> REDIS["Redis"]
BE --> FB["Firebase Auth"]
BE --> MEKARI["Mekari Jurnal"]
```

**Diagram sources**
- [docker-compose.prod.yml:9-53](file://docker-compose.prod.yml#L9-L53)
- [backend/package.json:22-37](file://backend/package.json#L22-L37)
- [frontend/package.json:62-93](file://frontend/package.json#L62-L93)
- [telegram_bot/package.json:13-17](file://telegram_bot/package.json#L13-L17)

**Section sources**
- [docker-compose.prod.yml:9-53](file://docker-compose.prod.yml#L9-L53)
- [backend/package.json:22-37](file://backend/package.json#L22-L37)
- [frontend/package.json:62-93](file://frontend/package.json#L62-L93)
- [telegram_bot/package.json:13-17](file://telegram_bot/package.json#L13-L17)

## Performance Considerations
- Modular Monolith Trade-offs:
  - Pros: Simpler deployment, shared database, easier cross-domain transactions, lower inter-service latency.
  - Cons: Single process boundary can limit independent scaling; careful module boundaries and database indexing are essential.
- Database Layer:
  - Prisma generates typed clients and migrations; MariaDB provides relational integrity. Indexes defined in the schema improve query performance for frequently filtered fields.
- Caching and Real-Time:
  - Redis decouples WebSocket broadcasting from request processing, enabling horizontal scaling of backend instances while maintaining consistent event delivery.
- Frontend Reconnect Strategy:
  - WebSocket reconnection with exponential backoff-like delays improves resilience against transient network issues.
- Build and Packaging:
  - Vite produces optimized static assets; Electron and Capacitor reuse the same frontend bundle, reducing duplication and maintenance overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common operational issues and their likely causes:

- Firebase Authentication Failures
  - Missing or invalid service account configuration on the backend.
  - Mismatched project ID or revoked/expired ID tokens.
  - Frontend popup blocked or unauthorized domain configured.

- WebSocket Connectivity Issues
  - Incorrect WebSocket URL or missing CORS configuration.
  - Redis connection errors preventing event broadcasting.
  - Frontend component unmounting before cleanup causing pending sockets.

- Telegram Bot Startup Errors
  - Missing `TELEGRAM_BOT_TOKEN` environment variable.
  - Network failures when calling backend API from bot handlers.

- Docker Compose Health Checks
  - MariaDB healthcheck failing due to initialization delay.
  - Redis ping failing if container is not ready.

**Section sources**
- [backend/src/lib/firebase.ts:10-23](file://backend/src/lib/firebase.ts#L10-L23)
- [backend/src/lib/firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [frontend/src/lib/firebase.ts:90-116](file://frontend/src/lib/firebase.ts#L90-L116)
- [backend/src/websocket/socket.ts:108-114](file://backend/src/websocket/socket.ts#L108-L114)
- [frontend/src/lib/LiveSocketContext.tsx:78-91](file://frontend/src/lib/LiveSocketContext.tsx#L78-L91)
- [telegram_bot/src/bot.ts:8-12](file://telegram_bot/src/bot.ts#L8-L12)
- [docker-compose.prod.yml:73-113](file://docker-compose.prod.yml#L73-L113)

## Conclusion
RSV Helmet’s overall system design centers on a modular monolith backend that cleanly separates business domains while sharing infrastructure. The frontend supports web, desktop, and mobile through a unified React codebase, and the Telegram bot provides a lightweight operational channel. Real-time updates are handled through WebSockets backed by Redis pub/sub, and external integrations are encapsulated behind dedicated libraries. This architecture prioritizes maintainability, clear boundaries, and pragmatic scalability, making it suitable for manufacturing execution and inventory management workflows.

[No sources needed since this section summarizes without analyzing specific files]