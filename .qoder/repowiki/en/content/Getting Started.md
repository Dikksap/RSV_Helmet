# Getting Started

<cite>
**Referenced Files in This Document**
- [backend/package.json](file://backend/package.json)
- [backend/api/index.ts](file://backend/api/index.ts)
- [backend/src/app.ts](file://backend/src/app.ts)
- [backend/prisma.config.ts](file://backend/prisma.config.ts)
- [backend/prisma/schema.prisma](file://backend/prisma/schema.prisma)
- [backend/prisma/seed.ts](file://backend/prisma/seed.ts)
- [backend/src/lib/jwt.ts](file://backend/src/lib/jwt.ts)
- [backend/src/lib/redis.ts](file://backend/src/lib/redis.ts)
- [backend/src/middleware/auth.ts](file://backend/src/middleware/auth.ts)
- [backend/docker-compose.yml](file://backend/docker-compose.yml)
- [frontend/package.json](file://frontend/package.json)
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [telegram_bot/package.json](file://telegram_bot/package.json)
- [telegram_bot/src/bot.ts](file://telegram_bot/src/bot.ts)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Installation and Environment Setup](#installation-and-environment-setup)
6. [Backend Development Setup](#backend-development-setup)
7. [Frontend Development Setup](#frontend-development-setup)
8. [Telegram Bot Service](#telegram-bot-service)
9. [Basic Usage Examples](#basic-usage-examples)
10. [User Roles and Permissions](#user-roles-and-permissions)
11. [Dependency Analysis](#dependency-analysis)
12. [Performance Considerations](#performance-considerations)
13. [Troubleshooting Guide](#troubleshooting-guide)
14. [Conclusion](#conclusion)

## Introduction
RSV Helmet is a helmet manufacturing execution system that manages production planning, work-in-progress tracking, inventory, quality control, and reporting for a helmet factory. The platform consists of:
- A backend API built with Express.js, Prisma, MariaDB/MySQL, Redis, and WebSocket support.
- A React-based frontend used by administrators, warehouse staff, production operators, and QC personnel.
- A Telegram bot service that can query backend data and provide chat-based assistance.

The system supports end-to-end production workflows including item master data, product variants, production orders, daily production realization, stock movements, BOM management, routing, and reports.

## Project Structure
The repository is organized into three main services:
- `backend`: Express API, Prisma schema, migrations, seed scripts, middleware, routes, models, and WebSocket initialization.
- `frontend`: React application with Vite, Electron packaging, Capacitor Android build, and role-based pages.
- `telegram_bot`: Telegraf-based bot with command handlers and optional AI model integration.

```mermaid
graph TB
subgraph "RSV Helmet Platform"
FE["Frontend<br/>React + Vite"]
BE["Backend API<br/>Express + Prisma"]
DB["MariaDB / MySQL"]
REDIS["Redis"]
BOT["Telegram Bot<br/>Telegraf"]
end
FE --> BE
BE --> DB
BE --> REDIS
BOT --> BE
```

**Diagram sources**
- [backend/src/app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [backend/api/index.ts:1-23](file://backend/api/index.ts#L1-L23)
- [frontend/src/main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [telegram_bot/src/bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)

**Section sources**
- [backend/src/app.ts:1-90](file://backend/src/app.ts#L1-L90)
- [frontend/src/main.tsx:1-164](file://frontend/src/main.tsx#L1-L164)
- [telegram_bot/src/bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)

## Core Components
- Backend API entry point starts an HTTP server, initializes WebSocket, and mounts route groups under `/api`.
- Frontend defines public, admin, warehouse (`gudang`), and production (`produksi`) routes with role guards.
- Database schema includes users, roles, permissions, items, products, variants, production orders, realizations, inventory, quality, and WIP transfer entities.
- Authentication uses JWT tokens with optional logout blacklist and role/permission checks.
- Redis is used as a cache or auxiliary store with connection configuration.
- Telegram bot exposes commands like `/start`, `/help`, `/barang`, `/model`, and `/clear`.

**Section sources**
- [backend/api/index.ts:1-23](file://backend/api/index.ts#L1-L23)
- [backend/src/app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [backend/prisma/schema.prisma:117-119](file://backend/prisma/schema.prisma#L117-L119)
- [backend/src/lib/jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [backend/src/lib/redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [telegram_bot/src/bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)

## Architecture Overview
The platform follows a layered architecture:
- Presentation layer: React UI with role-based layouts and live socket context.
- API layer: Express routes grouped by domain (auth, admin, barang, production-orders, inventory, quality, etc.).
- Data layer: Prisma client over MariaDB/MySQL with migrations and seed scripts.
- Auxiliary services: Redis for caching or state, WebSocket for live updates, Telegram bot for notifications and queries.

```mermaid
sequenceDiagram
participant User as "Browser"
participant FE as "Frontend App"
participant API as "Express API"
participant Auth as "Auth Middleware"
participant DB as "MariaDB / MySQL"
participant WS as "WebSocket Server"
User->>FE : Open admin dashboard
FE->>API : GET /api/admin/*
API->>Auth : authenticate()
Auth-->>API : user payload
API->>DB : Query data via Prisma
DB-->>API : Results
API-->>FE : JSON response
FE->>WS : Connect to ws : //host
WS-->>FE : Live updates
```

**Diagram sources**
- [backend/src/app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [backend/src/middleware/auth.ts:16-37](file://backend/src/middleware/auth.ts#L16-L37)
- [backend/api/index.ts:12-20](file://backend/api/index.ts#L12-L20)
- [frontend/src/main.tsx:71-107](file://frontend/src/main.tsx#L71-L107)

## Installation and Environment Setup
### Prerequisites
- Node.js and npm are required for both backend and frontend development.
- MariaDB or MySQL database must be running and accessible.
- Redis should be available for caching or auxiliary features.
- For local containerized setup, Docker Compose is provided.

### Database Setup
- The backend uses Prisma with a MySQL provider and a MariaDB adapter.
- The default Docker Compose runs MariaDB on port 3307 and exposes phpMyAdmin on port 8080.
- Ensure the database user has permission to create tables and run migrations.

### Redis Configuration
- Redis URL is read from `REDIS_URL`; if not set, it defaults to `redis://localhost:6379`.
- Connection errors are logged; the application continues without Redis if unavailable.

### Environment Variables
Key environment variables include:
- `DATABASE_URL`: Prisma datasource URL for MariaDB/MySQL.
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`: Used by seed script for direct MariaDB connection.
- `JWT_SECRET`: Secret for signing and verifying JWT tokens.
- `JWT_EXPIRES_IN`: Token expiration duration string.
- `REDIS_URL`: Redis connection URL.
- `PORT`: Backend server port (default 8000).
- `TELEGRAM_BOT_TOKEN`: Required for Telegram bot startup.

**Section sources**
- [backend/prisma.schema.prisma:117-119](file://backend/prisma/schema.prisma#L117-L119)
- [backend/docker-compose.yml:57-87](file://backend/docker-compose.yml#L57-L87)
- [backend/docker-compose.yml:106-126](file://backend/docker-compose.yml#L106-L126)
- [backend/src/lib/redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [backend/src/lib/jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [backend/api/index.ts:3-8](file://backend/api/index.ts#L3-L8)
- [telegram_bot/src/bot.ts:8-12](file://telegram_bot/src/bot.ts#L8-L12)

## Backend Development Setup
### Install Dependencies
Run dependency installation inside the `backend` directory using npm.

### Configure Database
- Create or connect to a MariaDB/MySQL instance.
- Set `DATABASE_URL` in your environment.
- Alternatively, configure `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` for seed operations.

### Run Migrations
Use Prisma CLI to apply migrations:
- Development migration workflow: `npx prisma migrate dev`
- Deploy migrations in production: `npx prisma migrate deploy`
- Check migration status: `npx prisma migrate status`

Prisma configuration points to `prisma/schema.prisma` and `prisma/migrations`, with seed command configured as `tsx prisma/seed.ts`.

### Seed Initial Data
Run the seed script to populate users, roles, permissions, divisi, items, product variants, and sample production data:
- `npx prisma db seed`

Seed behavior:
- Creates default users with hashed passwords.
- Sets up RBAC roles and permissions.
- Seeds divisi, items, product, styles, colors, sizes, and product variants.
- Generates sample Barang records and counters when none exist.

### Start the Backend
- Development: `npm run dev`
- Production start: `npm start`

The server listens on `PORT` (default 8000) and initializes WebSocket connections when not running in Vercel serverless mode.

**Section sources**
- [backend/package.json:5-20](file://backend/package.json#L5-L20)
- [backend/prisma.config.ts:1-13](file://backend/prisma.config.ts#L1-L13)
- [backend/prisma/seed.ts:1-562](file://backend/prisma/seed.ts#L1-L562)
- [backend/api/index.ts:1-23](file://backend/api/index.ts#L1-L23)

## Frontend Development Setup
### Install Dependencies
Run dependency installation inside the `frontend` directory using npm.

### Configure API URL
The frontend communicates with the backend API. Ensure the API URL is configured appropriately for your environment. Scripts support development modes including host binding and mobile builds.

### Start the Frontend
- Development: `npm run dev`
- Development with host binding: `npm run dev:host`
- Mobile development mode: `npm run dev:mobile`

The app renders routes for public pages, admin pages, warehouse pages, and production pages. Role guards restrict access based on user roles.

**Section sources**
- [frontend/package.json:9-30](file://frontend/package.json#L9-L30)
- [frontend/src/main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)

## Telegram Bot Service
### Install Dependencies
Run dependency installation inside the `telegram_bot` directory using npm.

### Configure Bot Token
Set `TELEGRAM_BOT_TOKEN` in your environment before starting the bot. If missing, the bot throws an error at startup.

### Start the Bot
- Development: `npm run dev`

Available commands:
- `/start`: Welcome message.
- `/help`: Menu listing.
- `/barang`: Fetch barang data from the backend API.
- `/model`: Select AI model callback.
- `/clear`: Clear chat history.

The bot also handles free-text messages through a chat handler and logs unhandled errors.

**Section sources**
- [telegram_bot/package.json:5-22](file://telegram_bot/package.json#L5-L22)
- [telegram_bot/src/bot.ts:1-52](file://telegram_bot/src/bot.ts#L1-L52)

## Basic Usage Examples
### Access the Admin Interface
- Open the frontend in a browser.
- Navigate to `/admin/home` after logging in with an admin account.
- Use the sidebar to access modules such as item management, production planning, and reports.

### Create Items
- Go to `/admin/item` to manage items.
- Use the item creation form to add new items, assign divisions, and set default inventory locations.

### Create Production Orders
- Navigate to `/admin/plan-production` to plan production.
- Create a production order with one or more product variants and quantities.
- Release the order to move it into production scheduling.

### Record Daily Production Realization
- Use `/admin/realisasi-produksi` to record daily output per variant and stage.
- Track rejects and completion status for each order.

### Understand Routes and Layouts
- Public routes: landing page, label printing, QR scanning, login.
- Admin routes: dashboard, barang, item, BOM, production planning, realization, reports.
- Warehouse routes: barang, mutasi, stok-opname, item, permintaan-barang.
- Production routes: production home restricted to production and admin roles.

**Section sources**
- [frontend/src/main.tsx:57-141](file://frontend/src/main.tsx#L57-L141)
- [backend/src/app.ts:51-86](file://backend/src/app.ts#L51-L86)

## User Roles and Permissions
### Default Roles
Seed creates several roles:
- `admin`: Full access, bypasses status visibility matrix.
- `user`: Standard operator access.
- `gudang`: Warehouse access with limited status visibility.
- `produksi`: Production operator access.
- `qc`: Quality control inspector access.
- `supervisor`: Inventory supervisor access.

### Permissions
Permissions are granular and include:
- BARANG operations (view, statistics, scan, change status, generate, manage).
- MUTASI_GUDANG (warehouse movement).
- KELOLA_ITEM (item management).
- BOM_KELOLA (BOM and subassembly management).
- INVENTORY_VIEW, INVENTORY_MOVE, INVENTORY_ADJUST, INVENTORY_ADJUST_APPROVE, INVENTORY_LOCATION_MANAGE.
- QUALITY_VIEW, QUALITY_INSPECT, QUALITY_FINALIZE, QUALITY_REOPEN, QUALITY_ROUTING_MANAGE.
- REPAIR_ASSIGN, REPAIR_WORK.

### Authorization Flow
- Requests must include a valid Bearer token.
- Tokens are verified and checked against a logout blacklist.
- Role is refreshed from the database on each request.
- Permission checks enforce fine-grained access control.

```mermaid
flowchart TD
Start(["Request Received"]) --> HasToken{"Authorization header present?"}
HasToken --> |No| Unauthorized["Return 401"]
HasToken --> |Yes| VerifyToken["Verify JWT"]
VerifyToken --> Revoked{"Token revoked?"}
Revoked --> |Yes| LogoutError["Return 401 logout"]
Revoked --> |No| LoadRole["Load role from database"]
LoadRole --> AllowedRole{"Role allowed?"}
AllowedRole --> |No| Forbidden["Return 403"]
AllowedRole --> LoadAccess["Load permissions and status visibility"]
LoadAccess --> CheckPermission{"Permission allowed?"}
CheckPermission --> |No| Forbidden
CheckPermission --> |Yes| Next(["Proceed to controller"])
```

**Diagram sources**
- [backend/src/middleware/auth.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)

**Section sources**
- [backend/prisma/seed.ts:24-48](file://backend/prisma/seed.ts#L24-L48)
- [backend/prisma/seed.ts:67-181](file://backend/prisma/seed.ts#L67-L181)
- [backend/src/middleware/auth.ts:16-124](file://backend/src/middleware/auth.ts#L16-L124)

## Dependency Analysis
### Backend Dependencies
- Express for HTTP routing.
- Prisma for ORM and migrations.
- MariaDB driver and adapter for database connectivity.
- ioredis for Redis client.
- jsonwebtoken for authentication.
- cors for cross-origin requests.
- ws for WebSocket support.

### Frontend Dependencies
- React and ReactDOM for UI.
- Vite for build tooling.
- React Router for navigation.
- Capacitor for Android packaging.
- Electron for desktop packaging.

### Telegram Bot Dependencies
- Telegraf for Telegram bot framework.
- node-cron for scheduled tasks.
- dotenv for environment loading.

```mermaid
graph LR
BE_Pkg["backend/package.json"]
FE_Pkg["frontend/package.json"]
BOT_Pkg["telegram_bot/package.json"]
BE_Pkg --> Express["express"]
BE_Pkg --> Prisma["prisma + @prisma/client"]
BE_Pkg --> MariaDB["mariadb + @prisma/adapter-mariadb"]
BE_Pkg --> Redis["ioredis"]
BE_Pkg --> JWT["jsonwebtoken"]
FE_Pkg --> React["react + react-dom"]
FE_Pkg --> Vite["vite"]
FE_Pkg --> Router["react-router-dom"]
FE_Pkg --> Capacitor["@capacitor/*"]
FE_Pkg --> Electron["electron"]
BOT_Pkg --> Telegraf["telegraf"]
BOT_Pkg --> Cron["node-cron"]
```

**Diagram sources**
- [backend/package.json:22-37](file://backend/package.json#L22-L37)
- [frontend/package.json:62-119](file://frontend/package.json#L62-L119)
- [telegram_bot/package.json:13-21](file://telegram_bot/package.json#L13-L21)

**Section sources**
- [backend/package.json:22-37](file://backend/package.json#L22-L37)
- [frontend/package.json:62-119](file://frontend/package.json#L62-L119)
- [telegram_bot/package.json:13-21](file://telegram_bot/package.json#L13-L21)

## Performance Considerations
- Use Redis for caching frequently accessed data to reduce database load.
- Batch insert operations are used in seed scripts for large datasets.
- WebSocket provides real-time updates for live views and notifications.
- Keep JWT expiration reasonable to balance security and session management.
- Avoid unnecessary re-authentication by refreshing roles from the database only when needed.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
### Backend Cannot Connect to Database
- Verify `DATABASE_URL` or `DB_*` variables are correct.
- Ensure MariaDB/MySQL is running and accessible.
- Check Docker Compose ports and health checks.

### Redis Connection Errors
- Confirm `REDIS_URL` is set correctly or Redis is running locally.
- Review Redis logs for authentication or network issues.

### JWT Authentication Failures
- Ensure `JWT_SECRET` is set and matches between services.
- Check token expiration and logout blacklist behavior.

### Frontend Cannot Reach Backend
- Verify API URL configuration.
- Check CORS settings and network policies.
- Ensure backend is running on the expected port.

### Telegram Bot Startup Error
- Ensure `TELEGRAM_BOT_TOKEN` is set.
- Check network connectivity to Telegram API.

**Section sources**
- [backend/src/lib/redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [backend/src/lib/jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [telegram_bot/src/bot.ts:8-12](file://telegram_bot/src/bot.ts#L8-L12)
- [backend/docker-compose.yml:57-87](file://backend/docker-compose.yml#L57-L87)

## Conclusion
RSV Helmet provides a comprehensive manufacturing execution platform for helmet production. With a robust backend API, a role-aware React frontend, and a Telegram bot service, it supports end-to-end production workflows, inventory management, quality control, and reporting. Follow the installation steps, configure environment variables, run migrations and seeds, and use the admin interface to manage items and production orders. For issues, consult the troubleshooting guide and verify dependencies and configurations.

[No sources needed since this section summarizes without analyzing specific files]