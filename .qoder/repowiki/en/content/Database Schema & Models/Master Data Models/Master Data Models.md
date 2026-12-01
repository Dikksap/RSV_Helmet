# Master Data Models

<cite>
**Referenced Files in This Document**   
- [schema.prisma](file://backend/prisma/schema.prisma)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql)
- [20260825220000_add_production_batch/migration.sql](file://backend/prisma/migrations/20260825220000_add_production_batch/migration.sql)
- [2026082503000000_add_barang_and_variant_code/migration.sql](file://backend/prisma/migrations/2026082503000000_add_barang_and_variant_code/migration.sql)
- [2026082502000000_remove_productvariant_status/migration.sql](file://backend/prisma/migrations/2026082502000000_remove_productvariant_status/migration.sql)
- [20260825000000_baseline/migration.sql](file://backend/prisma/migrations/20260825000000_baseline/migration.sql)
- [seed.ts](file://backend/prisma/seed.ts)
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
This document explains the master data model for a production and inventory system focused on helmet manufacturing. It covers:
- Product hierarchy with style, color, size, and variant combinations.
- Item master structure including inventory tracking, division assignment, and categorization.
- Barang as an individual product instance with batch, warehouse, status, and quality inspection links.
- ProductionBatch for production batch management.
- BarangCounter for daily per-batch per-variant counting.
- Gudang (warehouse) and InventoryLocation for location management.
- StatusBarang and StatusTransition for dynamic status management.
- InventoryMovement and StockBalance for append-only inventory ledgering and balance snapshots.

The goal is to make these models understandable for both technical and non-technical readers while preserving precise database semantics.

## Project Structure
The master data models are defined in the Prisma schema and evolved through migrations. The most relevant files are:
- `backend/prisma/schema.prisma`: canonical source of all models, enums, relations, and indexes.
- Migrations under `backend/prisma/migrations/`: historical changes that shaped the current schema.
- `backend/prisma/seed.ts`: seed logic that demonstrates batch selection and counter usage patterns.

```mermaid
graph TB
subgraph "Master Data"
Product["Product"]
Style["Style"]
Color["Color"]
Size["Size"]
ProductVariant["ProductVariant"]
Item["Item"]
BarangGroup["BarangGroup"]
ProductionBatch["ProductionBatch"]
Barang["Barang"]
StatusBarang["StatusBarang"]
StatusTransition["StatusTransition"]
Gudang["Gudang"]
InventoryLocation["InventoryLocation"]
RiwayatMutasiGudang["RiwayatMutasiGudang"]
BarangCounter["BarangCounter"]
InventoryMovement["InventoryMovement"]
StockBalance["StockBalance"]
end
Product --> ProductVariant
Style --> ProductVariant
Color --> ProductVariant
Size --> ProductVariant
ProductVariant --> Barang
BarangGroup --> Barang
ProductionBatch --> Barang
StatusBarang --> Barang
StatusTransition --> StatusBarang
Gudang --> Barang
InventoryLocation --> Item
InventoryLocation --> Gudang
RiwayatMutasiGudang --> Barang
RiwayatMutasiGudang --> Gudang
BarangCounter --> ProductionBatch
BarangCounter --> ProductVariant
InventoryMovement --> Item
InventoryMovement --> Barang
InventoryMovement --> ProductionBatch
InventoryMovement --> InventoryLocation
StockBalance --> Item
StockBalance --> Barang
StockBalance --> ProductionBatch
StockBalance --> InventoryLocation
```

**Diagram sources**
- [schema.prisma:225-251](file://backend/prisma/schema.prisma#L225-L251)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

**Section sources**
- [schema.prisma:225-251](file://backend/prisma/schema.prisma#L225-L251)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

## Core Components
This section summarizes the core master entities and their responsibilities.

- Product: top-level product family with a name and prefix used for code generation.
- Style, Color, Size: independent master dimensions.
- ProductVariant: unique combination of Product, Style, Color, and Size; represents a sellable or producible SKU.
- Item: generic material/component master with unit, type, default inventory location, and stock ledger linkage.
- BarangGroup: logical grouping of finished goods instances.
- ProductionBatch: production batch with capacity and status; groups produced items.
- Barang: individual physical item instance linked to a variant, optional batch, group, warehouse, QC line, and status.
- StatusBarang and StatusTransition: dynamic status catalog and allowed transitions.
- Gudang and InventoryLocation: warehouse and granular storage locations (warehouse or division).
- BarangCounter: daily production count per batch and variant.
- InventoryMovement and StockBalance: append-only movement ledger and computed balances by location and entity granularity.

**Section sources**
- [schema.prisma:225-251](file://backend/prisma/schema.prisma#L225-L251)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

## Architecture Overview
The master data architecture separates three layers:
- Product definition layer: Product, Style, Color, Size, ProductVariant.
- Physical instance layer: Barang, grouped by BarangGroup and ProductionBatch, located in Gudang/InventoryLocation, tracked via RiwayatMutasiGudang and InventoryMovement.
- Control and governance layer: StatusBarang, StatusTransition, and role-based visibility.

```mermaid
classDiagram
class Product {
+id
+nama
+prefix
}
class Style {
+id
+nama
}
class Color {
+id
+nama
}
class Size {
+id
+nama
+urutan
}
class ProductVariant {
+id
+kodeVariant
+productId
+styleId
+colorId
+sizeId
}
class Item {
+id
+kode
+nama
+divisiId
+defaultInventoryLocationId
+unit
+jenis
+stok
}
class BarangGroup {
+id
+nama
+isArsip
}
class ProductionBatch {
+id
+nomorBatch
+totalProduksi
+kapasitas
+status
}
class Barang {
+id
+kodeBarang
+variantId
+batchId
+groupId
+gudangId
+qualityInspectionLineId
+tanggal
+status
+finishGoodAt
}
class StatusBarang {
+id
+kode
+nama
+warna
+urutan
+isActive
}
class StatusTransition {
+fromKode
+toKode
}
class Gudang {
+id
+kode
+name
+isActive
}
class InventoryLocation {
+id
+code
+name
+type
+gudangId
+divisiId
+isActive
}
class BarangCounter {
+id
+batchId
+variantId
+tanggal
+currentCount
}
class InventoryMovement {
+id
+itemId
+barangId
+batchId
+fromLocationId
+toLocationId
+type
+quantity
}
class StockBalance {
+id
+balanceKey
+itemId
+barangId
+batchId
+locationId
+quantity
}
Product --> ProductVariant : "has many"
Style --> ProductVariant : "has many"
Color --> ProductVariant : "has many"
Size --> ProductVariant : "has many"
ProductVariant --> Barang : "produces"
BarangGroup --> Barang : "groups"
ProductionBatch --> Barang : "contains"
StatusBarang --> Barang : "status reference"
StatusTransition --> StatusBarang : "from/to"
Gudang --> Barang : "stores"
InventoryLocation --> Item : "default location"
InventoryLocation --> Gudang : "belongs to"
BarangCounter --> ProductionBatch : "counts per batch"
BarangCounter --> ProductVariant : "counts per variant"
InventoryMovement --> Item : "tracks"
InventoryMovement --> Barang : "tracks"
InventoryMovement --> ProductionBatch : "tracks"
InventoryMovement --> InventoryLocation : "moves between"
StockBalance --> Item : "balances"
StockBalance --> Barang : "balances"
StockBalance --> ProductionBatch : "balances"
StockBalance --> InventoryLocation : "balances"
```

**Diagram sources**
- [schema.prisma:225-251](file://backend/prisma/schema.prisma#L225-L251)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

## Detailed Component Analysis

### Product and ProductVariant Hierarchy
- Product defines a product family and a prefix used for generated codes.
- Style, Color, and Size are independent master lists.
- ProductVariant uniquely combines Product, Style, Color, and Size. A composite unique constraint ensures one variant per combination.
- ProductVariant also carries kodeVariant for external identification and tanggal for creation date.

```mermaid
flowchart TD
Start(["Create Product"]) --> DefineDimensions["Define Style, Color, Size"]
DefineDimensions --> CreateVariants["Create ProductVariant combinations"]
CreateVariants --> ValidateUnique["Validate unique productId/styleId/colorId/sizeId"]
ValidateUnique --> AssignCodes["Assign kodeVariant"]
AssignCodes --> ReadyForProduction["Ready for production and barang generation"]
```

**Diagram sources**
- [schema.prisma:225-251](file://backend/prisma/schema.prisma#L225-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [2026082503000000_add_barang_and_variant_code/migration.sql:1-10](file://backend/prisma/migrations/2026082503000000_add_barang_and_variant_code/migration.sql#L1-L10)
- [2026082502000000_remove_productvariant_status/migration.sql](file://backend/prisma/migrations/2026082502000000_remove_productvariant_status/migration.sql)

**Section sources**
- [schema.prisma:225-251](file://backend/prisma/schema.prisma#L225-L251)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [2026082503000000_add_barang_and_variant_code/migration.sql:1-10](file://backend/prisma/migrations/2026082503000000_add_barang_and_variant_code/migration.sql#L1-L10)
- [2026082502000000_remove_productvariant_status/migration.sql](file://backend/prisma/migrations/2026082502000000_remove_productvariant_status/migration.sql)

### Item Model Structure
Item is the generic master for materials, components, and semi-finished products. Key aspects:
- Identification: kode (unique), nama, imagePath.
- Organizational context: divisiId links to Divisi; defaultInventoryLocationId points to InventoryLocation.
- Classification: jenis provides categorization; unit defaults to pcs.
- Inventory tracking: stok is a legacy field; actual balances are maintained via StokItemMutasi, InventoryMovement, and StockBalance.
- Relationships: BOM inputs/outputs, WIP transfers, daily production, stock adjustments, and reject repair outputs.

```mermaid
flowchart TD
CreateItem["Create Item"] --> AssignDivision["Assign Divisi"]
AssignDivision --> SetDefaultLocation["Set Default InventoryLocation"]
SetDefaultLocation --> ClassifyItem["Classify by jenis"]
ClassifyItem --> TrackLedger["Track via StokItemMutasi / InventoryMovement"]
TrackLedger --> ComputeBalance["Compute StockBalance per location"]
```

**Diagram sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

**Section sources**
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

### Barang Model: Individual Product Instances
Barang represents a single physical item instance. Important fields:
- kodeBarang: unique identifier for the instance.
- variantId: links to ProductVariant.
- batchId: optional link to ProductionBatch; historically made required by migration then relaxed.
- groupId: optional BarangGroup classification.
- gudangId: optional warehouse location.
- qualityInspectionLineId: optional link to QC inspection line.
- tanggal: optional date stamp.
- status: string referencing StatusBarang.kode.
- finishGoodAt: timestamp when marked as finished good.

Relationships include:
- Variant, Batch, Group, Warehouse, QC Line, Daily Production Item.
- Status history via RiwayatBarang.
- Movement history via RiwayatMutasiGudang.
- Inventory movements and balances.

```mermaid
flowchart TD
GenerateBarang["Generate Barang from ProductVariant"] --> AssignBatch["Assign ProductionBatch"]
AssignBatch --> AssignGroup["Optional BarangGroup"]
AssignGroup --> PlaceInWarehouse["Place in Gudang"]
PlaceInWarehouse --> LinkQC["Optional QualityInspectionLine"]
LinkQC --> SetInitialStatus["Set initial StatusBarang"]
SetInitialStatus --> RecordHistory["Record RiwayatBarang"]
```

**Diagram sources**
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [20260825220000_add_production_batch/migration.sql:35-50](file://backend/prisma/migrations/20260825220000_add_production_batch/migration.sql#L35-L50)

**Section sources**
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [20260825220000_add_production_batch/migration.sql:35-50](file://backend/prisma/migrations/20260825220000_add_production_batch/migration.sql#L35-L50)

### BarangCounter: Production Counting
BarangCounter tracks daily production counts per batch and variant:
- Unique key: (batchId, variantId, tanggal).
- currentCount accumulates output for the day.
- Resetting occurs naturally when batch or tanggal changes.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Counter as "BarangCounter"
participant Batch as "ProductionBatch"
participant Variant as "ProductVariant"
Operator->>Counter : Increment currentCount
Counter->>Batch : Verify batchId exists
Counter->>Variant : Verify variantId exists
Counter-->>Operator : Return updated count
```

**Diagram sources**
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [20260825220000_add_production_batch/migration.sql:56-80](file://backend/prisma/migrations/20260825220000_add_production_batch/migration.sql#L56-L80)

**Section sources**
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [20260825220000_add_production_batch/migration.sql:56-80](file://backend/prisma/migrations/20260825220000_add_production_batch/migration.sql#L56-L80)

### Gudang and InventoryLocation System
- Gudang: high-level warehouse master with kode, name, isActive.
- InventoryLocation: granular storage locations that can be tied to a Gudang or a Divisi; supports WAREHOUSE and DIVISION types.
- Item.defaultInventoryLocationId: default storage location for an Item.
- RiwayatMutasiGudang: append-only movement history for Barang across warehouses.
- InventoryMovement: detailed movement ledger linking Item/Barang/Batch/PemakaianMaterialItem to/from locations with typed events.
- StockBalance: computed snapshot of quantity per balanceKey and location.

```mermaid
flowchart TD
SetupGudang["Setup Gudang"] --> CreateLocations["Create InventoryLocation entries"]
CreateLocations --> MapItems["Map Item.defaultInventoryLocationId"]
MapItems --> MoveBarang["Move Barang via RiwayatMutasiGudang"]
MoveBarang --> RecordMovement["Record InventoryMovement"]
RecordMovement --> UpdateBalance["Update StockBalance"]
```

**Diagram sources**
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:8-24](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L8-L24)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql:8-24](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L8-L24)

**Section sources**
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)
- [20261024233000_add_erp_qc_inventory_shipment/migration.sql:8-24](file://backend/prisma/migrations/20261024233000_add_erp_qc_inventory_shipment/migration.sql#L8-L24)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql:8-24](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L8-L24)

### StatusBarang and StatusTransition: Dynamic Status Management
- StatusBarang: dynamic status catalog with kode, nama, warna, urutan, isActive.
- StatusTransition: allowed transitions from one status to another; empty set for a fromKode means any transition is allowed at application level.
- Barang.status references StatusBarang.kode; RiwayatBarang records status change history.

```mermaid
flowchart TD
DefineStatus["Define StatusBarang"] --> DefineTransitions["Define StatusTransition rules"]
DefineTransitions --> ApplyToBarang["Apply status to Barang"]
ApplyToBarang --> RecordHistory["Record RiwayatBarang"]
```

**Diagram sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)

**Section sources**
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)

### Inventory Tracking Mechanisms
Two complementary mechanisms exist:
- Legacy item-level ledger: StokItemMutasi tracks MASUK/KELUAR per Item.
- Modern inventory ledger: InventoryMovement tracks movements across locations with granular keys (itemId/barangId/batchId/pemakaianMaterialItemId) and computes StockBalance per location.

```mermaid
flowchart TD
Event["Business Event"] --> CreateMovement["Create InventoryMovement"]
CreateMovement --> AppendOnly["Append-only ledger"]
AppendOnly --> Reconcile["Reconcile StockBalance"]
Reconcile --> QueryBalance["Query balance by location and entity"]
```

**Diagram sources**
- [schema.prisma:828-853](file://backend/prisma/schema.prisma#L828-L853)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql:8-24](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L8-L24)

**Section sources**
- [schema.prisma:828-853](file://backend/prisma/schema.prisma#L828-L853)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)
- [20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql:8-24](file://backend/prisma/migrations/20261029132700_inventory_balance_and_legacy_raw_opening/migration.sql#L8-L24)

## Dependency Analysis
The following diagram highlights direct dependencies among master entities:

```mermaid
graph LR
Product --> ProductVariant
Style --> ProductVariant
Color --> ProductVariant
Size --> ProductVariant
ProductVariant --> Barang
BarangGroup --> Barang
ProductionBatch --> Barang
StatusBarang --> Barang
StatusTransition --> StatusBarang
Gudang --> Barang
InventoryLocation --> Item
InventoryLocation --> Gudang
RiwayatMutasiGudang --> Barang
RiwayatMutasiGudang --> Gudang
BarangCounter --> ProductionBatch
BarangCounter --> ProductVariant
InventoryMovement --> Item
InventoryMovement --> Barang
InventoryMovement --> ProductionBatch
InventoryMovement --> InventoryLocation
StockBalance --> Item
StockBalance --> Barang
StockBalance --> ProductionBatch
StockBalance --> InventoryLocation
```

**Diagram sources**
- [schema.prisma:225-251](file://backend/prisma/schema.prisma#L225-L251)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

**Section sources**
- [schema.prisma:225-251](file://backend/prisma/schema.prisma#L225-L251)
- [schema.prisma:293-330](file://backend/prisma/schema.prisma#L293-L330)
- [schema.prisma:337-387](file://backend/prisma/schema.prisma#L337-L387)
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [schema.prisma:444-461](file://backend/prisma/schema.prisma#L444-L461)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:503-553](file://backend/prisma/schema.prisma#L503-L553)
- [schema.prisma:577-590](file://backend/prisma/schema.prisma#L577-L590)
- [schema.prisma:1381-1407](file://backend/prisma/schema.prisma#L1381-L1407)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

## Performance Considerations
- Composite unique constraints on ProductVariant ensure fast lookup and prevent duplicate variants.
- Indexes on frequently filtered columns such as status, batchId, variantId, locationId improve query performance.
- Append-only ledgers (StokItemMutasi, InventoryMovement, RiwayatMutasiGudang) avoid expensive updates and support auditability.
- StockBalance provides precomputed balances to reduce aggregation cost on read-heavy queries.
- BarangCounter’s unique key prevents accidental double-counting within the same batch/day/variant.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Duplicate ProductVariant: check composite uniqueness of productId/styleId/colorId/sizeId.
- Missing KodeVariant: ensure migration created kodeVariant and backfilled values.
- Barang without batchId: verify migration steps that added and backfilled batchId.
- Invalid status transition: validate against StatusTransition table; if no rule exists for fromKode, application may allow all transitions.
- Inventory imbalance: reconcile InventoryMovement entries and ensure StockBalance is recalculated after bulk operations.
- Location mapping errors: confirm InventoryLocation.type and gudangId/divisiId mappings align with business rules.

**Section sources**
- [schema.prisma:389-433](file://backend/prisma/schema.prisma#L389-L433)
- [2026082503000000_add_barang_and_variant_code/migration.sql:1-10](file://backend/prisma/migrations/2026082503000000_add_barang_and_variant_code/migration.sql#L1-L10)
- [20260825220000_add_production_batch/migration.sql:35-50](file://backend/prisma/migrations/20260825220000_add_production_batch/migration.sql#L35-L50)
- [schema.prisma:467-497](file://backend/prisma/schema.prisma#L467-L497)
- [schema.prisma:1409-1476](file://backend/prisma/schema.prisma#L1409-L1476)

## Conclusion
The master data model cleanly separates product definitions from physical instances and provides robust tracking through batches, counters, statuses, and inventory ledgers. ProductVariant serves as the bridge between design and production, while Barang anchors each physical item to its lifecycle, location, and quality state. StatusBarang and StatusTransition enable flexible status workflows, and the InventoryMovement/StockBalance pair ensures accurate, auditable inventory accounting. Together, these models support scalable production planning, execution, and reporting.

[No sources needed since this section summarizes without analyzing specific files]