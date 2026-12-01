# Multi-Platform Support

<cite>
**Referenced Files in This Document**
- [frontend/package.json](file://frontend/package.json)
- [frontend/capacitor.config.ts](file://frontend/capacitor.config.ts)
- [frontend/vite.config.ts](file://frontend/vite.config.ts)
- [frontend/electron/main.cjs](file://frontend/electron/main.cjs)
- [frontend/electron/preload.cjs](file://frontend/electron/preload.cjs)
- [frontend/electron/events.cjs](file://frontend/electron/events.cjs)
- [frontend/electron/print.cjs](file://frontend/electron/print.cjs)
- [frontend/src/lib/print.ts](file://frontend/src/lib/print.ts)
- [frontend/src/electron.d.ts](file://frontend/src/electron.d.ts)
- [frontend/src/main.tsx](file://frontend/src/main.tsx)
- [frontend/android/app/build.gradle](file://frontend/android/app/build.gradle)
- [frontend/android/app/capacitor.build.gradle](file://frontend/android/app/capacitor.build.gradle)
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
This document explains how the RSV Helmet application supports multiple platforms:
- Web (browser)
- Desktop via Electron
- Mobile via Capacitor for Android (iOS is supported by the same web bundle; iOS-specific setup is not present in this repository snapshot)

It covers configuration, platform detection, native integrations (printing, auto-updates), build and run scripts, and debugging approaches per platform.

## Project Structure
The multi-platform frontend lives under `frontend/`. Key areas:
- Web build and dev server: Vite configuration and scripts
- Desktop app: Electron main process, preload bridge, IPC handlers, and printing
- Mobile app: Capacitor configuration and generated Android project files
- Shared runtime logic: TypeScript utilities that detect platform and perform cross-platform operations (e.g., printing)

```mermaid
graph TB
subgraph "Frontend"
Vite["Vite Config<br/>vite.config.ts"]
Package["Package Scripts & Build Config<br/>package.json"]
WebApp["React App Entry<br/>src/main.tsx"]
PrintLib["Print Utilities<br/>src/lib/print.ts"]
ElectronMain["Electron Main<br/>electron/main.cjs"]
Preload["Electron Preload<br/>electron/preload.cjs"]
PrintIPC["Print IPC Handlers<br/>electron/print.cjs"]
EventsIPC["Example IPC<br/>electron/events.cjs"]
CapConfig["Capacitor Config<br/>capacitor.config.ts"]
AndroidGradle["Android Gradle<br/>android/app/build.gradle"]
end
Vite --> WebApp
Package --> WebApp
WebApp --> PrintLib
WebApp --> ElectronMain
ElectronMain --> Preload
ElectronMain --> PrintIPC
ElectronMain --> EventsIPC
CapConfig --> AndroidGradle
```

**Diagram sources**
- [frontend/vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [frontend/package.json:1-122](file://frontend/package.json#L1-L122)
- [frontend/src/main.tsx:1-164](file://frontend/src/main.tsx#L1-L164)
- [frontend/src/lib/print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)
- [frontend/electron/main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [frontend/electron/preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [frontend/electron/print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [frontend/electron/events.cjs:1-7](file://frontend/electron/events.cjs#L1-L7)
- [frontend/capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [frontend/android/app/build.gradle:1-55](file://frontend/android/app/build.gradle#L1-L55)

**Section sources**
- [frontend/vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [frontend/package.json:1-122](file://frontend/package.json#L1-L122)
- [frontend/capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)

## Core Components
- Vite build pipeline with mode-based behavior for Electron and mobile development
- Electron desktop shell with secure preload, IPC channels, auto-updater, and silent printer integration
- Capacitor configuration for Android packaging and optional live-reload from a dev server
- Cross-platform print utility that detects Electron and uses native printing when available

Key responsibilities:
- Platform detection and routing between HashRouter (Electron packaged) and BrowserRouter (web/mobile)
- Secure IPC bridge exposing only necessary APIs to the renderer
- Native printer enumeration and silent printing via Electron’s BrowserWindow
- Android app metadata and Gradle settings for Capacitor-generated builds

**Section sources**
- [frontend/vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [frontend/src/main.tsx:144-164](file://frontend/src/main.tsx#L144-L164)
- [frontend/electron/preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [frontend/electron/main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [frontend/electron/print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [frontend/src/lib/print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)
- [frontend/capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [frontend/android/app/build.gradle:1-55](file://frontend/android/app/build.gradle#L1-L55)

## Architecture Overview
The application compiles once to a web bundle (`dist/app`) and runs on three targets:
- Web: served by Vite dev server or any static host
- Desktop: Electron loads the built web bundle and exposes native features via IPC
- Mobile: Capacitor wraps the same web bundle into an Android app

```mermaid
graph TB
DevServer["Vite Dev Server<br/>port 5173"]
WebBundle["Web Bundle<br/>dist/app"]
Browser["Browser"]
ElectronShell["Electron Shell<br/>main.cjs + preload.cjs"]
AndroidApp["Android App<br/>Capacitor + Gradle"]
DevServer --> WebBundle
WebBundle --> Browser
WebBundle --> ElectronShell
WebBundle --> AndroidApp
```

**Diagram sources**
- [frontend/vite.config.ts:17-44](file://frontend/vite.config.ts#L17-L44)
- [frontend/electron/main.cjs:110-123](file://frontend/electron/main.cjs#L110-L123)
- [frontend/capacitor.config.ts:3-7](file://frontend/capacitor.config.ts#L3-L7)

## Detailed Component Analysis

### Electron Desktop Application
Responsibilities:
- Create a secure BrowserWindow with context isolation and preload script
- Load either the packaged web bundle or the dev server URL
- Provide IPC channels for fullscreen toggle, printer access, and auto-update lifecycle
- Handle F11 fullscreen toggle globally and expose update events to the renderer

Security model:
- Node integration disabled in the renderer
- Context isolation enabled
- Only whitelisted APIs exposed through the preload bridge

Auto-update flow:
- Uses electron-updater with logging
- Emits events to the renderer for availability, progress, completion, and errors
- Manual check/install via IPC

Printing:
- Enumerates system printers
- Creates a hidden BrowserWindow to render HTML content and print silently
- Supports custom page sizes and selected printer names

```mermaid
sequenceDiagram
participant Renderer as "Renderer (React)"
participant Preload as "Preload Bridge"
participant Main as "Electron Main"
participant Print as "Print Handler"
Renderer->>Preload : getPrinters()
Preload->>Main : ipc invoke "get-printers"
Main->>Print : registerPrintHandlers()
Print-->>Main : list of printers
Main-->>Preload : printers array
Preload-->>Renderer : printers array
Renderer->>Preload : printSilent(payload)
Preload->>Main : ipc invoke "print-silent"
Main->>Print : create hidden window, load HTML
Print-->>Main : { success, failureReason }
Main-->>Preload : result
Preload-->>Renderer : result
```

**Diagram sources**
- [frontend/electron/preload.cjs:16-21](file://frontend/electron/preload.cjs#L16-L21)
- [frontend/electron/main.cjs:156-205](file://frontend/electron/main.cjs#L156-L205)
- [frontend/electron/print.cjs:3-81](file://frontend/electron/print.cjs#L3-L81)

**Section sources**
- [frontend/electron/main.cjs:1-250](file://frontend/electron/main.cjs#L1-L250)
- [frontend/electron/preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [frontend/electron/print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [frontend/electron/events.cjs:1-7](file://frontend/electron/events.cjs#L1-L7)

### Capacitor Mobile Setup (Android)
Configuration:
- App ID and name are defined in Capacitor config
- Web directory points to the Vite output
- Optional live-reload server URL is injected when CAP_LIVE=1

Android build:
- Generated Gradle files define namespace, SDK versions, and dependencies
- Capacitor Android plugin is included
- Google services plugin is conditionally applied if google-services.json exists

Development workflow:
- Build web assets, sync to Android, then build/debug via Gradle
- Live reload can be enabled using environment variables

```mermaid
flowchart TD
Start(["npm run android:dev"]) --> Build["Build web bundle"]
Build --> Sync["cap sync android"]
Sync --> Gradle["gradlew assembleDebug"]
Gradle --> APK["Generate debug APK"]
APK --> Run["Install/run on device/emulator"]
```

**Diagram sources**
- [frontend/package.json:24-29](file://frontend/package.json#L24-L29)
- [frontend/capacitor.config.ts:9-17](file://frontend/capacitor.config.ts#L9-L17)
- [frontend/android/app/build.gradle:1-55](file://frontend/android/app/build.gradle#L1-L55)

**Section sources**
- [frontend/capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)
- [frontend/android/app/build.gradle:1-55](file://frontend/android/app/build.gradle#L1-L55)
- [frontend/android/app/capacitor.build.gradle:1-20](file://frontend/android/app/capacitor.build.gradle#L1-L20)
- [frontend/package.json:24-29](file://frontend/package.json#L24-L29)

### Web Deployment Configuration
- Vite outputs to `dist/app`
- Base path is set to `/` for web deployments
- Development server runs on port 5173 with strict port enforcement
- For mobile development, basic SSL is enabled automatically when running in mobile mode

Deployment options:
- Serve `dist/app` with any static hosting provider
- Ensure correct base path and asset loading for production

**Section sources**
- [frontend/vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)

### Platform Detection and Routing
- In Electron packaged mode, the app uses HashRouter to work with file:// URLs
- In web/mobile modes, it uses BrowserRouter for standard routing
- The presence of the Electron bridge indicates Electron runtime

```mermaid
flowchart TD
A["App Start"] --> B{"Is Electron packaged?"}
B --> |Yes| C["Use HashRouter"]
B --> |No| D["Use BrowserRouter"]
C --> E["Render Routes"]
D --> E
```

**Diagram sources**
- [frontend/src/main.tsx:144-164](file://frontend/src/main.tsx#L144-L164)

**Section sources**
- [frontend/src/main.tsx:144-164](file://frontend/src/main.tsx#L144-L164)
- [frontend/src/electron.d.ts:1-25](file://frontend/src/electron.d.ts#L1-L25)

### Printing Across Platforms
- The print utility centralizes label size definitions and HTML generation
- It checks for Electron runtime before invoking native printing
- When Electron is present, it calls the preload bridge which routes to IPC handlers
- On non-Electron environments, silent printing is not available and will throw an error

```mermaid
flowchart TD
Start(["printHangtagSilently / printAssetSilently"]) --> Check["Check window.electron"]
Check --> |Present| BuildHTML["Build print HTML"]
Check --> |Absent| ThrowErr["Throw error: silent print only in Electron"]
BuildHTML --> CallIPC["Call window.electron.printSilent"]
CallIPC --> Result["Return success/error"]
ThrowErr --> End(["Exit"])
Result --> End
```

**Diagram sources**
- [frontend/src/lib/print.ts:112-188](file://frontend/src/lib/print.ts#L112-L188)
- [frontend/src/lib/print.ts:223-238](file://frontend/src/lib/print.ts#L223-L238)
- [frontend/electron/preload.cjs:16-21](file://frontend/electron/preload.cjs#L16-L21)
- [frontend/electron/print.cjs:24-81](file://frontend/electron/print.cjs#L24-L81)

**Section sources**
- [frontend/src/lib/print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)
- [frontend/electron/print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)

## Dependency Analysis
- Vite orchestrates build output and dev server behavior across modes
- Electron main depends on preload and IPC modules for safe renderer communication
- Print utilities depend on Electron bridge types and runtime detection
- Capacitor config ties the web bundle to the Android app package

```mermaid
graph LR
Vite["vite.config.ts"] --> Dist["dist/app"]
Dist --> Web["Web Runtime"]
Dist --> Electron["Electron Runtime"]
Dist --> Android["Android Runtime"]
Electron --> Preload["preload.cjs"]
Electron --> PrintIPC["print.cjs"]
Web --> PrintLib["lib/print.ts"]
Android --> CapCfg["capacitor.config.ts"]
```

**Diagram sources**
- [frontend/vite.config.ts:17-44](file://frontend/vite.config.ts#L17-L44)
- [frontend/electron/main.cjs:110-123](file://frontend/electron/main.cjs#L110-L123)
- [frontend/electron/preload.cjs:1-59](file://frontend/electron/preload.cjs#L1-L59)
- [frontend/electron/print.cjs:1-84](file://frontend/electron/print.cjs#L1-L84)
- [frontend/src/lib/print.ts:1-239](file://frontend/src/lib/print.ts#L1-L239)
- [frontend/capacitor.config.ts:1-20](file://frontend/capacitor.config.ts#L1-L20)

**Section sources**
- [frontend/vite.config.ts:1-45](file://frontend/vite.config.ts#L1-L45)
- [frontend/package.json:1-122](file://frontend/package.json#L1-L122)

## Performance Considerations
- Vite splits vendor chunks and isolates heavy libraries (e.g., xlsx) into separate bundles to improve caching and load times
- Electron preload minimizes surface area by exposing only required IPC methods
- Silent printing avoids user interaction and reduces UI overhead by using a hidden window
- Capacitor Android build disables minification in release by default; consider enabling ProGuard/R8 for smaller APKs

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Blank screen in Android APK due to dev server URL being baked in:
  - Use standalone builds without CAP_LIVE unless you intentionally want live reload over network
- Silent print fails:
  - Ensure running inside Electron; otherwise, the print utility throws an error
  - Verify printer availability and permissions on the OS
- Auto-update not working in development:
  - Auto-update is disabled in development; enable only in packaged builds
- Dev server port conflicts:
  - Vite enforces strict port 5173; ensure no other process occupies it

**Section sources**
- [frontend/capacitor.config.ts:9-17](file://frontend/capacitor.config.ts#L9-L17)
- [frontend/src/lib/print.ts:171-173](file://frontend/src/lib/print.ts#L171-L173)
- [frontend/electron/main.cjs:169-192](file://frontend/electron/main.cjs#L169-L192)
- [frontend/vite.config.ts:40-44](file://frontend/vite.config.ts#L40-L44)

## Conclusion
The RSV Helmet application uses a single web codebase deployed to web, desktop (Electron), and mobile (Capacitor Android). Platform differences are handled through:
- Mode-aware Vite configuration
- Secure Electron IPC bridge for native features like printing and auto-updates
- Capacitor configuration for Android packaging and optional live reload
- Runtime checks in shared utilities to adapt behavior per platform

This approach maximizes code reuse while providing platform-native capabilities where needed.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Setup Instructions

- Web development
  - Start dev server: see scripts in package.json
  - Preview production build: see scripts in package.json

- Electron desktop
  - Development: start dev server and Electron concurrently
  - Build: compile and package for Windows/macOS/Linux using provided scripts

- Android mobile
  - Sync and build: build web assets, sync to Android, and assemble debug APK
  - Install and run: install APK and launch on device/emulator

**Section sources**
- [frontend/package.json:9-29](file://frontend/package.json#L9-L29)