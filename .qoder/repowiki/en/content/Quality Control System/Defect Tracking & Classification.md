# Defect Tracking & Classification

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [quality.ts](file://backend/src/model/quality/quality.ts)
- [qualityError.ts](file://backend/src/model/quality/qualityError.ts)
- [wipReject.ts](file://backend/src/model/quality/wipReject.ts)
- [routing.ts](file://backend/src/model/quality/routing.ts)
- [quality controller](file://backend/src/controller/quality/quality.ts)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Defect Data Model and Relationships](#defect-data-model-and-relationships)
7. [Defect Recording Process](#defect-recording-process)
8. [Integration with Production Routing](#integration-with-production-routing)
9. [Defect Statistics, Trend Analysis, and Reporting](#defect-statistics-trend-analysis-and-reporting)
10. [Performance Considerations](#performance-considerations)
11. [Troubleshooting Guide](#troubleshooting-guide)
12. [Conclusion](#conclusion)

## Introduction
This document explains the defect tracking and classification system implemented for quality control, repair workflows, and production routing. It covers:

- How defects are recorded during inspection or manual reject entry.
- How defects are classified by division roles such as found-at, origin, and repair division.
- How corrective actions are assigned through repair assignments or WIP reject work orders.
- How defect resolution integrates with inventory movements, rework routing, and final QC.
- How to analyze defect data for trend reporting and quality improvement.

The system supports two defect recording paths:

1. **Automatic detection from inspection failures**: When an inspection line records repair or rejected quantities, defects can be attached to that inspection line.
2. **Manual defect entry via WIP reject**: A dedicated reject workflow creates a repair work order linked to an item, reason, and repair division.

## Project Structure
The defect-related logic is primarily located under the backend quality module:

- **Data model**: Prisma schema defines `QualityInspection`, `QualityInspectionLine`, `QualityDefect`, `RepairAssignment`, `RepairAttempt`, `WipReject`, `WipRejectRepairAttempt`, and related master entities.
- **Domain logic**: The quality domain functions handle validation, transactional updates, routing checks, and inventory movement posting.
- **API layer**: The quality controller parses requests, enforces permissions, and delegates to domain functions.
- **Routing integration**: Active production routing determines valid stages, output items, and repair flow.

```mermaid
graph TB
subgraph "Backend Quality Module"
Controller["Quality Controller"]
Domain["Quality Domain Functions"]
WipReject["WIP Reject Domain"]
Routing["Routing Utilities"]
Schema["Prisma Schema"]
end
Controller --> Domain
Controller --> WipReject
Controller --> Routing
Domain --> Schema
WipReject --> Schema
Routing --> Schema
```

**Diagram sources**
- [quality controller:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [quality.ts:1-800](file://backend/src/model/quality/quality.ts#L1-L800)
- [wipReject.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)

**Section sources**
- [quality controller:1-596](file://backend/src/controller/quality/quality.ts#L1-L596)
- [quality.ts:1-800](file://backend/src/model/quality/quality.ts#L1-L800)
- [wipReject.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)

## Core Components
The core components are:

| Component | Responsibility | Key Behaviors |
|---|---|---|
| `QualityInspection` and `QualityInspectionLine` | Record inspection results per lot or batch | Track inspected, passed, repaired, and rejected quantities; link to product variant, routing, and produced barang |
| `QualityDefect` | Classify defects against an inspection line | Store description, quantity, and division roles for found-at, origin, and repair |
| `RepairAssignment` and `RepairAttempt` | Assign and execute corrective actions | Track assignment status, attempts, approvals, and completion |
| `WipReject` and `WipRejectRepairAttempt` | Manual reject workflow | Create reject work orders, claim, attempt repair, and review |
| `ProductionRouting` and stages | Define production flow | Determine valid final-stage outputs, repair stages, and next-stage inputs |
| Inventory movement integration | Move stock between locations | Post movements for reject, repair, and QC flows |

**Section sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [quality.ts:1-800](file://backend/src/model/quality/quality.ts#L1-L800)
- [wipReject.ts:1-768](file://backend/src/model/quality/wipReject.ts#L1-L768)
- [routing.ts:1-170](file://backend/src/model/quality/routing.ts#L1-L170)

## Architecture Overview
The defect system follows a layered architecture:

- **Controller layer**: Validates HTTP input, enforces role-based access, and maps request payloads to domain inputs.
- **Domain layer**: Encapsulates business rules, validation, transactions, and side effects like inventory movement.
- **Persistence layer**: Uses Prisma to read/write relational data.
- **Routing layer**: Provides active routing lookup and validation for production stages.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Quality Controller"
participant Domain as "Quality Domain"
participant Routing as "Routing Utility"
participant DB as "Database"
Client->>Controller : Submit inspection line with defects
Controller->>Controller : Parse and validate payload
Controller->>Domain : createQualityInspection() or updateQualityInspectionLine()
Domain->>Routing : getActiveRoutingForOutput(outputItemId)
Routing-->>Domain : Active routing or null
Domain->>DB : Validate lot, routing, variant, and defect constraints
Domain->>DB : Create QualityInspectionLine and QualityDefect
Domain-->>Controller : Inspection result
Controller-->>Client : Success response
```

**Diagram sources**
- [quality controller:450-498](file://backend/src/controller/quality/quality.ts#L450-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [schema.prisma:1560-1638](file://backend/prisma/schema.prisma#L1560-L1638)

## Detailed Component Analysis

### Quality Inspection and Defect Recording
The inspection domain validates outcomes and defects before persisting them:

- Outcome validation ensures inspected, passed, repaired, and rejected quantities are non-negative integers and sum correctly.
- Defect validation ensures each defect has a non-empty description and positive integer quantity.
- Repair assignment validation ensures that when repair quantity is greater than zero, the defect’s origin division matches the repair division.
- Final inspection creation requires the lot to belong to the final stage of an active routing and links the inspection line to the active routing.

```mermaid
flowchart TD
Start(["Inspect Line Input"]) --> ValidateOutcome["Validate outcome quantities"]
ValidateOutcome --> ValidateDefects["Validate defect descriptions and quantities"]
ValidateDefects --> CheckRepairAssignment{"repairQuantity > 0?"}
CheckRepairAssignment --> |Yes| OriginMatchesRepair["originDivisionId must equal repairDivisionId"]
CheckRepairAssignment --> |No| SkipAssignment["No repair assignment constraint"]
OriginMatchesRepair --> CheckRouting["Check active routing and final stage"]
SkipAssignment --> CheckRouting
CheckRouting --> Persist["Create inspection line and defects"]
Persist --> End(["Inspection Result"])
```

**Diagram sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)

**Section sources**
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)

### Repair Assignment Workflow
Repair assignments connect defects to corrective actions:

- An assignment is created per defect and repair division.
- Workers submit repair attempts with attempted and repaired quantities.
- QC reviews attempts and approves or rejects them.
- Approved repairs may move inventory back to QC or forward to the next routing stage depending on whether the repair is at the final routing stage.

```mermaid
stateDiagram-v2
[*] --> ASSIGNED
ASSIGNED --> IN_PROGRESS : "attempt submitted"
IN_PROGRESS --> SUBMITTED : "attempt reviewed pending"
SUBMITTED --> COMPLETED : "QC approved and quantity complete"
SUBMITTED --> IN_PROGRESS : "QC rejected or partial"
COMPLETED --> [*]
```

**Diagram sources**
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

**Section sources**
- [schema.prisma:1640-1694](file://backend/prisma/schema.prisma#L1640-L1694)
- [quality.ts:208-277](file://backend/src/model/quality/quality.ts#L208-L277)
- [quality.ts:279-466](file://backend/src/model/quality/quality.ts#L279-L466)

### WIP Reject Workflow
The WIP reject workflow handles manual defect recording and repair:

- A reject is created for a final-stage item with a reason and repair division.
- Stock is moved from the production division location to the repair division location.
- Workers claim the reject, record repair attempts, and optionally produce routed repair outputs.
- QC reviews repair results and either accepts them or returns them to repair.

```mermaid
sequenceDiagram
participant QC as "QC User"
participant Controller as "Reject Controller"
participant WipReject as "WipReject Domain"
participant Inventory as "Inventory Movement"
participant DB as "Database"
QC->>Controller : Create WIP reject
Controller->>WipReject : createWipReject(itemId, reasonId, repairDivisionId, quantity)
WipReject->>DB : Validate item, routing, reason, division
WipReject->>Inventory : Move stock to repair division
WipReject->>DB : Create WipReject and lots
Controller-->>QC : Reject created
QC->>Controller : Review repair attempt
Controller->>WipReject : reviewWipRejectRepair(rejectId, attemptId, approved)
WipReject->>Inventory : Return stock if rejected or accept if approved
WipReject->>DB : Update attempt and reject status
Controller-->>QC : Review result
```

**Diagram sources**
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)

**Section sources**
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)

### Production Routing Integration
Routing utilities determine which production routing is active for a given output item and validate stage transitions:

- `getActiveRoutingForOutput` finds an active routing whose final stage includes the output item.
- Inspection creation and finalization require the lot to match the final stage of the active routing.
- Repair approval routes repaired units either to final QC or to the next routing stage based on the repair stage sequence.

```mermaid
flowchart TD
OutputItem["Final-stage output item"] --> FindRouting["Find active routing containing output item"]
FindRouting --> LastStage["Identify last routing stage"]
LastStage --> ValidateLot["Validate lot belongs to last stage division"]
ValidateLot --> AllowInspection["Allow inspection creation/finalization"]
ValidateLot --> BlockInspection["Block inspection if invalid"]
```

**Diagram sources**
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [quality.ts:591-614](file://backend/src/model/quality/quality.ts#L591-L614)
- [quality.ts:786-800](file://backend/src/model/quality/quality.ts#L786-L800)

**Section sources**
- [routing.ts:3-18](file://backend/src/model/quality/routing.ts#L3-L18)
- [quality.ts:591-614](file://backend/src/model/quality/quality.ts#L591-L614)
- [quality.ts:786-800](file://backend/src/model/quality/quality.ts#L786-L800)

## Defect Data Model and Relationships
The defect data model centers around inspection lines and defect records, with relationships to divisions, users, and repair workflows.

```mermaid
erDiagram
QUALITY_INSPECTION {
int id PK
string number
enum status
int inspector_id FK
datetime inspected_at
}
QUALITY_INSPECTION_LINE {
int id PK
int inspection_id FK
int pemakaian_material_item_id FK
int product_variant_id FK
decimal inspected_quantity
decimal passed_quantity
decimal repair_quantity
decimal rejected_quantity
int production_routing_id FK
int reopened_from_line_id FK
int repair_attempt_id FK
}
QUALITY_DEFECT {
int id PK
int inspection_line_id FK
text description
decimal quantity
int found_at_division_id FK
int origin_division_id FK
int repair_division_id FK
datetime created_at
}
REPAIR_ASSIGNMENT {
int id PK
int inspection_line_id FK
int defect_id FK
int repair_division_id FK
decimal quantity
enum status
int assigned_by_id FK
datetime assigned_at
datetime completed_at
int reviewed_by_id FK
datetime reviewed_at
text review_notes
}
REPAIR_ATTEMPT {
int id PK
int assignment_id FK
int performed_by_id FK
enum outcome
decimal quantity_attempted
decimal quantity_repaired
decimal quantity_remaining
text notes
datetime performed_at
int reviewed_by_id FK
datetime reviewed_at
boolean review_approved
text review_notes
}
DIVISI {
int id PK
string nama
}
USER {
int id PK
string name
}
PRODUCTION_ROUTING_STAGE {
int id PK
int routing_id FK
string stage
int sequence
int divisi_id FK
}
QUALITY_INSPECTION ||--o{ QUALITY_INSPECTION_LINE : "has many"
QUALITY_INSPECTION_LINE ||--o{ QUALITY_DEFECT : "has many"
QUALITY_DEFECT ||--o{ REPAIR_ASSIGNMENT : "assigned"
REPAIR_ASSIGNMENT ||--o{ REPAIR_ATTEMPT : "has many"
QUALITY_INSPECTION_LINE ||--|| PRODUCTION_ROUTING_STAGE : "linked via routing"
QUALITY_DEFECT }o--|| DIVISI : "foundAt"
QUALITY_DEFECT }o--|| DIVISI : "originDivision"
QUALITY_DEFECT }o--|| DIVISI : "repairDivision"
REPAIR_ASSIGNMENT }o--|| DIVISI : "repairDivision"
REPAIR_ASSIGNMENT }o--|| USER : "assignedBy"
REPAIR_ATTEMPT }o--|| USER : "performedBy"
REPAIR_ATTEMPT }o--|| USER : "reviewedBy"
```

**Diagram sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)

### Field Definitions and Validation Rules

| Entity | Important Fields | Validation / Business Rules |
|---|---|---|
| `QualityInspectionLine` | `inspectedQuantity`, `passedQuantity`, `repairQuantity`, `rejectedQuantity`, `productVariantId`, `productionRoutingId` | Quantities must be non-negative integers; sum must equal inspected quantity; variant required when passed quantity > 0; routing must match final stage |
| `QualityDefect` | `description`, `quantity`, `foundAtDivisionId`, `originDivisionId`, `repairDivisionId` | Description must be non-empty; quantity must be positive integer; repair division must match origin division when repair quantity > 0 |
| `RepairAssignment` | `defectId`, `repairDivisionId`, `quantity`, `status` | Status transitions enforced by attempt submission and QC review |
| `RepairAttempt` | `quantityAttempted`, `quantityRepaired`, `outcome`, `reviewApproved` | Attempted quantity must be positive; repaired quantity cannot exceed attempted; approved attempts contribute to assignment completion |
| `WipReject` | `itemId`, `reasonId`, `repairDivisionId`, `quantity` | Item must be active final-stage output; reason must be active; repair division cannot be QC |
| `WipRejectRepairAttempt` | `quantityAttempted`, `quantityRepaired`, `outputItemId` | Attempted/repaired quantities validated; routed repair output must match next routing stage inputs |

**Section sources**
- [schema.prisma:1560-1694](file://backend/prisma/schema.prisma#L1560-L1694)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [wipReject.ts:283-340](file://backend/src/model/quality/wipReject.ts#L283-L340)

## Defect Recording Process

### Automatic Defect Detection from Inspection Failures
When an inspection line reports repair or rejected quantities, defects can be attached automatically:

1. **Input parsing**: The controller parses inspection lines and nested defect arrays.
2. **Validation**: Domain functions validate outcome totals and defect fields.
3. **Routing check**: The system verifies the lot belongs to the final stage of an active routing.
4. **Persistence**: The system creates the inspection line and associated defects.
5. **Reporting linkage**: Defects are queryable through inspection lines and can be aggregated by division roles.

```mermaid
sequenceDiagram
participant UI as "QC UI"
participant API as "Quality API"
participant Model as "Quality Model"
participant DB as "Database"
UI->>API : POST /quality/inspection (lines + defects)
API->>Model : createQualityInspection(input, inspectorId)
Model->>Model : validateOutcome()
Model->>Model : validateDefects()
Model->>DB : Create QualityInspection + Lines + Defects
Model-->>API : Inspection object
API-->>UI : 201 Created
```

**Diagram sources**
- [quality controller:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)

**Section sources**
- [quality controller:482-498](file://backend/src/controller/quality/quality.ts#L482-L498)
- [quality.ts:556-626](file://backend/src/model/quality/quality.ts#L556-L626)

### Manual Defect Entry via WIP Reject
Manual defect entry is used when QC wants to create a repair work order outside inspection lines:

1. **Create reject**: QC selects an item, reason, repair division, and quantity.
2. **Stock allocation**: System allocates available lots from the production division location.
3. **Inventory movement**: Stock moves to the repair division location.
4. **Claim and repair**: Repair workers claim the reject, perform repairs, and submit attempts.
5. **QC review**: QC approves or rejects repair attempts, updating inventory and status accordingly.

**Section sources**
- [wipReject.ts:298-412](file://backend/src/model/quality/wipReject.ts#L298-L412)
- [wipReject.ts:470-685](file://backend/src/model/quality/wipReject.ts#L470-L685)
- [wipReject.ts:687-768](file://backend/src/model/quality/wipReject.ts#L687-L768)

## Integration with Production Routing
Specific defect types trigger mandatory rework or rejection workflows through routing validation:

- **Rework routing**: If a defect’s origin division is part of the active routing, approved repair attempts may route repaired units to the next stage.
- **Final QC routing**: If the repair is at the final routing stage, approved repairs move to QC for final inspection.
- **Rejection routing**: Rejected quantities remain out of passable stock and may be tracked separately through inspection line rejected quantities or WIP reject records.

```mermaid
flowchart TD
Defect["QualityDefect"] --> OriginDivision["Origin Division"]
OriginDivision --> RoutingCheck["Check active routing"]
RoutingCheck --> IsFinalStage{"Is repair at final stage?"}
IsFinalStage --> |Yes| ToQC["Move repaired stock to QC"]
IsFinalStage --> |No| NextStage["Consume input and produce next-stage output"]
ToQC --> FinalInspection["Trigger final inspection"]
NextStage --> ContinueFlow["Continue production flow"]
```

**Diagram sources**
- [quality.ts:324-433](file://backend/src/model/quality/quality.ts#L324-L433)
- [wipReject.ts:579-641](file://backend/src/model/quality/wipReject.ts#L579-L641)

**Section sources**
- [quality.ts:324-433](file://backend/src/model/quality/quality.ts#L324-L433)
- [wipReject.ts:579-641](file://backend/src/model/quality/wipReject.ts#L579-L641)

## Defect Statistics, Trend Analysis, and Reporting
Although no dedicated statistics endpoint is shown in the analyzed files, the data model supports rich analytics:

- **Defect counts by division**: Query `QualityDefect` grouped by `foundAtDivisionId`, `originDivisionId`, and `repairDivisionId`.
- **Defect trends over time**: Use `createdAt` timestamps to analyze defect frequency by day, week, or month.
- **Repair effectiveness**: Compare `RepairAssignment.quantity` with accepted `RepairAttempt.quantityRepaired` where `reviewApproved` is true.
- **Inspection yield**: Calculate pass rate from `QualityInspectionLine.passedQuantity / inspectedQuantity`.
- **WIP reject backlog**: Count open or in-progress rejects by repair division.

Recommended reporting dimensions:

| Dimension | Source | Purpose |
|---|---|---|
| Found-at division | `QualityDefect.foundAtDivisionId` | Identify where defects are detected |
| Origin division | `QualityDefect.originDivisionId` | Trace root cause to originating process |
| Repair division | `QualityDefect.repairDivisionId` | Measure repair workload and performance |
| Time | `QualityDefect.createdAt`, `RepairAttempt.performedAt` | Trend analysis and periodic reporting |
| Product variant | `QualityInspectionLine.productVariantId` | Variant-specific defect rates |
| Routing stage | `ProductionRoutingStage.stage` | Stage-specific defect and repair analysis |

**Section sources**
- [schema.prisma:1618-1694](file://backend/prisma/schema.prisma#L1618-L1694)
- [quality.ts:39-89](file://backend/src/model/quality/quality.ts#L39-L89)

## Performance Considerations
Key performance characteristics observed in the implementation:

- **Transaction safety**: Critical operations use database transactions with row-level locking (`FOR UPDATE`) to prevent race conditions during repair and inspection updates.
- **Indexed queries**: The schema includes indexes on frequently filtered columns such as `inspectionLineId`, `repairDivisionId`, `status`, and `createdAt`.
- **Batch processing**: Inspection creation processes multiple lines in parallel using `Promise.all` before committing.
- **Inventory movement idempotency**: Idempotency keys prevent duplicate stock movements when retrying operations.

Optimization opportunities:

- Add composite indexes for common report queries, such as `(originDivisionId, createdAt)` or `(repairDivisionId, status)`.
- Paginate large inspection lists instead of returning all rows.
- Cache active routing lookups if routing changes infrequently.

**Section sources**
- [quality.ts:225-277](file://backend/src/model/quality/quality.ts#L225-L277)
- [quality.ts:285-310](file://backend/src/model/quality/quality.ts#L285-L310)
- [quality.ts:573-614](file://backend/src/model/quality/quality.ts#L573-L614)
- [schema.prisma:1634-1667](file://backend/prisma/schema.prisma#L1634-L1667)

## Troubleshooting Guide

### Common Errors and Resolutions

| Error Code | Meaning | Likely Cause | Resolution |
|---|---|---|---|
| `INPUT_INVALID` | Invalid input data | Missing or malformed quantities, descriptions, or IDs | Ensure all required fields are present and valid |
| `DEFECT_ASSIGNMENT_REQUIRED` | Repair assignment mismatch | Repair division does not match origin division | Set `originDivisionId` equal to `repairDivisionId` for repair defects |
| `ROUTING_INVALID` | Routing validation failed | Lot or item not aligned with active routing final stage | Verify active routing and ensure lot belongs to final stage |
| `LOT_NOT_FOUND` | WIP lot missing | Inspection line references invalid or consumed lot | Confirm lot exists and has sufficient remaining quantity |
| `REPAIR_NOT_FOUND` | Repair assignment missing | Incorrect assignment ID or deleted record | Verify assignment ID and ownership |
| `REPAIR_SCOPE_DENIED` | Unauthorized repair scope | Worker attempting repair outside assigned division | Restrict repair to assigned division or use admin context |
| `REPAIR_ALREADY_REVIEWED` | Attempt already reviewed | Duplicate review action | Do not resubmit already reviewed attempts |
| `INSUFFICIENT_STOCK` | Insufficient inventory | Not enough physical stock at division location | Adjust stock or reduce attempted/repaired quantity |
| `INVALID_STATUS` | Workflow state error | Attempting action in wrong workflow state | Follow correct sequence: claim → attempt → review |

**Section sources**
- [qualityError.ts:1-26](file://backend/src/model/quality/qualityError.ts#L1-L26)
- [wipReject.ts:8-28](file://backend/src/model/quality/wipReject.ts#L8-L28)
- [quality.ts:91-144](file://backend/src/model/quality/quality.ts#L91-L144)
- [wipReject.ts:283-340](file://backend/src/model/quality/wipReject.ts#L283-L340)

## Conclusion
The defect tracking and classification system provides a robust foundation for quality control, repair workflows, and production routing integration. It supports both automatic defect detection from inspection failures and manual defect entry through WIP rejects. The data model captures defect classification through division roles, enabling root cause analysis and targeted corrective actions. Transactional integrity, routing validation, and inventory movement integration ensure that defect resolution is traceable, auditable, and aligned with production flow. For quality improvement initiatives, the system provides ample data for defect statistics, trend analysis, and reporting across divisions, variants, and routing stages.