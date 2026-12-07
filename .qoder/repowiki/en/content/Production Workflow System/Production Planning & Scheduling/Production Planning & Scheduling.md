# Production Planning & Scheduling

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [migration 20261207120000_remove_production_inventory_modules](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql)
</cite>

## Update Summary
**Changes Made**
- Removed all production planning and scheduling content, including capacity planning, schedule allocation, production order management, and related components.
- Updated the document to reflect that the production planning system has been completely removed from the codebase.
- Replaced implementation-specific sections with migration evidence showing the removal of production-related database tables and relationships.
- Maintained document structure while updating content to accurately represent the current state of the application.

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
This document previously covered the production planning and scheduling system for the RSV Helmet application. However, as of the latest changes, the production planning and scheduling capability has been completely removed from the codebase. The system no longer includes capacity planning, schedule allocation, production order management features, or related components. All planning-related UI components and backend services have been deleted, and the corresponding database tables have been dropped through a comprehensive migration.

The current application focuses on core inventory management, BOM management, product variants, and basic production tracking without advanced planning capabilities.

## Project Structure
The production planning and scheduling capability is no longer present in the project structure:

**Removed Components:**
- Backend controllers for production orders and scheduling
- Business logic models for production planning
- Frontend API modules for production orders
- UI components for production planning dashboards
- Database tables for production orders, capacities, realizations, and scheduling

**Current Structure:**
- Data model layer: Prisma schema now contains only core entities (User, Role, Permission, Product, ProductVariant, Item, Bom, Subassembly, Barang, etc.)
- No production planning business logic exists
- No scheduling engine functionality remains
- No production order management endpoints are available

```mermaid
graph TB
subgraph "Current Application"
CORE["Core Inventory Management"]
BOM["BOM Management"]
PRODUCTS["Product & Variants"]
BARANG["Barang Tracking"]
end
subgraph "Removed Features"
PLANNING["Production Planning"]
SCHEDULING["Schedule Allocation"]
CAPACITY["Capacity Planning"]
ORDERS["Production Orders"]
end
CORE --> BOM
CORE --> PRODUCTS
CORE --> BARANG
```

[No sources needed since this diagram shows conceptual information about removed features]

## Core Components
The following production planning components have been removed:

**Previously Implemented Components:**
- ProductionOrder and ProductionOrderItem - Master production plan per period
- ProductionCapacity - Per-stage capacity inputs
- ProductionRealization and ProductionRealizationStage - Actual output recording
- ProductionScheduleTargetEdit and ProductionScheduleAllocEdit - Manual overrides
- ProductionRouting and ProductionRoutingStage - Global routing stages
- ProductionWorkOrder - Work order management
- HasilProduksiHarian and PemakaianMaterialItem - Daily production consumption

**Current Available Components:**
- Product and ProductVariant - Product definitions and variations
- Item and Subassembly - Material and assembly definitions
- Bom and BomItem - Hierarchical material definitions
- Barang - Finished goods tracking
- ProductionBatch - Basic batch tracking

