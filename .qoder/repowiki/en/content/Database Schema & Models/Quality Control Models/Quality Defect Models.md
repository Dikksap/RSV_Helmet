# Quality Defect Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [quality controller](file://backend/src/controller/quality/quality.ts)
- [20261024233000_add_erp_qc_inventory_shipment migration](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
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
This document explains the quality defect data model used by the system, focusing on the `QualityDefect` entity and its relationships with work-in-progress items, production routing stages, divisions, and repair workflows. It also documents how defects are recorded during quality inspections, how they connect to WIP lots, and how defect data flows through inspection, repair assignment, rework, and final QC review.

The goal is to make the defect model understandable for both developers and business users who need to track where defects are found, which division caused them, and which division will repair them.

## Project Structure
Quality-related data is defined in the Prisma schema and implemented through backend models and controllers:

- **Schema layer**: The database model for `QualityDefect`, related entities, and indexes lives in the Prisma schema.
- **Model layer**: Business logic for creating, validating, updating, and finalizing quality inspections and defects is in the quality model files.
- **Controller layer**: HTTP endpoints parse requests, enforce permissions, and delegate to the model layer.
- **Migration layer**: Database creation and foreign key constraints for `QualityDefect` are captured in a dedicated migration.

```mermaid
graph TB
subgraph "Database"
Schema["Prisma Schema<br/>QualityDefect + Relations"]
Migration["Migration SQL<br/>QualityDefect Table + FKs"]
end
subgraph "Backend"
Controller["Quality Controller<br/>HTTP Endpoints"]
Model["Quality Model<br/>Inspection & Defect Logic"]
WipReject["WIP Reject Model<br/>Repair Workflow"]
end
Controller --> Model
Controller --> WipReject
Model --> Schema
WipReject --> Schema
Schema --> Migration
```

**Diagram sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)
- [wipReject.ts:283-412](file://backend/src/model/quality/wipReject.ts#L283-L412)
- [quality controller:450-498](file://backend/src/controller/quality/quality.ts#L450-L498)
- [migration:103-114](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L103-L114)

**Section sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)
- [wipReject.ts:283-412](file://backend/src/model/quality/wipReject.ts#L283-L412)
- [quality controller:450-498](file://backend/src/controller/quality/quality.ts#L450-L498)
- [migration:103-114](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L103-L114)

## Core Components
The core defect component is the `QualityDefect` record. A defect is always attached to a quality inspection line and can describe multiple aspects of a problem:

| Field | Meaning |
|---|---|
| `id` | Unique defect identifier. |
| `inspectionLineId` | Links the defect to a specific inspection line. |
| `description` | Human-readable defect description. |
| `quantity` | Number of units affected by this defect category. |
| `foundAtDivisionId` | Division where the defect was discovered. |
| `originDivisionId` | Division believed to be the source of the defect. |
| `repairDivisionId` | Division responsible for repairing the defect. |
| `createdAt` | Timestamp when the defect was recorded. |

A defect is not a standalone production object; it is a child of an inspection line. Inspection lines themselves represent WIP lots that have been inspected at a production stage.

**Section sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)

## Architecture Overview
The defect model participates in two main quality control paths:

1. **Inspection-based defects**: Recorded directly on a quality inspection line. These defects can be used to create repair assignments or support rework decisions.
2. **WIP reject-based defects**: Represented by `WipReject`, which tracks rejected output items, repair division assignments, repair attempts, and QC review outcomes.

```mermaid
classDiagram
class QualityInspectionLine {
+id
+pemakaianMaterialItemId
+productVariantId
+inspectedQuantity
+passedQuantity
+repairQuantity
+rejectedQuantity
+productionRoutingId
}
class QualityDefect {
+id
+inspectionLineId
+description
+quantity
+foundAtDivisionId
+originDivisionId
+repairDivisionId
+createdAt
}
class Divisi {
+id
+nama
}
class RepairAssignment {
+id
+inspectionLineId
+defectId
+repairDivisionId
+quantity
+status
}
class PemakaianMaterialItem {
+id
+itemId
+jumlahSisa
+satuan
}
class ProductionRoutingStage {
+id
+stage
+sequence
+divisiId
}
QualityInspectionLine --> QualityDefect : "has many"
QualityDefect --> Divisi : "found at"
QualityDefect --> Divisi : "origin division"
QualityDefect --> Divisi : "repair division"
RepairAssignment --> QualityDefect : "assigned from"
RepairAssignment --> Divisi : "repair division"
QualityInspectionLine --> PemakaianMaterialItem : "links to WIP lot"
QualityInspectionLine --> ProductionRoutingStage : "routing context"
```

**Diagram sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [schema.prisma:1640-1661](file://backend/prisma/schema.prisma#L1640-L1661)
- [schema.prisma:1318-1330](file://backend/prisma/schema.prisma#L1318-L1330)
- [schema.prisma:1270-1273](file://backend/prisma/schema.prisma#L1270-L1273)

## Detailed Component Analysis

### QualityDefect Record Structure
The `QualityDefect` model captures defect metadata and three division associations:

- **Found-at division**: Where the inspector observed the defect.
- **Origin division**: Which production division likely introduced the defect.
- **Repair division**: Which division should perform the repair.

These fields allow the system to separate discovery, root cause attribution, and resolution ownership.

```mermaid
flowchart TD
Start["Create QualityDefect"] --> Description["Set description and quantity"]
Description --> FoundAt["Set foundAtDivisionId"]
FoundAt --> Origin["Set originDivisionId"]
Origin --> Repair["Set repairDivisionId"]
Repair --> Link["Link to inspectionLineId"]
Link --> Save["Persist defect"]
```

**Diagram sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)

**Section sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [quality.ts:13-37](file://backend/src/model/quality/quality.ts#L13-L37)

### Relationship to Work-in-Progress Items
A defect is linked to a WIP item indirectly through the inspection line:

- `QualityDefect.inspectionLineId` → `QualityInspectionLine.id`
- `QualityInspectionLine.pemakaianMaterialItemId` → `PemakaianMaterialItem.id`
- `PemakaianMaterialItem.itemId` → `Item.id`

This chain connects a defect to:
- The physical WIP lot being inspected.
- The underlying item type.
- The production routing stage where inspection occurred.

```mermaid
flowchart LR
Defect["QualityDefect"] --> Line["QualityInspectionLine"]
Line --> Lot["PemakaianMaterialItem"]
Lot --> Item["Item"]
Line --> Routing["ProductionRoutingStage"]
```

**Diagram sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [schema.prisma:1270-1273](file://backend/prisma/schema.prisma#L1270-L1273)
- [schema.prisma:1318-1330](file://backend/prisma/schema.prisma#L1318-L1330)

**Section sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)
- [schema.prisma:1270-1273](file://backend/prisma/schema.prisma#L1270-L1273)
- [schema.prisma:1318-1330](file://backend/prisma/schema.prisma#L1318-L1330)

### Relationship to Production Stages
Defects are created during quality inspections tied to a production routing. The inspection line stores:

- `productionRoutingId`: The active routing version used for the inspection.
- `productVariantId`: The product variant being inspected.
- `pemakaianMaterialItemId`: The WIP lot being inspected.

The routing defines production stages, including input/output items and the division responsible for each stage. This allows the system to validate whether a defect belongs to a valid stage and whether repair routing makes sense.

```mermaid
sequenceDiagram
participant Inspector as "Inspector"
participant Controller as "Quality Controller"
participant Model as "Quality Model"
participant DB as "Database"
Inspector->>Controller : Submit inspection line with defects
Controller->>Model : Validate quantities and defects
Model->>DB : Create QualityInspectionLine
Model->>DB : Create QualityDefect rows
DB-->>Model : Persisted IDs
Model-->>Controller : Inspection result
Controller-->>Inspector : Success response
```

**Diagram sources**
- [quality controller:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)

**Section sources**
- [quality controller:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)

### Relationships Between Defects and Divisions
Divisions play three distinct roles in defect handling:

| Role | Field | Purpose |
|---|---|---|
| Discovery location | `foundAtDivisionId` | Identifies where the defect was detected. |
| Root cause attribution | `originDivisionId` | Identifies the division believed to have caused the defect. |
| Resolution responsibility | `repairDivisionId` | Identifies the division responsible for repair. |

The `Divisi` model exposes reverse relations for all three roles, enabling queries such as “all defects found at this division,” “all defects originating from this division,” and “all defects assigned for repair at this division.”

```mermaid
erDiagram
DIVISI ||--o{ QUALITY_DEFECT : "found_at"
DIVISI ||--o{ QUALITY_DEFECT : "origin_division"
DIVISI ||--o{ QUALITY_DEFECT : "repair_division"
```

**Diagram sources**
- [schema.prisma:268-291](file://backend/prisma/schema.prisma#L268-L291)
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)

**Section sources**
- [schema.prisma:268-291](file://backend/prisma/schema.prisma#L268-L291)
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)

### Defect Categorization Patterns
Defect categorization is primarily driven by:

1. **Description**: Free-text field describing the defect.
2. **Quantity**: Number of units affected by the defect category.
3. **Division roles**: Found-at, origin, and repair divisions provide structured categorization beyond text.
4. **Inspection line context**: The inspection line ties the defect to a specific WIP lot, product variant, and routing stage.

Validation enforces:
- Non-empty description.
- Positive integer quantity.
- Consistency between repair quantity and defect assignments.

```mermaid
flowchart TD
Input["Defect Input"] --> ValidateDesc["Validate description"]
ValidateDesc --> ValidateQty["Validate quantity"]
ValidateQty --> ValidateAssignments["Validate repair assignment rules"]
ValidateAssignments --> Accept["Accept defect"]
ValidateAssignments --> Reject["Reject with validation error"]
```

**Diagram sources**
- [quality.ts:114-144](file://backend/src/model/quality/quality.ts#L114-L144)

**Section sources**
- [quality.ts:114-144](file://backend/src/model/quality/quality.ts#L114-L144)

### Defect Recording Workflow
The typical defect recording workflow is:

1. An inspector creates or updates a quality inspection line.
2. The inspector records one or more defects for that line.
3. Each defect includes description, quantity, and optional division roles.
4. The system validates quantities and defect assignments.
5. The inspection line and defects are persisted in a transaction.

```mermaid
sequenceDiagram
participant User as "QC User"
participant API as "Quality Controller"
participant Service as "Quality Model"
participant DB as "Database"
User->>API : POST inspection line with defects
API->>Service : Parse and validate inputs
Service->>DB : Begin transaction
Service->>DB : Update or create inspection line
Service->>DB : Create defect records
DB-->>Service : Confirm persistence
Service->>DB : Commit transaction
Service-->>API : Return inspection
API-->>User : 201/200 success
```

**Diagram sources**
- [quality controller:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)

**Section sources**
- [quality controller:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)

### Defect-to-Repair Assignment Flow
When defects require repair, the system supports repair assignments:

- `RepairAssignment` links an inspection line to a specific defect.
- It assigns a repair division and quantity.
- It tracks status, assignment timestamps, and review outcomes.
- Repair attempts update accepted quantities and may trigger inventory movements or further routing.

```mermaid
sequenceDiagram
participant QC as "QC Manager"
participant API as "Quality Controller"
participant Model as "Quality Model"
participant DB as "Database"
QC->>API : Create repair assignment
API->>Model : Validate assignment scope
Model->>DB : Create RepairAssignment
Model->>DB : Link to QualityDefect
DB-->>Model : Assignment ID
Model-->>API : Assignment details
API-->>QC : Success response
```

**Diagram sources**
- [schema.prisma:1640-1661](file://backend/prisma/schema.prisma#L1640-L1661)
- [quality.ts:158-206](file://backend/src/model/quality/quality.ts#L158-L206)
- [quality controller:278-318](file://backend/src/controller/quality/quality.ts#L278-L318)

**Section sources**
- [schema.prisma:1640-1661](file://backend/prisma/schema.prisma#L1640-L1661)
- [quality.ts:158-206](file://backend/src/model/quality/quality.ts#L158-L206)
- [quality controller:278-318](file://backend/src/controller/quality/quality.ts#L278-L318)

### WIP Reject Alternative Defect Path
The system also supports a WIP reject path for tracking rejected output items:

- `WipReject` represents a reject record with reason, quantity, repair division, and optional repair stage.
- It links to `QualityRejectReason`.
- It tracks repair attempts and QC review outcomes.
- It moves inventory between production division locations and QC locations.

```mermaid
flowchart TD
Reject["WipReject"] --> Reason["QualityRejectReason"]
Reject --> RepairDivision["Divisi"]
Reject --> Lots["WipRejectLot"]
Reject --> Attempts["WipRejectRepairAttempt"]
Attempts --> Review["QC Review Outcome"]
```

**Diagram sources**
- [schema.prisma:20-62](file://backend/prisma/schema.prisma#L20-L62)
- [wipReject.ts:283-412](file://backend/src/model/quality/wipReject.ts#L283-L412)

**Section sources**
- [schema.prisma:20-62](file://backend/prisma/schema.prisma#L20-L62)
- [wipReject.ts:283-412](file://backend/src/model/quality/wipReject.ts#L283-L412)

### Data Flow Through Quality Control
From detection to resolution, defect data flows through these stages:

1. **Detection**: Inspector records defects on an inspection line.
2. **Categorization**: Defects include description, quantity, and division roles.
3. **Assignment**: Defects can be assigned to repair divisions via repair assignments.
4. **Rework**: Repair attempts update quantities and may produce new WIP lots.
5. **Review**: QC reviews repair outcomes and approves or rejects them.
6. **Resolution**: Accepted repairs move inventory forward; rejected repairs return items to repair.

```mermaid
flowchart TD
Detect["Defect Detected"] --> Record["Recorded on Inspection Line"]
Record --> Categorize["Categorized by Description + Quantity + Divisions"]
Categorize --> Assign["Assigned to Repair Division"]
Assign --> Rework["Repair Attempt"]
Rework --> Review["QC Review"]
Review --> |Approved| Resolve["Resolved / Forwarded"]
Review --> |Rejected| Return["Returned to Repair"]
```

**Diagram sources**
- [quality.ts:114-144](file://backend/src/model/quality/quality.ts#L114-L144)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

**Section sources**
- [quality.ts:114-144](file://backend/src/model/quality/quality.ts#L114-L144)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

## Dependency Analysis
Key dependencies for the defect model:

- **QualityDefect depends on**:
  - `QualityInspectionLine` (parent inspection context).
  - `Divisi` (found-at, origin, repair divisions).
  - `RepairAssignment` (repair workflow linkage).
- **QualityInspectionLine depends on**:
  - `PemakaianMaterialItem` (WIP lot).
  - `ProductVariant` (variant context).
  - `ProductionRouting` and `ProductionRoutingStage` (routing context).
- **WipReject depends on**:
  - `Item` (output item).
  - `QualityRejectReason` (reject reason).
  - `Divisi` (repair division).
  - `ProductionRoutingStage` (optional routed repair stage).

```mermaid
graph TB
QualityDefect --> QualityInspectionLine
QualityDefect --> Divisi
QualityDefect --> RepairAssignment
QualityInspectionLine --> PemakaianMaterialItem
QualityInspectionLine --> ProductVariant
QualityInspectionLine --> ProductionRoutingStage
WipReject --> Item
WipReject --> QualityRejectReason
WipReject --> Divisi
WipReject --> ProductionRoutingStage
```

**Diagram sources**
- [schema.prisma:1618-1661](file://backend/prisma/schema.prisma#L1618-L1661)
- [schema.prisma:20-62](file://backend/prisma/schema.prisma#L20-L62)
- [schema.prisma:1318-1330](file://backend/prisma/schema.prisma#L1318-L1330)

**Section sources**
- [schema.prisma:1618-1661](file://backend/prisma/schema.prisma#L1618-L1661)
- [schema.prisma:20-62](file://backend/prisma/schema.prisma#L20-L62)
- [schema.prisma:1318-1330](file://backend/prisma/schema.prisma#L1318-L1330)

## Performance Considerations
The `QualityDefect` model includes indexes for efficient querying:

- Index on `inspectionLineId`.
- Index on `foundAtDivisionId`.
- Index on `originDivisionId`.
- Index on `repairDivisionId`.

These indexes support common reporting and filtering scenarios:
- Find defects by inspection line.
- Analyze defects by discovery division.
- Analyze defects by origin division.
- Track defects assigned to repair divisions.

For large defect volumes, prefer queries that filter by one of these indexed fields rather than scanning descriptions or free-text fields.

**Section sources**
- [schema.prisma:1618-1638](file://backend/prisma/schema.prisma#L1618-L1638)

## Troubleshooting Guide
Common issues when working with quality defects:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Defect quantity does not match repair quantity | Repair capacity not aligned with defect assignments | Ensure each repair unit has matching origin and repair divisions. |
| Cannot finalize inspection | Inspection already finalized or missing routing/variant | Verify inspection status and ensure routing and variant are set. |
| Repair attempt exceeds outstanding quantity | Attempted quantity greater than remaining assignment | Reduce attempted quantity to available balance. |
| Invalid defect assignment | Repair division differs from origin division | Align `originDivisionId` and `repairDivisionId`. |
| Insufficient stock for reject | Not enough WIP items at production division location | Check WIP lot balances and division inventory locations. |

**Section sources**
- [quality.ts:114-144](file://backend/src/model/quality/quality.ts#L114-L144)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)
- [wipReject.ts:283-412](file://backend/src/model/quality/wipReject.ts#L283-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)

## Conclusion
The `QualityDefect` model provides a structured way to capture quality problems during inspection while separating discovery, origin, and repair responsibilities across divisions. It integrates tightly with WIP lots, production routing, and repair workflows, enabling traceability from defect detection through repair assignment, rework, and final QC review.

For robust defect tracking:
- Always record defects against inspection lines.
- Use division roles to distinguish discovery, origin, and repair.
- Keep defect quantities consistent with repair assignments.
- Prefer indexed query fields for performance.
- Use WIP reject records when tracking rejected output items outside inspection-line defects.