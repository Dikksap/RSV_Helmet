# Deployment & Operations

<cite>
**Referenced Files in This Document**
- [docker-compose.prod.yml](file://docker-compose.prod.yml)
- [backend/Dockerfile](file://backend/Dockerfile)
- [backend/Dockerfile.production](file://backend/Dockerfile.production)
- [backend/docker-compose.yml](file://backend/docker-compose.yml)
- [frontend/docker-compose.yml](file://frontend/docker-compose.yml)
- [frontend/dockerfile](file://frontend/dockerfile)
- [.github/workflows/docker.yml](file://.github/workflows/docker.yml)
- [backend/package.json](file://backend/package.json)
- [frontend/package.json](file://frontend/package.json)
- [backend/src/lib/firebase.ts](file://backend/src/lib/firebase.ts)
- [backend/src/lib/jwt.ts](file://backend/src/lib/jwt.ts)
- [backend/src/lib/prisma.ts](file://backend/src/lib/prisma.ts)
- [backend/src/lib/redis.ts](file://backend/src/lib/redis.ts)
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
This document provides comprehensive deployment and operations guidance for RSV Helmet, focusing on Docker-based deployment with docker-compose for development and production, CI/CD automation via GitHub Actions, environment configuration and secrets management, monitoring and logging strategies, health checks, operational procedures, scaling considerations, backup and recovery, maintenance tasks, troubleshooting, and performance tuning.

The system consists of:
- Backend API (Node.js + TypeScript, Prisma ORM, MariaDB, Redis)
- Frontend SPA (React + Vite, served by Nginx)
- CI/CD pipeline that builds and publishes Docker images to GitHub Container Registry (GHCR)
- Production compose file orchestrating backend, frontend, database, and cache services

## Project Structure
At a high level, the repository contains:
- backend: API server, Prisma schema/migrations, Dockerfiles, and development compose
- frontend: React application, Nginx serving, and development compose
- .github/workflows: GitHub Actions workflow for building and pushing Docker images
- docker-compose.prod.yml: Production orchestration using prebuilt images from GHCR

```mermaid
graph TB
subgraph "CI/CD"
GHA["GitHub Actions<br/>Build & Push Images"]
end
subgraph "Production Orchestration"
PROD_COMPOSE["docker-compose.prod.yml"]
FRONT["Frontend Nginx<br/>Port 80"]
BACK["Backend API<br/>Port 8000"]
DB["MariaDB<br/>Port 3306"]
REDIS["Redis<br/>Port 6379"]
end
GHA --> |Pushes images| GHCR["GHCR"]
PROD_COMPOSE --> FRONT
PROD_COMPOSE --> BACK
PROD_COMPOSE --> DB
PROD_COMPOSE --> REDIS
FRONT --> BACK
BACK --> DB
BACK --> REDIS
```

**Diagram sources**
- [.github/workflows/docker.yml:1-54](file://.github/workflows/docker.yml#L1-L54)
- [docker-compose.prod.yml:1-127](file://docker-compose.prod.yml#L1-L127)

**Section sources**
- [docker-compose.prod.yml:1-127](file://docker-compose.prod.yml#L1-L127)
- [backend/docker-compose.yml:1-130](file://backend/docker-compose.yml#L1-L130)
- [frontend/docker-compose.yml:1-19](file://frontend/docker-compose.yml#L1-L19)

## Core Components
- Backend API container
  - Development image built from backend/Dockerfile
  - Production image built from backend/Dockerfile.production
  - Entrypoint runs Prisma migrations and starts the compiled API
- Frontend container
  - Built with Vite and served by Nginx
  - Public Firebase Web SDK values injected at build time via build args
- Database
  - MariaDB 11 with healthcheck and timezone configured
- Cache
  - Redis 7 Alpine with healthcheck
- Secrets
  - Firebase service account mounted read-only into backend container
  - JWT secret and expiration managed via environment variables

Key runtime behaviors:
- Backend loads environment variables explicitly via dotenv in multiple modules
- Prisma client uses MariaDB adapter with connection pooling
- Redis client connects lazily with retry settings
- Firebase Admin SDK validates ID tokens and supports inline or file-based service accounts

**Section sources**
- [backend/Dockerfile:1-39](file://backend/Dockerfile#L1-L39)
- [backend/Dockerfile.production:1-54](file://backend/Dockerfile.production#L1-L54)
- [frontend/dockerfile:1-41](file://frontend/dockerfile#L1-L41)
- [backend/src/lib/prisma.ts:1-22](file://backend/src/lib/prisma.ts#L1-L22)
- [backend/src/lib/redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [backend/src/lib/firebase.ts:1-192](file://backend/src/lib/firebase.ts#L1-L192)

## Architecture Overview
The production architecture is orchestrated by docker-compose.prod.yml. The frontend serves static assets over HTTP and proxies requests to the backend API. The backend depends on MariaDB and Redis for persistence and caching. Healthchecks ensure proper startup ordering.

```mermaid
sequenceDiagram
participant Client as "Client Browser"
participant Frontend as "Nginx Frontend"
participant Backend as "API Server"
participant DB as "MariaDB"
participant Cache as "Redis"
Client->>Frontend : GET / (static assets)
Frontend-->>Client : HTML/JS/CSS
Client->>Frontend : POST /api/* (XHR/Fetch)
Frontend->>Backend : Forward request
Backend->>DB : Query/Mutation
DB-->>Backend : Result
Backend->>Cache : Read/Write session/cache
Cache-->>Backend : Status/Data
Backend-->>Frontend : JSON response
Frontend-->>Client : Response
```

**Diagram sources**
- [docker-compose.prod.yml:7-70](file://docker-compose.prod.yml#L7-L70)
- [backend/Dockerfile.production:50-54](file://backend/Dockerfile.production#L50-L54)

**Section sources**
- [docker-compose.prod.yml:7-70](file://docker-compose.prod.yml#L7-L70)
- [backend/Dockerfile.production:50-54](file://backend/Dockerfile.production#L50-L54)

## Detailed Component Analysis

### Docker Compose (Development)
- Services: api, db, phpmyadmin, redis
- Bind mounts for live code editing and generated artifacts
- Exposes ports for local access
- Healthchecks for db and redis to control dependency startup

Operational notes:
- Use backend/scripts and package.json scripts to manage migrations and seeds inside containers
- phpMyAdmin is available for manual DB inspection during development

**Section sources**
- [backend/docker-compose.yml:1-130](file://backend/docker-compose.yml#L1-L130)
- [backend/package.json:5-20](file://backend/package.json#L5-L20)

### Docker Compose (Production)
- Pulls prebuilt images from GHCR
- Exposes frontend on port 80 and backend on port 8000
- Mounts persistent volumes for MariaDB data, Redis data, and uploads
- Mounts Firebase service account read-only
- Uses healthchecks to enforce startup order

Operational notes:
- Ensure secrets directory exists with firebase-service-account.json
- Set required environment variables before starting services

**Section sources**
- [docker-compose.prod.yml:1-127](file://docker-compose.prod.yml#L1-L127)

### Backend Dockerfiles
- Development Dockerfile
  - Installs system dependencies and sets timezone
  - Installs npm dependencies
  - Generates Prisma client and starts dev server with hot reload
- Production Dockerfile
  - Multi-stage build: compile TypeScript and generate Prisma client
  - Minimal runtime image with only production dependencies
  - Runs Prisma migrations on startup and starts the compiled API
  - Includes HEALTHCHECK probing the API root endpoint

Operational notes:
- Migrations are applied at runtime in production
- Upload directories are created with appropriate ownership for non-root user

**Section sources**
- [backend/Dockerfile:1-39](file://backend/Dockerfile#L1-L39)
- [backend/Dockerfile.production:1-54](file://backend/Dockerfile.production#L1-L54)

### Frontend Dockerfile
- Builder stage compiles React app with Vite
- Injects public Firebase Web SDK values via build args
- Nginx stage serves built assets
- Exposes port 80

Operational notes:
- Public Firebase Web SDK values should be set as repository variables in GitHub Actions
- Build args are unset if empty to avoid overriding .env.production values

**Section sources**
- [frontend/dockerfile:1-41](file://frontend/dockerfile#L1-L41)
- [.github/workflows/docker.yml:37-54](file://.github/workflows/docker.yml#L37-L54)

### CI/CD Pipeline (GitHub Actions)
- Triggers on push to master
- Logs in to GHCR
- Builds and pushes backend and frontend images with tags latest and commit SHA
- Passes public Firebase Web SDK build args from repository variables

Operational notes:
- Configure repository variables for public Firebase Web SDK values
- Ensure GITHUB_TOKEN has write permissions to packages

**Section sources**
- [.github/workflows/docker.yml:1-54](file://.github/workflows/docker.yml#L1-L54)

### Environment Configuration and Secrets
- Backend environment variables include database connection details, Redis URL, upload directory, JWT settings, and Firebase Admin configuration
- Firebase Admin supports two methods:
  - Inline JSON via FIREBASE_SERVICE_ACCOUNT_JSON
  - File path via FIREBASE_SERVICE_ACCOUNT_PATH (mounted read-only in production)
- JWT signing and verification use JWT_SECRET and JWT_EXPIRES_IN
- Prisma client reads DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
- Redis client reads REDIS_URL

Operational notes:
- Do not commit secrets; use environment variables or mounted files
- Validate FIREBASE_PROJECT_ID matches service account project_id

**Section sources**
- [docker-compose.prod.yml:16-50](file://docker-compose.prod.yml#L16-L50)
- [backend/src/lib/firebase.ts:61-124](file://backend/src/lib/firebase.ts#L61-L124)
- [backend/src/lib/jwt.ts:1-21](file://backend/src/lib/jwt.ts#L1-L21)
- [backend/src/lib/prisma.ts:10-17](file://backend/src/lib/prisma.ts#L10-L17)
- [backend/src/lib/redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)

### Health Checks and Startup Ordering
- MariaDB healthcheck uses healthcheck.sh with connect and innodb_initialized flags
- Redis healthcheck uses redis-cli ping
- Backend HEALTHCHECK probes the API root endpoint
- Compose depends_on conditions ensure services start in correct order

Operational notes:
- Monitor healthcheck logs to diagnose slow startup or connectivity issues

**Section sources**
- [docker-compose.prod.yml:73-116](file://docker-compose.prod.yml#L73-L116)
- [backend/Dockerfile.production:50-54](file://backend/Dockerfile.production#L50-L54)

## Dependency Analysis
The following diagram shows key runtime dependencies between components and their configuration points.

```mermaid
graph LR
FE["Frontend (Nginx)"] --> BE["Backend API"]
BE --> DB["MariaDB"]
BE --> RD["Redis"]
BE --> FB["Firebase Admin"]
ENV[".env / Compose Env"] --> BE
ENV --> DB
ENV --> RD
SECRETS["Secrets (JWT, Firebase SA)"] --> BE
```

**Diagram sources**
- [docker-compose.prod.yml:16-50](file://docker-compose.prod.yml#L16-L50)
- [backend/src/lib/prisma.ts:10-17](file://backend/src/lib/prisma.ts#L10-L17)
- [backend/src/lib/redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [backend/src/lib/firebase.ts:61-124](file://backend/src/lib/firebase.ts#L61-L124)

**Section sources**
- [docker-compose.prod.yml:16-50](file://docker-compose.prod.yml#L16-L50)
- [backend/src/lib/prisma.ts:10-17](file://backend/src/lib/prisma.ts#L10-L17)
- [backend/src/lib/redis.ts:1-18](file://backend/src/lib/redis.ts#L1-L18)
- [backend/src/lib/firebase.ts:61-124](file://backend/src/lib/firebase.ts#L61-L124)

## Performance Considerations
- Connection pooling: Prisma MariaDB adapter uses a limited connection pool; tune based on workload
- Redis lazy connection and retries: Helps resilience under transient failures
- Image size: Production backend image excludes dev dependencies and uses multi-stage build
- Timezone consistency: All services set TZ to Asia/Jakarta to avoid timestamp discrepancies
- Static asset delivery: Frontend served by Nginx for efficient static content delivery

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

Common issues and resolutions:
- MariaDB not ready
  - Symptom: Backend fails to connect on startup
  - Action: Check MariaDB healthcheck logs and ensure healthcheck.sh is available
  - Reference: [docker-compose.prod.yml:88-92](file://docker-compose.prod.yml#L88-L92)

- Redis connectivity errors
  - Symptom: Backend logs Redis error messages
  - Action: Verify REDIS_URL and network connectivity; check Redis healthcheck
  - Reference: [backend/src/lib/redis.ts:9-15](file://backend/src/lib/redis.ts#L9-L15), [docker-compose.prod.yml:107-111](file://docker-compose.prod.yml#L107-L111)

- Firebase Admin configuration errors
  - Symptom: Errors indicating invalid credentials or mismatched project ID
  - Action: Ensure FIREBASE_SERVICE_ACCOUNT_PATH points to a valid JSON file and FIREBASE_PROJECT_ID matches the service account’s project_id
  - Reference: [backend/src/lib/firebase.ts:61-124](file://backend/src/lib/firebase.ts#L61-L124)

- JWT token validation failures
  - Symptom: Unauthorized responses due to missing or incorrect JWT_SECRET
  - Action: Confirm JWT_SECRET is set and consistent across deployments
  - Reference: [backend/src/lib/jwt.ts:4-5](file://backend/src/lib/jwt.ts#L4-L5)

- Prisma migration failures
  - Symptom: Backend fails to start due to migration issues
  - Action: Review migration logs and ensure DATABASE_URL is correct; run migrate deploy manually if needed
  - Reference: [backend/Dockerfile.production:50-54](file://backend/Dockerfile.production#L50-L54)

- Frontend build fails due to missing Firebase Web SDK variables
  - Symptom: Build step fails when public Firebase variables are not provided
  - Action: Set repository variables for public Firebase Web SDK values in GitHub Actions
  - Reference: [.github/workflows/docker.yml:45-51](file://.github/workflows/docker.yml#L45-L51)

**Section sources**
- [docker-compose.prod.yml:88-111](file://docker-compose.prod.yml#L88-L111)
- [backend/src/lib/redis.ts:9-15](file://backend/src/lib/redis.ts#L9-L15)
- [backend/src/lib/firebase.ts:61-124](file://backend/src/lib/firebase.ts#L61-L124)
- [backend/src/lib/jwt.ts:4-5](file://backend/src/lib/jwt.ts#L4-L5)
- [backend/Dockerfile.production:50-54](file://backend/Dockerfile.production#L50-L54)
- [.github/workflows/docker.yml:45-51](file://.github/workflows/docker.yml#L45-L51)

## Conclusion
RSV Helmet’s deployment model leverages Docker and docker-compose for both development and production, with GitHub Actions automating image builds and publishing. Production relies on prebuilt images, explicit environment configuration, and mounted secrets for secure operation. Healthchecks and dependency ordering improve reliability, while clear separation of concerns across frontend, backend, database, and cache simplifies scaling and maintenance.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Step-by-Step Deployment Guides

- Development
  - Navigate to backend directory
  - Start services using docker-compose
  - Access API on port 8000 and phpMyAdmin on port 8080
  - Run migrations and seeds using package.json scripts

- Staging
  - Mirror production compose with staging-specific environment variables
  - Use separate volumes and networks to isolate data
  - Apply migrations and verify healthchecks

- Production
  - Ensure secrets directory exists with firebase-service-account.json
  - Set required environment variables (JWT_SECRET, Firebase variables)
  - Pull and start services using docker-compose.prod.yml
  - Verify frontend on port 80 and backend on port 8000

**Section sources**
- [backend/docker-compose.yml:1-130](file://backend/docker-compose.yml#L1-L130)
- [docker-compose.prod.yml:1-127](file://docker-compose.prod.yml#L1-L127)
- [backend/package.json:5-20](file://backend/package.json#L5-L20)

### Monitoring and Logging Strategies
- Application logs: Inspect container stdout/stderr for API, Redis, and MariaDB logs
- Healthchecks: Use docker inspect to review health status of services
- Metrics: Integrate application-level metrics collection (e.g., Prometheus) into backend
- Centralized logging: Ship logs to a log aggregator (e.g., Loki, ELK)

[No sources needed since this section provides general guidance]

### Scaling Considerations
- Horizontal scaling: Run multiple backend replicas behind a reverse proxy
- Database scaling: Consider read replicas and connection pooling tuning
- Cache scaling: Use managed Redis or cluster mode for higher throughput
- Storage: Persist uploads on shared storage or object storage for stateless backends

[No sources needed since this section provides general guidance]

### Backup and Recovery Procedures
- Database backups: Schedule regular mysqldump or native MariaDB backups to external storage
- Redis snapshots: Enable RDB/AOF persistence and back up volume data
- Uploads: Back up uploads_data volume regularly
- Recovery: Restore database dumps, rehydrate Redis snapshots, and mount uploads volume

**Section sources**
- [docker-compose.prod.yml:124-127](file://docker-compose.prod.yml#L124-L127)

### Maintenance Tasks
- Rotate secrets: Update JWT_SECRET and Firebase service account securely
- Update images: Rebuild and publish new images via CI/CD, then redeploy
- Database migrations: Apply migrations during zero-downtime deployments
- Cleanup: Remove unused images and prune Docker resources periodically

**Section sources**
- [.github/workflows/docker.yml:1-54](file://.github/workflows/docker.yml#L1-L54)
- [docker-compose.prod.yml:1-127](file://docker-compose.prod.yml#L1-L127)