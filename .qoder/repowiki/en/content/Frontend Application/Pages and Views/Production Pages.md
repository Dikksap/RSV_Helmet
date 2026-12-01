# Production Pages

<cite>
**Referenced Files in This Document**
- [ProduksiHome.tsx](file://frontend/src/pages/produksi/ProduksiHome.tsx)
- [HasilProduksiForm.tsx](file://frontend/src/components/produksi/HasilProduksiForm.tsx)
- [hpForm.ts](file://frontend/src/components/produksi/hpForm.ts)
- [ModalTransferWip.tsx](file://frontend/src/components/produksi/ModalTransferWip.tsx)
- [LiveSocketContext.tsx](file://frontend/src/lib/LiveSocketContext.tsx)
- [useLiveSocket.ts](file://frontend/src/lib/useLiveSocket.ts)
- [socket.ts](file://backend/src/websocket/socket.ts)
- [navigation.tsx](file://frontend/src/layouts/admin/navigation.tsx)
- [main.tsx](file://frontend/src/main.tsx)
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
This document explains the production pages focused on operational workflows for production staff. It centers on the production home page and its integration with daily production recording, work-in-progress tracking, material consumption, routing validation, and real-time updates. The documentation also covers how the production workflow state is managed, how WebSocket-based live events are integrated, and how the interface is optimized for mobile use on the production floor.

## Project Structure
The production feature is implemented as a dedicated page under the frontend production routes, with reusable components for production recording and WIP transfer.

```mermaid
graph TB
subgraph "Frontend"
PH["ProduksiHome.tsx"]
HPF["HasilProduksiForm.tsx"]
HPL["hpForm.ts"]
MTW["ModalTransferWip.tsx"]
LSC["LiveSocketContext.tsx"]
ULS["useLiveSocket.ts"]
NAV["admin/navigation.tsx"]
RT["main.tsx"]
end
subgraph "Backend"
WS["websocket/socket.ts"]
end
PH --> HPF
HPF --> HPL
HPF --> MTW
PH --> LSC
PH --> ULS
NAV --> RT
RT --> PH
WS --> LSC
WS --> ULS
```

**Diagram sources**
- [ProduksiHome.tsx:1-525](file://frontend/src/pages/produksi/ProduksiHome.tsx#L1-L525)
- [HasilProduksiForm.tsx:1-667](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L1-L667)
- [hpForm.ts:1-281](file://frontend/src/components/produksi/hpForm.ts#L1-L281)
- [ModalTransferWip.tsx:1-361](file://frontend/src/components/produksi/ModalTransferWip.tsx#L1-L361)
- [LiveSocketContext.tsx:1-117](file://frontend/src/lib/LiveSocketContext.tsx#L1-L117)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [socket.ts:1-192](file://backend/src/websocket/socket.ts#L1-L192)
- [navigation.tsx:130-150](file://frontend/src/layouts/admin/navigation.tsx#L130-L150)
- [main.tsx:131-135](file://frontend/src/main.tsx#L131-L135)

**Section sources**
- [ProduksiHome.tsx:1-525](file://frontend/src/pages/produksi/ProduksiHome.tsx#L1-L525)
- [main.tsx:131-135](file://frontend/src/main.tsx#L131-L135)
- [navigation.tsx:130-150](file://frontend/src/layouts/admin/navigation.tsx#L130-L150)

## Core Components
- **Production Home Page**: Central hub for daily production operations. It manages tabs for recording production results, viewing history, inspecting active routing, checking WIP and warehouse stock, and opening reports. It loads master data (divisions, items, routings, variants), filters by division, and refreshes production records and WIP balances.
- **Daily Production Recording Form**: A guided form that validates input against the selected routing stage, supports multiple input/output rows, optional stock outflow, idempotent submission, WIP shortage handling, and QR unit generation at the final stage.
- **WIP Transfer Modal**: Provides two ways to resolve WIP shortages: transferring from another division or directly adding WIP balance when authorized.
- **Real-Time Socket Utilities**: Provide connection management, automatic reconnection, event filtering, and context-based subscription for live updates.

**Section sources**
- [ProduksiHome.tsx:30-71](file://frontend/src/pages/produksi/ProduksiHome.tsx#L30-L71)
- [HasilProduksiForm.tsx:48-92](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L48-L92)
- [ModalTransferWip.tsx:18-34](file://frontend/src/components/produksi/ModalTransferWip.tsx#L18-L34)
- [LiveSocketContext.tsx:11-25](file://frontend/src/lib/LiveSocketContext.tsx#L11-L25)
- [useLiveSocket.ts:1-9](file://frontend/src/lib/useLiveSocket.ts#L1-L9)

## Architecture Overview
The production pages follow a layered approach:
- **Page Layer**: `ProduksiHome.tsx` orchestrates user flow, tab switching, master data loading, division scoping, and navigation to related screens.
- **Component Layer**: `HasilProduksiForm.tsx` encapsulates production recording UI and business rules; `ModalTransferWip.tsx` handles WIP replenishment flows.
- **Pure Logic Layer**: `hpForm.ts` contains validation, payload building, idempotency key logic, and expected unit calculation without React dependencies.
- **Real-Time Layer**: `LiveSocketContext.tsx` and `useLiveSocket.ts` manage WebSocket connections and event filtering; backend `socket.ts` publishes events through Redis Pub/Sub and broadcasts them to connected clients.

```mermaid
sequenceDiagram
participant User as "Production Staff"
participant PH as "ProduksiHome.tsx"
participant HPF as "HasilProduksiForm.tsx"
participant API as "Production APIs"
participant WS as "WebSocket Server"
participant REDIS as "Redis Channel"
User->>PH : Open production home
PH->>API : Load divisions, items, routings, variants, stock
API-->>PH : Master data + stock totals
User->>HPF : Select division, routing stage, enter rows
HPF->>API : Submit Hasil Produksi (idempotent)
API->>REDIS : Publish production event
REDIS->>WS : Broadcast event
WS-->>PH : Live update triggers refresh
PH-->>User : Updated history, WIP, and confirmation
```

**Diagram sources**
- [ProduksiHome.tsx:73-137](file://frontend/src/pages/produksi/ProduksiHome.tsx#L73-L137)
- [HasilProduksiForm.tsx:143-184](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L143-L184)
- [hpForm.ts:213-230](file://frontend/src/components/produksi/hpForm.ts#L213-L230)
- [socket.ts:143-170](file://backend/src/websocket/socket.ts#L143-L170)

## Detailed Component Analysis

### Production Home Page (`ProduksiHome.tsx`)
Responsibilities:
- Manage tab state for production recording, history, routing, stock, and reports.
- Load master data concurrently: divisions, items, production routings, product variants, and warehouse stock.
- Scope data by division; lock division for non-admin users based on their profile.
- Fetch WIP per division and paginated production history.
- Compute derived data: WIP map by item, filtered WIP list, aggregated warehouse stock totals, and search-sorted item list.
- Render error states, loading indicators, and empty states.
- Navigate to QR scanning for finished goods after successful production posting.

Key behaviors:
- Division selection drives WIP and history queries.
- Refresh button increments a reload key to refetch data.
- Routing tab shows active routing stages with inputs and outputs.
- Stock tab shows WIP per division and total warehouse stock with search.
- History tab displays production documents with pagination.

```mermaid
flowchart TD
Start(["Mount ProduksiHome"]) --> LoadMaster["Load master data<br/>divisions, items, routings, variants, gudang"]
LoadMaster --> SetDefaults["Set default division if locked or first available"]
SetDefaults --> LoadScopedData["Load WIP & history by divisiId"]
LoadScopedData --> ComputeDerived["Compute wipByItem, wipDivisi, stokGudangTotal, itemsStok"]
ComputeDerived --> RenderTabs{"Active Tab?"}
RenderTabs --> |produksi| ShowForm["Render HasilProduksiForm"]
RenderTabs --> |riwayat| ShowHistory["Render Riwayat Produksi table"]
RenderTabs --> |routing| ShowRouting["Render Active Routing"]
RenderTabs --> |stok| ShowStock["Render WIP & Warehouse Stock"]
RenderTabs --> |laporan| ShowReports["Render LaporanProduksiContent"]
ShowForm --> OnSaved["Refresh history and reset page"]
ShowHistory --> Pagination["Previous / Next page"]
ShowStock --> Search["Search items by code/name/type"]
```

**Diagram sources**
- [ProduksiHome.tsx:73-188](file://frontend/src/pages/produksi/ProduksiHome.tsx#L73-L188)
- [ProduksiHome.tsx:275-513](file://frontend/src/pages/produksi/ProduksiHome.tsx#L275-L513)

**Section sources**
- [ProduksiHome.tsx:52-105](file://frontend/src/pages/produksi/ProduksiHome.tsx#L52-L105)
- [ProduksiHome.tsx:113-188](file://frontend/src/pages/produksi/ProduksiHome.tsx#L113-L188)
- [ProduksiHome.tsx:211-273](file://frontend/src/pages/produksi/ProduksiHome.tsx#L211-L273)
- [ProduksiHome.tsx:275-513](file://frontend/src/pages/produksi/ProduksiHome.tsx#L275-L513)

### Daily Production Recording (`HasilProduksiForm.tsx`)
Responsibilities:
- Maintain local form state for date, division, routing stage, notes, input rows, output rows, and optional stock outflow rows.
- Derive routing options for the selected division and compute expected unit count for final stages.
- Validate form using pure logic from `hpForm.ts`.
- Build idempotent payloads and submit to the production API.
- Handle success, WIP shortage errors, and retry-safe behavior.
- Integrate WIP transfer modal when WIP is insufficient.
- Provide mobile-friendly controls, large touch targets, numeric inputs, and clear status messages.

Key behaviors:
- Stage selection resets row drafts to match routing inputs/outputs.
- Input rows must be valid against allowed inputs for the stage.
- Output rows validate against allowed outputs unless it is the final stage where ProductVariant selection is required.
- Optional KELUAR rows allow stock outflow but cannot duplicate items already in MASUK.
- Success shows generated QR units and a link to scan FINISHGOOD.

```mermaid
flowchart TD
Init(["Initialize form state"]) --> SelectStage["Select routing stage"]
SelectStage --> Validate["Validate form fields"]
Validate --> Valid{"Valid?"}
Valid --> |No| ShowError["Show validation notice"]
Valid --> |Yes| BuildPayload["Build idempotent payload"]
BuildPayload --> Submit["Submit createHasilProduksi"]
Submit --> Success{"Success?"}
Success --> |Yes| ShowResult["Show document number, units, QR list"]
Success --> |No| CheckWip{"WIP_KURANG?"}
CheckWip --> |Yes| OpenTransfer["Open ModalTransferWip"]
CheckWip --> |No| ShowApiError["Show API error message"]
ShowResult --> ResetForm["Clear form fields"]
OpenTransfer --> ResolveWip["Transfer or direct add WIP"]
ResolveWip --> Refresh["Refresh WIP and history"]
```

**Diagram sources**
- [HasilProduksiForm.tsx:77-118](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L77-L118)
- [HasilProduksiForm.tsx:143-184](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L143-L184)
- [HasilProduksiForm.tsx:217-281](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L217-L281)
- [HasilProduksiForm.tsx:463-507](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L463-L507)

**Section sources**
- [HasilProduksiForm.tsx:48-92](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L48-L92)
- [HasilProduksiForm.tsx:143-184](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L143-L184)
- [HasilProduksiForm.tsx:283-459](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L283-L459)
- [HasilProduksiForm.tsx:463-507](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L463-L507)

### Pure Production Form Logic (`hpForm.ts`)
Responsibilities:
- Define types for stage options, row drafts, and form state.
- Generate stage options filtered by division and mark last stages.
- Validate form rules matching backend constraints:
  - At least one input and one output row.
  - No duplicate items within the same row group.
  - Items cannot appear in both input and outflow rows.
  - Final stage requires ProductVariant selection for output rows.
  - Positive integer quantities.
- Build normalized payload for the API.
- Compute idempotency keys to safely retry identical submissions.
- Calculate expected finished unit counts for final stages.

Complexity considerations:
- Validation iterates over row arrays once per check; overall complexity is linear in the number of rows.
- Payload construction maps rows into structured inputs; efficient and predictable.

```mermaid
classDiagram
class StageOption {
+string key
+number routingId
+number routingVersion
+number stageId
+string stage
+number sequence
+boolean isLast
+number divisiId
+StageItemRef[] inputs
+StageItemRef[] outputs
}
class RowDraft {
+string key
+string itemId
+string productVariantId
+string jumlah
+string keterangan
}
class HpFormState {
+string tanggal
+string divisiId
+string stageKey
+string keterangan
+RowDraft[] masuk
+RowDraft[] hasil
+RowDraft[] keluar
}
HpFormState --> RowDraft : "contains"
StageOption --> StageItemRef : "references"
```

**Diagram sources**
- [hpForm.ts:20-56](file://frontend/src/components/produksi/hpForm.ts#L20-L56)
- [hpForm.ts:79-111](file://frontend/src/components/produksi/hpForm.ts#L79-L111)
- [hpForm.ts:151-193](file://frontend/src/components/produksi/hpForm.ts#L151-L193)
- [hpForm.ts:213-281](file://frontend/src/components/produksi/hpForm.ts#L213-L281)

**Section sources**
- [hpForm.ts:1-281](file://frontend/src/components/produksi/hpForm.ts#L1-L281)

### WIP Transfer Modal (`ModalTransferWip.tsx`)
Responsibilities:
- Offer two modes: transfer from another division or direct WIP adjustment.
- Fetch available WIP sources for the item and preselect suggested source division.
- Validate quantity and source division before submitting.
- Call WIP transfer or direct adjustment APIs.
- Provide feedback and trigger parent refresh on success.

Operational flow:
- When WIP shortage occurs during production submission, the modal opens with item details and suggested source.
- If no source has sufficient balance, the modal guides users to direct addition mode.
- Successful operation closes the modal, clears shortage state, and refreshes WIP and history.

```mermaid
flowchart TD
Open(["Open ModalTransferWip"]) --> FetchSources["Fetch WIP sources for item"]
FetchSources --> SelectSource{"Source selected?"}
SelectSource --> |No| ErrorSource["Show error: select source"]
SelectSource --> |Yes| ValidateQty["Validate quantity > 0"]
ValidateQty --> ValidQty{"Valid?"}
ValidQty --> |No| ErrorQty["Show error: invalid quantity"]
ValidQty --> |Yes| ChooseMode{"Mode?"}
ChooseMode --> |Transfer| DoTransfer["executeWipTransfer"]
ChooseMode --> |Direct| DoAdjust["executeWipAdjust"]
DoTransfer --> Result{"Success?"}
DoAdjust --> Result
Result --> |Yes| CloseAndRefresh["Close modal, show success, refresh WIP"]
Result --> |No| ShowApiError["Show API error"]
```

**Diagram sources**
- [ModalTransferWip.tsx:51-76](file://frontend/src/components/produksi/ModalTransferWip.tsx#L51-L76)
- [ModalTransferWip.tsx:82-129](file://frontend/src/components/produksi/ModalTransferWip.tsx#L82-L129)
- [ModalTransferWip.tsx:131-359](file://frontend/src/components/produksi/ModalTransferWip.tsx#L131-L359)

**Section sources**
- [ModalTransferWip.tsx:18-34](file://frontend/src/components/produksi/ModalTransferWip.tsx#L18-L34)
- [ModalTransferWip.tsx:51-129](file://frontend/src/components/produksi/ModalTransferWip.tsx#L51-L129)
- [ModalTransferWip.tsx:131-359](file://frontend/src/components/produksi/ModalTransferWip.tsx#L131-L359)

### Real-Time Socket Integration
Two utilities provide WebSocket connectivity:
- `LiveSocketContext.tsx`: Global context provider managing connection lifecycle, subscribers, and normalized event payloads.
- `useLiveSocket.ts`: Hook for components needing lightweight live event handling with automatic reconnection and event prefix filtering.

Backend broadcasting:
- Backend uses Redis Pub/Sub channel to broadcast events to all connected WebSocket clients.
- Events include product, variant, and barang-related updates.

```mermaid
sequenceDiagram
participant Client as "Browser Client"
participant LSC as "LiveSocketContext"
participant ULS as "useLiveSocket"
participant WS as "WebSocket Server"
participant REDIS as "Redis Channel"
Client->>LSC : Mount provider
LSC->>WS : Connect to VITE_WS_URL
WS-->>LSC : open/close/error/message
LSC-->>Client : isConnected + subscribe()
Client->>ULS : useLiveSocket(onEvent)
ULS->>WS : Connect to VITE_WS_URL
WS-->>ULS : message
ULS->>ULS : Filter event prefixes
ULS-->>Client : Trigger onEvent()
Note over REDIS,WS : Backend publishes events via Redis channel
```

**Diagram sources**
- [LiveSocketContext.tsx:28-99](file://frontend/src/lib/LiveSocketContext.tsx#L28-L99)
- [useLiveSocket.ts:11-70](file://frontend/src/lib/useLiveSocket.ts#L11-L70)
- [socket.ts:143-190](file://backend/src/websocket/socket.ts#L143-L190)

**Section sources**
- [LiveSocketContext.tsx:11-25](file://frontend/src/lib/LiveSocketContext.tsx#L11-L25)
- [LiveSocketContext.tsx:28-99](file://frontend/src/lib/LiveSocketContext.tsx#L28-L99)
- [useLiveSocket.ts:1-72](file://frontend/src/lib/useLiveSocket.ts#L1-L72)
- [socket.ts:143-190](file://backend/src/websocket/socket.ts#L143-L190)

### Mobile-Optimized Interfaces
The production interfaces prioritize usability on small screens:
- Large touch targets and clear labels for inputs and buttons.
- Numeric input modes for quantities.
- Responsive grids and tables with horizontal scrolling where needed.
- Clear status banners for success and errors.
- Simplified workflows to minimize taps and cognitive load.

Examples:
- Production home header and tab navigation are scrollable and compact.
- Form rows stack vertically on small screens with accessible delete actions.
- WIP transfer modal uses full-width inputs and prominent action buttons.

[No sources needed since this section provides general guidance]

## Dependency Analysis
The production pages depend on several modules:
- Navigation and routing connect `/produksi/home` to the production home component.
- Admin navigation exposes the production input entry point.
- Production home depends on API modules for divisions, items, routings, variants, WIP stock, and production history.
- Production form depends on pure logic for validation and payload building.
- Real-time socket utilities depend on environment variables for WebSocket URL and backend broadcasting.

```mermaid
graph LR
NAV["admin/navigation.tsx"] --> RT["main.tsx"]
RT --> PH["ProduksiHome.tsx"]
PH --> HPF["HasilProduksiForm.tsx"]
HPF --> HPL["hpForm.ts"]
HPF --> MTW["ModalTransferWip.tsx"]
PH --> LSC["LiveSocketContext.tsx"]
PH --> ULS["useLiveSocket.ts"]
WS["websocket/socket.ts"] --> LSC
WS --> ULS
```

**Diagram sources**
- [navigation.tsx:130-150](file://frontend/src/layouts/admin/navigation.tsx#L130-L150)
- [main.tsx:131-135](file://frontend/src/main.tsx#L131-L135)
- [ProduksiHome.tsx:1-29](file://frontend/src/pages/produksi/ProduksiHome.tsx#L1-L29)
- [HasilProduksiForm.tsx:1-36](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L1-L36)
- [hpForm.ts:1-6](file://frontend/src/components/produksi/hpForm.ts#L1-L6)
- [ModalTransferWip.tsx:1-16](file://frontend/src/components/produksi/ModalTransferWip.tsx#L1-L16)
- [LiveSocketContext.tsx:1-25](file://frontend/src/lib/LiveSocketContext.tsx#L1-L25)
- [useLiveSocket.ts:1-9](file://frontend/src/lib/useLiveSocket.ts#L1-L9)
- [socket.ts:1-10](file://backend/src/websocket/socket.ts#L1-L10)

**Section sources**
- [navigation.tsx:130-150](file://frontend/src/layouts/admin/navigation.tsx#L130-L150)
- [main.tsx:131-135](file://frontend/src/main.tsx#L131-L135)
- [ProduksiHome.tsx:1-29](file://frontend/src/pages/produksi/ProduksiHome.tsx#L1-L29)

## Performance Considerations
- Concurrent master data loading reduces initial latency by fetching divisions, items, routings, variants, and stock in parallel.
- Derived computations use memoization to avoid unnecessary recalculations when inputs change.
- Pagination limits history fetch size to reduce payload and rendering cost.
- WebSocket reconnection delays prevent rapid reconnect storms.
- Event filtering avoids unnecessary UI updates by only responding to relevant event prefixes.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- **Division not set**: Non-admin users without a linked division see a warning instructing them to contact admin. Ensure the user’s profile includes a division assignment.
- **No routing configured**: If no routing exists for the selected division, the form warns and disables stage selection. Admin must configure production routing.
- **WIP shortage**: Submission returns a specific WIP shortage error. Use the WIP transfer modal to transfer from another division or add direct WIP balance.
- **WebSocket disconnected**: The client automatically attempts reconnection after a delay. Verify the WebSocket URL environment variable and backend Redis configuration.
- **Invalid form submission**: Validation errors indicate missing or incorrect fields. Ensure at least one input and one output row, correct item selections, positive integer quantities, and final-stage ProductVariant requirements.

**Section sources**
- [ProduksiHome.tsx:200-209](file://frontend/src/pages/produksi/ProduksiHome.tsx#L200-L209)
- [HasilProduksiForm.tsx:143-184](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L143-L184)
- [HasilProduksiForm.tsx:217-281](file://frontend/src/components/produksi/HasilProduksiForm.tsx#L217-L281)
- [LiveSocketContext.tsx:34-92](file://frontend/src/lib/LiveSocketContext.tsx#L34-L92)
- [useLiveSocket.ts:19-68](file://frontend/src/lib/useLiveSocket.ts#L19-L68)

## Conclusion
The production pages provide a robust, mobile-friendly operational interface for production staff. They integrate daily production recording, WIP tracking, material consumption, routing validation, and real-time updates into a cohesive workflow. State management is clear and testable, with pure logic separated from UI concerns. Real-time sockets ensure timely updates across clients, while WIP transfer tools streamline supply chain adjustments. Together, these components support efficient production execution and accurate recordkeeping.

[No sources needed since this section summarizes without analyzing specific files]