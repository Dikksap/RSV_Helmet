# Deployment Architecture

<cite>
**Referenced Files in This Document**
- [docker-compose.prod.yml](file://docker-compose.prod.yml)
- [backend/docker-compose.yml](file://backend/docker-compose.yml)
- [frontend/docker-compose.yml](file://frontend/docker-compose.yml)
- [backend/Dockerfile](file://backend/Dockerfile)
- [backend/Dockerfile.production](file://backend/Dockerfile.production)
- [frontend/dockerfile](file://frontend/dockerfile)
- [.github/workflows/docker.yml](file://.github/workflows/docker.yml)
- [backend/src/app.ts](file://backend/src/app.ts)
- [backend/package.json](file://backend/package.json)
- [frontend/package.json](file://frontend/package.json)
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
This document describes the deployment and infrastructure design for a multi-service application consisting of:
- Backend API server (Node.js/Express)
- Database (MariaDB/MySQL)
- Redis cache
- Frontend application server (React built with Vite, served by Nginx)

The system supports two primary deployment targets:
- Development environment using local Docker Compose
- Production environment using prebuilt images from GitHub Container Registry (GHCR), orchestrated via a production-focused Docker Compose file

It also documents the CI/CD pipeline that builds and publishes container images, environment configuration management across environments, security considerations, monitoring and logging strategies, scaling recommendations, and deployment guidance for cloud and on-premise platforms.

## Project Structure
At the repository root, deployment-related artifacts are organized as follows:
- Root-level production compose file defines the production topology
- Backend directory contains development compose, Dockerfiles, and API source
- Frontend directory contains its own development compose and Dockerfile
- GitHub Actions workflow builds and pushes images to GHCR

```mermaid
graph TB
subgraph "Repository"
RootCompose["Root docker-compose.prod.yml"]
BackendDir["backend/"]
FrontendDir["frontend/"]
CI[".github/workflows/docker.yml"]
end
subgraph "Backend"
BDevCompose["backend/docker-compose.yml"]
BDevDocker["backend/Dockerfile"]
BProdDocker["backend/Dockerfile.production"]
BApp["backend/src/app.ts"]
end
subgraph "Frontend"
FDevCompose["frontend/docker-compose.yml"]
FDocker["frontend/dockerfile"]
end
RootCompose --> BProdDocker
RootCompose --> FDocker
CI --> BProdDocker
CI --> FDocker
BDevCompose --> BDevDocker
FDevCompose --> FDocker
BApp --> BDevCompose
```

**Diagram sources**
- [docker-compose.prod.yml:1-127](file://docker-compose.prod.yml#L1-L127)
- [backend/docker-compose.yml:1-130](file://backend/docker-compose.yml#L1-L130)
- [frontend/docker-compose.yml:1-19](file://frontend/docker-compose.yml#L1-L19)
- [backend/Dockerfile:1-39](file://backend/Dockerfile#L1-L39)
- [backend/Dockerfile.production:1-54](file://backend/Dockerfile.production#L1-L54)
- [frontend/dockerfile:1-41](file://frontend/dockerfile#L1-L41)
- [.github/workflows/docker.yml:1-54](file://.github/workflows/docker.yml#L1-L54)
- [backend/src/app.ts:1-90](file://backend/src/app.ts#L1-L90)

**Section sources**
- [docker-compose.prod.yml:1-127](file://docker-compose.prod.yml#L1-L127)
- [backend/docker-compose.yml:1-130](file://backend/docker-compose.yml#L1-L130)
- [frontend/docker-compose.yml:1-19](file://frontend/docker-compose.yml#L1-L19)
- [backend/Dockerfile:1-39](file://backend/Dockerfile#L1-L39)
- [backend/Dockerfile.production:1-54](file://backend/Dockerfile.production#L1-L54)
- [frontend/dockerfile:1-41](file://frontend/dockerfile#L1-L41)
- [.github/workflows/docker.yml:1-54](file://.github/workflows/docker.yml#L1-L54)

## Core Components
- Backend API server
  - Node.js Express application exposing REST endpoints under /api/*
  - Uses Prisma ORM with MariaDB adapter
  - Integrates Redis for caching
  - Supports Google OAuth via Firebase Admin SDK
  - Exposes WebSocket support through dependencies
- Database
  - MariaDB 11 container used as the relational database
  - Health-checked readiness before dependent services start
- Cache
  - Redis 7 Alpine image for session/cache usage
- Frontend
  - React application built with Vite
  - Served statically by Nginx inside a container
  - Public Firebase Web SDK values injected at build time

Key runtime characteristics:
- Backend runs migrations at startup in production
- Frontend is stateless static assets served by Nginx
- Services communicate over a shared Docker network named app

**Section sources**
- [backend/src/app.ts:1-90](file://backend/src/app.ts#L1-L90)
- [backend/package.json:22-37](file://backend/package.json#L22-L37)
- [docker-compose.prod.yml:9-53](file://docker-compose.prod.yml#L9-L53)
- [docker-compose.prod.yml:73-116](file://docker-compose.prod.yml#L73-L116)
- [frontend/dockerfile:33-41](file://frontend/dockerfile#L33-L41)

## Architecture Overview
The production deployment consists of four main services connected via a bridge network:
- Backend API server listens on port 8000
- Frontend Nginx serves on port 80
- MariaDB provides persistent storage
- Redis provides caching

```mermaid
graph TB
Client["Client Browser"]
FE["Frontend Nginx<br/>Port 80"]
BE["Backend API<br/>Express + Prisma<br/>Port 8000"]
DB["MariaDB 11<br/>Port 3306"]
RC["Redis 7 Alpine"]
Client --> FE
FE --> BE
BE --> DB
BE --> RC
subgraph "Docker Network: app"
FE
BE
DB
RC
end
```

**Diagram sources**
- [docker-compose.prod.yml:9-53](file://docker-compose.prod.yml#L9-L53)
- [docker-compose.prod.yml:56-70](file://docker-compose.prod.yml#L56-L70)
- [docker-compose.prod.yml:73-116](file://docker-compose.prod.yml#L73-L116)
- [docker-compose.prod.yml:119-127](file://docker-compose.prod.yml#L119-L127)

## Detailed Component Analysis

### Backend API Server
Responsibilities:
- HTTP API routing under /api/*
- Authentication and authorization flows
- Data access via Prisma ORM against MariaDB
- Caching and optional real-time features via Redis and WebSocket libraries

Runtime behavior:
- Development Dockerfile generates Prisma client and starts dev server with hot reload
- Production Dockerfile compiles TypeScript, generates Prisma client, installs production-only dependencies, and runs migrations before starting the process
- Healthcheck endpoint validates basic API availability

```mermaid
flowchart TD
Start(["Container Start"]) --> Generate["Generate Prisma Client"]
Generate --> BuildCheck{"Production Image?"}
BuildCheck --> |Yes| Migrate["Run Prisma Migrations"]
BuildCheck --> |No| DevStart["Start Dev Server"]
Migrate --> Run["Start Express App"]
DevStart --> End(["Ready"])
Run --> End
```

**Diagram sources**
- [backend/Dockerfile:30-39](file://backend/Dockerfile#L30-L39)
- [backend/Dockerfile.production:48-54](file://backend/Dockerfile.production#L48-L54)

Environment variables and secrets:
- DATABASE_URL and DB_* variables connect to MariaDB
- REDIS_URL connects to Redis
- JWT_SECRET and JWT_EXPIRES_IN control authentication tokens
- Firebase Admin settings use project ID and service account path mounted read-only

Security notes:
- Service account JSON is mounted read-only into the container
- Non-root user is used in production image
- Uploads directory ownership is set for non-root writes

**Section sources**
- [backend/Dockerfile:1-39](file://backend/Dockerfile#L1-L39)
- [backend/Dockerfile.production:1-54](file://backend/Dockerfile.production#L1-L54)
- [docker-compose.prod.yml:16-50](file://docker-compose.prod.yml#L16-L50)
- [backend/src/app.ts:41-89](file://backend/src/app.ts#L41-L89)

### Database (MariaDB/MySQL)
Characteristics:
- MariaDB 11 image configured with timezone Asia/Jakarta
- Persistent data volume for database files
- Healthcheck ensures InnoDB initialization and connectivity before dependents start

Operational notes:
- Root credentials and database name are provided via environment variables
- Timezone command flag aligns database time with application timezone

Scaling considerations:
- For high availability, consider managed MariaDB or Galera clusters
- Tune InnoDB buffers and connection limits based on workload

**Section sources**
- [docker-compose.prod.yml:73-97](file://docker-compose.prod.yml#L73-L97)
- [backend/docker-compose.yml:57-87](file://backend/docker-compose.yml#L57-L87)

### Redis Cache
Characteristics:
- Redis 7 Alpine image for lightweight caching
- Persistent data volume for cache durability
- Healthcheck uses redis-cli ping

Operational notes:
- Used for caching and potentially sessions or rate limiting
- Ensure appropriate memory policies and eviction strategies per workload

Scaling considerations:
- Use Redis Sentinel or managed Redis for HA
- Monitor memory usage and slow logs

**Section sources**
- [docker-compose.prod.yml:100-116](file://docker-compose.prod.yml#L100-L116)
- [backend/docker-compose.yml:106-126](file://backend/docker-compose.yml#L106-L126)

### Frontend Application Server
Characteristics:
- Two-stage build: builder compiles React/Vite assets; nginx serves static files
- Public Firebase Web SDK values injected via build args during CI
- Exposes port 80 for HTTP traffic

Operational notes:
- Environment variables for Firebase Web SDK are public and should be set as repository variables in CI
- Nginx configuration serves the built frontend assets

Scaling considerations:
- Stateless static assets scale horizontally easily behind a reverse proxy or CDN
- Consider CDN offloading for global distribution

**Section sources**
- [frontend/dockerfile:1-41](file://frontend/dockerfile#L1-L41)
- [frontend/docker-compose.yml:1-19](file://frontend/docker-compose.yml#L1-L19)

### CI/CD Pipeline
Pipeline responsibilities:
- Triggered on push to master branch
- Logs in to GHCR
- Builds backend production image and frontend image
- Publishes tagged images including latest and commit SHA

Build inputs:
- Backend uses backend/Dockerfile.production
- Frontend uses frontend/dockerfile with public Firebase Web SDK build args

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant GH as "GitHub"
participant CI as "Actions Runner"
participant GHCR as "GHCR"
Dev->>GH : Push to master
GH->>CI : Trigger workflow
CI->>GHCR : Login
CI->>CI : Build backend image
CI->>GHCR : Push backend image
CI->>CI : Build frontend image
CI->>GHCR : Push frontend image
```

**Diagram sources**
- [.github/workflows/docker.yml:1-54](file://.github/workflows/docker.yml#L1-L54)

**Section sources**
- [.github/workflows/docker.yml:1-54](file://.github/workflows/docker.yml#L1-L54)

## Dependency Analysis
Service dependency graph in production:
- Frontend depends on Backend
- Backend depends on Database and Redis
- All services share the app network

```mermaid
graph LR
FE["Frontend"] --> BE["Backend"]
BE --> DB["Database"]
BE --> RC["Redis"]
```

**Diagram sources**
- [docker-compose.prod.yml:40-44](file://docker-compose.prod.yml#L40-L44)
- [docker-compose.prod.yml:63-65](file://docker-compose.prod.yml#L63-L65)

Development compose additional tooling:
- phpMyAdmin for database administration
- Bind mounts for live code editing and generated Prisma client isolation

**Section sources**
- [backend/docker-compose.yml:89-104](file://backend/docker-compose.yml#L89-L104)
- [backend/docker-compose.yml:37-47](file://backend/docker-compose.yml#L37-L47)

## Performance Considerations
- Backend
  - Use production image with compiled assets and minimal dependencies
  - Enable healthchecks and ensure migration completion before serving traffic
  - Tune Prisma connection pooling and MariaDB connection limits
- Database
  - Allocate sufficient CPU and memory for InnoDB operations
  - Configure appropriate buffer pool size and log file sizes
- Redis
  - Set maxmemory and eviction policy according to cache patterns
  - Persist data if cache durability is required
- Frontend
  - Serve static assets via Nginx or CDN
  - Minimize payload size and leverage browser caching headers

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Backend cannot connect to database
  - Verify DATABASE_URL and DB_* environment variables
  - Confirm MariaDB healthcheck passes before backend starts
- Redis connectivity failures
  - Check REDIS_URL and Redis healthcheck status
- Frontend build fails due to missing Firebase Web SDK variables
  - Ensure public Firebase variables are set as repository variables in CI
- Upload permission errors
  - Ensure uploads directory ownership allows non-root user writes in production image
- Migration failures
  - Review migration logs and ensure schema changes are compatible

Operational checks:
- Validate healthcheck endpoints for backend and Redis
- Inspect container logs for startup errors
- Verify network connectivity between services within the app network

**Section sources**
- [docker-compose.prod.yml:88-93](file://docker-compose.prod.yml#L88-L93)
- [docker-compose.prod.yml:107-111](file://docker-compose.prod.yml#L107-L111)
- [backend/Dockerfile.production:50-53](file://backend/Dockerfile.production#L50-L53)
- [.github/workflows/docker.yml:43-51](file://.github/workflows/docker.yml#L43-L51)

## Conclusion
The deployment architecture leverages Docker Compose for both development and production, with clear separation between local development tooling and production-grade containers. The CI/CD pipeline automates image building and publishing to GHCR, enabling consistent deployments. Security is addressed through read-only secret mounts, non-root runtime users, and environment-based configuration. Monitoring and logging can be extended by integrating platform-native observability tools and centralized log aggregation. Scaling is supported through horizontal scaling of stateless services and managed database/cache solutions.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Environment Configuration Management
- Development
  - Variables defined in backend/docker-compose.yml and frontend/docker-compose.yml
  - Local secrets mounted from ../secrets
- Production
  - Variables defined in docker-compose.prod.yml
  - Secrets such as JWT and Firebase service account handled via environment variables and read-only volumes
- CI/CD
  - Public Firebase Web SDK values passed as build args in .github/workflows/docker.yml

**Section sources**
- [backend/docker-compose.yml:10-35](file://backend/docker-compose.yml#L10-L35)
- [docker-compose.prod.yml:16-39](file://docker-compose.prod.yml#L16-L39)
- [.github/workflows/docker.yml:43-51](file://.github/workflows/docker.yml#L43-L51)

### Infrastructure Requirements
- Compute
  - Sufficient CPU and memory for Node.js backend, Nginx frontend, MariaDB, and Redis
- Storage
  - Persistent volumes for MariaDB and Redis data
  - Volume for backend uploads
- Networking
  - Internal bridge network for service communication
  - Host ports exposed for frontend (80) and backend (8000)

**Section sources**
- [docker-compose.prod.yml:119-127](file://docker-compose.prod.yml#L119-L127)
- [docker-compose.prod.yml:13-14](file://docker-compose.prod.yml#L13-L14)
- [docker-compose.prod.yml:60-61](file://docker-compose.prod.yml#L60-L61)

### Scaling Considerations
- Horizontal scaling
  - Frontend and backend can scale out behind a load balancer
  - Stateful services (database, Redis) should use managed or clustered solutions
- Resource allocation
  - Adjust container resource limits and requests based on observed usage
- High availability
  - Use managed databases and caches with replication and failover
  - Implement healthchecks and rolling updates

[No sources needed since this section provides general guidance]

### Monitoring and Logging Strategies
- Backend
  - Use structured logging and export to centralized log aggregator
  - Expose metrics endpoints if applicable
- Database
  - Enable slow query logs and performance schema
  - Monitor connection counts and buffer pool utilization
- Redis
  - Monitor memory usage, evictions, and latency
- Frontend
  - Track error rates and performance metrics via browser analytics and CDN logs

[No sources needed since this section provides general guidance]

### Security Considerations
- Secret management
  - Mount Firebase service account read-only
  - Store JWT secrets in environment variables or secret managers
- Network security
  - Restrict internal service exposure to the app network
  - Avoid exposing database and Redis directly to host networks
- Container isolation
  - Run backend as non-root user in production
  - Use minimal base images and prune unnecessary dependencies

**Section sources**
- [docker-compose.prod.yml:47-50](file://docker-compose.prod.yml#L47-L50)
- [backend/Dockerfile.production:46-46](file://backend/Dockerfile.production#L46-L46)
- [docker-compose.prod.yml:119-121](file://docker-compose.prod.yml#L119-L121)

### Deployment Guides

#### Cloud Deployments
- Container registry
  - Images published to GHCR via CI/CD
- Orchestration
  - Use docker compose commands to pull and run production stack
  - On Kubernetes, translate compose services into Deployments and Services
- Secrets
  - Inject JWT and Firebase service account via platform secret stores
- Networking
  - Configure ingress controller to route frontend and backend traffic

**Section sources**
- [.github/workflows/docker.yml:27-54](file://.github/workflows/docker.yml#L27-L54)
- [docker-compose.prod.yml:1-6](file://docker-compose.prod.yml#L1-L6)

#### On-Premise Installations
- Prerequisites
  - Docker and Docker Compose installed
  - Persistent storage provisioned for database and cache
- Steps
  - Place secrets in the expected location and mount read-only
  - Start production stack using docker compose
- Maintenance
  - Back up MariaDB volumes regularly
  - Rotate secrets and update images as needed

**Section sources**
- [docker-compose.prod.yml:47-50](file://docker-compose.prod.yml#L47-L50)
- [docker-compose.prod.yml:85-86](file://docker-compose.prod.yml#L85-L86)
- [docker-compose.prod.yml:104-105](file://docker-compose.prod.yml#L104-L105)