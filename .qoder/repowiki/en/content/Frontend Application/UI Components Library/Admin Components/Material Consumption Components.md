# Material Consumption Components

<cite>
**Referenced Files in This Document**
- [20261207120000_remove_production_inventory_modules/migration.sql](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql)
- [20261207120500_prune_removed_module_permissions/migration.sql](file://backend/prisma/migrations/20261207120500_prune_removed_module_permissions/migration.sql)
- [schema.prisma](file://backend/prisma/schema.prisma)
</cite>

## Update Summary
**Changes Made**
- Removed all references to material consumption components (ModalCatatPemakaian, ModalDetailPemakaian, ModalHapusPemakaian, PemakaianFilter, PemakaianHeader, PemakaianStats, PemakaianTable, StokDivisiBoard)
- Updated project structure section to reflect component removal
- Revised architecture overview to show complete removal of PemakaianMaterial functionality
- Removed detailed component analysis sections for all deleted components
- Updated dependency analysis to remove non-existent dependencies
- Added comprehensive troubleshooting guide for the removal impact
- Updated conclusion to reflect the current state of the codebase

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
This document previously covered material consumption tracking and management components used to record, view, filter, display, and delete material usage records, as well as visualize division stock balances and compute Work-In-Progress (WIP) metrics. However, **all material consumption components including modal dialogs, filter components, header components, stats displays, table components, and division stock boards have been removed along with the underlying PemakaianMaterial functionality**.

The system has undergone a major architectural change where the entire production inventory module, including all PemakaianMaterial-related tables and frontend components, has been completely removed from the codebase through database migrations.

**Updated** All material consumption functionality has been permanently removed from both frontend and backend systems.

## Project Structure
The material consumption feature was previously implemented under the frontend admin component directory for PemakaianMaterial, with supporting backend models and database schema. **All components and related functionality have been completely removed.**

```mermaid
graph TB
subgraph "Removed Frontend Admin Components"
Header["PemakaianHeader.tsx - REMOVED"]
Filter["PemakaianFilter.tsx - REMOVED"]
Stats["PemakaianStats.tsx - REMOVED"]
Table["PemakaianTable.tsx - REMOVED"]
Board["StokDivisiBoard.tsx - REMOVED"]
ModalCreate["ModalCatatPemakaian.tsx - REMOVED"]
ModalDetail["ModalDetailPemakaian.tsx - REMOVED"]
ModalDelete["ModalHapusPemakaian.tsx - REMOVED"]
Types["types.ts - REMOVED"]
WipUtil["wip.ts - REMOVED"]
end
subgraph "Removed Backend Model"
WipModel["backend model/wip/wip.ts - REMOVED"]
Schema["prisma schema.prisma - Tables DROPPED"]
end
subgraph "Current State"
NoComponents["No material consumption components exist"]
RemovedTables["PemakaianMaterial tables removed"]
EndState["System operates without material consumption features"]
end
Header -.-> |REMOVED| NoComponents
Filter -.-> |REMOVED| NoComponents
Stats -.-> |REMOVED| NoComponents
Table -.-> |REMOVED| NoComponents
Board -.-> |REMOVED| NoComponents
ModalCreate -.-> |REMOVED| NoComponents
ModalDetail -.-> |REMOVED| NoComponents
ModalDelete -.-> |REMOVED| NoComponents
Types -.-> |REMOVED| NoComponents
WipUtil -.-> |REMOVED| NoComponents
WipModel -.-> |REMOVED| RemovedTables
Schema -.-> |DROPPED| RemovedTables
NoComponents --> EndState
RemovedTables --> EndState
```

**Diagram sources**
- [20261207120000_remove_production_inventory_modules/migration.sql:477-480](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L477-L480)

**Section sources**
- [20261207120000_remove_production_inventory_modules/migration.sql:477-480](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L477-L480)

## Core Components
**All core material consumption components have been removed:**

- ~~ModalCatatPemakaian~~: Previously recorded or edited material consumption by selecting a division, approved request, date, and item-level physical leftovers. **REMOVED**
- ~~ModalDetailPemakaian~~: Previously displayed a printable detail view of a consumption record. **REMOVED**
- ~~ModalHapusPemakaian~~: Previously confirmed deletion of a consumption record. **REMOVED**
- ~~PemakaianFilter~~: Previously provided search, division filter, and date range controls. **REMOVED**
- ~~PemakaianHeader~~: Previously controlled page tabs, refresh, CSV export modes, and opening the creation modal. **REMOVED**
- ~~PemakaianStats~~: Previously rendered summary statistics cards. **REMOVED**
- ~~PemakaianTable~~: Previously presented paginated consumption records. **REMOVED**
- ~~StokDivisiBoard~~: Previously visualized division stock balances grouped by material type. **REMOVED**
- ~~wip.ts (frontend)~~: Previously contained utility function saldoWip. **REMOVED**
- ~~wip.ts (backend)~~: Previously computed WIP rows by aggregating received, consumed, allocated transfers, and production consumption. **REMOVED**
- ~~types.ts~~: Previously defined shared UI state shapes. **REMOVED**

**Updated** All components listed above have been completely removed from the codebase.

## Architecture Overview
The system previously combined frontend UI components with backend WIP computation and database models. **This entire architecture has been removed.** The frontend no longer manages user interactions for material consumption, and the backend no longer aggregates historical transactions for WIP balance computation.

```mermaid
flowchart TD
Start(["Previous System Architecture"]) --> Frontend["Frontend UI Components"]
Start --> Backend["Backend WIP Computation"]
Start --> Database["Database Models"]
Frontend --> RemovedFE["All Frontend Components REMOVED"]
Backend --> RemovedBE["Backend WIP Logic REMOVED"]
Database --> RemovedDB["Database Tables DROPPED"]
RemovedFE --> CurrentState["Current State: No Material Consumption Features"]
RemovedBE --> CurrentState
RemovedDB --> CurrentState
CurrentState --> Alternative["System now uses alternative inventory management approaches"]
```

**Diagram sources**
- [20261207120000_remove_production_inventory_modules/migration.sql:477-480](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L477-L480)

## Detailed Component Analysis
**All detailed component analysis sections have been removed as the corresponding components no longer exist:**

### ModalCatatPemakaian: Recording Material Usage
**REMOVED**: This component previously provided a guided workflow for recording or editing material consumption. It enforced required fields, validated physical leftovers against available stock, and calculated total usage.

### ModalDetailPemakaian: Viewing Consumption Details  
**REMOVED**: This component previously rendered a detailed, printable view of a consumption record with metadata, notes, and itemized consumption totals.

### ModalHapusPemakaian: Deletion Workflow
**REMOVED**: This component previously confirmed deletion of a consumption record with busy/error states during the operation.

### PemakaianFilter: Search and Filtering
**REMOVED**: This component previously provided search input, division dropdown, and date range inputs with validation and reset behavior.

### PemakaianHeader: Page Controls
**REMOVED**: This component previously managed tabs (History vs Stock Monitoring), refresh, CSV export modes, and opening the creation modal.

### PemakaianStats: Consumption Metrics
**REMOVED**: This component previously rendered summary stat cards with dynamic icons based on iconType, labels, values, hints, and accent colors.

### PemakaianTable: Data Display
**REMOVED**: This component previously presented paginated consumption records with previews of used materials, user information, notes, and action buttons.

### StokDivisiBoard: Division Stock Visualization
**REMOVED**: This component previously visualized division stock balances grouped by material type with search, division filtering, period-based mutation mode, and status badges.

### WIP Utilities and Backend Logic
**REMOVED**: Both frontend utility `saldoWip` and backend WIP logic have been completely removed. The system no longer computes WIP rows by aggregating received quantities, manual consumption, production consumption, and approved transfer allocations.

### Shared Type Definitions
**REMOVED**: The `types.ts` file containing shared UI state shapes such as ActiveTab, filters, pagination, stats, modal form state, detail state, and delete state has been deleted.

**Updated** All component analysis sections have been removed as the corresponding components no longer exist in the codebase.

## Dependency Analysis
**All dependency relationships have been removed as the components no longer exist:**

```mermaid
graph LR
Types["types.ts - REMOVED"] -.-> |NO LONGER EXISTS| ModalCreate["ModalCatatPemakaian.tsx - REMOVED"]
Types -.-> |NO LONGER EXISTS| ModalDelete["ModalHapusPemakaian.tsx - REMOVED"]
Types -.-> |NO LONGER EXISTS| PemakaianStats["PemakaianStats.tsx - REMOVED"]
Types -.-> |NO LONGER EXISTS| PemakaianTable["PemakaianTable.tsx - REMOVED"]
ApiTypes["api/pemakaianMaterial.ts - REMOVED"] -.-> |NO LONGER EXISTS| ModalDetail["ModalDetailPemakaian.tsx - REMOVED"]
ApiTypes -.-> |NO LONGER EXISTS| StokBoard["StokDivisiBoard.tsx - REMOVED"]
WipUtil["frontend wip.ts - REMOVED"] -.-> |NO LONGER EXISTS| StokBoard
WipModel["backend wip.ts - REMOVED"] -.-> |NO LONGER EXISTS| Schema["schema.prisma - Tables DROPPED"]
```

**Diagram sources**
- [20261207120000_remove_production_inventory_modules/migration.sql:477-480](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L477-L480)

**Updated** All dependency relationships have been removed as the components and their dependencies no longer exist.

## Performance Considerations
**Performance considerations are no longer applicable as the material consumption components have been removed:**

- ~~Use memoization for derived lists and computations in modals and boards~~: Not applicable - components removed
- ~~Prefer server-side pagination and filtering for large datasets in PemakaianTable~~: Not applicable - table component removed  
- ~~Avoid heavy client-side aggregation when backend already provides aggregated WIP rows~~: Not applicable - WIP computation removed
- ~~Limit the number of DOM elements in large tables by using virtualization if necessary~~: Not applicable - table component removed
- ~~Debounce search inputs in filters and boards to reduce frequent state updates~~: Not applicable - filter and board components removed

**Updated** All performance considerations are no longer applicable as the material consumption components have been completely removed from the system.

## Troubleshooting Guide
**Common issues and resolutions for the removed functionality:**

- **Missing material consumption components**: The material consumption components (ModalCatatPemakaian, ModalDetailPemakaian, ModalHapusPemakaian, PemakaianFilter, PemakaianHeader, PemakaianStats, PemakaianTable, StokDivisiBoard) have been completely removed from the codebase. Any references to these components will result in import errors.

- **Database table not found errors**: The `PemakaianMaterial` and `PemakaianMaterialItem` tables have been dropped from the database schema. Any queries referencing these tables will fail.

- **API endpoint 404 errors**: The `/api/pemakaian-material` endpoints have been removed. Requests to these endpoints will return 404 errors.

- **Permission errors**: Role permissions related to the removed inventory, quality/QC, repair, and shipment modules have been pruned from the database.

- **Migration conflicts**: When deploying, ensure the latest migration `20261207120000_remove_production_inventory_modules` is applied to remove all foreign key constraints and drop the affected tables.

- **Legacy data cleanup**: Historical data in the removed tables has been cleaned up through the migration process. No manual cleanup should be required.

**Section sources**
- [20261207120000_remove_production_inventory_modules/migration.sql:477-480](file://backend/prisma/migrations/20261207120000_remove_production_inventory_modules/migration.sql#L477-L480)
- [20261207120500_prune_removed_module_permissions/migration.sql:1-11](file://backend/prisma/migrations/20261207120500_prune_removed_module_permissions/migration.sql#L1-L11)

## Conclusion
The material consumption components that previously provided a comprehensive solution for recording, viewing, filtering, displaying, and deleting material usage records, along with robust division stock visualization and WIP calculations, **have been completely removed from the system**. 

All frontend components including ModalCatatPemakaian, ModalDetailPemakaian, ModalHapusPemakaian, PemakaianFilter, PemakaianHeader, PemakaianStats, PemakaianTable, and StokDivisiBoard have been deleted. The backend WIP utilities and database tables (`PemakaianMaterial`, `PemakaianMaterialItem`) have also been removed through database migrations.

The system now operates without material consumption features, having transitioned to alternative inventory management approaches. The removal was executed through comprehensive database migrations that dropped all related tables, removed foreign key constraints, and pruned associated role permissions.

**Updated** The conclusion reflects the current state where all material consumption functionality has been permanently removed from both frontend and backend systems.