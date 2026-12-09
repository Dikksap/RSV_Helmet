# Public Pages

<cite>
**Referenced Files in This Document**
- [LandingPage.tsx](file://frontend/src/pages/public/LandingPage.tsx)
- [Login.tsx](file://frontend/src/pages/public/Login.tsx)
- [ScanQr.tsx](file://frontend/src/pages/public/ScanQr.tsx)
- [CetakLabel.tsx](file://frontend/src/pages/public/CetakLabel.tsx)
- [LiveView.tsx](file://frontend/src/pages/public/LiveView.tsx)
- [PermintaanBarang.tsx](file://frontend/src/pages/public/PermintaanBarang.tsx)
- [PratinjauPermintaan.tsx](file://frontend/src/pages/public/PratinjauPermintaan.tsx)
- [PublicLayout.tsx](file://frontend/src/layouts/PublicLayout.tsx)
- [api/index.ts](file://backend/api/index.ts)
- [AGENTS.md](file://backend/AGENTS.md)
- [dokumentasi-api.md](file://backend/dokumentasi-api.md)
</cite>

## Update Summary
**Changes Made**
- Updated the `ScanQr` component section to document the integrated label printing modal.
- Added keyboard shortcut conflict prevention details for the new modal workflow.
- Refreshed the `ScanQr` architecture diagram and flowchart to include the label printing path.
- Added a dedicated subsection describing the “Cetak label” button behavior and its relationship with the standalone `CetakLabel` page.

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
This document explains the public-facing pages that provide external access points for RSV Helmet’s inventory and production system. It covers:

- Landing page navigation and role-based module exposure.
- Authentication flows for internal users.
- Barcode scanning, status updates, dus grouping, and an integrated label printing entry point.
- Label and hangtag generation and printing through both a modal and a standalone page.
- Live monitoring dashboard with real-time data.
- Request management entry point and preview workflow.

It also documents public API integration patterns, security considerations for unauthenticated access, and mobile-responsive design choices.

## Project Structure
The public pages live under `frontend/src/pages/public`. A shared layout hides the top bar on selected public routes such as login, landing, live view, and request-related pages. The backend exposes REST endpoints protected by authentication and permissions, plus WebSocket events for live updates.

```mermaid
graph TB
subgraph "Frontend Public Pages"
LP["LandingPage.tsx"]
LG["Login.tsx"]
SQ["ScanQr.tsx"]
CL["CetakLabel.tsx"]
LV["LiveView.tsx"]
PB["PermintaanBarang.tsx"]
PP["PratinjauPermintaan.tsx"]
PL["PublicLayout.tsx"]
end
subgraph "Backend"
API["REST API<br/>Auth + Barang + Permintaan"]
WS["WebSocket Server"]
end
LP --> LG
LP --> SQ
LP --> CL
LP --> PB
LP --> LV
PB --> PP
SQ --> API
SQ --> CL
CL --> API
LV --> API
LV --> WS
LG --> API
```

**Diagram sources**
- [LandingPage.tsx:191-289](file://frontend/src/pages/public/LandingPage.tsx#L191-L289)
- [PublicLayout.tsx:4-8](file://frontend/src/layouts/PublicLayout.tsx#L4-L8)
- [api/index.ts:10-21](file://backend/api/index.ts#L10-L21)
- [ScanQr.tsx:21](file://frontend/src/pages/public/ScanQr.tsx#L21)
- [ScanQr.tsx:790-800](file://frontend/src/pages/public/ScanQr.tsx#L790-L800)
- [ScanQr.tsx:1020-1021](file://frontend/src/pages/public/ScanQr.tsx#L1020-L1021)

**Section sources**
- [PublicLayout.tsx:4-8](file://frontend/src/layouts/PublicLayout.tsx#L4-L8)
- [api/index.ts:10-21](file://backend/api/index.ts#L10-L21)

## Core Components
- **LandingPage**: Entry point that shows modules based on user role, supports guest mode, and links to scan, print, requests, and login.
- **Login**: Handles email/password and Google sign-in, validates session, and redirects by role.
- **ScanQr**: Scans or uploads item codes, validates against backend, updates statuses, groups items into dus, exports daily reports, and opens an integrated label printing modal without leaving the scanning workflow.
- **CetakLabel**: Renders the same label panel used by the scanning modal, but as a full-page route.
- **LiveView**: Displays a dark-mode dashboard with live counts and recent activity using polling and WebSocket updates.
- **PermintaanBarang**: Redirects to the current external request form.
- **PratinjauPermintaan**: Renders a printable request preview, downloads PDF, and shares via Web Share API.

**Section sources**
- [LandingPage.tsx:191-289](file://frontend/src/pages/public/LandingPage.tsx#L191-L289)
- [Login.tsx:42-98](file://frontend/src/pages/public/Login.tsx#L42-L98)
- [ScanQr.tsx:66-100](file://frontend/src/pages/public/ScanQr.tsx#L66-L100)
- [ScanQr.tsx:790-800](file://frontend/src/pages/public/ScanQr.tsx#L790-L800)
- [ScanQr.tsx:1020-1021](file://frontend/src/pages/public/ScanQr.tsx#L1020-L1021)
- [CetakLabel.tsx:1-10](file://frontend/src/pages/public/CetakLabel.tsx#L1-L10)
- [LiveView.tsx:90-118](file://frontend/src/pages/public/LiveView.tsx#L90-L118)
- [PermintaanBarang.tsx:1-26](file://frontend/src/pages/public/PermintaanBarang.tsx#L1-L26)
- [PratinjauPermintaan.tsx:44-78](file://frontend/src/pages/public/PratinjauPermintaan.tsx#L44-L78)

## Architecture Overview
Public pages interact with backend services through typed API clients. Authentication is required for most operations; only specific endpoints are public. Real-time dashboards use WebSocket events alongside periodic polling. The scanning interface now reuses the label printing modal so operators can generate labels while keeping their scanned queue intact.

```mermaid
sequenceDiagram
participant User as "User Browser"
participant Frontend as "Public Page"
participant AuthAPI as "POST /api/auth/login"
participant BarangAPI as "GET/POST /api/barang*"
participant PermintaanAPI as "POST /api/permintaan-barang"
participant WS as "WebSocket Server"
User->>Frontend : Open Login
Frontend->>AuthAPI : {email, password}
AuthAPI-->>Frontend : {token, user}
Frontend->>Frontend : setAuth() + checkSession()
Frontend->>Frontend : navigate by role
User->>Frontend : Scan QR
Frontend->>BarangAPI : GET /scan/ : kode
BarangAPI-->>Frontend : Barang details
Frontend->>BarangAPI : POST /scan/bulk
BarangAPI-->>Frontend : success/failure results
User->>Frontend : Click Cetak label
Frontend->>Frontend : Open CetakLabelModal
User->>Frontend : View Live Dashboard
Frontend->>WS : Connect ws : //host : 8000
Frontend->>BarangAPI : GET /api/barang (polling)
WS-->>Frontend : barang.status_updated / created / updated
```

**Diagram sources**
- [Login.tsx:61-98](file://frontend/src/pages/public/Login.tsx#L61-L98)
- [ScanQr.tsx:177-238](file://frontend/src/pages/public/ScanQr.tsx#L177-L238)
- [ScanQr.tsx:790-800](file://frontend/src/pages/public/ScanQr.tsx#L790-L800)
- [ScanQr.tsx:1020-1021](file://frontend/src/pages/public/ScanQr.tsx#L1020-L1021)
- [LiveView.tsx:98-118](file://frontend/src/pages/public/LiveView.tsx#L98-L118)
- [dokumentasi-api.md:486-504](file://backend/dokumentasi-api.md#L486-L504)

## Detailed Component Analysis

### LandingPage
The landing page acts as a role-aware portal. It:

- Detects guest vs authenticated state.
- Shows modules per role and marks locked modules with hints.
- Provides quick actions: start scan, open public request form, and login.
- Includes an accessible header, scroll progress indicator, and reveal-on-scroll animations.

Security and UX notes:
- Locked modules redirect guests to `/login` when clicked.
- Public “Permintaan Barang” is explicitly marked as public in the module definition.
- The page uses Tailwind utility classes for responsive layouts and focus-visible outlines.

```mermaid
flowchart TD
Start(["Open LandingPage"]) --> CheckRole["Check local auth state"]
CheckRole --> Guest{"Guest?"}
Guest --> |Yes| ShowModules["Show available modules<br/>with lock hints"]
Guest --> |No| ShowWork["Show work shortcut<br/>Dashboard or Scan"]
ShowModules --> Action{"User action"}
ShowWork --> Action
Action --> |Scan| MaybeLogin{"Needs login?"}
MaybeLogin --> |Yes| GoLogin["Navigate to /login"]
MaybeLogin --> |No| OpenScan["Open /scan-qr"]
Action --> |Request| OpenRequest["Open /permintaan-barang"]
Action --> |Print| OpenPrint["Open /cetak-label"]
```

**Diagram sources**
- [LandingPage.tsx:320-327](file://frontend/src/pages/public/LandingPage.tsx#L320-327)
- [LandingPage.tsx:655-668](file://frontend/src/pages/public/LandingPage.tsx#L655-668)
- [LandingPage.tsx:887-910](file://frontend/src/pages/public/LandingPage.tsx#L887-910)

**Section sources**
- [LandingPage.tsx:191-289](file://frontend/src/pages/public/LandingPage.tsx#L191-L289)
- [LandingPage.tsx:320-327](file://frontend/src/pages/public/LandingPage.tsx#L320-327)
- [LandingPage.tsx:655-668](file://frontend/src/pages/public/LandingPage.tsx#L655-668)
- [LandingPage.tsx:887-910](file://frontend/src/pages/public/LandingPage.tsx#L887-910)

### Login
The login page supports:

- Email/password submission.
- Google OAuth flow.
- Session validation after login.
- Role-based redirection.

Security considerations:
- After successful login, it calls `checkSession()` to validate token freshness.
- Errors are normalized through a shared error helper.
- Guests cannot bypass login to reach protected modules.

```mermaid
sequenceDiagram
participant U as "User"
participant L as "Login.tsx"
participant A as "POST /api/auth/login"
participant S as "GET /api/auth/me"
U->>L : Submit email/password
L->>A : {email, password}
A-->>L : {token, user}
L->>S : checkSession()
S-->>L : fresh session
L->>L : setAuth() + navigate by role
```

**Diagram sources**
- [Login.tsx:61-98](file://frontend/src/pages/public/Login.tsx#L61-L98)

**Section sources**
- [Login.tsx:42-98](file://frontend/src/pages/public/Login.tsx#L42-L98)

### ScanQr
The scanning interface supports:

- Single code input and bulk file upload (CSV/TXT/JSON).
- Parallel validation with a concurrency limit.
- Status-driven workflows and dus grouping.
- Daily report persistence and PDF export.
- An integrated “Cetak label” button that opens the label printing modal without navigating away from the scanning screen.

Key behaviors:
- Validates each code against `/api/barang/scan/:kode`.
- Groups valid items by target status and calls `/api/barang/scan/bulk`.
- In dus mode, assigns saved items to a group via `/api/barang-group`.
- Prevents same-status reprocessing and duplicate entries.
- Uses audio feedback and toast notifications.
- Opens `CetakLabelModal` when the operator clicks “Cetak label”.
- Disables global keyboard shortcuts while the label modal is visible so typing inside the modal does not append characters to the scanner input.

```mermaid
flowchart TD
Enter["Enter or upload code(s)"] --> Validate["Validate each code<br/>GET /scan/:kode"]
Validate --> Valid{"Valid and not already processed?"}
Valid --> |No| Drop["Drop item + beep false"]
Valid --> |Yes| Queue["Add to scanned list"]
Queue --> Save["Group by status"]
Save --> Bulk["POST /scan/bulk"]
Bulk --> DusMode{"Dus mode?"}
DusMode --> |No| Report["Append to daily report"]
DusMode --> |Yes| Assign["Assign to active dus"]
Assign --> Report
Report --> Actions{"Operator action"}
Actions --> |Save| Persist["Persist status + dus"]
Actions --> |Cetak label| Modal["Open CetakLabelModal"]
Modal --> KeyboardGuard["Disable global shortcuts while modal is open"]
KeyboardGuard --> Print["Use same label panel as /cetak-label"]
Print --> Close["Close modal and return to scan queue"]
```

**Diagram sources**
- [ScanQr.tsx:177-238](file://frontend/src/pages/public/ScanQr.tsx#L177-L238)
- [ScanQr.tsx:390-466](file://frontend/src/pages/public/ScanQr.tsx#L390-L466)
- [ScanQr.tsx:482-499](file://frontend/src/pages/public/ScanQr.tsx#L482-L499)
- [ScanQr.tsx:790-800](file://frontend/src/pages/public/ScanQr.tsx#L790-L800)
- [ScanQr.tsx:1020-1021](file://frontend/src/pages/public/ScanQr.tsx#L1020-L1021)

**Updated** The component now tracks `showLabelModal`, renders `CetakLabelModal` at the end of its JSX tree, and guards global keydown handling while the modal is open.

**Section sources**
- [ScanQr.tsx:66-100](file://frontend/src/pages/public/ScanQr.tsx#L66-L100)
- [ScanQr.tsx:177-238](file://frontend/src/pages/public/ScanQr.tsx#L177-L238)
- [ScanQr.tsx:390-466](file://frontend/src/pages/public/ScanQr.tsx#L390-L466)
- [ScanQr.tsx:482-499](file://frontend/src/pages/public/ScanQr.tsx#L482-L499)
- [ScanQr.tsx:790-800](file://frontend/src/pages/public/ScanQr.tsx#L790-L800)
- [ScanQr.tsx:1020-1021](file://frontend/src/pages/public/ScanQr.tsx#L1020-L1021)

### CetakLabel
The standalone label printing page wraps the shared `CetakLabelPanel` component. Its purpose is to expose the same label configuration, batch preview, printer selection, and print logic as the scanning modal, but as a full route.

Printing logic:
- Generates HTML labels via a dedicated print document component.
- Waits for rendered nodes before sending to the printer.
- Chunks large jobs to avoid driver overload.
- Persists default printer selection in Electron.

```mermaid
flowchart TD
Select["Select product + variant"] --> Info["GET generate-info"]
Info --> Ready{"Info loaded?"}
Ready --> |No| Wait["Show loading"]
Ready --> |Yes| Generate["POST generate (optional)<br/>or use existing batch"]
Generate --> Render["Render label HTML"]
Render --> PrintPath{"Electron?"}
PrintPath --> |No| Dialog["Browser print dialog"]
PrintPath --> |Yes| Silent["Silent print via IPC"]
Dialog --> Done["Clear job"]
Silent --> Done
```

**Diagram sources**
- [CetakLabel.tsx:1-10](file://frontend/src/pages/public/CetakLabel.tsx#L1-L10)

**Section sources**
- [CetakLabel.tsx:1-10](file://frontend/src/pages/public/CetakLabel.tsx#L1-L10)

### LiveView
The live monitoring dashboard:

- Polls `/api/barang` periodically.
- Connects to WebSocket for real-time events.
- Highlights newly added items briefly.
- Shows today’s counts grouped by status and recent activity lists.

Real-time behavior:
- Uses a live socket hook to refresh data on events.
- Maintains a set of known IDs to detect new items.
- Resets highlight markers after a timeout.

```mermaid
sequenceDiagram
participant V as "LiveView.tsx"
participant B as "GET /api/barang"
participant W as "WebSocket"
V->>B : Initial fetch
V->>W : Connect ws : //host : 8000
loop Every 30 seconds
V->>B : Refresh data
end
W-->>V : Event : barang.status_updated / created / updated
V->>V : Update counts + highlight new items
```

**Diagram sources**
- [LiveView.tsx:98-118](file://frontend/src/pages/public/LiveView.tsx#L98-L118)
- [LiveView.tsx:120-143](file://frontend/src/pages/public/LiveView.tsx#L120-L143)
- [api/index.ts:10-21](file://backend/api/index.ts#L10-L21)

**Section sources**
- [LiveView.tsx:90-118](file://frontend/src/pages/public/LiveView.tsx#L90-L118)
- [LiveView.tsx:120-143](file://frontend/src/pages/public/LiveView.tsx#L120-L143)

### PermintaanBarang
This page is a redirect wrapper pointing to the current external request form URL. It provides a simple UI explaining the migration and a link to the new form.

**Section sources**
- [PermintaanBarang.tsx:1-26](file://frontend/src/pages/public/PermintaanBarang.tsx#L1-L26)

### PratinjauPermintaan
The preview page:

- Reads request data from router state.
- Converts backend record to a frontend draft model.
- Builds a PDF locally and offers download or share via Web Share API.
- Supports WhatsApp text formatting for sharing.

```mermaid
flowchart TD
Load["Load route state"] --> HasData{"Has request data?"}
HasData --> |No| Empty["Show empty state + back link"]
HasData --> |Yes| Draft["Convert to draft model"]
Draft --> Actions{"User action"}
Actions --> |Download| BuildPDF["Build PDF blob"]
BuildPDF --> Save["Trigger download"]
Actions --> |Share| SharePDF["Web Share API<br/>+ WhatsApp text"]
SharePDF --> Notify["Show success/error notice"]
Save --> Notify
```

**Diagram sources**
- [PratinjauPermintaan.tsx:23-42](file://frontend/src/pages/public/PratinjauPermintaan.tsx#L23-L42)
- [PratinjauPermintaan.tsx:80-120](file://frontend/src/pages/public/PratinjauPermintaan.tsx#L80-L120)

**Section sources**
- [PratinjauPermintaan.tsx:44-78](file://frontend/src/pages/public/PratinjauPermintaan.tsx#L44-L78)
- [PratinjauPermintaan.tsx:80-120](file://frontend/src/pages/public/PratinjauPermintaan.tsx#L80-L120)

## Dependency Analysis
Public pages depend on:

- Authentication APIs for login and session checks.
- Barang APIs for scanning, status updates, and live data.
- Permintaan APIs for request creation and listing.
- WebSocket server for real-time updates.
- Printer utilities for label rendering and output.
- The shared `CetakLabelModal` component for label printing from the scanning workflow.

```mermaid
graph LR
LP["LandingPage.tsx"] --> LG["Login.tsx"]
LP --> SQ["ScanQr.tsx"]
LP --> CL["CetakLabel.tsx"]
LP --> PB["PermintaanBarang.tsx"]
LP --> LV["LiveView.tsx"]
PB --> PP["PratinjauPermintaan.tsx"]
SQ --> BARANG["/api/barang*"]
SQ --> MODAL["CetakLabelModal"]
MODAL --> CL
CL --> BARANG
LV --> BARANG
LV --> WS["WebSocket"]
LG --> AUTH["/api/auth/*"]
PP --> PDF["Local PDF build"]
```

**Diagram sources**
- [LandingPage.tsx:191-289](file://frontend/src/pages/public/LandingPage.tsx#L191-L289)
- [ScanQr.tsx:21](file://frontend/src/pages/public/ScanQr.tsx#L21)
- [ScanQr.tsx:790-800](file://frontend/src/pages/public/ScanQr.tsx#L790-L800)
- [ScanQr.tsx:1020-1021](file://frontend/src/pages/public/ScanQr.tsx#L1020-L1021)
- [CetakLabel.tsx:1-10](file://frontend/src/pages/public/CetakLabel.tsx#L1-L10)
- [LiveView.tsx:1-4](file://frontend/src/pages/public/LiveView.tsx#L1-L4)
- [PratinjauPermintaan.tsx:1-14](file://frontend/src/pages/public/PratinjauPermintaan.tsx#L1-L14)

**Section sources**
- [ScanQr.tsx:1-20](file://frontend/src/pages/public/ScanQr.tsx#L1-L20)
- [ScanQr.tsx:21](file://frontend/src/pages/public/ScanQr.tsx#L21)
- [ScanQr.tsx:790-800](file://frontend/src/pages/public/ScanQr.tsx#L790-L800)
- [ScanQr.tsx:1020-1021](file://frontend/src/pages/public/ScanQr.tsx#L1020-L1021)
- [CetakLabel.tsx:1-10](file://frontend/src/pages/public/CetakLabel.tsx#L1-L10)
- [LiveView.tsx:1-4](file://frontend/src/pages/public/LiveView.tsx#L1-L4)
- [PratinjauPermintaan.tsx:1-14](file://frontend/src/pages/public/PratinjauPermintaan.tsx#L1-L14)

## Performance Considerations
- ScanQr limits parallel validations to reduce network pressure and UI jank.
- ScanQr disables global keyboard shortcuts while the label modal is open to prevent input conflicts.
- CetakLabel chunks large print jobs to avoid printer driver overload.
- LiveView combines WebSocket events with periodic polling to keep dashboards responsive.
- LandingPage uses IntersectionObserver for one-time reveal animations and avoids unnecessary re-renders for scroll chrome.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and remedies:

- Login fails or session expires:
  - Verify credentials and ensure `/api/auth/login` returns a token.
  - Confirm `checkSession()` succeeds and redirects by role.
- Scan validation errors:
  - Ensure the code exists and is not already at the target status.
  - Check duplicate handling and dus capacity constraints.
- Integrated label printing from ScanQr:
  - If keystrokes appear in the scanner input while printing, confirm the label modal is closed.
  - Global shortcuts are intentionally disabled while `CetakLabelModal` is open.
  - Use the standalone `/cetak-label` route if you need the full label page instead of the modal.
- Printing problems:
  - In Electron, verify printer availability and default printer selection.
  - Use test print to isolate rendering vs printer communication.
- Live dashboard disconnected:
  - Check WebSocket connection and event subscription.
  - Confirm polling still retrieves data when WebSocket is unavailable.

**Section sources**
- [Login.tsx:61-98](file://frontend/src/pages/public/Login.tsx#L61-L98)
- [ScanQr.tsx:482-499](file://frontend/src/pages/public/ScanQr.tsx#L482-L499)
- [ScanQr.tsx:790-800](file://frontend/src/pages/public/ScanQr.tsx#L790-L800)
- [ScanQr.tsx:1020-1021](file://frontend/src/pages/public/ScanQr.tsx#L1020-L1021)
- [CetakLabel.tsx:1-10](file://frontend/src/pages/public/CetakLabel.tsx#L1-L10)
- [LiveView.tsx:98-118](file://frontend/src/pages/public/LiveView.tsx#L98-L118)

## Conclusion
The public pages provide a cohesive entry point for both authenticated operators and external stakeholders. They integrate securely with backend APIs, expose controlled public endpoints, and deliver responsive, mobile-friendly experiences. Scanning, labeling, and live monitoring are implemented with robust error handling, performance safeguards, and clear user feedback. The new integrated label printing modal lets operators move directly from QR scanning to label generation without losing context, while keyboard shortcut guards keep the scanning workflow predictable.

[No sources needed since this section summarizes without analyzing specific files]