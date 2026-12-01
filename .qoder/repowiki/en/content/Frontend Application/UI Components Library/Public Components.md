# Public Components

<cite>
**Referenced Files in This Document**
- [PrintDocument.tsx](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx)
- [Hangtag.tsx](file://frontend/src/components/public/Hangtag/Hangtag.tsx)
- [hangtag.css](file://frontend/src/components/public/Hangtag/hangtag.css)
- [print.ts](file://frontend/src/lib/print.ts)
- [CetakLabel.tsx](file://frontend/src/pages/public/CetakLabel.tsx)
- [PrintManager.tsx](file://frontend/src/pages/public/PrintManager.tsx)
- [dokumentasi-api.md](file://backend/dokumentasi-api.md)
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
This document explains the public-facing UI components used for external label printing and product hangtag generation. It focuses on:

- `PrintDocument`: the hidden print-only layout that renders one or more hangtags per label sheet.
- `Hangtag`: the reusable product hangtag component, including QR code rendering, barcode generation, size chips, and brand styling.
- Print layout configuration, CSS for print media, and silent printing through Electron.
- Integration with backend endpoints for generating product codes and variants.
- Examples of label templates, hangtag designs, and unauthenticated access scenarios.

These components are primarily used by the public label printing page and desktop print manager, but they can also be embedded in other customer-facing flows where a printable hangtag is needed.

## Project Structure
The public print and hangtag functionality lives under the frontend’s public components and pages:

```mermaid
graph TB
subgraph "Frontend"
A["pages/public/CetakLabel.tsx"]
B["components/public/CetakLabel/PrintDocument.tsx"]
C["components/public/Hangtag/Hangtag.tsx"]
D["components/public/Hangtag/hangtag.css"]
E["lib/print.ts"]
F["pages/public/PrintManager.tsx"]
end
subgraph "Backend API"
G["GET /api/products"]
H["GET /api/barang/generate-info"]
I["POST /api/barang/generate"]
end
A --> B
B --> C
C --> D
A --> E
F --> E
A --> G
A --> H
A --> I
```

**Diagram sources**
- [CetakLabel.tsx:1-733](file://frontend/src/pages/public/CetakLabel.tsx#L1-L733)
- [PrintDocument.tsx:1-52](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L52)
- [Hangtag.tsx:1-219](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L219)
- [hangtag.css:1-423](file://frontend/src/components/public/Hangtag/hangtag.css#L1-L423)
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)
- [PrintManager.tsx:1-299](file://frontend/src/pages/public/PrintManager.tsx#L1-L299)
- [dokumentasi-api.md:39-115](file://backend/dokumentasi-api.md#L39-L115)

**Section sources**
- [CetakLabel.tsx:1-733](file://frontend/src/pages/public/CetakLabel.tsx#L1-L733)
- [PrintDocument.tsx:1-52](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L52)
- [Hangtag.tsx:1-219](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L219)
- [hangtag.css:1-423](file://frontend/src/components/public/Hangtag/hangtag.css#L1-L423)
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)
- [PrintManager.tsx:1-299](file://frontend/src/pages/public/PrintManager.tsx#L1-L299)
- [dokumentasi-api.md:39-115](file://backend/dokumentasi-api.md#L39-L115)

## Core Components
- `PrintDocument` renders a hidden DOM tree optimized for printing. It maps each generated product code to a single hangtag inside a sized container.
- `Hangtag` renders the visual hangtag design, including:
  - Brand header and product title.
  - Size chips showing available sizes and the selected size.
  - Product metadata and variant code.
  - QR code generated from the product code.
  - Optional Code128 barcode generated from a manufacture barcode value.
  - Material information and brand link.
- `HangtagFit` scales the default 100mm × 75mm hangtag design to fit any requested label size.
- `print.ts` provides:
  - Label size definitions in millimeters and microns.
  - HTML builder for silent print jobs.
  - Silent print helper for Electron.
  - Printer discovery and default printer storage.

**Section sources**
- [PrintDocument.tsx:1-52](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L52)
- [Hangtag.tsx:1-219](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L219)
- [hangtag.css:1-423](file://frontend/src/components/public/Hangtag/hangtag.css#L1-L423)
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)

## Architecture Overview
The label printing flow connects user selection, backend data, React render, and printer output.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "CetakLabel.tsx"
participant API as "Backend API"
participant Renderer as "PrintDocument.tsx"
participant Hangtag as "Hangtag.tsx"
participant PrintLib as "print.ts"
participant Electron as "Electron IPC"
participant Printer as "Printer"
User->>Page : Select product, style, color, size, copies
Page->>API : GET /api/products
API-->>Page : Products + variants
Page->>API : GET /api/barang/generate-info?variantId=...
API-->>Page : Batch info + nextNumber
User->>Page : Click Generate & Print
Page->>API : POST /api/barang/generate
API-->>Page : Generated barang codes
Page->>Renderer : Render hidden PrintDocument with codes
Renderer->>Hangtag : Render one hangtag per code
alt Browser print dialog
Page->>Page : useReactToPrint()
Page->>Printer : Open browser print dialog
else Electron silent print
Page->>PrintLib : printHangtagSilently({ hangtagHtmls, size })
PrintLib->>Electron : printSilent(html, pageSize, printerName)
Electron->>Printer : Send job
end
```

**Diagram sources**
- [CetakLabel.tsx:148-333](file://frontend/src/pages/public/CetakLabel.tsx#L148-L333)
- [PrintDocument.tsx:24-50](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L24-L50)
- [Hangtag.tsx:85-188](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L85-L188)
- [print.ts:144-188](file://frontend/src/lib/print.ts#L144-L188)
- [dokumentasi-api.md:48-69](file://backend/dokumentasi-api.md#L48-L69)

## Detailed Component Analysis

### PrintDocument
`PrintDocument` is the print-only renderer. It:

- Accepts a content reference, a print job, a label size, and optional custom dimensions.
- Resolves the final label size in millimeters.
- Renders one `.print-sheet` per generated code.
- Wraps each hangtag in `HangtagFit` so it fits the target label size.
- Keeps the print tree off-screen during editing and visible only during print.

Key responsibilities:
- Isolate print content from normal UI.
- Preserve the exact variant snapshot at generation time.
- Pass QR and barcode values into the hangtag.

```mermaid
flowchart TD
Start(["PrintDocument entry"]) --> Resolve["Resolve label size<br/>from printSize + customMm"]
Resolve --> Loop{"For each code in job.codes"}
Loop --> |Yes| Sheet["Create .print-sheet"]
Sheet --> Fit["Wrap Hangtag in HangtagFit(widthMm, heightMm)"]
Fit --> HangtagRender["Render Hangtag with product, style, color, size,<br/>QR value, barcode value"]
HangtagRender --> Loop
Loop --> |No| End(["Hidden print document ready"])
```

**Diagram sources**
- [PrintDocument.tsx:24-50](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L24-L50)

**Section sources**
- [PrintDocument.tsx:1-52](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L52)

### Hangtag
`Hangtag` is the core visual component for product hangtags. It supports:

- Product name, style name, color name, and size display.
- Optional size chips with an accessible radio-group role.
- A helmet illustration and product metadata area.
- QR code integration using `qrcode.react`.
- Barcode generation using `jsbarcode` with CODE128.
- Material text and brand link.

Important implementation details:
- The default design size is 100mm × 75mm.
- Images are imported inline so silent print works without relative asset paths.
- Barcode text is rendered manually below the SVG to keep styling consistent.
- If the style name equals “motif”, it is intentionally hidden from the displayed title.

```mermaid
classDiagram
class Hangtag {
+string productName
+string styleName
+string colorName
+string sizeName
+array sizes
+number|string selectedSizeId
+string kodeVariant
+string kodeBatch
+string tanggal
+string qrValue
+string barcodeValue
}
class HangtagFit {
+number widthMm
+number heightMm
+children
}
class ManufactureBarcode {
+string value
}
Hangtag --> HangtagFit : "scaled container"
Hangtag --> ManufactureBarcode : "optional barcode"
```

**Diagram sources**
- [Hangtag.tsx:14-31](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L14-L31)
- [Hangtag.tsx:36-66](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L36-L66)
- [Hangtag.tsx:85-188](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L85-L188)
- [Hangtag.tsx:190-219](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L190-L219)

**Section sources**
- [Hangtag.tsx:1-219](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L219)

### Hangtag CSS and Print Media Styling
`hangtag.css` defines the complete visual design and print behavior:

- Uses CSS variables for ink, paper, muted colors, hairlines, fonts, and spacing.
- Sets the base hangtag size to 100mm × 75mm with a border and subtle shadow.
- Styles the header, title, body, size chips, middle grid, QR block, barcode, and footer.
- Ensures print-color-adjust is enabled so colors and backgrounds print correctly.
- Removes shadows and adjusts borders in `@media print`.

Print-specific behaviors:
- `.hangtag-fit` and `.hangtag-fit-inner` control scaling.
- `.print-sheet` is used by the print HTML builder to create one page per label.
- Colors and borders are forced for reliable print output.

```mermaid
flowchart TD
Base[".hangtag base size 100mm x 75mm"] --> Header[".hangtag-header branding"]
Base --> Body[".hangtag-body layout"]
Body --> Sizes[".hangtag-sizes chips"]
Body --> Middle[".hangtag-middle grid"]
Middle --> Art[".hangtag-art image"]
Middle --> Meta[".hangtag-meta product info"]
Middle --> QR[".hangtag-qr-block QR code"]
Body --> Barcode[".hangtag-barcode Code128"]
Body --> Footer[".hangtag-footer material + brand"]
Base --> Print["@media print overrides"]
```

**Diagram sources**
- [hangtag.css:1-25](file://frontend/src/components/public/Hangtag/hangtag.css#L1-L25)
- [hangtag.css:33-83](file://frontend/src/components/public/Hangtag/hangtag.css#L33-L83)
- [hangtag.css:119-199](file://frontend/src/components/public/Hangtag/hangtag.css#L119-L199)
- [hangtag.css:265-344](file://frontend/src/components/public/Hangtag/hangtag.css#L265-L344)
- [hangtag.css:346-423](file://frontend/src/components/public/Hangtag/hangtag.css#L346-L423)

**Section sources**
- [hangtag.css:1-423](file://frontend/src/components/public/Hangtag/hangtag.css#L1-L423)

### Print Layout Configuration and Silent Printing
`print.ts` centralizes label sizing, print HTML construction, and Electron silent printing:

- Defines supported label sizes such as 33×15mm, 50×50mm, 58×58mm, 100×75mm, 100×100mm, 100×140mm, 100×200mm, 4×6inch, and custom.
- Converts millimeters to microns for Electron page size.
- Builds a minimal HTML document with `@page`, reset styles, and the hangtag stylesheet.
- Scales each hangtag into a `.print-sheet` according to the requested label size.
- Sends the HTML to Electron’s `printSilent` with the selected printer, copies, and page size.

```mermaid
flowchart TD
Request["HangtagPrintRequest<br/>htmls, size, customMm, printerName, copies"] --> Microns["resolveLabelMicrons(size, customMm)"]
Microns --> Page["resolveLabelPage(size, customMm)"]
Page --> Build["buildHangtagPrintHtml()<br/>inject @page, reset, hangtag.css"]
Build --> Electron["window.electron.printSilent"]
Electron --> Result["success | error"]
```

**Diagram sources**
- [print.ts:44-111](file://frontend/src/lib/print.ts#L44-L111)
- [print.ts:144-188](file://frontend/src/lib/print.ts#L144-L188)

**Section sources**
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)

### Public Label Printing Page
`CetakLabel.tsx` is the main public interface for generating and printing labels:

- Loads products and variants from the backend.
- Lets users select product, style, color, size, and number of copies.
- Fetches batch generation info and computes the next product code preview.
- Generates barang codes via the backend.
- Renders `PrintDocument` with the generated codes.
- Prints either through the browser dialog or Electron silent print.
- Supports test printing without creating database records.

```mermaid
sequenceDiagram
participant User as "User"
participant Page as "CetakLabel.tsx"
participant API as "Backend API"
participant Doc as "PrintDocument.tsx"
participant Lib as "print.ts"
User->>Page : Choose variant + copies
Page->>API : GET /api/products
API-->>Page : Products + variants
Page->>API : GET /api/barang/generate-info
API-->>Page : Batch info
User->>Page : Generate
Page->>API : POST /api/barang/generate
API-->>Page : Codes
Page->>Doc : Render hidden labels
alt Browser
Page->>Page : useReactToPrint()
else Electron
Page->>Lib : printHangtagSilently()
Lib-->>Page : success/error
end
```

**Diagram sources**
- [CetakLabel.tsx:168-333](file://frontend/src/pages/public/CetakLabel.tsx#L168-L333)
- [CetakLabel.tsx:389-733](file://frontend/src/pages/public/CetakLabel.tsx#L389-L733)
- [print.ts:168-188](file://frontend/src/lib/print.ts#L168-L188)

**Section sources**
- [CetakLabel.tsx:1-733](file://frontend/src/pages/public/CetakLabel.tsx#L1-L733)

### Desktop Print Manager
`PrintManager.tsx` is a desktop-focused utility for testing printers and label sizes:

- Lists available printers via Electron.
- Saves the selected default printer.
- Renders a sample hangtag.
- Sends a test print job using `printHangtagSilently`.

This page is useful for validating label size, margins, and QR/barcode readability before running production label generation.

**Section sources**
- [PrintManager.tsx:1-299](file://frontend/src/pages/public/PrintManager.tsx#L1-L299)

## Dependency Analysis
The public components depend on shared libraries and backend endpoints:

```mermaid
graph LR
CetakLabel["CetakLabel.tsx"] --> APIProducts["GET /api/products"]
CetakLabel --> APIInfo["GET /api/barang/generate-info"]
CetakLabel --> APIGenerate["POST /api/barang/generate"]
CetakLabel --> PrintDocument["PrintDocument.tsx"]
PrintDocument --> Hangtag["Hangtag.tsx"]
Hangtag --> CSS["hangtag.css"]
CetakLabel --> PrintLib["print.ts"]
PrintLib --> Electron["Electron IPC"]
```

**Diagram sources**
- [CetakLabel.tsx:1-21](file://frontend/src/pages/public/CetakLabel.tsx#L1-L21)
- [PrintDocument.tsx:1-5](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L5)
- [Hangtag.tsx:1-10](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L10)
- [print.ts:1-188](file://frontend/src/lib/print.ts#L1-L188)
- [dokumentasi-api.md:48-69](file://backend/dokumentasi-api.md#L48-L69)

**Section sources**
- [CetakLabel.tsx:1-733](file://frontend/src/pages/public/CetakLabel.tsx#L1-L733)
- [PrintDocument.tsx:1-52](file://frontend/src/components/public/CetakLabel/PrintDocument.tsx#L1-L52)
- [Hangtag.tsx:1-219](file://frontend/src/components/public/Hangtag/Hangtag.tsx#L1-L219)
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)
- [dokumentasi-api.md:39-115](file://backend/dokumentasi-api.md#L39-L115)

## Performance Considerations
- **Inline assets**: Hangtag images are imported inline so silent print does not lose relative asset URLs.
- **SVG over raster**: QR and barcode outputs are vector-based, reducing payload size compared to large raster images.
- **Chunked printing**: Large batches are split into chunks when sending to Electron to avoid overwhelming the printer driver.
- **CSS print adjustments**: `print-color-adjust: exact` ensures colors and backgrounds print consistently.
- **Minimal print HTML**: The print HTML builder injects only necessary styles and avoids heavy dependencies.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:

- **QR code missing or unreadable**:
  - Verify the QR value passed to `Hangtag`.
  - Ensure the label size is large enough for the QR density.
  - Test with the desktop print manager first.

- **Barcode not shown**:
  - The barcode is optional and requires a valid manufacture barcode value.
  - If no barcode value exists, the hangtag still prints with QR only.

- **Silent print fails in Electron**:
  - Confirm the app runs in Electron.
  - Check that a printer is detected and selected.
  - Validate that the label size matches the physical label stock.

- **Browser print shows wrong size**:
  - Confirm `@page` size matches the selected label size.
  - Use the print preview to verify margins and orientation.

- **Backend generate returns no codes**:
  - Check authentication and permissions for `/api/barang/generate`.
  - Verify the selected variant has valid batch info.

**Section sources**
- [CetakLabel.tsx:269-333](file://frontend/src/pages/public/CetakLabel.tsx#L269-L333)
- [print.ts:168-188](file://frontend/src/lib/print.ts#L168-L188)
- [dokumentasi-api.md:39-69](file://backend/dokumentasi-api.md#L39-L69)

## Conclusion
The public label printing system combines a clean hangtag design with robust print layout handling. `PrintDocument` isolates print output, `Hangtag` provides a consistent product identity, and `print.ts` bridges React rendering with Electron’s silent printing. Backend endpoints supply product variants, batch information, and generated codes. Together, these components support both browser-based printing and desktop silent printing, making them suitable for customer-facing label workflows and internal production labeling.

[No sources needed since this section summarizes without analyzing specific files]