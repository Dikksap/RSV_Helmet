# Testing Strategy & Implementation

<cite>
**Referenced Files in This Document**
- [backend/vitest.config.ts](file://backend/vitest.config.ts)
- [backend/package.json](file://backend/package.json)
- [frontend/package.json](file://frontend/package.json)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [backend/tests/auth.test.ts](file://backend/tests/auth.test.ts)
- [backend/tests/barang.test.ts](file://backend/tests/barang.test.ts)
- [backend/tests/inventory-routes.test.ts](file://backend/tests/inventory-routes.test.ts)
- [backend/tests/bom-model.test.ts](file://backend/tests/bom-model.test.ts)
- [backend/tests/production-order-model.test.ts](file://backend/tests/production-order-model.test.ts)
- [frontend/src/api/auth.test.ts](file://frontend/src/api/auth.test.ts)
- [frontend/src/lib/firebase.test.ts](file://frontend/src/lib/firebase.test.ts)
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
This document explains the testing strategy for the RSV Helmet system, covering both backend and frontend applications. It focuses on Vitest-based unit, integration, and end-to-end testing practices, including test organization, naming conventions, mocking strategies, data management, coverage expectations, CI considerations, and performance testing guidance. The goal is to make testing approachable while maintaining high quality and reliability across the codebase.

## Project Structure
The repository contains two primary application layers with separate test suites:
- Backend (Express API): Tests live under backend/tests and use Vitest with Supertest for HTTP integration tests and vi.mock for dependency isolation.
- Frontend (React + Vite): Tests live alongside source files using Vitest within the Vite ecosystem.

```mermaid
graph TB
subgraph "Backend"
BConf["vitest.config.ts"]
BPkg["package.json"]
BTests["tests/*.test.ts"]
end
subgraph "Frontend"
FConf["vite.config.ts"]
FPkg["package.json"]
FTests["src/**/*.test.*"]
end
BConf --> BTests
BPkg --> BTests
FConf --> FTests
FPkg --> FTests
```

**Diagram sources**
- [backend/vitest.config.ts:1-10](file://backend/vitest.config.ts#L1-L10)
- [backend/package.json:1-55](file://backend/package.json#L1-L55)
- [frontend/vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [frontend/package.json:1-122](file://frontend/package.json#L1-L122)

**Section sources**
- [backend/vitest.config.ts:1-10](file://backend/vitest.config.ts#L1-L10)
- [backend/package.json:1-55](file://backend/package.json#L1-L55)
- [frontend/vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [frontend/package.json:1-122](file://frontend/package.json#L1-L122)

## Core Components
- Test runner: Vitest is used in both backend and frontend.
- Backend scripts: npm test runs vitest run; npm run test:watch runs vitest in watch mode.
- Frontend scripts: npm test runs vitest run.
- Backend configuration: includes test file patterns, dotenv setup, and timezone environment.
- Frontend configuration: Vite config for React, Tailwind, and build options; Vitest is integrated via Vite.

Key responsibilities:
- Backend: Integration tests for routes/controllers, unit tests for models and business logic, mocks for external services (Redis, Prisma, WebSocket).
- Frontend: Unit tests for utility functions and small components; optional UI tests can be added later.

**Section sources**
- [backend/package.json:5-10](file://backend/package.json#L5-L10)
- [frontend/package.json:9-19](file://frontend/package.json#L9-L19)
- [backend/vitest.config.ts:1-10](file://backend/vitest.config.ts#L1-L10)
- [frontend/vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)

## Architecture Overview
The testing architecture follows a layered approach:
- Unit tests validate pure business logic and utilities without side effects.
- Integration tests exercise controllers/routes with mocked dependencies.
- End-to-end tests cover critical user workflows through real or simulated browser interactions.

```mermaid
graph LR
UT["Unit Tests<br/>Models, Utils"] --> IT["Integration Tests<br/>Controllers/Routes"]
IT --> E2E["End-to-End Tests<br/>Critical Workflows"]
subgraph "Backend"
UTB["Model Tests"]
ITB["Route Tests"]
end
subgraph "Frontend"
UTF["Utility/Component Tests"]
ITF["API Layer Tests"]
end
UTB --> ITB
UTF --> ITF
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

## Detailed Component Analysis

### Backend Testing Strategy

#### Test Organization and Naming Conventions
- All backend tests are located under backend/tests.
- File names follow feature or domain boundaries and end with .test.ts.
- Examples include auth, barang, inventory, bom, production-order, and more.

Coverage highlights:
- Authentication and authorization middleware.
- Barang endpoints (list, generate, scan, status updates, statistics).
- Inventory route contracts.
- Model-level logic for BOM and production orders.

**Section sources**
- [backend/tests/auth.test.ts:1-655](file://backend/tests/auth.test.ts#L1-L655)
- [backend/tests/barang.test.ts:1-800](file://backend/tests/barang.test.ts#L1-L800)
- [backend/tests/inventory-routes.test.ts:1-72](file://backend/tests/inventory-routes.test.ts#L1-L72)
- [backend/tests/bom-model.test.ts:1-164](file://backend/tests/bom-model.test.ts#L1-L164)
- [backend/tests/production-order-model.test.ts:1-32](file://backend/tests/production-order-model.test.ts#L1-L32)

#### Mocking Strategies for External Dependencies
Common patterns:
- Route/controller tests mock model modules and middleware to isolate behavior.
- Redis operations are mocked to simulate token blacklisting and existence checks.
- WebSocket broadcast calls are mocked to verify event emission without network overhead.
- Prisma client is hoisted and mocked at module level for transactional model tests.

Examples:
- Auth tests mock user and role models, Redis, and JWT helpers to validate login, logout, profile update, and middleware behavior.
- Barang tests mock model functions and helpers to assert validation, broadcasting, and response shapes.
- Inventory route tests mock controller handlers to ensure endpoint contracts remain stable.
- BOM model tests mock Prisma transactions to verify conflict resolution and hierarchical item creation.
- Production order model tests mock raw queries to validate SQL generation constraints.

```mermaid
flowchart TD
Start(["Test Entry"]) --> MockDeps["Mock Dependencies<br/>models, redis, prisma, websocket"]
MockDeps --> BuildApp["Build Express App<br/>Mount Router"]
BuildApp --> SendReq["Send HTTP Request<br/>via Supertest"]
SendReq --> AssertResp["Assert Status, Body, Side Effects"]
AssertResp --> End(["Test Complete"])
```

**Diagram sources**
- [backend/tests/auth.test.ts:1-655](file://backend/tests/auth.test.ts#L1-L655)
- [backend/tests/barang.test.ts:1-800](file://backend/tests/barang.test.ts#L1-L800)
- [backend/tests/inventory-routes.test.ts:1-72](file://backend/tests/inventory-routes.test.ts#L1-L72)
- [backend/tests/bom-model.test.ts:1-164](file://backend/tests/bom-model.test.ts#L1-L164)
- [backend/tests/production-order-model.test.ts:1-32](file://backend/tests/production-order-model.test.ts#L1-L32)

#### Unit Testing Approach for Business Logic
Focus areas:
- BOM creation and conflict handling, including subassembly updates and item hierarchy.
- Production order finish-good counts and SQL query correctness.
- Utility functions and helpers validated by direct function calls.

Best practices demonstrated:
- Use vi.hoisted to create isolated mock objects per test file.
- Replace Prisma methods with controlled implementations to simulate database outcomes.
- Assert both return values and internal calls (e.g., transaction usage, query SQL content).

**Section sources**
- [backend/tests/bom-model.test.ts:1-164](file://backend/tests/bom-model.test.ts#L1-L164)
- [backend/tests/production-order-model.test.ts:1-32](file://backend/tests/production-order-model.test.ts#L1-L32)

#### Integration Testing for API Endpoints
Approach:
- Mount routers into an in-memory Express app.
- Use Supertest to send requests and assert responses.
- Validate input validation, error codes, and side effects like broadcasts.

Highlights:
- Auth endpoints: login, logout, profile update, protected routes, permission checks.
- Barang endpoints: list filters, pagination, date ranges, scanning, bulk operations, stats.
- Inventory endpoints: ledger, movements, adjustments, mapping endpoints.

**Section sources**
- [backend/tests/auth.test.ts:1-655](file://backend/tests/auth.test.ts#L1-L655)
- [backend/tests/barang.test.ts:1-800](file://backend/tests/barang.test.ts#L1-L800)
- [backend/tests/inventory-routes.test.ts:1-72](file://backend/tests/inventory-routes.test.ts#L1-L72)

#### End-to-End Testing for Critical User Workflows
Current state:
- No dedicated E2E framework is configured in the provided files.
- Smoke and verification scripts exist for reporting and specific flows, but they are not part of the Vitest suite.

Recommendation:
- Introduce Playwright or Cypress for critical user journeys such as authentication, production scanning, and approval workflows.
- Keep E2E tests minimal and focused on high-value paths that are hard to validate via unit/integration tests alone.

[No sources needed since this section provides general guidance]

#### Test Data Management, Database Seeding, and Cleanup
Observations:
- Backend tests avoid real database access by mocking Prisma and models.
- Seed scripts exist under prisma/data and prisma seed files, but tests do not rely on them directly.
- Timezone is set globally for tests to ensure deterministic date handling.

Guidelines:
- Prefer in-memory mocks over seeding for speed and isolation.
- If seeding is necessary, use transactional fixtures that roll back after each test.
- Centralize test fixtures and factories to reduce duplication.

**Section sources**
- [backend/vitest.config.ts:1-10](file://backend/vitest.config.ts#L1-L10)
- [backend/tests/bom-model.test.ts:1-164](file://backend/tests/bom-model.test.ts#L1-L164)

#### Examples of Writing Effective Tests
- Controllers: Validate request parameters, map to model calls, assert response shape and side effects (e.g., broadcasts).
- Models: Isolate database interactions with Prisma mocks; assert transaction usage and SQL correctness.
- Utilities: Directly invoke functions and assert outputs; keep tests fast and deterministic.

References:
- Auth controller/middleware tests demonstrate parameter validation, token handling, and permission enforcement.
- Barang controller tests show comprehensive validation and broadcast assertions.
- BOM model tests illustrate transactional behavior and conflict resolution.

**Section sources**
- [backend/tests/auth.test.ts:1-655](file://backend/tests/auth.test.ts#L1-L655)
- [backend/tests/barang.test.ts:1-800](file://backend/tests/barang.test.ts#L1-L800)
- [backend/tests/bom-model.test.ts:1-164](file://backend/tests/bom-model.test.ts#L1-L164)

### Frontend Testing Strategy

#### Test Organization and Naming Conventions
- Tests co-locate with source files under src directories.
- Files end with .test.ts or .test.tsx.
- Focus areas include API layer helpers and Firebase configuration utilities.

Examples:
- Role-based routing helper tests.
- Firebase web configuration parsing and validation tests.

**Section sources**
- [frontend/src/api/auth.test.ts:1-15](file://frontend/src/api/auth.test.ts#L1-L15)
- [frontend/src/lib/firebase.test.ts:1-124](file://frontend/src/lib/firebase.test.ts#L1-L124)

#### Mocking Strategies for External Dependencies
- For Firebase-related tests, focus on configuration parsing and error message translation rather than actual Firebase calls.
- For API layer tests, consider mocking fetch or axios if network calls are involved.

Best practices:
- Keep mocks minimal and close to the surface area being tested.
- Avoid mocking entire libraries unless necessary; prefer stubbing specific functions.

**Section sources**
- [frontend/src/lib/firebase.test.ts:1-124](file://frontend/src/lib/firebase.test.ts#L1-L124)

#### Unit Testing Approach for React Components
Current state:
- Provided examples focus on utility functions and small helpers.
- No explicit React component tests are shown in the referenced files.

Recommendation:
- Add component tests using React Testing Library for critical UI flows.
- Use vi.fn() to mock hooks and context providers where appropriate.
- Keep tests declarative and focused on user-visible behavior.

[No sources needed since this section provides general guidance]

#### Integration Testing for API Endpoints
Current state:
- Frontend tests do not include HTTP integration tests in the referenced files.
- Consider adding tests for API clients that validate request/response transformations.

Recommendation:
- Mock network layer (fetch/axios) to assert payload shaping and error handling.
- Validate role-based navigation and error states.

**Section sources**
- [frontend/src/api/auth.test.ts:1-15](file://frontend/src/api/auth.test.ts#L1-L15)

#### End-to-End Testing for Critical User Workflows
Current state:
- No E2E framework is configured in the provided files.
- Recommend introducing Playwright or Cypress for critical flows like login, scanning, and approvals.

[No sources needed since this section provides general guidance]

#### Test Data Management and Cleanup
- Frontend tests rely on local fixtures and environment variables.
- Ensure environment variables are sanitized and defaults applied in tests.

**Section sources**
- [frontend/src/lib/firebase.test.ts:1-124](file://frontend/src/lib/firebase.test.ts#L1-L124)

## Dependency Analysis
The testing stack depends on:
- Vitest as the core test runner for both backend and frontend.
- Supertest for backend HTTP integration tests.
- Express for mounting routers in backend tests.
- Vite for frontend test execution.

```mermaid
graph TB
Vitest["Vitest"] --> BTests["Backend Tests"]
Vitest --> FTests["Frontend Tests"]
Supertest["Supertest"] --> BTests
Express["Express"] --> BTests
Vite["Vite"] --> FTests
```

**Diagram sources**
- [backend/package.json:38-53](file://backend/package.json#L38-L53)
- [frontend/package.json:94-120](file://frontend/package.json#L94-L120)

**Section sources**
- [backend/package.json:38-53](file://backend/package.json#L38-L53)
- [frontend/package.json:94-120](file://frontend/package.json#L94-L120)

## Performance Considerations
- Keep unit tests fast by avoiding I/O and network calls; rely on mocks.
- Use Vi’s hoisted mocks to minimize setup overhead.
- Limit integration tests to essential endpoints to maintain CI speed.
- Consider parallelization via Vitest’s built-in capabilities when scaling test suites.
- Profile slow tests and refactor heavy computations into pure functions for faster unit tests.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing environment variables: Ensure dotenv is loaded in backend tests via setupFiles.
- Timezone inconsistencies: Set TZ environment variable globally for deterministic date handling.
- Mock leakage: Clear mocks between tests using beforeEach and vi.clearAllMocks.
- Redis failures: Mock Redis methods to simulate success/failure scenarios and verify fail-open behavior.
- Prisma transaction errors: Provide controlled $transaction implementations to simulate conflicts and rollbacks.

**Section sources**
- [backend/vitest.config.ts:1-10](file://backend/vitest.config.ts#L1-L10)
- [backend/tests/auth.test.ts:1-655](file://backend/tests/auth.test.ts#L1-L655)
- [backend/tests/bom-model.test.ts:1-164](file://backend/tests/bom-model.test.ts#L1-L164)

## Conclusion
The RSV Helmet testing strategy leverages Vitest across backend and frontend to deliver reliable, maintainable tests. Backend tests emphasize integration and unit testing with robust mocking for external dependencies, while frontend tests focus on utilities and configuration. To strengthen confidence further, introduce E2E tests for critical user workflows, expand component testing, and establish coverage thresholds in CI. Following the guidelines here will help maintain test quality, readability, and performance as the system evolves.

[No sources needed since this section summarizes without analyzing specific files]