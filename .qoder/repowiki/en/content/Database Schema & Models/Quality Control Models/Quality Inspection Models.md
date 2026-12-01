# Quality Inspection Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)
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
This document explains the quality inspection data model used by the system, focusing on two core entities:

- **QualityInspection**: captures a header-level inspection record, including inspector identity, inspection date, status, and optional reopening context.
- **QualityInspectionLine**: captures line-item inspections that link to specific production lots, product variants, routing information, and detailed results such as passed, repaired, and rejected quantities.

The models support end-to-end workflows for final-stage quality control, defect tracking, repair assignments, re-inspections, and integration with finished goods receipt processes.

## Project Structure
The quality inspection domain is implemented across three main layers:

| Layer | Responsibility | Relevant File |
|---|---|---|
| Data Model | Database schema definitions for inspection headers, lines, defects, repairs, and receipts | [schema.prisma](file://backend/prisma/schema.prisma) |
| Domain Logic | Validation, transactional operations, routing checks, inventory movement, reopen flows | [quality.ts](file://backend/src/model/quality/quality.ts) |
| API Controller | Request parsing, authorization, error mapping, HTTP responses | [quality.ts](file://backend/src/controller/quality/quality.ts) |

```mermaid
graph TB
Client["Client Application"] --> Controller["Quality Controller"]
Controller --> Domain["Quality Domain Logic"]
Domain --> Prisma["Prisma ORM"]
Prisma --> Database["Database Schema"]
subgraph "Quality Domain"
Controller
Domain
end
subgraph "Data Layer"
Prisma
Database
end
```

**Diagram sources**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

**Section sources**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

## Core Components
The quality inspection feature centers on these components:

| Component | Purpose | Key Behaviors |
|---|---|---|
| `QualityInspection` | Header-level inspection record | Stores unique number, status, inspection timestamp, inspector, optional reopened-from relationship, notes, and one or more inspection lines. |
| `QualityInspectionLine` | Line-level inspection detail | Links to a WIP lot, optional target finished good, optional source line from a reopened inspection, optional repair attempt, active production routing, product variant, and result quantities. |
| `QualityDefect` | Defect details per inspection line | Captures description, quantity, and division context for where the defect was found, its origin, and repair assignment. |
| `RepairAssignment` and `RepairAttempt` | Repair workflow | Assigns repair work to a division, tracks attempts, outcomes, approvals, and completion state. |
| `FinishedGoodsReceiptLine` | Finished goods linkage | Connects approved inspection lines to actual finished goods items received into inventory. |

**Section sources**
- [schema.prisma:1560-1727](file://backend/prisma/schema.prisma#L1560-L1727)

## Architecture Overview
The quality inspection architecture follows a layered design:

1. The controller parses and validates incoming requests.
2. The domain layer performs business validation, enforces routing constraints, and executes database transactions.
3. The database schema defines relationships between inspection headers, lines, defects, repairs, and finished goods receipts.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Quality Controller"
participant Domain as "Quality Domain"
participant DB as "Database"
Client->>Controller : "Create inspection request"
Controller->>Controller : "Parse and validate input"
Controller->>Domain : "createQualityInspection(lines, inspectorId)"
Domain->>DB : "Validate WIP lots and routing"
Domain->>DB : "Create QualityInspection and lines"
DB-->>Domain : "Created inspection"
Domain-->>Controller : "Inspection object"
Controller-->>Client : "201 Created"
```

**Diagram sources**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)

## Detailed Component Analysis

### QualityInspection Model
`QualityInspection` represents an inspection header. It stores:

- A unique inspection number.
- Status, which can be draft or completed.
- Inspection timestamp.
- Inspector user reference.
- Optional relationship to a previous inspection when reopening.
- Optional reason and notes.
- One or more `QualityInspectionLine` records.

Key relationships:

| Relationship | Direction | Meaning |
|---|---|---|
| `inspector` | Many-to-one | Links the inspection to the user who created it. |
| `reopenedFrom` | Optional many-to-one | Links a reopened inspection back to the original completed inspection. |
| `reopenedAs` | One-to-many | Lists all inspections reopened from this inspection. |
| `lines` | One-to-many | Contains all inspection line records. |

```mermaid
classDiagram
class QualityInspection {
+Int id
+String number
+QualityInspectionStatus status
+DateTime inspectedAt
+Int inspectorId
+Int? reopenedFromId
+String? reopenReason
+String? notes
+DateTime createdAt
+DateTime updatedAt
+User inspector
+QualityInspection? reopenedFrom
+QualityInspection[] reopenedAs
+QualityInspectionLine[] lines
}
class User {
+Int id
+String name
}
class QualityInspectionLine {
+Int id
+Int inspectionId
+Int? pemakaianMaterialItemId
+Int? barangId
+Int? reopenedFromLineId
+Int? repairAttemptId
+Int? productionRoutingId
+Int? productVariantId
+Decimal inspectedQuantity
+Decimal passedQuantity
+Decimal repairQuantity
+Decimal rejectedQuantity
+DateTime createdAt
}
QualityInspection "1" --> "many" QualityInspectionLine : "has lines"
QualityInspection "many" --> "1" User : "inspected by"
QualityInspection "1" --> "0..1" QualityInspection : "reopened from"
```

**Diagram sources**
- [schema.prisma:1560-1580](file://backend/prisma/schema.prisma#L1560-L1580)

**Section sources**
- [schema.prisma:1560-1580](file://backend/prisma/schema.prisma#L1560-L1580)
- [quality.ts](file://backend/src/model/quality/quality.ts)

### QualityInspectionLine Model
`QualityInspectionLine` captures the details of each inspected item or lot within an inspection. It stores:

- Link to the parent inspection.
- Optional link to a WIP lot through `pemakaianMaterialItemId`.
- Optional link to a produced finished good through `barangId`.
- Optional link to a source line from a reopened inspection.
- Optional link to a repair attempt.
- Active production routing identifier.
- Product variant identifier.
- Result quantities: inspected, passed, repaired, rejected.

Key relationships:

| Relationship | Direction | Meaning |
|---|---|---|
| `inspection` | Many-to-one | Parent inspection header. |
| `lot` | Optional many-to-one | WIP lot being inspected. |
| `barangTarget` | Optional many-to-one | Target finished good linked at line level. |
| `reopenedFrom` | Optional many-to-one | Source line from a prior inspection. |
| `repairAttempt` | Optional one-to-one | Associated repair attempt if the line originates from repair review. |
| `productionRouting` | Optional many-to-one | Active routing used to validate final-stage output. |
| `variant` | Optional many-to-one | Product variant associated with passed units. |
| `defects` | One-to-many | Defect records for this line. |
| `producedBarang` | One-to-many | Produced finished goods linked to this line. |
| `assignments` | One-to-many | Repair assignments tied to defects on this line. |
| `fgReceiptLines` | One-to-many | Finished goods receipt lines referencing this inspection line. |

```mermaid
classDiagram
class QualityInspectionLine {
+Int id
+Int inspectionId
+Int? pemakaianMaterialItemId
+Int? barangId
+Int? reopenedFromLineId
+Int? repairAttemptId
+Int? productionRoutingId
+Int? productVariantId
+Decimal inspectedQuantity
+Decimal passedQuantity
+Decimal repairQuantity
+Decimal rejectedQuantity
+DateTime createdAt
+QualityInspection inspection
+PemakaianMaterialItem? lot
+Barang? barangTarget
+QualityInspectionLine? reopenedFrom
+RepairAttempt? repairAttempt
+ProductionRouting? productionRouting
+ProductVariant? variant
+QualityDefect[] defects
+Barang[] producedBarang
+RepairAssignment[] assignments
+FinishedGoodsReceiptLine[] fgReceiptLines
}
class PemakaianMaterialItem {
+Int id
+Int itemId
+Decimal jumlahSisa
+Divisi divisi
}
class ProductVariant {
+Int id
+String kodeVariant
}
class ProductionRouting {
+Int id
+Int version
}
class QualityDefect {
+Int id
+Int inspectionLineId
+String description
+Decimal quantity
}
class RepairAssignment {
+Int id
+Int inspectionLineId
+Int defectId
+Decimal quantity
}
class FinishedGoodsReceiptLine {
+Int id
+Int qualityInspectionLineId
+Int barangId
}
QualityInspectionLine --> PemakaianMaterialItem : "optional lot"
QualityInspectionLine --> ProductVariant : "optional variant"
QualityInspectionLine --> ProductionRouting : "optional routing"
QualityInspectionLine --> QualityDefect : "has defects"
QualityInspectionLine --> RepairAssignment : "has assignments"
QualityInspectionLine --> FinishedGoodsReceiptLine : "linked to receipts"
```

**Diagram sources**
- [schema.prisma:1582-1616](file://backend/prisma/schema.prisma#L1582-L1616)

**Section sources**
- [schema.prisma:1582-1616](file://backend/prisma/schema.prisma#L1582-L1616)

### Inspection Results Recording Patterns
Inspection results are recorded at both header and line levels:

- **Header level**: The inspection header captures overall metadata such as inspection number, status, inspector, inspection date, and optional reopening context.
- **Line level**: Each line records the inspected quantity and how it splits into passed, repaired, and rejected quantities.

Validation rules ensure:

- Inspected quantity must be a positive integer.
- Passed, repaired, and rejected quantities must be non-negative integers.
- The sum of passed, repaired, and rejected quantities must equal the inspected quantity.
- If any units are passed, a product variant must be provided.
- Defect quantities must be positive integers and must align with repair assignments when repair quantities exist.

```mermaid
flowchart TD
Start(["Record Inspection Line"]) --> ValidateQuantities["Validate inspected, passed, repaired, rejected quantities"]
ValidateQuantities --> QuantitiesValid{"Quantities valid?"}
QuantitiesValid --> |No| RejectInput["Reject input with validation error"]
QuantitiesValid --> |Yes| CheckVariant["Check variant requirement"]
CheckVariant --> VariantRequired{"Passed quantity > 0?"}
VariantRequired --> |Yes| RequireVariant["Require product variant"]
VariantRequired --> |No| SkipVariant["Variant not required"]
RequireVariant --> VariantProvided{"Variant provided?"}
VariantProvided --> |No| RejectVariant["Reject missing variant"]
VariantProvided --> |Yes| ValidateDefects["Validate defects"]
SkipVariant --> ValidateDefects
ValidateDefects --> DefectsValid{"Defects valid?"}
DefectsValid --> |No| RejectDefects["Reject invalid defects"]
DefectsValid --> |Yes| SaveLine["Save inspection line"]
RejectInput --> End(["End"])
RejectVariant --> End
RejectDefects --> End
SaveLine --> End
```

**Diagram sources**
- [quality.ts](file://backend/src/model/quality/quality.ts)

**Section sources**
- [quality.ts](file://backend/src/model/quality/quality.ts)

### Reopen and Repair Workflows
The system supports reopening completed inspections and repairing defective units:

1. A completed inspection can be reopened with a reason and new line results based on previously rejected lines.
2. Defects can trigger repair assignments.
3. Repair workers submit attempts with attempted and repaired quantities.
4. QC reviews repair attempts and may approve them.
5. Approved repairs can create new inspection records or move repaired items through routing stages.

```mermaid
sequenceDiagram
participant QC as "QC Inspector"
participant Controller as "Quality Controller"
participant Domain as "Quality Domain"
participant DB as "Database"
QC->>Controller : "Reopen completed inspection"
Controller->>Domain : "reopenQualityInspection(sourceId, reason, lines, inspectorId)"
Domain->>DB : "Validate source inspection and reject quantities"
Domain->>DB : "Create reopened inspection with new lines"
DB-->>Domain : "Reopened inspection"
Domain-->>Controller : "Reopened inspection"
Controller-->>QC : "201 Created"
QC->>Controller : "Review repair attempt"
Controller->>Domain : "reviewRepairAttempt(assignmentId, attemptId, approved, notes, reviewerId)"
Domain->>DB : "Approve or reject repair attempt"
alt "Approved and repaired quantity > 0"
Domain->>DB : "Create final QC inspection or route repair output"
end
DB-->>Domain : "Updated attempt and assignment"
Domain-->>Controller : "Result"
Controller-->>QC : "Review result"
```

**Diagram sources**
- [quality.ts](file://backend/src/controller/quality/quality.ts)
- [quality.ts](file://backend/src/model/quality/quality.ts)

**Section sources**
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)

### Integration with Production Orders and Finished Goods Receipt
Quality inspection integrates with production routing and finished goods receipt:

- Inspection lines are validated against the active production routing to ensure they inspect final-stage outputs.
- When repair is approved at the final stage, the system may create a new final QC inspection or move repaired items to the next stage.
- Finished goods receipt lines link approved inspection lines to actual finished goods items, enabling traceability from inspection to inventory receipt.

```mermaid
graph TB
ProductionOrder["Production Order"] --> Routing["Active Production Routing"]
Routing --> FinalStage["Final Stage Output"]
FinalStage --> InspectionLine["QualityInspectionLine"]
InspectionLine --> Defects["QualityDefect"]
Defects --> Repair["Repair Assignment / Attempt"]
Repair --> FinalQC["Final QC Inspection"]
FinalQC --> FGReceipt["FinishedGoodsReceiptLine"]
FGReceipt --> Inventory["Finished Goods Inventory"]
```

**Diagram sources**
- [schema.prisma:1582-1727](file://backend/prisma/schema.prisma#L1582-L1727)
- [quality.ts](file://backend/src/model/quality/quality.ts)

**Section sources**
- [schema.prisma:1582-1727](file://backend/prisma/schema.prisma#L1582-L1727)
- [quality.ts](file://backend/src/model/quality/quality.ts)

## Dependency Analysis
The quality inspection module depends on several related domains:

| Dependency | Role |
|---|---|
| `User` | Inspector, assigner, performer, and reviewer identities. |
| `PemakaianMaterialItem` | WIP lot referenced by inspection lines. |
| `ProductVariant` | Variant classification for passed units. |
| `ProductionRouting` | Validates final-stage output and guides repair routing. |
| `Barang` | Finished goods linked at line level or through receipt lines. |
| `Divisi` | Division context for defect discovery, origin, repair, and QC location. |
| `InventoryLocation` | Location-based inventory movements during repair and final QC. |
| `FinishedGoodsReceipt` and `FinishedGoodsReceiptLine` | Traceability from inspection to finished goods receipt. |

```mermaid
graph LR
QualityInspection --> QualityInspectionLine
QualityInspectionLine --> PemakaianMaterialItem
QualityInspectionLine --> ProductVariant
QualityInspectionLine --> ProductionRouting
QualityInspectionLine --> Barang
QualityInspectionLine --> QualityDefect
QualityDefect --> RepairAssignment
RepairAssignment --> RepairAttempt
QualityInspectionLine --> FinishedGoodsReceiptLine
FinishedGoodsReceiptLine --> FinishedGoodsReceipt
```

**Diagram sources**
- [schema.prisma:1560-1727](file://backend/prisma/schema.prisma#L1560-L1727)

**Section sources**
- [schema.prisma:1560-1727](file://backend/prisma/schema.prisma#L1560-L1727)

## Performance Considerations
- Inspection queries use indexed fields such as status, inspector, and reopened-from relationships to improve lookup performance.
- Line-level queries include indexes on inspection ID, W lot ID, product variant ID, and routing ID.
- Transactions are used to enforce consistency during creation, updates, reopenings, and finalization.
- Large lists of inspection lines and defects should be paginated at the API layer to avoid excessive payload sizes.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and their likely causes:

| Symptom | Likely Cause | Resolution |
|---|---|---|
| Input rejected because quantities do not match | Passed, repaired, and rejected quantities do not sum to inspected quantity | Adjust line quantities so the total equals inspected quantity. |
| Missing variant error | Passed quantity greater than zero without a product variant | Provide a valid product variant for passed units. |
| Invalid routing error | Inspection line does not correspond to final-stage output of active routing | Ensure the WIP lot belongs to the final stage of the active production routing. |
| Inspection finalized cannot be changed | Attempting to update a completed inspection | Only draft inspections can be updated; reopen a completed inspection instead. |
| Repair assignment scope denied | Repair attempt submitted by wrong division or unauthorized user | Use the correct division and authorized account for repair work. |
| Lot not found | Inspection line references a missing or invalid WIP lot | Verify the WIP lot exists and has remaining quantity. |

**Section sources**
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [quality.ts](file://backend/src/controller/quality/quality.ts)

## Conclusion
The `QualityInspection` and `QualityInspectionLine` models provide a robust foundation for capturing inspection records and line-item results. They integrate tightly with production routing, defect management, repair workflows, and finished goods receipt processes. By enforcing strict validation, maintaining clear relationships, and supporting reopen and repair flows, the model enables traceable, auditable quality control across the production lifecycle.

[No sources needed since this section summarizes without analyzing specific files]