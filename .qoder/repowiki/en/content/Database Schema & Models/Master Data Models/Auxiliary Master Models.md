# Auxiliary Master Models

<cite>
**Referenced Files in This Document**
- [schema.prisma](file://backend/prisma/schema.prisma)
- [style.ts (model)](file://backend/src/model/style/style.ts)
- [color.ts (model)](file://backend/src/model/color/color.ts)
- [size.ts (model)](file://backend/src/model/size/size.ts)
- [barangGroup.ts (model)](file://backend/src/model/barangGroup/barangGroup.ts)
- [batch.ts (model)](file://backend/src/model/batch/batch.ts)
- [style.ts (controller)](file://backend/src/controller/style/style.ts)
- [color.ts (controller)](file://backend/src/controller/color/color.ts)
- [size.ts (controller)](file://backend/src/controller/size/size.ts)
- [barangGroup.ts (controller)](file://backend/src/controller/barangGroup/barangGroup.ts)
- [batch.ts (controller)](file://backend/src/controller/batch/batch.ts)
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
This document explains the auxiliary master data models that support product configuration, inventory tracking, and production workflows: Style, Color, Size, BarangGroup, and ProductionBatch. These entities are independent attribute definitions or organizational units rather than transactional records. They combine to define ProductVariant entries, which then drive item registration, inventory movement, production realization, quality inspection, and reporting.

The key ideas are:
- Style, Color, and Size are reusable attribute masters.
- ProductVariant is the combination of a Product with one Style, one Color, and one Size.
- BarangGroup organizes physical items for grouping and packing operations.
- ProductionBatch groups produced items by manufacturing run and capacity.

## Project Structure
The auxiliary master models live in two layers:
- Data model layer: Prisma schema defines tables, constraints, and relationships.
- Service layer: Model files implement database operations; controller files expose HTTP endpoints.

```mermaid
graph TB
subgraph "Data Layer"
Schema["Prisma Schema<br/>Style, Color, Size,<br/>ProductVariant, BarangGroup,<br/>ProductionBatch"]
end
subgraph "Service Layer"
StyleModel["Style Model"]
ColorModel["Color Model"]
SizeModel["Size Model"]
GroupModel["BarangGroup Model"]
BatchModel["ProductionBatch Model"]
StyleController["Style Controller"]
ColorController["Color Controller"]
SizeController["Size Controller"]
GroupController["BarangGroup Controller"]
BatchController["Batch Controller"]
end
StyleController --> StyleModel
ColorController --> ColorModel
SizeController --> SizeModel
GroupController --> GroupModel
BatchController --> BatchModel
StyleModel --> Schema
ColorModel --> Schema
SizeModel --> Schema
GroupModel --> Schema
BatchModel --> Schema
```

**Diagram sources**
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [style.ts (model):1-24](file://backend/src/model/style/style.ts#L1-L24)
- [color.ts (model):1-24](file://backend/src/model/color/color.ts#L1-L24)
- [size.ts (model):1-24](file://backend/src/model/size/size.ts#L1-L24)
- [barangGroup.ts (model):1-125](file://backend/src/model/barangGroup/barangGroup.ts#L1-L125)
- [batch.ts (model):1-50](file://backend/src/model/batch/batch.ts#L1-L50)
- [style.ts (controller):1-97](file://backend/src/controller/style/style.ts#L1-L97)
- [color.ts (controller):1-97](file://backend/src/controller/color/color.ts#L1-L97)
- [size.ts (controller):1-112](file://backend/src/controller/size/size.ts#L1-L112)
- [barangGroup.ts (controller):1-170](file://backend/src/controller/barangGroup/barangGroup.ts#L1-L170)
- [batch.ts (controller):1-118](file://backend/src/controller/batch/batch.ts#L1-L118)

**Section sources**
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)

## Core Components
This section summarizes each auxiliary master model and its role in the system.

### Style
- Purpose: Defines a reusable style attribute for products.
- Key fields: identifier, unique name, timestamps.
- Relationship: Referenced by ProductVariant.
- Operations: List, get by id, create, update, delete.

**Section sources**
- [schema.prisma:235-242](file://backend/prisma/schema.prisma#L235-L242)
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)
- [style.ts (model):1-24](file://backend/src/model/style/style.ts#L1-L24)
- [style.ts (controller):1-97](file://backend/src/controller/style/style.ts#L1-L97)

### Color
- Purpose: Defines a reusable color attribute for products.
- Key fields: identifier, unique name, timestamps.
- Relationship: Referenced by ProductVariant.
- Operations: List, get by id, create, update, delete.

**Section sources**
- [schema.prisma:244-251](file://backend/prisma/schema.prisma#L244-L251)
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)
- [color.ts (model):1-24](file://backend/src/model/color/color.ts#L1-L24)
- [color.ts (controller):1-97](file://backend/src/controller/color/color.ts#L1-L97)

### Size
- Purpose: Defines a reusable size attribute for products.
- Key fields: identifier, unique name, ordering index, timestamps.
- Relationship: Referenced by ProductVariant.
- Operations: List ordered by urutan, get by id, create, update, delete.

**Section sources**
- [schema.prisma:389-397](file://backend/prisma/schema.prisma#L389-L397)
- [schema.prisma:399-433](file://backend/prisma/schema.prisma#L399-L433)
- [size.ts (model):1-24](file://backend/src/model/size/size.ts#L1-L24)
- [size.ts (controller):1-112](file://backend/src/controller/size/size.ts#L1-L112)

### BarangGroup
- Purpose: Groups physical items for operational organization such as packing into dus.
- Key fields: identifier, name, archive flag, timestamps.
- Relationship: One group can contain many Barang items.
- Business rules:
  - Visibility respects status scope filters.
  - Assigning items enforces a maximum capacity per group.
  - Deleting a group clears assignments before removal.
- Operations: List with counts and variant details, get by id, create, update, delete, assign/unassign items.

**Section sources**
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [barangGroup.ts (model):1-125](file://backend/src/model/barangGroup/barangGroup.ts#L1-L125)
- [barangGroup.ts (controller):1-170](file://backend/src/controller/barangGroup/barangGroup.ts#L1-L170)

### ProductionBatch
- Purpose: Tracks manufacturing batches with an auto-incremented batch number, total production counter, capacity, and lifecycle status.
- Key fields: identifier, unique batch number, total production, capacity, status, timestamps.
- Relationship: Many Barang and inventory-related records can reference a batch.
- Operations: List with item count, get by id, create with next batch number, update capacity/status, delete only when empty.

**Section sources**
- [schema.prisma:439-461](file://backend/prisma/schema.prisma#L439-L461)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [batch.ts (model):1-50](file://backend/src/model/batch/batch.ts#L1-L50)
- [batch.ts (controller):1-118](file://backend/src/controller/batch/batch.ts#L1-L118)

## Architecture Overview
The auxiliary master models form the foundation for product variants and downstream processes.

```mermaid
classDiagram
class Style {
+id
+nama
+createdAt
+updatedAt
}
class Color {
+id
+nama
+createdAt
+updatedAt
}
class Size {
+id
+nama
+urutan
+createdAt
+updatedAt
}
class ProductVariant {
+id
+kodeVariant
+productId
+styleId
+colorId
+sizeId
+tanggal
+createdAt
+updatedAt
}
class BarangGroup {
+id
+nama
+isArsip
+createdAt
+updatedAt
}
class Barang {
+id
+kodeBarang
+variantId
+batchId
+groupId
+status
+tanggal
+finishGoodAt
+createdAt
+updatedAt
}
class ProductionBatch {
+id
+nomorBatch
+totalProduksi
+kapasitas
+status
+createdAt
+updatedAt
}
Style --> ProductVariant : "referenced by"
Color --> ProductVariant : "referenced by"
Size --> ProductVariant : "referenced by"
ProductVariant --> Barang : "produces"
BarangGroup --> Barang : "groups"
ProductionBatch --> Barang : "tracks"
```

**Diagram sources**
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)

## Detailed Component Analysis

### Attribute Masters: Style, Color, Size
These three models are simple attribute definitions. Their controllers validate input, enforce uniqueness, and return consistent error responses.

#### Class Diagram for Attribute Masters
```mermaid
classDiagram
class StyleController {
+getStylesHandler()
+getStyleDetail()
+createStyleHandler()
+updateStyleHandler()
+deleteStyleHandler()
}
class ColorController {
+getColorsHandler()
+getColorDetail()
+createColorHandler()
+updateColorHandler()
+deleteColorHandler()
}
class SizeController {
+getSizesHandler()
+getSizeDetail()
+createSizeHandler()
+updateSizeHandler()
+deleteSizeHandler()
}
class StyleModel {
+getAllStyles()
+getStyleById()
+createStyle()
+updateStyle()
+deleteStyle()
}
class ColorModel {
+getAllColors()
+getColorById()
+createColor()
+updateColor()
+deleteColor()
}
class SizeModel {
+getAllSizes()
+getSizeById()
+createSize()
+updateSize()
+deleteSize()
}
StyleController --> StyleModel : "uses"
ColorController --> ColorModel : "uses"
SizeController --> SizeModel : "uses"
```

**Diagram sources**
- [style.ts (controller):1-97](file://backend/src/controller/style/style.ts#L1-L97)
- [color.ts (controller):1-97](file://backend/src/controller/color/color.ts#L1-L97)
- [size.ts (controller):1-112](file://backend/src/controller/size/size.ts#L1-L112)
- [style.ts (model):1-24](file://backend/src/model/style/style.ts#L1-L24)
- [color.ts (model):1-24](file://backend/src/model/color/color.ts#L1-L24)
- [size.ts (model):1-24](file://backend/src/model/size/size.ts#L1-L24)

#### Example Workflow: Setting Up Attribute Master Data
1. Create Style, Color, and Size entries through their respective APIs.
2. Use these identifiers when creating ProductVariant combinations.
3. Ensure names remain unique; duplicate names are rejected.
4. For Size, use the urutan field to control display order.

**Section sources**
- [style.ts (controller):37-51](file://backend/src/controller/style/style.ts#L37-L51)
- [color.ts (controller):37-51](file://backend/src/controller/color/color.ts#L37-L51)
- [size.ts (controller):37-57](file://backend/src/controller/size/size.ts#L37-L57)
- [size.ts (controller):60-90](file://backend/src/controller/size/size.ts#L60-L90)

### BarangGroup: Item Grouping
BarangGroup provides logical grouping of physical items. It supports:
- Listing groups with visible items filtered by status scope.
- Counting items per group under visibility rules.
- Assigning and unassigning items.
- Enforcing a maximum capacity per group.
- Archiving groups via isArsip.

```mermaid
flowchart TD
Start(["Assign Items to Group"]) --> ValidateIds["Validate barangIds array"]
ValidateIds --> CheckGroup["Check group exists"]
CheckGroup --> UpdateItems["Update groupId for selected items"]
UpdateItems --> CheckCapacity["Check group capacity limit"]
CheckCapacity --> CapacityOk{"Within capacity?"}
CapacityOk --> |Yes| ClearCache["Clear barang cache"]
CapacityOk --> |No| ReturnError["Return GROUP_FULL error"]
ClearCache --> Done(["Success response"])
ReturnError --> Done
```

**Diagram sources**
- [barangGroup.ts (controller):132-150](file://backend/src/controller/barangGroup/barangGroup.ts#L132-L150)
- [barangGroup.ts (model):86-104](file://backend/src/model/barangGroup/barangGroup.ts#L86-L104)

#### Example Workflow: Creating Item Groupings
1. Create a BarangGroup with a descriptive name.
2. Optionally mark it as archived if it should be hidden from normal operations.
3. Assign existing Barang items to the group.
4. If the group exceeds its capacity, remove some items or split into multiple groups.
5. Unassign items when they no longer belong to the group.

**Section sources**
- [barangGroup.ts (controller):74-86](file://backend/src/controller/barangGroup/barangGroup.ts#L74-L86)
- [barangGroup.ts (controller):132-150](file://backend/src/controller/barangGroup/barangGroup.ts#L132-L150)
- [barangGroup.ts (controller):153-169](file://backend/src/controller/barangGroup/barangGroup.ts#L153-L169)
- [barangGroup.ts (model):71-104](file://backend/src/model/barangGroup/barangGroup.ts#L71-L104)

### ProductionBatch: Manufacturing Batches
ProductionBatch tracks manufacturing runs. It includes:
- Auto-incremented nomorBatch.
- Total production counter.
- Capacity used for planning and reporting.
- Status AKTIF or SELESAI.
- Protection against deletion while containing items.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "Batch Controller"
participant Model as "Batch Model"
participant DB as "Database"
Client->>Controller : POST /api/batches
Controller->>Controller : Validate kapasitas
Controller->>Model : createBatch(data)
Model->>DB : Find last nomorBatch
DB-->>Model : Last batch number
Model->>DB : Insert new batch with incremented nomorBatch
DB-->>Model : Created batch
Model-->>Controller : Batch object
Controller-->>Client : 201 Created
Client->>Controller : DELETE /api/batches/ : id
Controller->>Model : deleteBatch(id)
Model->>DB : Check barang count
DB-->>Model : Count result
alt Has items
Model-->>Controller : Error E409
Controller-->>Client : 409 Conflict
else Empty
Model->>DB : Delete batch
DB-->>Model : Success
Model-->>Controller : Success
Controller-->>Client : 200 OK
end
```

**Diagram sources**
- [batch.ts (controller):61-76](file://backend/src/controller/batch/batch.ts#L61-L76)
- [batch.ts (controller):99-117](file://backend/src/controller/batch/batch.ts#L99-L117)
- [batch.ts (model):17-28](file://backend/src/model/batch/batch.ts#L17-L28)
- [batch.ts (model):37-49](file://backend/src/model/batch/batch.ts#L37-L49)

#### Example Workflow: Managing Production Batches
1. Create a new batch; the system assigns the next nomorBatch automatically.
2. Set capacity to reflect expected production volume.
3. Mark the batch as completed when production ends.
4. Do not delete a batch until all related Barang records are removed.

**Section sources**
- [batch.ts (controller):61-76](file://backend/src/controller/batch/batch.ts#L61-L76)
- [batch.ts (controller):78-97](file://backend/src/controller/batch/batch.ts#L78-L97)
- [batch.ts (controller):99-117](file://backend/src/controller/batch/batch.ts#L99-L117)
- [batch.ts (model):17-28](file://backend/src/model/batch/batch.ts#L17-L28)
- [batch.ts (model):37-49](file://backend/src/model/batch/batch.ts#L37-L49)

## Dependency Analysis
The auxiliary models have clear dependency directions:
- Controllers depend on model functions.
- Model functions depend on Prisma schema definitions.
- ProductVariant depends on Style, Color, and Size.
- Barang depends on ProductVariant, ProductionBatch, and BarangGroup.
- Inventory and production records depend on Barang and ProductVariant.

```mermaid
graph LR
Style["Style"] --> Variant["ProductVariant"]
Color["Color"] --> Variant
Size["Size"] --> Variant
Variant --> Barang["Barang"]
Group["BarangGroup"] --> Barang
Batch["ProductionBatch"] --> Barang
```

**Diagram sources**
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)

**Section sources**
- [schema.prisma:235-251](file://backend/prisma/schema.prisma#L235-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:503-511](file://backend/prisma/schema.prisma#L503-L511)
- [schema.prisma:513-553](file://backend/prisma/schema.prisma#L513-L553)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)

## Performance Considerations
- Attribute masters are small lookup tables; listing them is inexpensive.
- BarangGroup list queries include variant details and may perform additional counting and return info lookups; use status scope filtering to reduce payload.
- ProductionBatch creation reads the last batch number before inserting; ensure database locks or transactions handle concurrent creation safely.
- Avoid deleting active batches; this prevents unnecessary cleanup work and maintains traceability.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and how to resolve them:

- Duplicate attribute names:
  - Style, Color, and Size reject duplicate names.
  - Fix by renaming or removing the conflicting entry.

- Cannot delete referenced attributes:
  - Style, Color, and Size cannot be deleted if still used by ProductVariant.
  - Remove or update dependent variants first.

- Group capacity exceeded:
  - Assigning too many items to a BarangGroup triggers a capacity error.
  - Split items across multiple groups or remove items.

- Cannot delete batch with items:
  - A ProductionBatch cannot be deleted while Barang records reference it.
  - Move or remove associated Barang records before deletion.

**Section sources**
- [style.ts (controller):46-50](file://backend/src/controller/style/style.ts#L46-L50)
- [style.ts (controller):87-94](file://backend/src/controller/style/style.ts#L87-L94)
- [color.ts (controller):46-50](file://backend/src/controller/color/color.ts#L46-L50)
- [color.ts (controller):87-94](file://backend/src/controller/color/color.ts#L87-L94)
- [size.ts (controller):52-56](file://backend/src/controller/size/size.ts#L52-L56)
- [size.ts (controller):102-109](file://backend/src/controller/size/size.ts#L102-L109)
- [barangGroup.ts (controller):145-149](file://backend/src/controller/barangGroup/barangGroup.ts#L145-L149)
- [batch.ts (controller):108-115](file://backend/src/controller/batch/batch.ts#L108-L115)

## Conclusion
Style, Color, and Size provide clean, reusable attributes that combine into ProductVariant. BarangGroup organizes physical items for operational workflows, while ProductionBatch captures manufacturing runs and capacity. Together, these auxiliary models enable accurate product configuration, meaningful reporting, and reliable inventory management. Proper setup of attribute masters, careful grouping of items, and disciplined batch management are essential for maintaining data integrity and operational clarity.

[No sources needed since this section summarizes without analyzing specific files]