# Production Components

<cite>
**Referenced Files in This Document**
- [HasilProduksiForm.tsx](file://frontend/src/components/produksi/HasilProduksiForm.tsx)
- [ModalTransferWip.tsx](file://frontend/src/components/produksi/ModalTransferWip.tsx)
- [hpForm.ts](file://frontend/src/components/produksi/hpForm.ts)
- [hasilProduksiHarian.ts](file://frontend/src/api/hasilProduksiHarian.ts)
- [wipTransfer.ts](file://frontend/src/api/wipTransfer.ts)
- [ProduksiHome.tsx](file://frontend/src/pages/produksi/ProduksiHome.tsx)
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
This document explains the production-specific UI components used by manufacturing operators to record daily production output, manage work-in-progress transfers, and validate production data entry. The focus is on:

- `HasilProduksiForm`: a production recording form for material consumption, process output, optional stock outflow, and final unit generation.
- `ModalTransferWip`: a modal for transferring WIP between divisions or directly adding WIP balance when needed.
- `hpForm.ts`: pure validation, payload building, idempotency key handling, and stage option computation.

The documentation also covers how these components integrate with the production workflow, real-time updates, barcode scanning, and mobile-responsive design considerations.

## Project Structure
The production features live under the frontend’s `produksi` area and are orchestrated by a production home page:

```mermaid
graph TB
subgraph "Frontend"
Home["ProduksiHome.tsx"]
HPForm["HasilProduksiForm.tsx"]
Modal["ModalTransferWip.tsx"]
Logic["hpForm.ts"]
ApiHP["hasilProduksiHarian.ts"]
ApiWIP["wipTransfer.ts"]
end
Home --> HPForm
HPForm --> Logic
HPForm --> ApiHP
HPForm --> Modal
Modal --> ApiWIP
```

**Diagram sources**
- [ProduksiHome.tsx:27-291](file://frontend/src/pages/produksi/ProduksiHome.tsx#L27-L291)
- [HasilProduksiForm.tsx:13-36](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L13-L36)
- [ModalTransferWip.tsx:11-16](file://frontend/src/components/produksi/ModalTransferWip.tsx#L11-L16)
- [hpForm.ts:1-6](file://frontend/src/components/produksi/hpForm.ts#L1-L6)
- [hasilProduksiHarian.ts:1-24](file://frontend/src/api/hasilProduksiHarian.ts#L1-L24)
- [wipTransfer.ts:1-30](file://frontend/src/api/wipTransfer.ts#L1-L30)

**Section sources**
- [ProduksiHome.tsx:52-291](file://frontend/src/pages/produksi/ProduksiHome.tsx#L52-L291)
- [HasilProduksiForm.tsx:48-91](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L48-L91)

## Core Components
- **HasilProduksiForm**: Renders the daily production form, validates input through `hpForm.ts`, posts to the production API, handles insufficient WIP errors, opens the WIP transfer modal, and supports QR code scanning after generating finished units.
- **ModalTransferWip**: Provides two operations:
  - Transfer WIP from another division.
  - Directly add WIP balance for administrators.
- **hpForm.ts**: Pure logic for stage options, row validation, payload construction, signature/idempotency key management, and expected unit count calculation.

**Section sources**
- [HasilProduksiForm.tsx:143-184](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L143-L184)
- [ModalTransferWip.tsx:82-129](file://frontend/src/components/produksi/ModalTransferWip.tsx#L82-L129)
- [hpForm.ts:151-230](file://frontend/src/components/produksi/hpForm.ts#L151-L230)

## Architecture Overview
The production workflow integrates master data, routing configuration, WIP stock, and barcode generation:

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Home as "ProduksiHome"
participant Form as "HasilProduksiForm"
participant Logic as "hpForm.ts"
participant API as "Hasil Produksi API"
participant Modal as "ModalTransferWip"
participant WIPAPI as "WIP Transfer API"
Operator->>Home : Open production page
Home->>Form : Render form with divisi, items, routings, variants, WIP stock
Operator->>Form : Select date, division, routing stage, enter rows
Form->>Logic : validateHpForm(state, option)
alt Validation passes
Form->>Logic : buildHpPayload(state, option, idempotencyKey)
Form->>API : POST createHasilProduksi(payload)
alt Insufficient WIP
API-->>Form : HasilProduksiApiError.code = WIP_KURANG
Form->>Modal : Open transfer modal with shortage details
Modal->>WIPAPI : executeWipTransfer or executeWipAdjust
WIPAPI-->>Modal : Success message
Modal-->>Form : onSuccess refresh WIP
else Success
API-->>Form : HasilProduksiRecord with generated units
Form-->>Operator : Show document number + generated QR codes
Form->>Home : onSaved triggers history refresh
end
else Validation fails
Form-->>Operator : Show validation notice
end
```

**Diagram sources**
- [ProduksiHome.tsx:275-292](file://frontend/src/pages/produksi/ProduksiHome.tsx#L275-L292)
- [HasilProduksiForm.tsx:143-184](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L143-L184)
- [HasilProduksiForm.tsx:217-280](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L217-L280)
- [ModalTransferWip.tsx:82-129](file://frontend/src/components/produksi/ModalTransferWip.tsx#L82-L129)
- [hasilProduksiHarian.ts:198-202](file://frontend/src/api/hasilProduksiHarian.ts#L198-L202)
- [wipTransfer.ts:54-86](file://frontend/src/api/wipTransfer.ts#L54-L86)

## Detailed Component Analysis

### HasilProduksiForm
`HasilProduksiForm` is the main operator-facing component for recording daily production. It manages:

- Header fields: production date, selected division, routing stage, and optional notes.
- Row groups:
  - MASUK: materials/WIP consumed at the selected stage.
  - HASIL: process output; at the final stage, it may require ProductVariant selection and generates finished goods units.
  - KELUAR: optional stock outflow from the division.
- Submission flow:
  - Validates using `validateHpForm`.
  - Builds payload via `buildHpPayload`.
  - Uses idempotency keys via `hpFormSignature` and `nextIdempotencyKey`.
  - Calls `createHasilProduksi`.
  - Handles `WIP_KURANG` error by opening `ModalTransferWip`.
- Post-success behavior:
  - Displays generated QR codes.
  - Offers a “Scan FINISHGOOD” action that navigates to the QR scanner route.
  - Refreshes production history.

```mermaid
flowchart TD
Start(["Submit"]) --> Validate["validateHpForm(state, option)"]
Validate --> Valid{"Valid?"}
Valid --> |No| ShowNotice["Show validation notice"]
Valid --> |Yes| BuildPayload["buildHpPayload(...)"]
BuildPayload --> Idempotent["Compute idempotency key"]
Idempotent --> CallAPI["POST createHasilProduksi"]
CallAPI --> ErrorCheck{"WIP_KURANG?"}
ErrorCheck --> |Yes| OpenModal["Open ModalTransferWip"]
ErrorCheck --> |No| ShowResult["Show document + generated units"]
ShowResult --> ScanQR["onScan -> navigate to /scan-qr?status=FINISHGOOD"]
OpenModal --> RefreshWIP["onSuccess refresh WIP"]
RefreshWIP --> End(["Done"])
ShowNotice --> End
ScanQR --> End
```

**Diagram sources**
- [HasilProduksiForm.tsx:143-184](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L143-L184)
- [HasilProduksiForm.tsx:463-493](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L463-L493)
- [ProduksiHome.tsx:291-292](file://frontend/src/pages/produksi/ProduksiHome.tsx#L291-L292)

Key responsibilities and behaviors:

- **Production data entry**:
  - Date defaults to today.
  - Division selection drives available routing stages.
  - Routing stage determines allowed inputs and outputs.
  - MASUK rows consume WIP from the selected division.
  - HASIL rows produce output; final stage may require ProductVariant and generate finished units.
  - KELUAR rows allow optional stock outflow, disallowing duplicate items already in MASUK.
- **Real-time updates**:
  - After saving, the parent page refreshes production history and WIP stock.
  - When WIP is insufficient, the modal can refresh WIP after successful transfer or direct adjustment.
- **Barcode scanning capabilities**:
  - After generating finished units, the form shows generated QR codes and provides a button to open the scanner route with status `FINISHGOOD`.
- **Mobile-responsive design**:
  - Uses responsive grid layouts (`sm:grid-cols-*`), compact labels, large touch targets, and readable typography suitable for handheld devices.
  - Input fields use numeric input modes and clear validation hints.

**Section sources**
- [HasilProduksiForm.tsx:77-97](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L77-L97)
- [HasilProduksiForm.tsx:120-141](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L120-L141)
- [HasilProduksiForm.tsx:198-350](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L198-L350)
- [HasilProduksiForm.tsx:352-460](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L352-L460)
- [HasilProduksiForm.tsx:463-507](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L463-L507)

### ModalTransferWip
`ModalTransferWip` resolves WIP shortages by offering two workflows:

- **Transfer from another division**:
  - Loads available source divisions and their balances.
  - Allows selecting a source division and entering quantity.
  - Submits via `executeWipTransfer` with auto-approval.
- **Direct addition (admin)**:
  - Adds WIP balance directly to the target division without reducing another division.
  - Submits via `executeWipAdjust`.

```mermaid
classDiagram
class ModalTransferWip {
+data : ModalTransferWipData
+onClose() void
+onSuccess(message) void
-tab : "transfer" | "direct"
-jumlah : number
-sumberData : SumberWipResponse | null
-selectedDivisiAsalId : number
-loading : boolean
-submitting : boolean
-error : string | null
+handleTransfer() Promise<void>
+handleDirectAdd() Promise<void>
}
class ModalTransferWipData {
+itemId : number
+itemKode : string
+itemNama : string
+unit : string
+jumlahDibutuhkan : number
+divisiTujuanId : number
+divisiTujuanNama : string
+divisiAsalId? : number | null
+divisiAsalNama? : string | null
}
class SumberWipResponse {
+item : object
+sumber : SumberWipInfo[]
}
ModalTransferWip --> ModalTransferWipData : "uses"
ModalTransferWip --> SumberWipResponse : "loads"
```

**Diagram sources**
- [ModalTransferWip.tsx:18-34](file://frontend/src/components/produksi/ModalTransferWip.tsx#L18-L34)
- [ModalTransferWip.tsx:36-76](file://frontend/src/components/produksi/ModalTransferWip.tsx#L36-L76)
- [wipTransfer.ts:5-22](file://frontend/src/api/wipTransfer.ts#L5-L22)

Operational details:

- **Source loading**:
  - Fetches source divisions and balances via `fetchSumberWip`.
  - Preselects a default source based on suggested origin or first available source.
- **Validation**:
  - Requires a selected source division and positive quantity.
  - Shows balance availability and guidance when source balance is zero.
- **Submission**:
  - Transfer uses `executeWipTransfer` with auto-approval.
  - Direct addition uses `executeWipAdjust`.
- **Error handling**:
  - Displays user-friendly error messages.
  - Prevents submission while submitting or when validation fails.

**Section sources**
- [ModalTransferWip.tsx:51-76](file://frontend/src/components/produksi/ModalTransferWip.tsx#L51-L76)
- [ModalTransferWip.tsx:82-129](file://frontend/src/components/produksi/ModalTransferWip.tsx#L82-L129)
- [ModalTransferWip.tsx:131-359](file://frontend/src/components/produksi/ModalTransferWip.tsx#L131-L359)

### hpForm.ts Validation and Payload Logic
`hpForm.ts` contains pure functions that enforce production rules and construct payloads:

- **Stage options**:
  - Filters routing stages for the selected division.
  - Marks final stages based on sequence or empty outputs.
  - Normalizes input/output item references.
- **Row validation**:
  - Ensures at least one MASUK and one HASIL row.
  - Enforces unique items per row group.
  - Disallows same item in both MASUK and KELUAR.
  - Requires ProductVariant on final-stage HASIL rows.
  - Validates positive integer quantities.
- **Payload construction**:
  - Collects MASUK, KELUAR, and HASIL rows into typed items.
  - Includes optional keterangan and routing stage identifiers.
- **Idempotency**:
  - Computes a signature from normalized rows and header fields.
  - Reuses idempotency key only when payload signature matches last attempt.
- **Expected unit count**:
  - Calculates total finished units for final-stage variant rows.

```mermaid
flowchart TD
A["stageOptions(routings, divisiId)"] --> B["Filter stages by division"]
B --> C["Sort by routing version and sequence"]
C --> D["Mark isLast based on sequence or empty outputs"]
D --> E["Normalize inputs/outputs to StageItemRef"]
F["validateHpForm(state, option)"] --> G["Check required headers"]
G --> H["Ensure at least one MASUK and one HASIL"]
H --> I["Validate each row: item/variant, quantity, uniqueness"]
I --> J["Disallow same item in MASUK and KELUAR"]
J --> K["Require ProductVariant on final-stage HASIL"]
L["buildHpPayload(state, option, idempotencyKey)"] --> M["Collect MASUK/KELUAR/HASIL items"]
M --> N["Include routingStageId and optional keterangan"]
O["hpFormSignature(state, option)"] --> P["Normalize rows and compute JSON signature"]
Q["nextIdempotencyKey(signature, lastAttempt)"] --> R{"Same signature?"}
R --> |Yes| S["Reuse last idempotencyKey"]
R --> |No| T["Generate new UUID"]
```

**Diagram sources**
- [hpForm.ts:80-111](file://frontend/src/components/produksi/hpForm.ts#L80-L111)
- [hpForm.ts:118-193](file://frontend/src/components/produksi/hpForm.ts#L118-L193)
- [hpForm.ts:195-230](file://frontend/src/components/produksi/hpForm.ts#L195-L230)
- [hpForm.ts:243-270](file://frontend/src/components/produksi/hpForm.ts#L243-L270)

**Section sources**
- [hpForm.ts:8-18](file://frontend/src/components/produksi/hpForm.ts#L8-L18)
- [hpForm.ts:80-111](file://frontend/src/components/produksi/hpForm.ts#L80-L111)
- [hpForm.ts:151-193](file://frontend/src/components/produksi/hpForm.ts#L151-L193)
- [hpForm.ts:213-230](file://frontend/src/components/produksi/hpForm.ts#L213-L230)
- [hpForm.ts:243-280](file://frontend/src/components/produksi/hpForm.ts#L243-L280)

## Dependency Analysis
The components depend on APIs and shared types:

```mermaid
graph LR
HPForm["HasilProduksiForm.tsx"] --> HPLogic["hpForm.ts"]
HPForm --> HPAPI["hasilProduksiHarian.ts"]
HPForm --> Modal["ModalTransferWip.tsx"]
Modal --> WIPAPI["wipTransfer.ts"]
Home["ProduksiHome.tsx"] --> HPForm
Home --> HPAPI
```

**Diagram sources**
- [HasilProduksiForm.tsx:13-36](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L13-L36)
- [ModalTransferWip.tsx:11-16](file://frontend/src/components/produksi/ModalTransferWip.tsx#L11-L16)
- [ProduksiHome.tsx:27-291](file://frontend/src/pages/produksi/ProduksiHome.tsx#L27-L291)

Coupling and cohesion:

- `HasilProduksiForm` is cohesive around production data entry and integrates tightly with `hpForm.ts` for validation and payload building.
- `ModalTransferWip` is focused on WIP supply resolution and depends on `wipTransfer.ts`.
- `ProduksiHome` orchestrates master data, WIP stock, and production history, acting as the container for `HasilProduksiForm`.

External dependencies:

- Authentication headers and session handling are provided by the auth layer referenced in API modules.
- Backend routes handle production records, WIP transfers, and related business rules.

**Section sources**
- [hasilProduksiHarian.ts:167-196](file://frontend/src/api/hasilProduksiHarian.ts#L167-L196)
- [wipTransfer.ts:39-86](file://frontend/src/api/wipTransfer.ts#L39-L86)

## Performance Considerations
- **Client-side validation**: `hpForm.ts` performs fast, pure validation before network calls, reducing unnecessary API requests.
- **Idempotency**: Reusing idempotency keys only for identical payloads prevents accidental duplicate submissions while allowing retries safely.
- **Selective data fetching**: `ProduksiHome` fetches master data once and refreshes WIP stock and history when the division changes.
- **Responsive layout**: Grid-based forms adapt to smaller screens, improving usability on mobile devices without heavy reflows.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- **Insufficient WIP**:
  - Symptom: Saving produces a `WIP_KURANG` error with shortage details.
  - Resolution: Use the “Transfer / Tambah Saldo WIP” button to open `ModalTransferWip`, then either transfer from another division or add balance directly.
- **Routing not configured**:
  - Symptom: No routing stage options appear for the selected division.
  - Resolution: Admin must configure production routing for the division before recording production.
- **Invalid row entries**:
  - Symptom: Validation notices indicate missing items, invalid quantities, duplicate items, or missing ProductVariant on final stage.
  - Resolution: Follow the inline hints and ensure each row has valid selections and positive integer quantities.
- **Session expired**:
  - Symptom: API calls redirect to login.
  - Resolution: Log in again; the API modules handle redirection automatically.

**Section sources**
- [HasilProduksiForm.tsx:174-184](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L174-L184)
- [HasilProduksiForm.tsx:217-280](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L217-L280)
- [hasilProduksiHarian.ts:140-165](file://frontend/src/api/hasilProduksiHarian.ts#L140-L165)
- [wipTransfer.ts:43-51](file://frontend/src/api/wipTransfer.ts#L43-L51)

## Conclusion
The production components provide a robust, mobile-friendly interface for manufacturing operators to record daily output, manage WIP transfers, and integrate with backend routing and inventory systems. `HasilProduksiForm` enforces production rules, `ModalTransferWip` resolves supply constraints, and `hpForm.ts` ensures consistent validation and payload construction. Together, they support efficient production workflows, real-time updates, and barcode scanning for finished goods.

[No sources needed since this section summarizes without analyzing specific files]