**Section sources**
- [schema.prisma:276-290](file://backend/prisma/schema.prisma#L276-L290)
- [schema.prisma:420-489](file://backend/prisma/schema.prisma#L420-L489)

## Architecture Overview
The production planning architecture has been completely removed. The previous flow involved creating production orders, defining items and priorities, entering capacity per stage, computing daily targets, and recording actual production. This entire workflow is no longer supported.

**Previous Architecture:**
```mermaid
sequenceDiagram
participant Planner as "Planner UI"
participant API as "Controller"
participant Model as "ProductionOrder Model"
participant Scheduler as "buildSchedule"
participant DB as "Prisma Schema"
Planner->>API : Create production order
API->>Model : createOrder(data)
Model->>DB : Insert ProductionOrder + items + default capacities
API-->>Planner : Order created
```

**Current State:**
The application now provides basic inventory and BOM management without production planning capabilities. Users can manage products, variants, materials, and track finished goods, but cannot create production plans or schedules.

[No sources needed since this diagram shows conceptual information about removed features]

## Detailed Component Analysis

### Production Order Lifecycle
The production order lifecycle states (DRAFT → RELEASED → IN_PROGRESS → COMPLETED → CLOSED) and their transitions are no longer implemented. The migration that removed these features also eliminated all status transition enforcement and validation logic.

**Removed Status Flow:**
- DRAFT → RELEASED → IN_PROGRESS → COMPLETED → CLOSED
- Alternative terminal state: BATAL

**Current State:**
Production orders and their associated status management have been completely removed from the system.

**Section sources**
- [migration 20261207120000_remove_production_inventory_modules:489-522](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L489-L522)

### Capacity Planning and Resource Allocation
Capacity planning functionality has been removed. The system no longer supports:
- Per-stage capacity inputs
- Weekday/Saturday capacity calculations
- Working hours and total capacity tracking
- Capacity replacement operations

**Removed Tables:**
- ProductionCapacity table and all related foreign key constraints
- Default capacity seeding during order creation
- Capacity validation and persistence logic

**Current State:**
Resource allocation is not managed through the system. Basic production batches exist but lack detailed capacity planning features.

**Section sources**
- [migration 20261207120000_remove_production_inventory_modules:125-126](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L125-L126)
- [migration 20261207120000_remove_production_inventory_modules:489-490](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L489-L490)

### Automated Scheduling Algorithm
The scheduling engine, which computed daily targets and allocated variants based on working hours, fixed preparation/QC days, and manual overrides, has been completely removed.

**Removed Functionality:**
- Demand computation from order items
- Working hours calculation (weekdays 7 hours, Saturday 3.5 hours)
- Fixed preparation and QC day handling
- Sequential group anchoring
- Daily Top Coat budget allocation
- Manual override support for stage targets and variant allocations

**Current State:**
No automated scheduling capabilities remain in the application.

**Section sources**
- [migration 20261207120000_remove_production_inventory_modules:491-522](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L491-L522)

### BOM Requirements and Material Availability Integration
While BOM functionality remains, the integration with production planning and material availability checks has been significantly reduced. The system still supports hierarchical BOM definitions but lacks the production consumption tracking that was previously integrated.

**Remaining BOM Features:**
- Hierarchical material definitions for products and subassemblies
- BOM item hierarchy with parent-child relationships
- Version control for BOMs
- Active/inactive BOM status

**Removed Integration Points:**
- Production consumption through HasilProduksiHarian
- Material consumption via PemakaianMaterialItem
- Inventory movement tracking for production
- Stock balance updates from production activities

**Section sources**
- [schema.prisma:420-489](file://backend/prisma/schema.prisma#L420-L489)
- [migration 20261207120000_remove_production_inventory_modules:38-101](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L38-L101)

### Dashboard Interfaces for Planning Visibility
All production planning dashboard interfaces have been removed from the frontend:
- PlanProduction module tabs (capacity, master data, material requirements, schedule, summary charts)
- Production dashboard visibility components
- Capacity editing interfaces
- Schedule interaction components

**Current State:**
Frontend planning components no longer exist. The application focuses on core inventory and BOM management interfaces.

**Section sources**
- [migration 20261207120000_remove_production_inventory_modules:456-522](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L456-L522)

### Conflict Resolution When Multiple Orders Compete for Resources
Conflict resolution mechanisms for multiple orders competing for resources are no longer implemented:
- Manual allocation edit enforcement
- Master quantity limit validation
- Auto/manual allocation conflict prevention
- Stage-level rincian for parallel processing

**Current State:**
No multi-order contention resolution exists since production order management has been removed entirely.

**Section sources**
- [migration 20261207120000_remove_production_inventory_modules:491-522](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L491-L522)

### Concrete Examples
All concrete examples for creating production orders, allocating resources, managing schedules, and recording realizations are no longer applicable as these features have been completely removed from the system.

**Removed Operations:**
- Creating production orders with items and priorities
- Replacing capacity rows for orders
- Getting and saving schedule data
- Recording production realizations
- Managing production work orders

**Current State:**
Users should focus on the remaining core functionality: product management, BOM administration, and basic inventory tracking.

**Section sources**
- [migration 20261207120000_remove_production_inventory_modules:489-522](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L489-L522)

## Dependency Analysis
The production planning subsystem dependencies have been completely removed:

**Removed Dependencies:**
- Prisma schema entities for production planning
- Controller orchestration for production orders
- Business logic models for domain operations
- Deterministic scheduling computation
- Frontend API types for production status handling

**Current Dependencies:**
The application now depends only on core entities:
- User authentication and authorization
- Product and variant management
- BOM and material definitions
- Basic barang tracking and status management

```mermaid
graph TB
CURRENT["Current Dependencies"]
USER["User & Auth"]
PRODUCT["Product & Variant"]
BOM["BOM & Materials"]
BARANG["Barang Tracking"]
CURRENT --> USER
CURRENT --> PRODUCT
CURRENT --> BOM
CURRENT --> BARANG
```

[No sources needed since this diagram shows conceptual information about current dependencies]

## Performance Considerations
With the removal of production planning features, performance considerations have shifted:

**Removed Performance Concerns:**
- Scheduler pure function complexity
- Working hours and fixed-day calculations
- Month-end tail generation
- Transaction atomicity for capacity replacement
- Index optimization for schedule reads

**Current Performance Focus:**
- Core inventory query performance
- BOM explosion efficiency
- Product variant lookups
- Basic barang tracking operations

## Troubleshooting Guide
Common issues related to production planning are no longer applicable:

**Removed Issues:**
- Duplicate order number conflicts
- Missing order or item errors
- Invalid status transitions
- Exceeding master allocation limits
- Invalid dates or non-integer fields

**Current Troubleshooting Focus:**
- Product variant configuration issues
- BOM hierarchy problems
- Item and material setup errors
- Basic inventory tracking issues

**Migration Notes:**
If you encounter references to production planning features after the migration, they may be from cached data or external integrations that were not updated. The database migration successfully removed all production-related tables and constraints.

**Section sources**
- [migration 20261207120000_remove_production_inventory_modules:1-602](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L1-L602)

## Conclusion
The production planning and scheduling system has been completely removed from the RSV Helmet application. All capacity planning, schedule allocation, production order management, and related components are no longer present in the codebase. The comprehensive migration successfully dropped all production-related database tables, removed foreign key constraints, and eliminated all associated business logic and user interfaces.

The application now focuses on its core strengths: inventory management, BOM administration, product and variant management, and basic production tracking through batches and barang records. Users requiring production planning capabilities will need to implement custom solutions outside of this application's current scope.

For teams transitioning away from the production planning features, the migration ensures data integrity by properly removing all related database objects and maintaining referential integrity for remaining entities.