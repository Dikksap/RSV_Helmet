# Multi-Platform Support

<cite>
**Referenced Files in This Document**
- [vite.config.ts](file://frontend/vite.config.ts)
- [capacitor.config.ts](file://frontend/capacitor.config.ts)
- [main.cjs](file://frontend/electron/main.cjs)
- [preload.cjs](file://frontend/electron/preload.cjs)
- [print.cjs](file://frontend/electron/print.cjs)
- [events.cjs](file://frontend/electron/events.cjs)
- [package.json](file://frontend/package.json)
- [print.ts](file://frontend/src/lib/print.ts)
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
This document explains how the same React codebase supports three targets:
- Web browser via Vite
- Desktop application via Electron
- Mobile app via Capacitor

It covers platform-specific configuration, build pipelines, asset handling, conditional imports and environment detection, native integrations (printing in Electron), testing strategies across platforms, deployment processes, and guidelines for writing platform-specific features while keeping shared logic consistent.

## Project Structure
The frontend is a single React application built with Vite. Platform entry points and configurations are located under:
- Frontend root: Vite configuration and Capacitor configuration
- electron/: Electron main process, preload script, print handlers, and IPC events
- src/lib/print.ts: Shared printing utilities used by UI components

```mermaid
graph TB
subgraph "Frontend"
Vite["Vite Config<br/>vite.config.ts"]
Cap["Capacitor Config<br/>capacitor.config.ts"]
Pkg["Package Scripts & Build<br/>package.json"]
Src["React Source<br/>src/..."]
end
subgraph "Electron"
Main["Main Process<br/>electron/main.cjs"]
Preload["Preload Bridge<br/>electron/preload.cjs"]
PrintH["Print Handlers<br/>electron/print.cjs"]
Events["IPC Events<br/>electron/events.cjs"]
end
Vite --> Src
Cap --> Src
Pkg --> Vite
Pkg --> Main
Main --> Preload
Main --> PrintH
Main --> Events
Src --> Preload
```

**Diagram sources**
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [package.json:1-122](file://frontend/package.json#L1-L122)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [events.cjs:1-7](file://frontend/electron/events.cjs#L1-L7)

**Section sources**
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [package.json:1-122](file://frontend/package.json#L1-L122)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [events.cjs:1-7](file://frontend/electron/events.cjs#L1-L7)

## Core Components
- Vite configuration controls base path per target, SSL for mobile dev, chunking strategy, output directory, and development server settings.
- Capacitor configuration defines app identity, webDir pointing to Vite’s output, and optional live-reload server URL controlled by an environment variable.
- Electron main process manages window lifecycle, auto-updater integration, IPC channels, and delegates printing to a dedicated module.
- Preload script exposes a minimal, typed bridge to the renderer for platform capabilities like printers, fullscreen, and updates.
- Print handlers implement silent printing using a hidden BrowserWindow and data URLs.
- Shared printing utilities provide label sizing, HTML generation, and safe checks for Electron availability.

**Section sources**
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)

## Architecture Overview
The runtime architecture separates shared UI from platform-specific capabilities:
- Web: Vite serves the app directly; no extra runtime.
- Desktop: Electron main process loads the Vite-built assets and provides IPC bridges for native features.
- Mobile: Capacitor wraps the Vite-built assets inside a WebView and can optionally connect to a dev server.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant Vite as "Vite Build"
participant Target as "Target Runtime"
participant Renderer as "Renderer App"
participant Bridge as "Preload Bridge"
participant Native as "Native Layer"
Dev->>Vite : Build (web / electron / mobile)
Vite-->>Target : dist/app/index.html + assets
alt Desktop (Electron)
Target->>Renderer : Load built index.html
Renderer->>Bridge : Call platform API (e.g., printers)
Bridge->>Native : IPC invoke (e.g., get-printers)
Native-->>Bridge : Result
Bridge-->>Renderer : Response
else Mobile (Capacitor)
Target->>Renderer : Load built index.html in WebView
Renderer->>Renderer : Use Web APIs or Capacitor plugins
else Web
Target->>Renderer : Serve over HTTP(S)
Renderer->>Renderer : Use Web APIs
end
```

**Diagram sources**
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)

## Detailed Component Analysis

### Vite Configuration and Build Pipeline
Key behaviors:
- Base path differs between Electron and other modes to support relative paths in desktop builds.
- In mobile mode, basic SSL is enabled for secure local development.
- Output is consistently written to dist/app, consumed by both Electron and Capacitor.
- Chunking isolates heavy libraries (e.g., xlsx) into vendor chunks for better caching.
- Development server runs on a fixed port with strict host validation.

```mermaid
flowchart TD
Start(["Build Entry"]) --> Mode{"Mode?"}
Mode --> |electron| SetBase["Set base='./'"]
Mode --> |other| SetRoot["Set base='/'"]
SetBase --> Plugins["Plugins: React, Babel, Tailwind"]
SetRoot --> Plugins
Plugins --> SSL{"Mode == 'mobile'?"}
SSL --> |Yes| EnableSSL["Enable basic SSL"]
SSL --> |No| SkipSSL["Skip SSL"]
EnableSSL --> Build["Build to dist/app"]
SkipSSL --> Build
Build --> Chunks["Manual chunks: vendor, xlsx"]
Chunks --> End(["Artifacts Ready"])
```

**Diagram sources**
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)

**Section sources**
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)

### Capacitor Configuration and Mobile Pipeline
Key behaviors:
- App ID and name define the Android package identity.
- webDir points to the Vite output directory.
- Live reload is disabled by default to avoid shipping a dev server URL into production APKs.
- When CAP_LIVE=1, the config enables a cleartext server URL for development.

```mermaid
flowchart TD
CStart(["Capacitor Config"]) --> CheckEnv{"CAP_LIVE == '1'?"}
CheckEnv --> |Yes| AddServer["Add server.url + cleartext"]
CheckEnv --> |No| Standalone["Use static webDir only"]
AddServer --> CSync["cap sync android"]
Standalone --> CSync
CSync --> CBuild["Gradle assembleDebug"]
CBuild --> CEnd(["Android Artifact"])
```

**Diagram sources**
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [package.json:24-29](file://frontend/package.json#L24-L29)

**Section sources**
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [package.json:24-29](file://frontend/package.json#L24-L29)

### Electron Main Process and IPC Bridge
Responsibilities:
- Window creation with security best practices (context isolation, sandboxed preload).
- Loading either the packaged index.html or the dev server URL depending on packaging state.
- Auto-update integration with event forwarding to the renderer.
- IPC handlers for fullscreen toggle and update checks/installation.
- Delegation of printing to a dedicated module.

```mermaid
sequenceDiagram
participant App as "Electron App"
participant Win as "BrowserWindow"
participant Upd as "AutoUpdater"
participant IPC as "ipcMain"
participant Print as "print.cjs"
participant Rend as "Renderer"
App->>Win : createWindow()
App->>Print : registerPrintHandlers(getMainWindow)
App->>Upd : configure logger + events
Upd-->>App : update-available/download-progress/downloaded/error
App->>Win : send update events to renderer
Rend->>IPC : invoke("toggle-fullscreen")
IPC->>Win : setFullScreen(next)
Rend->>IPC : invoke("check-for-update")
IPC->>Upd : checkForUpdates()
Upd-->>IPC : result
IPC-->>Rend : {success, updateInfo}
```

**Diagram sources**
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)

**Section sources**
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)

### Preload Bridge and Renderer Integration
The preload script exposes a small, explicit API surface to the renderer:
- Environment flag isElectron
- Generic IPC helpers: invoke, on, send
- Printer accessors: getPrinters, printSilent
- Fullscreen control: toggleFullscreen
- Update lifecycle hooks: checkForUpdate, installUpdate, onUpdateAvailable, onUpdateDownloadProgress, onUpdateDownloaded, onUpdateError

```mermaid
classDiagram
class PreloadBridge {
+isElectron : boolean
+invoke(channel, ...args)
+on(channel, callback)
+send(channel, ...args)
+getPrinters()
+printSilent(payload)
+toggleFullscreen()
+checkForUpdate()
+installUpdate()
+onUpdateAvailable(callback)
+onUpdateDownloadProgress(callback)
+onUpdateDownloaded(callback)
+onUpdateError(callback)
}
class Renderer {
+uses(window.electron)
}
Renderer --> PreloadBridge : "calls"
```

**Diagram sources**
- [preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)

**Section sources**
- [preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)

### Printing Implementation (Electron)
Printing uses a two-layer approach:
- Shared utilities generate printable HTML and resolve label sizes.
- Electron handlers perform silent printing via a hidden window and data URLs.

```mermaid
sequenceDiagram
participant UI as "UI Component"
participant Lib as "print.ts"
participant Bridge as "window.electron"
participant Main as "main.cjs"
participant PrintMod as "print.cjs"
participant OS as "OS Printer"
UI->>Lib : printHangtagSilently(request)
Lib->>Lib : buildHangtagPrintHtml(request)
Lib->>Bridge : printSilent({html, pageSize, printerName})
Bridge->>Main : ipc invoke "print-silent"
Main->>PrintMod : handle "print-silent"
PrintMod->>OS : webContents.print(silent)
OS-->>PrintMod : success/failure
PrintMod-->>Main : result
Main-->>Bridge : response
Bridge-->>Lib : SilentPrintResult
Lib-->>UI : status + message
```

**Diagram sources**
- [print.ts:144-188](file://frontend/src/lib/print.ts#L144-L188)
- [print.cjs:24-80](file://frontend/electron/print.cjs#L24-L80)
- [main.cjs:156-164](file://frontend/electron/main.cjs#L156-L164)

**Section sources**
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)
- [print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [main.cjs:156-164](file://frontend/electron/main.cjs#L156-L164)

### Conditional Imports and Environment Detection
- The shared library detects Electron presence via window.electron.isElectron before invoking native APIs.
- UI components conditionally render or enable features based on isInElectron().
- This pattern ensures that non-Electron environments do not attempt to call unavailable APIs.

```mermaid
flowchart TD
A["Component calls isInElectron()"] --> B{"window.electron?.isElectron === true?"}
B --> |Yes| UseNative["Call window.electron.* APIs"]
B --> |No| Fallback["Use Web fallback or disable feature"]
```

**Diagram sources**
- [print.ts:112-121](file://frontend/src/lib/print.ts#L112-L121)

**Section sources**
- [print.ts:112-121](file://frontend/src/lib/print.ts#L112-L121)

## Dependency Analysis
The following diagram shows how scripts and modules depend on each other across platforms.

```mermaid
graph LR
Pkg["package.json scripts"] --> ViteCfg["vite.config.ts"]
Pkg --> ElectronMain["electron/main.cjs"]
Pkg --> CapacitorCfg["capacitor.config.ts"]
ViteCfg --> Dist["dist/app/*"]
CapacitorCfg --> Dist
ElectronMain --> Preload["electron/preload.cjs"]
ElectronMain --> PrintMod["electron/print.cjs"]
ElectronMain --> Events["electron/events.cjs"]
Renderer["src/lib/print.ts"] --> Preload
```

**Diagram sources**
- [package.json:1-122](file://frontend/package.json#L1-L122)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [events.cjs:1-7](file://frontend/electron/events.cjs#L1-L7)
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)

**Section sources**
- [package.json:1-122](file://frontend/package.json#L1-L122)
- [vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [events.cjs:1-7](file://frontend/electron/events.cjs#L1-L7)
- [print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)

## Performance Considerations
- Vendor chunking isolates large dependencies (e.g., xlsx) to improve cache reuse across builds.
- Manual chunking reduces initial bundle size for typical users.
- Mobile development uses HTTPS via basic SSL to satisfy modern device constraints.
- Electron preload uses context isolation and sandboxed windows for printing to minimize attack surface and resource contention.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Blank screen on mobile outside dev network: Ensure CAP_LIVE is not set unintentionally so the production APK does not embed a dev server URL.
- Electron dev server not reachable: Confirm the dev server is running on the expected host/port and ELECTRON_START_URL is configured if overridden.
- Auto-update not working in development: Auto-update is intentionally disabled when not packaged; test only in production builds.
- Silent print fails: Validate HTML payload and page size; ensure the selected printer exists and is accessible.

**Section sources**
- [capacitor.config.ts:9-17](file://frontend/capacitor.config.ts#L9-L17)
- [main.cjs:110-123](file://frontend/electron/main.cjs#L110-L123)
- [main.cjs:169-205](file://frontend/electron/main.cjs#L169-L205)
- [print.cjs:24-80](file://frontend/electron/print.cjs#L24-L80)

## Conclusion
This multi-platform setup reuses a single React codebase across web, desktop, and mobile by:
- Centralizing build outputs through Vite
- Using Capacitor for mobile packaging and optional live reload
- Wrapping the app with Electron for desktop-native features
- Exposing a minimal, typed bridge via preload for platform capabilities
- Keeping platform-specific logic isolated while sharing core business logic

Adopting the patterns documented here will help maintain consistency, reduce duplication, and simplify cross-platform maintenance.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Build and Deployment Commands
- Web development: run the standard Vite dev server.
- Mobile development: build once, then sync and build Android artifacts; use CAP_LIVE=1 for live reload during development.
- Desktop development: concurrently start the Vite dev server and Electron.
- Desktop packaging: build with the electron mode and run the packaging toolchain for Windows, macOS, and Linux.

**Section sources**
- [package.json:9-29](file://frontend/package.json#L9-L29)

### Guidelines for Platform-Specific Features
- Prefer shared logic in src/lib and gate platform-specific behavior behind environment detection (e.g., isInElectron).
- Expose only necessary APIs through the preload bridge to keep the renderer secure and simple.
- For new native features, add handlers in the Electron main process and corresponding methods in the preload bridge.
- For mobile-only features, use Capacitor plugins and guard usage with appropriate environment checks.
- Keep asset handling centralized: Vite outputs to dist/app, which both Electron and Capacitor consume.

[No sources needed since this section provides general guidance]