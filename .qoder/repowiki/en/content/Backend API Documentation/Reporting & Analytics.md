# Reporting & Analytics

<cite>
**Referenced Files in This Document**   
- [reports.ts](file://backend/src/controller/reports/reports.ts)
- [reports.ts](file://backend/src/model/reports/reports.ts)
- [routes.ts](file://backend/src/routes/reports.ts)
- [hasilProduksiHarian.ts](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts)
- [hasilProduksiHarian.ts](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts)
- [routes.ts](file://backend/src/routes/hasil-produksi-harian.ts)
- [produksiHarian.ts](file://backend/src/controller/produksiHarian/produksiHarian.ts)
- [produksiHarian.ts](file://backend/src/model/produksiHarian/produksiHarian.ts)
- [routes.ts](file://backend/src/routes/produksi-harian.ts)
- [integrasi-jurnal.ts](file://backend/src/controller/integrasi-jurnal/integrasi-jurnal.ts)
- [routes.ts](file://backend/src/routes/integrasi-jurnal.ts)
- [mekari.ts](file://backend/src/lib/mekari.ts)
- [schema.prisma](file://backend/prisma/schema.prisma)
- [smoke-reports.ts](file://backend/scripts/smoke-reports.ts)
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
This document describes the reporting, analytics, daily production recording, and ERP integration capabilities exposed by the backend. It focuses on:

- Production metrics and analytical reports: finished goods summary, material consumption, traceability, and reconciliation.
- Hasil Produksi Harian (Daily Production Results): recording, listing, and inspecting daily manufacturing transactions with routing, BOM, WIP, inventory, and idempotency controls.
- Legacy Produksi Harian endpoints for historical data and optional posting when explicitly enabled.
- ERP Integration with Jurnal/Mekari for product synchronization.
- Data aggregation strategies, query filters, error handling, performance characteristics, and example dashboard queries.

The system is an Express-based TypeScript backend using Prisma against a MySQL database. Reports are computed from `HasilProduksiHarian`, `Barang`, `PemakaianMaterial`, `WipReject`, `Bom`, and related tables. Daily production recording integrates with routing stages, BOM explosion, WIP tracking, inventory movements, and automatic stock requests when WIP is insufficient.

## Project Structure
The reporting and analytics surface is organized into three main areas:

| Area | Controller | Model | Routes | Purpose |
|---|---|---|---|---|
| Reports | `src/controller/reports/reports.ts` | `src/model/reports/reports.ts` | `src/routes/reports.ts` | Aggregated production metrics, material variance, traceability, and reconciliation. |
| Hasil Produksi Harian | `src/controller/hasilProduksiHarian/hasilProduksiHarian.ts` | `src/model/hasilProduksiHarian/hasilProduksiHarian.ts` | `src/routes/hasil-produksi-harian.ts` | Record and analyze daily production output, WIP, routing, and unit generation. |
| Produksi Harian (Legacy) | `src/controller/produksiHarian/produksiHarian.ts` | `src/model/produksiHarian/produksiHarian.ts` | `src/routes/produksi-harian.ts` | Historical production records, BOM preview, stock checks, and optional posting. |
| ERP Integration | `src/controller/integrasi-jurnal/integrasi-jurnal.ts` | N/A | `src/routes/integrasi-jurnal.ts` | Synchronize products with Jurnal/Mekari via HMAC-signed HTTP calls. |

```mermaid
graph TB
Client["Client App"] --> ReportsRoutes["Reports Routes"]
Client --> HPHP["Hasil Produksi Harian Routes"]
Client --> PH["Produksi Harian Routes"]
Client --> ERP["ERP Integration Routes"]
ReportsRoutes --> ReportsController["Reports Controller"]
ReportsController --> ReportsModel["Reports Model"]
HPHP --> HPHPController["Hasil Produksi Harian Controller"]
HPHPController --> HPHPModel["Hasil Produksi Harian Model"]
PH --> PHController["Produksi Harian Controller"]
PHController --> PHModel["Produksi Harian Model"]
ERP --> ERPController["Integrasi Jurnal Controller"]
ERPController --> MekariLib["Mekari Library"]
ReportsModel --> DB["Database"]
HPHPModel --> DB
PHModel --> DB
MekariLib --> External["Jurnal / Mekari API"]
```

**Diagram sources**
- [routes.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [routes.ts:1-18](file://backend/src/routes/hasil-produksi-harian.ts#L1-L18)
- [routes.ts:1-28](file://backend/src/routes/produksi-harian.ts#L1-L28)
- [routes.ts:1-10](file://backend/src/routes/integrasi-jurnal.ts#L1-L10)
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [reports.ts:1-800](file://backend/src/model/reports/reports.ts#L1-L800)
- [hasilProduksiHarian.ts:1-236](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L236)
- [hasilProduksiHarian.ts:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)
- [produksiHarian.ts:1-270](file://backend/src/controller/produksiHarian/produksiHarian.ts#L1-L270)
- [produksiHarian.ts:1-668](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L668)
- [integrasi-jurnal.ts:1-24](file://backend/src/controller/integrasi-jurnal/integrasi-jurnal.ts#L1-L24)
- [mekari.ts:1-39](file://backend/src/lib/mekari.ts#L1-L39)

**Section sources**
- [routes.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [routes.ts:1-18](file://backend/src/routes/hasil-produksi-harian.ts#L1-L18)
- [routes.ts:1-28](file://backend/src/routes/produksi-harian.ts#L1-L28)
- [routes.ts:1-10](file://backend/src/routes/integrasi-jurnal.ts#L1-L10)

## Core Components
This section summarizes the primary APIs and their responsibilities.

### Reports Endpoints
| Endpoint | Method | Permission | Description |
|---|---:|---|---|
| `/api/reports/finished-goods/summary` | GET | `BARANG_STATISTIK_LIHAT`, `INVENTORY_VIEW`, or `QUALITY_VIEW` | Aggregates production output, first finish-good count, reject/repair totals, status transitions, and per-variant gaps. |
| `/api/reports/material-consumption` | GET | Same as above | Compares theoretical BOM consumption with actual lot genealogy; supports `FINISHGOOD` and `PRODUKSI` basis. |
| `/api/reports/traceability` | GET | Same as above | Returns unit-level traceability, production linkage, lot genealogy, quality inspection linkage, and status history. |
| `/api/reports/reconciliation` | GET | Same as above | Reconciles produced quantity, generated units, finish-good buckets, WIP leftovers, and legacy flags. |

Common query parameters include:

| Parameter | Type | Required | Behavior |
|---|---|---:|---|
| `from` | Date (`YYYY-MM-DD`) | Optional | Business-day start; defaults to today if not provided. |
| `to` | Date (`YYYY-MM-DD`) | Optional | Business-day end; defaults to today if not provided. |
| `productId` | Integer | Optional | Filter by product. |
| `variantId` | Integer | Optional | Filter by variant. |
| `orderId` | Integer | Optional | Filter by production order. |
| `divisiId` | Integer | Optional | Scope by division; admin can override, non-admin is forced to account scope. |
| `itemId` | Integer | Optional | Filter material rows in material consumption report. |
| `status` | String | Optional | Normalize to uppercase and filter where supported. |
| `limit` | Integer | Optional | Cap result sets; used by traceability and other list-style aggregations. |
| `basis` | Enum `FINISHGOOD` \| `PRODUKSI` | Optional | Only valid for material consumption. |
| `kodeBarang` | String | Optional | Traceability filter by barcode. |
| `barangId` | Integer | Optional | Traceability filter by unit ID. |

**Section sources**
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [routes.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)

### Hasil Produksi Harian Endpoints
| Endpoint | Method | Roles | Description |
|---|---:|---|---|
| `/api/hasil-produksi-harian` | GET | `produksi`, `admin`, `gudang` | Paginated list of daily production results with date range and division scoping. |
| `/api/hasil-produksi-harian/:id` | GET | Same roles | Single transaction detail with items, WIP, stock movements, linked units, and consumption. |
| `/api/hasil-produksi-harian` | POST | Same roles | Create a daily production record with MASUK/KELUAR/HASIL lines, routing, BOM, work order linkage, and idempotency protection. |

Key request fields for creation:

| Field | Type | Validation |
|---|---|---|
| `divisiId` | Positive integer | Required; must match role scope unless admin. |
| `tanggalProduksi` | Date string | Optional business date; validated. |
| `productionWorkOrderId` | Positive integer | Optional; must be `IN_PROGRESS` and match divisi/routing. |
| `routingStageId` | Positive integer | Optional; resolves active routing stage. |
| `bomId` | Positive integer | Optional; recorded with the transaction. |
| `idempotencyKey` | String | Required; prevents duplicate submissions. |
| `keterangan` | String | Optional note. |
| `items` | Array | At least one MASUK and one HASIL; strict type and uniqueness rules. |

Item line fields:

| Field | Type | Rules |
|---|---|---|
| `tipe` | Enum `MASUK` \| `KELUAR` \| `HASIL` | Required per item. |
| `itemId` | Positive integer | Required for MASUK/KELUAR; optional for HASIL when `productVariantId` is present. |
| `productVariantId` | Positive integer | Allowed only for HASIL; unique per variant in the same document. |
| `jumlah` | Positive integer | Must be greater than zero. |
| `keterangan` | String | Optional. |

**Section sources**
- [routes.ts:1-18](file://backend/src/routes/hasil-produksi-harian.ts#L1-L18)
- [hasilProduksiHarian.ts:1-236](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L236)
- [hasilProduksiHarian.ts:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)

### Produksi Harian (Legacy) Endpoints
| Endpoint | Method | Roles | Description |
|---|---:|---|---|
| `/api/produksi-harian/opsi` | GET | `produksi`, `admin` | Returns available outputs, divisions, and warehouse locations. |
| `/api/produksi-harian/lokasi` | GET | `produksi`, `admin` | Lists active inventory locations. |
| `/api/produksi-harian/stok-gudang` | GET | `produksi`, `admin` | Shows warehouse stock balances grouped by location. |
| `/api/produksi-harian/bom-preview` | GET | `produksi`, `admin` | Expands active BOM for an output item and shows source stock availability. |
| `/api/produksi-harian` | GET | `produksi`, `admin` | Paginated list of legacy production records. |
| `/api/produksi-harian/:id` | GET | `produksi`, `admin` | Single legacy production record. |
| `/api/produksi-harian` | POST | `produksi`, `admin` | Creates a legacy production record; posting is disabled unless `PRODUKSI_HARIAN_POSTING=true`. |
| `/api/produksi-harian/penerimaan` | POST | `produksi`, `admin` | Records opening receipt movement into inventory. |

Important behavior:

- Posting legacy production is intentionally disabled by default. The endpoint returns a specific code when posting is disabled.
- Reading legacy data remains available for historical analysis.
- BOM preview uses active subassembly/BOM configuration and scrap percentages.

**Section sources**
- [routes.ts:1-28](file://backend/src/routes/produksi-harian.ts#L1-L28)
- [produksiHarian.ts:1-270](file://backend/src/controller/produksiHarian/produksiHarian.ts#L1-L270)
- [produksiHarian.ts:1-668](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L668)

### ERP Integration Endpoints
| Endpoint | Method | Authorization | Description |
|---|---:|---|---|
| `/api/integrasi-jurnal/products` | GET | Authenticated + admin-only | Fetches products from Jurnal/Mekari with optional archive filtering. |

Configuration requirements:

| Environment Variable | Purpose |
|---|---|
| `MEKARI_BASE_URL` | Base URL for Mekari API; defaults to `https://api.mekari.com`. |
| `MEKARI_CLIENT_ID` | Client identifier for HMAC signing. |
| `MEKARI_CLIENT_SECRET` | Secret used to compute HMAC-SHA256 signatures. |

Query parameter:

| Parameter | Type | Default | Behavior |
|---|---|---|---|
| `include_archive` | String | Not set | When exactly `false`, appends `?include_archive=false`; otherwise no archive filter. |

Error mapping:

| Condition | Status | Response Code |
|---|---:|---|
| Missing credentials | 500 | `MEKARI_NO_CRED` |
| Upstream API failure | 502 | `MEKARI_UPSTREAM` |
| Other errors | 500 | Generic message |

**Section sources**
- [routes.ts:1-10](file://backend/src/routes/integrasi-jurnal.ts#L1-L10)
- [integrasi-jurnal.ts:1-24](file://backend/src/controller/integrasi-jurnal/integrasi-jurnal.ts#L1-L24)
- [mekari.ts:1-39](file://backend/src/lib/mekari.ts#L1-L39)

## Architecture Overview
The reporting layer separates HTTP concerns from domain computation:

1. **Routes** enforce authentication, authorization, and role/permission constraints.
2. **Controllers** parse and validate query/body parameters, apply division scoping, and delegate to models.
3. **Models** perform database queries, BOM explosion, lot genealogy traversal, inventory checks, and business validation.
4. **External systems** such as Jurnal/Mekari are accessed through a dedicated library that signs requests and maps upstream errors.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Route as "Express Route"
participant Controller as "Report Controller"
participant Model as "Report Model"
participant DB as "Database"
Client->>Route : GET /api/reports/finished-goods/summary
Route->>Controller : authenticate + authorize + permission check
Controller->>Controller : parseQuery(from, to, productId, variantId, ...)
Controller->>Model : getFinishedGoodsSummary(filter)
Model->>DB : aggregate output, FG counts, rejects, repairs, status changes
DB-->>Model : aggregated rows
Model-->>Controller : report object with totals, perVariant, warnings
Controller-->>Client : JSON response
```

**Diagram sources**
- [routes.ts:1-21](file://backend/src/routes/reports.ts#L1-L21)
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [reports.ts:1-800](file://backend/src/model/reports/reports.ts#L1-L800)

## Detailed Component Analysis

### Finished Goods Summary Report
The finished goods summary aggregates production output and compares it with first finish-good registration, reject/repair activity, status transitions, and unlinked legacy units.

Key behaviors:

- Output quantity is summed from `HasilProduksiHarianItem` lines with tipe `HASIL`.
- First finish-good count is derived from `Barang` records marked as finished within the period.
- Reject and repair totals are aggregated at the lot/item level; they cannot be attributed to a single variant, so warnings are emitted when variant/product filters are applied.
- Per-variant breakdown includes output quantity, first FG count, and gap between them.
- Warnings indicate legacy unlinked units and attribution limitations.

```mermaid
flowchart TD
Start(["Start Finished Goods Summary"]) --> ParseFilter["Parse Report Filter<br/>from/to, productId, variantId, orderId, divisiId"]
ParseFilter --> SumOutput["Sum HASIL Output Quantity"]
SumOutput --> CountFG["Count First Finish-Good Units"]
CountFG --> CountStatus["Count REGISTER, RETUR, OUT, BAD"]
CountStatus --> CountRejectRepair["Aggregate Rejects and Repairs"]
CountRejectRepair --> VariantDetails["Build Per-Variant Breakdown"]
VariantDetails --> Warnings["Add Warnings for Unlinked/Legacy Data"]
Warnings --> Return["Return Totals, Per-Variant Rows, Warnings"]
```

**Diagram sources**
- [reports.ts:63-222](file://backend/src/model/reports/reports.ts#L63-L222)

**Section sources**
- [reports.ts:87-95](file://backend/src/controller/reports/reports.ts#L87-L95)
- [reports.ts:63-222](file://backend/src/model/reports/reports.ts#L63-L222)

### Material Consumption Report
The material consumption report compares theoretical BOM requirements with actual material usage traced through lot genealogy. It supports two bases:

- `FINISHGOOD`: Uses finished goods in the period and traces actual consumption through `PemakaianMaterialItem` lots.
- `PRODUKSI`: Uses daily production headers and associated consumption edges.

Key behaviors:

- Theoretical consumption is computed by exploding effective BOMs per variant and date.
- Actual consumption is computed by traversing lot genealogy and merging leaf quantities.
- Variance is calculated per material item, including percentage variance.
- Warnings cover incomplete genealogy, incomplete BOM expansion, missing BOMs, and variant-filter limitations.

```mermaid
flowchart TD
StartMC(["Start Material Consumption"]) --> ChooseBasis{"Basis?"}
ChooseBasis --> |FINISHGOOD| LoadFG["Load Finish-Good Units in Period"]
ChooseBasis --> |PRODUKSI| LoadProductionHeaders["Load Production Headers and Consumption Edges"]
LoadFG --> BuildActualFG["Trace Actual Lot Genealogy"]
LoadProductionHeaders --> BuildActualProd["Trace Actual Lot Genealogy"]
BuildActualFG --> BuildTheoretical["Explode Effective BOM per Variant/Date"]
BuildActualProd --> BuildTheoretical
BuildTheoretical --> MergeAndVariance["Merge Actual vs Theoretical<br/>Compute Variance"]
MergeAndVariance --> WarnIncomplete["Add Warnings for Incomplete Data"]
WarnIncomplete --> ReturnMC["Return Summary, Rows, Warnings"]
```

**Diagram sources**
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

**Section sources**
- [reports.ts:97-105](file://backend/src/controller/reports/reports.ts#L97-L105)
- [reports.ts:276-518](file://backend/src/model/reports/reports.ts#L276-L518)

### Traceability Report
The traceability report provides unit-level traceability for finished goods. It can filter by:

- Barcode (`kodeBarang`)
- Unit ID (`barangId`)
- Period plus variant/product/status filters

For each unit, it returns:

- Variant details
- Production linkage when available
- Lot ID and genealogy source
- Materials per unit
- Status history
- Flags indicating legacy unlinked or incomplete lot data

```mermaid
flowchart TD
StartTrace(["Start Traceability"]) --> ResolveUnit["Resolve Units by kodeBarang/barangId or Period+Variant+Status"]
ResolveUnit --> LinkProduction["Link HasilProduksiHarianItem"]
LinkProduction --> LinkQuality["Fallback to Quality Inspection Lot"]
LinkQuality --> TraceGenealogy["Trace Lot Genealogy for Materials"]
TraceGenealogy --> BuildRow["Build Unit Row with History and Flags"]
BuildRow --> AddWarnings["Warn About Unlinked/Incomplete Lots"]
AddWarnings --> ReturnTrace["Return Total, Rows, Warnings"]
```

**Diagram sources**
- [reports.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)

**Section sources**
- [reports.ts:107-129](file://backend/src/controller/reports/reports.ts#L107-L129)
- [reports.ts:524-669](file://backend/src/model/reports/reports.ts#L524-L669)

### Reconciliation Report
The reconciliation report reconciles production output with generated units, finish-good buckets, and WIP leftovers. It also warns about legacy `ProduksiHarian` transactions to avoid double counting.

Key outputs:

- Produced quantity
- Generated unit count
- Finish-good count
- Register-not-finished-good count
- Retur/out/bad counts
- Gap between produced and generated
- WIP leftover items when not filtered by variant/product
- Legacy flags

```mermaid
flowchart TD
StartRec(["Start Reconciliation"]) --> SumProduced["Sum HASIL Output"]
SumProduced --> CountGenerated["Count Generated Barang"]
CountGenerated --> BucketStatus["Count Status Buckets"]
BucketStatus --> CountFG["Count Finish-Good Units"]
CountFG --> ComputeGaps["Compute Gaps and Bucket Totals"]
ComputeGaps --> CheckLegacy["Check Legacy ProduksiHarian and Unlinked Units"]
CheckLegacy --> ReturnRec["Return Per-Variant Reconciliation and Warnings"]
```

**Diagram sources**
- [reports.ts:675-820](file://backend/src/model/reports/reports.ts#L675-L820)

**Section sources**
- [reports.ts:131-140](file://backend/src/controller/reports/reports.ts#L131-L140)
- [reports.ts:675-820](file://backend/src/model/reports/reports.ts#L675-L820)

### Hasil Produksi Harian Creation Flow
Creating a daily production record validates input, resolves routing, checks WIP and stock, generates WIP receipts, creates variant units when applicable, posts inventory movements, and links produced units to the production line.

```mermaid
sequenceDiagram
participant Client as "Client"
participant Controller as "HasilProduksiHarian Controller"
participant Model as "HasilProduksiHarian Model"
participant Routing as "Routing Resolver"
participant Inventory as "Inventory Service"
participant DB as "Database"
Client->>Controller : POST /api/hasil-produksi-harian
Controller->>Controller : Validate divisiId, idempotencyKey, items
Controller->>Model : createHasilProduksi(input, userId)
Model->>DB : Validate divisi, items, work order
Model->>Routing : resolveRoutingStage(divisi, inputs, outputs)
Routing-->>Model : stage + isLastStage
Model->>Model : createWipHasilProduksi()
Model->>Inventory : postInventoryMovementInTransaction(WIP)
alt Final stage with productVariantId
Model->>Model : createVariantUnits()
Model->>Inventory : postInventoryMovementInTransaction(Units)
end
Model-->>Controller : Transaction result
Controller-->>Client : 201 Created
```

**Diagram sources**
- [hasilProduksiHarian.ts:118-178](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L118-L178)
- [hasilProduksiHarian.ts:698-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L698-L800)

**Section sources**
- [hasilProduksiHarian.ts:1-236](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L236)
- [hasilProduksiHarian.ts:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)

### Legacy Produksi Harian Posting Guard
Legacy production posting is intentionally disabled by default. When enabled via environment variable, it performs BOM flattening, stock checks, and inventory posting.

```mermaid
flowchart TD
StartPH(["Create Legacy Produksi"]) --> CheckEnv{"PRODUKSI_HARIAN_POSTING=true?"}
CheckEnv --> |No| Disable["Throw PH_DINONAKTIFKAN"]
CheckEnv --> |Yes| Validate["Validate divisiId, outputItemId, jumlah, bahan"]
Validate --> FlattenBOM["Flatten Active BOM"]
FlattenBOM --> CheckStock["Check Source Stock Availability"]
CheckStock --> PostMovement["Post Inventory Movements"]
PostMovement --> ReturnPH["Return Production Record"]
```

**Diagram sources**
- [produksiHarian.ts:472-620](file://backend/src/model/produksiHarian/produksiHarian.ts#L472-L620)

**Section sources**
- [produksiHarian.ts:188-239](file://backend/src/controller/produksiHarian/produksiHarian.ts#L188-L239)
- [produksiHarian.ts:472-620](file://backend/src/model/produksiHarian/produksiHarian.ts#L472-L620)

### ERP Product Sync Flow
Fetching products from Jurnal/Mekari requires configured credentials and admin access. The controller delegates HMAC signing and HTTP transport to the Mekari library.

```mermaid
sequenceDiagram
participant Admin as "Admin Client"
participant Route as "Integrasi Jurnal Route"
participant Controller as "Integrasi Jurnal Controller"
participant Mekari as "Mekari Library"
participant External as "Mekari API"
Admin->>Route : GET /api/integrasi-jurnal/products
Route->>Controller : authenticate + adminOnly
Controller->>Controller : mekariConfigured()
alt Configured
Controller->>Mekari : mekariGet("/public/jurnal/api/v1/products")
Mekari->>External : HMAC-signed GET request
External-->>Mekari : JSON response
Mekari-->>Controller : { status, data }
Controller-->>Admin : 200 JSON
else Not Configured
Controller-->>Admin : 500 MEKARI_NO_CRED
end
```

**Diagram sources**
- [routes.ts:1-10](file://backend/src/routes/integrasi-jurnal.ts#L1-L10)
- [integrasi-jurnal.ts:1-24](file://backend/src/controller/integrasi-jurnal/integrasi-jurnal.ts#L1-L24)
- [mekari.ts:1-39](file://backend/src/lib/mekari.ts#L1-L39)

**Section sources**
- [integrasi-jurnal.ts:1-24](file://backend/src/controller/integrasi-jurnal/integrasi-jurnal.ts#L1-L24)
- [mekari.ts:1-39](file://backend/src/lib/mekari.ts#L1-L39)

## Dependency Analysis
The reporting and analytics components depend on several shared services and data structures:

| Component | Dependencies | Responsibility |
|---|---|---|
| Reports Controller | Query parsing, business-day helpers, Reports Model | Validates filters and delegates to model. |
| Reports Model | Prisma client, BOM resolver, lot genealogy loader, business-day helpers | Computes aggregated metrics and warnings. |
| Hasil Produksi Harian Controller | Input validators, business-day helpers, HasilProduksiHarian Model | Validates requests and handles typed errors. |
| HasilProduksiHarian Model | Prisma client, inventory service, stock locking, BOM resolver, routing resolver, WIP logic | Creates transactions, WIP, units, and inventory movements. |
| Produksi Harian Controller | Input validators, ProduksiHarian Model | Exposes legacy options, lists, previews, and posting. |
| ProduksiHarian Model | Prisma client, inventory service, stock locking, BOM flattening | Handles legacy production flow and stock checks. |
| Integrasi Jurnal Controller | Mekari library | Proxies product sync with credential checks. |
| Mekari Library | Node crypto, environment variables | Signs and sends HMAC requests to external API. |

```mermaid
graph LR
ReportsController["Reports Controller"] --> ReportsModel["Reports Model"]
HPHPController["HasilProduksiHarian Controller"] --> HPHPModel["HasilProduksiHarian Model"]
PHController["Produksi Harian Controller"] --> PHModel["Produksi Harian Model"]
ERPController["Integrasi Jurnal Controller"] --> MekariLib["Mekari Library"]
ReportsModel --> BOMResolver["BOM Resolver"]
ReportsModel --> Genealogy["Lot Genealogy Loader"]
HPHPModel --> Inventory["Inventory Service"]
HPHPModel --> Routing["Routing Resolver"]
PHModel --> Inventory
```

**Diagram sources**
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [reports.ts:1-800](file://backend/src/model/reports/reports.ts#L1-L800)
- [hasilProduksiHarian.ts:1-236](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L236)
- [hasilProduksiHarian.ts:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)
- [produksiHarian.ts:1-270](file://backend/src/controller/produksiHarian/produksiHarian.ts#L1-L270)
- [produksiHarian.ts:1-668](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L668)
- [integrasi-jurnal.ts:1-24](file://backend/src/controller/integrasi-jurnal/integrasi-jurnal.ts#L1-L24)
- [mekari.ts:1-39](file://backend/src/lib/mekari.ts#L1-L39)

**Section sources**
- [reports.ts:1-800](file://backend/src/model/reports/reports.ts#L1-L800)
- [hasilProduksiHarian.ts:1-800](file://backend/src/model/hasilProduksiHarian/hasilProduksiHarian.ts#L1-L800)
- [produksiHarian.ts:1-668](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L668)
- [mekari.ts:1-39](file://backend/src/lib/mekari.ts#L1-L39)

## Performance Considerations
- **Business-day periods**: Reports normalize dates using business-day helpers, ensuring consistent period boundaries.
- **Aggregation queries**: Finished goods summary and reconciliation use grouped queries to reduce application-side processing.
- **Parallel queries**: Multiple independent counts and aggregations are executed concurrently where possible.
- **Limit controls**: Traceability caps results to prevent excessive payloads; default limit is 50, maximum 200.
- **Caching patterns**: Material consumption caches BOM explosions and lot genealogy results to avoid repeated expensive computations.
- **Pagination**: Legacy production listing uses page and limit with total and totalPages metadata.
- **Large datasets**: For heavy analytical workloads, prefer narrower filters (`productId`, `variantId`, `orderId`, `divisiId`) and smaller date ranges.
- **Real-time reporting**: WebSocket infrastructure exists in the application, but the reported endpoints are synchronous REST APIs. Real-time dashboards should poll these endpoints or subscribe to relevant events through the existing socket layer.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Common Report Errors
| Symptom | Likely Cause | Resolution |
|---|---|---|
| Invalid `from` or `to` | Non-date or invalid format | Use `YYYY-MM-DD` and ensure `from` is not after `to`. |
| Missing required period | Some endpoints require both dates | Provide both `from` and `to`. |
| Division scope denied | Non-admin user requested another division | Remove `divisiId` or use an authorized division. |
| Basis not allowed | Using `basis` on non-material-consumption endpoints | Only use `basis` for `/api/reports/material-consumption`. |
| Traceability requires filter | No barcode/unit and no period | Provide `kodeBarang`/`barangId` or `from`/`to`. |

### Hasil Produksi Harian Validation Errors
| Error Pattern | Meaning | Fix |
|---|---|---|
| `INPUT_TIDAK_VALID` | General input validation failure | Check required fields, types, and uniqueness rules. |
| `DIVISI_TIDAK_DITEMUKAN` | Division does not exist | Verify `divisiId`. |
| `ITEM_TIDAK_DITEMUKAN` | Item reference missing | Verify all `itemId` values. |
| `ROUTING_INVALID` | Routing stage mismatch | Ensure inputs match active routing or provide explicit `routingStageId`. |
| `WIP_KURANG` | Insufficient WIP for input items | Review WIP availability or create a stock request automatically suggested by the response. |
| `IDEMPOTENCY_CONFLICT` | Duplicate submission key | Use a unique `idempotencyKey` per document. |
| `STOK_TIDAK_CUKUP` / `INSUFFICIENT_STOCK` | Insufficient stock for posting | Adjust stock or source locations. |

### Legacy Produksi Harian Posting Disabled
| Symptom | Cause | Resolution |
|---|---|---|
| `PH_DINONAKTIFKAN` | Posting is disabled by default | Enable `PRODUKSI_HARIAN_POSTING=true` only if legacy posting is intended; otherwise use `/api/hasil-produksi-harian`. |

### ERP Integration Failures
| Symptom | Cause | Resolution |
|---|---|---|
| `MEKARI_NO_CRED` | Missing Mekari credentials | Set `MEKARI_CLIENT_ID` and `MEKARI_CLIENT_SECRET`. |
| `MEKARI_UPSTREAM` | External API returned an error | Check network, credentials, and upstream status. |
| 500 generic error | Unexpected failure | Inspect logs and verify environment configuration. |

**Section sources**
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [hasilProduksiHarian.ts:76-116](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L76-L116)
- [produksiHarian.ts:472-481](file://backend/src/model/produksiHarian/produksiHarian.ts#L472-L481)
- [integrasi-jurnal.ts:1-24](file://backend/src/controller/integrasi-jurnal/integrasi-jurnal.ts#L1-L24)

## Conclusion
The reporting and analytics subsystem provides robust production metrics, material variance analysis, unit traceability, and reconciliation. Hasil Produksi Harian is the canonical production recording path, integrating routing, BOM, WIP, inventory, and idempotency safeguards. Legacy Produksi Harian remains available for historical data and optional posting when explicitly enabled. ERP integration with Jurnal/Mekari is implemented as a secure, signed proxy for product synchronization.

For production dashboards, combine:

- Finished goods summary for output and quality indicators.
- Material consumption for efficiency and waste analysis.
- Traceability for lot-level visibility.
- Reconciliation for accounting alignment.

Use narrow filters, pagination, and limits to optimize performance, and treat warnings as signals for data completeness rather than failures.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Example Dashboard Queries
These examples illustrate how to construct analytical queries based on the documented endpoints.

| Dashboard Goal | Recommended Endpoint | Key Parameters |
|---|---|---|
| Daily production output trend | `/api/reports/finished-goods/summary` | `from`, `to`, `productId`, `variantId` |
| Material variance by item | `/api/reports/material-consumption` | `from`, `to`, `basis=FINISHGOOD`, `itemId` |
| Production vs finish-good gap | `/api/reports/reconciliation` | `from`, `to`, `divisiId` |
| Unit traceability for barcode | `/api/reports/traceability` | `kodeBarang` |
| Unit traceability by period | `/api/reports/traceability` | `from`, `to`, `variantId`, `status` |
| Daily production results list | `/api/hasil-produksi-harian` | `dari`, `sampai`, `divisiId`, `page`, `limit` |
| ERP product catalog | `/api/integrasi-jurnal/products` | `include_archive=false` |

**Section sources**
- [reports.ts:1-140](file://backend/src/controller/reports/reports.ts#L1-L140)
- [hasilProduksiHarian.ts:180-219](file://backend/src/controller/hasilProduksiHarian/hasilProduksiHarian.ts#L180-L219)
- [integrasi-jurnal.ts:1-24](file://backend/src/controller/integrasi-jurnal/integrasi-jurnal.ts#L1-L24)

### Automated Report Smoke Tests
A smoke test script demonstrates calling the report model functions directly to validate outputs, warnings, and sample rows across multiple report types.

**Section sources**
- [smoke-reports.ts:1-37](file://backend/scripts/smoke-reports.ts#L1-L37)

### Database Models Relevant to Reporting
The following Prisma models are central to reporting and analytics:

| Model | Role in Reporting |
|---|---|
| `User` | Audit trails and user-scoped permissions. |
| `Role`, `Permission`, `RolePermission` | RBAC enforcement for report endpoints. |
| `Product`, `ProductVariant`, `Style`, `Color`, `Size` | Variant and product context for reports. |
| `WipReject`, `WipRejectRepairAttempt` | Reject and repair aggregation. |
| `ProduksiHarian` | Legacy production records. |
| `HasilProduksiHarian` and related tables | Canonical daily production records. |
| `Barang` | Finished goods units and status tracking. |
| `PemakaianMaterial` and `PemakaianMaterialItem` | Actual material consumption and lot genealogy. |
| `Bom` and `Subassembly` | Theoretical BOM consumption. |
| `InventoryLocation`, `StockBalance` | Warehouse and stock balance context. |

**Section sources**
- [schema.prisma:1-260](file://backend/prisma/schema.prisma#L1-L260)