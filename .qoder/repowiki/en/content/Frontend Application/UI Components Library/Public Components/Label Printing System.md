# Label Printing System

<cite>
**Referenced Files in This Document**
- [CetakLabelModal.tsx](file://frontend/src/components/public/CetakLabel/CetakLabelModal.tsx)
- [CetakLabelPanel.tsx](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx)
- [PrintDocument.tsx](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx)
- [print.ts](file://frontend/src/lib/print.ts)
- [barang.ts](file://frontend/src/api/barang.ts)
- [generate.controller.ts](file://backend/src/controller/barang/generate.controller.ts)
- [barang.generate.ts](file://backend/src/model/barang/barang.generate.ts)
- [barang.ts](file://backend/src/routes/barang.ts)
- [print.cjs](file://frontend/electron/print.cjs)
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
This document explains the label printing system used to generate, preview, and print product hangtags and labels. It covers both the frontend user flow and the backend code that generates unique item codes and batch information. The system supports:
- Selecting a product, style, color, and size variant.
- Generating sequential item codes tied to an active production batch.
- Previewing a hangtag with QR and optional barcode values.
- Printing via browser dialog or silent Electron printer integration.
- Handling large batches by chunking print jobs and queuing failed jobs for retry.

The documentation is written so that both technical and non-technical readers can understand how the pieces fit together.

## Project Structure
The label printing feature spans several modules:
- Frontend UI components for selecting variants, generating codes, previewing labels, and triggering print.
- A shared print library that builds printable HTML, resolves label sizes, and communicates with Electron when available.
- Backend routes and controllers exposing endpoints for generate info and bulk generation.
- Backend model logic that creates items, manages batches, and computes next numbers safely under transactions.
- Electron IPC handler that performs silent printing using a hidden BrowserWindow.

```mermaid
graph TB
subgraph "Frontend"
Panel["CetakLabelPanel"]
Modal["CetakLabelModal"]
Doc["PrintDocument"]
PrintLib["print.ts"]
Api["api/barang.ts"]
end
subgraph "Backend"
Route["routes/barang.ts"]
Controller["controller/barang/generate.controller.ts"]
Model["model/barang/barang.generate.ts"]
end
subgraph "Desktop Runtime"
Electron["electron/print.cjs"]
end
Modal --> Panel
Panel --> Api
Panel --> PrintLib
Panel --> Doc
Api --> Route
Route --> Controller
Controller --> Model
PrintLib --> Electron
```

**Diagram sources**
- [CetakLabelPanel.tsx:1-746](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L1-L746)
- [CetakLabelModal.tsx:1-64](file://frontend/src/components/public/CetakLabel/CetakLabelModal.tsx#L1-L64)
- [PrintDocument.tsx:1-52](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L52)
- [print.ts:1-252](file://frontend/src/lib/print.ts#L1-L252)
- [barang.ts:446-470](file://frontend/src/api/barang.ts#L446-L470)
- [barang.ts:1-113](file://backend/src/routes/barang.ts#L1-L113)
- [generate.controller.ts:1-73](file://backend/src/controller/barang/generate.controller.ts#L1-L73)
- [barang.generate.ts:1-346](file://backend/src/model/barang/barang.generate.ts#L1-L346)
- [print.cjs:1-83](file://frontend/electron/print.cjs#L1-L83)

**Section sources**
- [CetakLabelPanel.tsx:1-746](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L1-L746)
- [print.ts:1-252](file://frontend/src/lib/print.ts#L1-L252)
- [barang.ts:446-470](file://frontend/src/api/barang.ts#L446-L470)
- [generate.controller.ts:1-73](file://backend/src/controller/barang/generate.controller.ts#L1-L73)
- [barang.generate.ts:1-346](file://backend/src/model/barang/barang.generate.ts#L1-L346)
- [print.cjs:1-83](file://frontend/electron/print.cjs#L1-L83)

## Core Components
- CetakLabelPanel: Main panel where operators select product, style, color, size, set copies, configure label size and printer, preview a hangtag, generate codes, and print.
- CetakLabelModal: Reusable modal wrapper around the same panel for embedding from other pages.
- PrintDocument: Hidden component that renders one page per generated code for printing.
- print.ts: Shared utilities for label sizes, HTML building, default printer storage, and silent print through Electron.
- api/barang.ts: Client functions for generate info and bulk generation.
- Backend routes/controllers: Expose `/api/barang/generate-info` and `/api/barang/generate`.
- Backend model: Generates item codes, allocates counters, manages active batches, and writes history atomically.
- Electron IPC: Silent print implementation using a hidden window and `webContents.print`.

**Section sources**
- [CetakLabelModal.tsx:1-64](file://frontend/src/components/public/CetakLabel/CetakLabelModal.tsx#L1-L64)
- [CetakLabelPanel.tsx:1-746](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L1-L746)
- [PrintDocument.tsx:1-52](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L52)
- [print.ts:1-252](file://frontend/src/lib/print.ts#L1-L252)
- [barang.ts:446-470](file://frontend/src/api/barang.ts#L446-L470)
- [generate.controller.ts:1-73](file://backend/src/controller/barang/generate.controller.ts#L1-L73)
- [barang.generate.ts:1-346](file://backend/src/model/barang/barang.generate.ts#L1-L346)
- [print.cjs:1-83](file://frontend/electron/print.cjs#L1-L83)

## Architecture Overview
The label printing workflow connects React UI components to backend services and optionally to the desktop runtime for silent printing.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Panel as "CetakLabelPanel"
participant Api as "api/barang.ts"
participant Route as "routes/barang.ts"
participant Ctrl as "generate.controller.ts"
participant Model as "barang.generate.ts"
participant PrintLib as "print.ts"
participant Electron as "electron/print.cjs"
Operator->>Panel : Select variant, set copies
Panel->>Api : getGenerateInfo(variantId)
Api->>Route : GET /api/barang/generate-info
Route->>Ctrl : getGenerateInfoHandler
Ctrl->>Model : getGenerateInfo(variantId)
Model-->>Ctrl : {batch, nextNumber, tanggal}
Ctrl-->>Api : JSON
Api-->>Panel : GenerateInfo
Operator->>Panel : Click "Cetak"
Panel->>Api : generateBarang(variantId, jumlah)
Api->>Route : POST /api/barang/generate
Route->>Ctrl : generateBarang
Ctrl->>Model : generateBarangBulk(variantId, jumlah)
Model-->>Ctrl : {totalDibuat, batches}
Ctrl-->>Api : 201 + batches
Api-->>Panel : GenerateResponse
Panel->>PrintLib : buildHangtagPrintHtml + printHangtagSilently
alt Electron available
PrintLib->>Electron : printSilent(html, pageSize, printerName, copies)
Electron-->>PrintLib : {status, message}
else Browser only
Panel->>Panel : useReactToPrint(contentRef)
end
```

**Diagram sources**
- [CetakLabelPanel.tsx:236-327](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L236-L327)
- [CetakLabelPanel.tsx:263-304](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L263-L304)
- [print.ts:157-201](file://frontend/src/lib/print.ts#L157-L201)
- [barang.ts:446-470](file://frontend/src/api/barang.ts#L446-L470)
- [barang.ts:45-53](file://backend/src/routes/barang.ts#L45-L53)
- [generate.controller.ts:9-73](file://backend/src/controller/barang/generate.controller.ts#L9-L73)
- [barang.generate.ts:246-346](file://backend/src/model/barang/barang.generate.ts#L246-L346)
- [print.cjs:24-80](file://frontend/electron/print.cjs#L24-L80)

## Detailed Component Analysis

### CetakLabelPanel
Responsibilities:
- Load products and derive styles, colors, and sizes.
- Fetch generate info for the selected variant.
- Build a print job containing generated codes and variant metadata.
- Wait for rendered hangtag nodes before printing.
- Chunk large print jobs into batches of 50 for Electron silent print.
- Queue failed jobs and allow retry or clear queue.
- Provide test print without creating database records.
- Support keyboard shortcut Ctrl+Enter to generate and print quickly.

Key behaviors:
- Uses `useReactToPrint` for browser-only printing with custom page styles.
- In Electron, calls `printHangtagSilently` with built HTML, label size, and printer name.
- Enforces maximum copies and clamps input values.
- Shows toast notifications and audio feedback.

```mermaid
flowchart TD
Start(["Start handleGenerate"]) --> CheckVariant["Check variant and busy state"]
CheckVariant --> |Invalid| EndFail["Notify error and beep"]
CheckVariant --> |Valid| CallApi["Call generateBarang API"]
CallApi --> ApiOk{"API success?"}
ApiOk --> |No| NotifyError["Notify error and beep"]
ApiOk --> |Yes| MakeJob["Build PrintJob with codes"]
MakeJob --> SetQueue["Set queue and refresh info"]
SetQueue --> WaitForLabels["Wait for .hangtag nodes"]
WaitForLabels --> LabelsReady{"Nodes ready?"}
LabelsReady --> |No| NotifyNotReady["Notify not ready and beep"]
LabelsReady --> |Yes| IsElectron{"In Electron?"}
IsElectron --> |No| BrowserPrint["useReactToPrint(contentRef)"]
IsElectron --> |Yes| ChunkLoop["Chunk HTMLs by PRINT_CHUNK"]
ChunkLoop --> SendChunk["printHangtagSilently(chunk)"]
SendChunk --> ChunkOk{"Result success?"}
ChunkOk --> |No| QueueRemain["Queue remaining codes"]
ChunkOk --> |Yes| NextChunk{"More chunks?"}
NextChunk --> |Yes| ChunkLoop
NextChunk --> |No| Success["Notify success and beep"]
BrowserPrint --> Done(["Done"])
Success --> Done
QueueRemain --> Done
NotifyNotReady --> Done
NotifyError --> Done
EndFail --> Done
```

**Diagram sources**
- [CetakLabelPanel.tsx:306-327](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L306-L327)
- [CetakLabelPanel.tsx:250-304](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L250-L304)

**Section sources**
- [CetakLabelPanel.tsx:1-746](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L1-L746)

### PrintDocument
Responsibilities:
- Render one `.print-sheet` per generated code.
- Wrap each hangtag with `HangtagFit` sized to the current label dimensions.
- Keep a snapshot of the variant at generation time so reprint uses correct data.

Design notes:
- Hidden off-screen during normal UI rendering; visible only during print.
- Uses `contentRef` passed from `CetakLabelPanel` for `react-to-print`.

**Section sources**
- [PrintDocument.tsx:1-52](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L52)

### print.ts
Responsibilities:
- Define label sizes in millimeters and derived microns.
- Resolve page size strings for CSS `@page`.
- Sanitize custom width/height inputs.
- Build printable HTML for hangtags with embedded CSS and scaling.
- Detect Electron environment and call `window.electron.printSilent`.
- Persist and load default printer name in localStorage.

Important details:
- `buildHangtagPrintHtml` scales the hangtag to fit the label dimensions.
- `printHangtagSilently` throws if called outside Electron.
- Default printer fallback avoids stale names by treating empty/null as OS default.

**Section sources**
- [print.ts:1-252](file://frontend/src/lib/print.ts#L1-L252)

### api/barang.ts (generate endpoints)
Responsibilities:
- `getGenerateInfo`: fetches batch info and next number for a variant.
- `generateBarang`: posts variant ID and quantity, returns batches and created barang IDs.
- Error parsing converts HTTP responses into user-friendly errors.

Constraints:
- Quantity is clamped between 1 and 500 on the client side.
- Errors are normalized via `parseApiError`.

**Section sources**
- [barang.ts:446-470](file://frontend/src/api/barang.ts#L446-L470)

### Backend Routes and Controllers
Routes:
- `GET /api/barang/generate-info?variantId=...` protected by `BARANG_GENERATE`.
- `POST /api/barang/generate` protected by `BARANG_GENERATE`.

Controller:
- Validates inputs and delegates to model.
- Broadcasts a WebSocket event after successful generation.
- Returns structured response with total created and batches.

**Section sources**
- [barang.ts:45-53](file://backend/src/routes/barang.ts#L45-L53)
- [generate.controller.ts:1-73](file://backend/src/controller/barang/generate.controller.ts#L1-L73)

### Backend Model: Batched Code Generation
Responsibilities:
- Validate quantity range.
- Find or create an active production batch.
- Allocate sequential numbers per batch, variant, and date.
- Generate unique kode barang strings.
- Insert barang rows and history rows.
- Update batch totals and close batches when capacity is reached.
- Retry transactional conflicts up to a limited number of attempts.

Key algorithms:
- `allocateNomorUrut` uses row-level locking to ensure safe increments.
- `generateKodeBarang` formats batch, variant code, date, and counter.
- `generateBarangBulkInTransaction` loops across batches until all codes are created.
- `getGenerateInfo` reads current batch and next number without mutating state.

Complexity considerations:
- Bulk creation uses batched inserts and updates.
- Transaction retries mitigate write conflicts and deadlocks.

**Section sources**
- [barang.generate.ts:1-346](file://backend/src/model/barang/barang.generate.ts#L1-L346)

### Electron Silent Print Handler
Responsibilities:
- Register IPC handlers for listing printers and silent printing.
- Create a hidden BrowserWindow, load data URL HTML, wait briefly, then print.
- Return success or failure reason.
- Destroy the window after printing.

Operational notes:
- Uses `silent: true`, background printing enabled, and no margins.
- Supports custom page size and device name.
- Handles errors gracefully and logs them.

**Section sources**
- [print.cjs:1-83](file://frontend/electron/print.cjs#L1-L83)

## Dependency Analysis
The label printing system has clear layering:
- UI depends on API client and print utilities.
- API client depends on backend routes.
- Backend controller depends on model logic.
- Print utilities depend on Electron IPC when available.

```mermaid
graph LR
Panel["CetakLabelPanel"] --> Api["api/barang.ts"]
Panel --> PrintLib["print.ts"]
Panel --> Doc["PrintDocument"]
Api --> Route["routes/barang.ts"]
Route --> Ctrl["generate.controller.ts"]
Ctrl --> Model["barang.generate.ts"]
PrintLib --> Electron["electron/print.cjs"]
```

**Diagram sources**
- [CetakLabelPanel.tsx:1-746](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L1-L746)
- [print.ts:1-252](file://frontend/src/lib/print.ts#L1-L252)
- [barang.ts:446-470](file://frontend/src/api/barang.ts#L446-L470)
- [barang.ts:45-53](file://backend/src/routes/barang.ts#L45-L53)
- [generate.controller.ts:1-73](file://backend/src/controller/barang/generate.controller.ts#L1-L73)
- [barang.generate.ts:1-346](file://backend/src/model/barang/barang.generate.ts#L1-L346)
- [print.cjs:1-83](file://frontend/electron/print.cjs#L1-L83)

**Section sources**
- [CetakLabelPanel.tsx:1-746](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L1-L746)
- [print.ts:1-252](file://frontend/src/lib/print.ts#L1-L252)
- [barang.ts:446-470](file://frontend/src/api/barang.ts#L446-L470)
- [barang.ts:45-53](file://backend/src/routes/barang.ts#L45-L53)
- [generate.controller.ts:1-73](file://backend/src/controller/barang/generate.controller.ts#L1-L73)
- [barang.generate.ts:1-346](file://backend/src/model/barang/barang.generate.ts#L1-L346)
- [print.cjs:1-83](file://frontend/electron/print.cjs#L1-L83)

## Performance Considerations
- Print chunking: Large jobs are split into chunks of 50 to avoid overwhelming the printer driver.
- Node waiting: The UI waits for rendered hangtag nodes before sending to the printer, reducing blank prints.
- Transaction retries: Backend retries conflicting transactions with exponential backoff to improve reliability.
- Batch capacity: Batches have a fixed capacity; once full, a new batch is created automatically.
- Client-side clamping: Quantities are clamped to prevent excessive requests.
- CSS optimization: Page styles enforce exact sizing and hide non-print elements to reduce print overhead.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Variant not found: Ensure the selected variant exists and the backend route is reachable.
- Invalid quantity: Ensure quantity is between 1 and 500 on the client and within backend limits.
- Printer unavailable: In Electron, verify printers list and default printer selection; clear stale defaults if needed.
- Silent print fails: Check console logs in Electron and confirm HTML content is valid; retry queued jobs.
- Browser print mismatch: Verify label size settings and that `@page` matches physical media.
- No hangtag nodes: Wait for render completion or re-trigger print; ensure `.hangtag` elements exist.

**Section sources**
- [CetakLabelPanel.tsx:253-304](file://frontend/src/components/public/CetakLabel/CetakLabelPanel.tsx#L253-L304)
- [print.ts:181-201](file://frontend/src/lib/print.ts#L181-L201)
- [print.cjs:24-80](file://frontend/electron/print.cjs#L24-L80)
- [generate.controller.ts:27-73](file://backend/src/controller/barang/generate.controller.ts#L27-L73)
- [barang.generate.ts:246-346](file://backend/src/model/barang/barang.generate.ts#L246-L346)

## Conclusion
The label printing system integrates frontend selection and preview, backend batched code generation, and optional silent printing through Electron. It emphasizes safety with transactions, robustness with retries and queues, and usability with previews and quick shortcuts. Operators can reliably generate and print hangtags tailored to product variants while maintaining traceability through batch and counter logic.

[No sources needed since this section summarizes without analyzing specific files]