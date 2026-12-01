# Error Handling Strategy

<cite>
**Referenced Files in This Document**
- [app.ts](file://backend/src/app.ts)
- [index.ts](file://backend/api/index.ts)
- [produksiHarian.ts](file://backend/src/controller/produksiHarian/produksiHarian.ts)
- [stokItem.ts](file://backend/src/controller/stokItem/stokItem.ts)
- [produksiHarian_model.ts](file://backend/src/model/produksiHarian/produksiHarian.ts)
- [inventory_model.ts](file://backend/src/model/inventory/inventory.ts)
- [resolver.ts](file://backend/src/model/bom/resolver.ts)
- [firebase.ts](file://backend/src/lib/firebase.ts)
- [imageStorage.ts](file://backend/src/lib/imageStorage.ts)
- [AGENTS.md](file://backend/AGENTS.md)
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
10. [Appendices](#appendices)

## Introduction
This document explains the error handling strategy used by RSV Helmet’s backend API. The system uses a domain-driven approach: controllers validate input and delegate business logic to models, which throw typed domain errors. Controllers then map those errors to HTTP responses with stable error codes and user-friendly messages. There is no global Express error middleware; instead, each controller handles its own try/catch boundaries and returns consistent JSON payloads.

The error classification distinguishes:
- Validation errors: malformed or missing request data.
- Business rule violations: invalid state transitions, insufficient stock, duplicate keys, or configuration constraints.
- System errors: unexpected failures such as database connectivity issues or unhandled exceptions.

The response format standardizes on a small set of fields: `code`, `message`, and occasionally contextual fields like `tersedia` for stock-related conflicts.

## Project Structure
The backend is an Express application. Routes are mounted under `/api/*`. Controllers live under `src/controller`, business logic under `src/model`, and shared utilities under `src/lib`. The entry point initializes the server and WebSocket, while `src/app.ts` registers routers but does not define a global error handler.

```mermaid
graph TB
Client["Client"] --> Server["Express App<br/>src/app.ts"]
Server --> RouterAuth["/api/auth"]
Server --> RouterBarang["/api/barang"]
Server --> RouterInventory["/api/inventory"]
Server --> RouterProduction["/api/produksi-harian"]
Server --> RouterReports["/api/reports"]
Server --> RouterQuality["/api/quality"]
RouterProduction --> ControllerPH["ProduksiHarian Controller"]
ControllerPH --> ModelPH["ProduksiHarian Model"]
ModelPH --> ModelInventory["Inventory Model"]
ModelPH --> Prisma["Prisma Database"]
```

**Diagram sources**
- [app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [produksiHarian.ts:1-14](file://backend/src/controller/produksiHarian/produksiHarian.ts#L1-L14)
- [produksiHarian_model.ts:1-10](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L10)
- [inventory_model.ts:1-3](file://backend/src/model/inventory/inventory.ts#L1-L3)

**Section sources**
- [app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [index.ts:1-23](file://backend/api/index.ts#L1-L23)

## Core Components
- Domain error classes:
  - `ProduksiHarianError`: production daily operations (BOM, stock checks, location rules).
  - `InventoryError`: inventory movements, balances, idempotency, scope denial.
  - `BomError`: BOM resolution, effectiveness windows, cycles, ambiguity.
  - `FirebaseConfigError` / `FirebaseTokenError`: Firebase Admin configuration and token validation.
  - `InvalidImageError`: image upload validation and processing.
- Controller response helpers:
  - `respondError` in ProduksiHarian controller maps domain errors to HTTP status codes and JSON bodies.
  - Inline catch blocks in stokItem controller map specific domain errors to status codes.
- Documentation references:
  - General status code guidance in project documentation.
  - API documentation summarizing common status codes and message patterns.

**Section sources**
- [produksiHarian_model.ts:36-43](file://backend/src/model/produksiHarian/produksiHarian.ts#L36-L43)
- [inventory_model.ts:5-28](file://backend/src/model/inventory/inventory.ts#L5-L28)
- [resolver.ts:12-25](file://backend/src/model/bom/resolver.ts#L12-L25)
- [firebase.ts:10-23](file://backend/src/lib/firebase.ts#L10-L23)
- [imageStorage.ts:12-17](file://backend/src/lib/imageStorage.ts#L12-L17)
- [produksiHarian.ts:57-74](file://backend/src/controller/produksiHarian/produksiHarian.ts#L57-L74)
- [stokItem.ts:147-152](file://backend/src/controller/stokItem/stokItem.ts#L147-L152)
- [AGENTS.md:378-392](file://backend/AGENTS.md#L378-L392)
- [dokumentasi-api.md:527-540](file://backend/dokumentasi-api.md#L527-L540)

## Architecture Overview
The error flow is controller-centric:
1. Request enters Express.
2. Route invokes controller handler.
3. Controller validates inputs early and throws structured errors when needed.
4. Controller calls model functions that enforce business rules and throw domain errors.
5. Controller catches domain errors and converts them into standardized JSON responses.
6. Unknown errors fall back to generic 500 responses.

```mermaid
sequenceDiagram
participant C as "Client"
participant E as "Express App"
participant H as "Controller Handler"
participant M as "Model Function"
participant DB as "Database"
C->>E : HTTP Request
E->>H : Invoke Controller
H->>H : Validate Input
alt Invalid Input
H-->>C : 400 { message }
else Valid Input
H->>M : Business Operation
M->>DB : Query / Write
alt Business Rule Violation
M-->>H : Throw Domain Error
H-->>C : 4xx { code, message }
else Unexpected Failure
M-->>H : Throw Generic Error
H-->>C : 500 { message }
end
end
```

**Diagram sources**
- [produksiHarian.ts:57-74](file://backend/src/controller/produksiHarian/produksiHarian.ts#L57-L74)
- [produksiHarian_model.ts:472-519](file://backend/src/model/produksiHarian/produksiHarian.ts#L472-L519)
- [inventory_model.ts:503-560](file://backend/src/model/inventory/inventory.ts#L503-L560)

## Detailed Component Analysis

### Centralized Error Handling Approach Using Express Middleware
There is no global Express error middleware in this codebase. Instead:
- Controllers implement local try/catch blocks.
- Controllers use helper functions or inline logic to map domain errors to HTTP status codes.
- Global error handling is effectively absent; uncaught exceptions will be handled by Node/Express defaults.

Implications:
- Consistency depends on every controller following the same pattern.
- Logging and telemetry must be added at controller boundaries if centralized logging is desired.

**Section sources**
- [app.ts:41-86](file://backend/src/app.ts#L41-L86)
- [index.ts:1-23](file://backend/api/index.ts#L1-L23)

### Error Classification System
- Validation errors:
  - Missing or malformed fields.
  - Examples: invalid IDs, negative quantities, future dates, unsupported file types.
  - Typical status: 400.
- Business rule violations:
  - Insufficient stock, duplicate idempotency keys, inactive locations, warehouse type restrictions, BOM ambiguity or cycles.
  - Typical status: 400, 404, 409 depending on context.
- System errors:
  - Unhandled exceptions, database connection failures, unexpected runtime errors.
  - Typical status: 500.

Evidence from code:
- Production daily controller maps domain error codes to 400/404/409/500.
- Inventory model throws typed errors for movement validity, stock sufficiency, idempotency conflicts, and scope denial.
- BOM resolver throws typed errors for not found, not effective, ambiguous, cycle, and incomplete BOMs.
- Image storage throws typed errors for invalid formats and oversized images.
- Firebase layer throws typed errors for configuration and token validation.

**Section sources**
- [produksiHarian.ts:57-74](file://backend/src/controller/produksiHarian/produksiHarian.ts#L57-L74)
- [inventory_model.ts:5-28](file://backend/src/model/inventory/inventory.ts#L5-L28)
- [resolver.ts:12-25](file://backend/src/model/bom/resolver.ts#L12-L25)
- [imageStorage.ts:12-17](file://backend/src/lib/imageStorage.ts#L12-L17)
- [firebase.ts:10-23](file://backend/src/lib/firebase.ts#L10-L23)
- [AGENTS.md:378-392](file://backend/AGENTS.md#L378-L392)

### Standardized Error Response Format
Common response shapes:
- Success:
  - `{ ...data }` or `{ success: true, ...result }`.
- Validation/business errors:
  - `{ code: "...", message: "..." }`.
  - Sometimes additional fields like `tersedia` for stock availability.
- Generic system errors:
  - `{ message: "..." }`.

Examples across components:
- ProduksiHarian controller:
  - Maps `ProduksiHarianError` and `InventoryError` to status codes and returns `{ code, message }`.
  - Falls back to `{ message }` for unknown errors.
- StokItem controller:
  - Returns `{ code, message }` for `InventoryError`.
  - Adds `tersedia` for `StokKurangError`.
  - Returns generic `{ message }` for other errors.

**Section sources**
- [produksiHarian.ts:57-74](file://backend/src/controller/produksiHarian/produksiHarian.ts#L57-L74)
- [stokItem.ts:147-152](file://backend/src/controller/stokItem/stokItem.ts#L147-L152)
- [stokItem.ts:203-211](file://backend/src/controller/stokItem/stokItem.ts#L203-L211)
- [stokItem.ts:311-323](file://backend/src/controller/stokItem/stokItem.ts#L311-L323)
- [dokumentasi-api.md:527-540](file://backend/dokumentasi-api.md#L527-L540)

### Proper Error Throwing in Controllers and Models
Controllers:
- Validate inputs early and return 400 with clear messages.
- Delegate business logic to models and rely on domain errors for non-validation failures.
- Map domain errors to appropriate HTTP statuses.

Models:
- Throw typed domain errors with descriptive messages and stable codes.
- Example domains:
  - Production daily: `INPUT_TIDAK_VALID`, `ITEM_TIDAK_DITEMUKAN`, `STOK_TIDAK_CUKUP`, `GUDANG_JENIS_TIDAK_DIIZINKAN`.
  - Inventory: `INVALID_MOVEMENT`, `INSUFFICIENT_STOCK`, `IDEMPOTENCY_CONFLICT`, `SCOPE_DENIED`.
  - BOM: `BOM_NOT_FOUND`, `BOM_NOT_EFFECTIVE`, `BOM_AMBIGU`, `BOM_SIKLIKUS`, `BOM_TIDAK_LENGKAP`.
  - Firebase: `FirebaseConfigError`, `FirebaseTokenError`.
  - Image storage: `InvalidImageError`.

Guidelines:
- Prefer throwing domain errors over returning null or partial results.
- Include actionable details in messages without leaking sensitive internals.
- Use stable codes so clients can handle errors programmatically.

**Section sources**
- [produksiHarian.ts:188-239](file://backend/src/controller/produksiHarian/produksiHarian.ts#L188-L239)
- [produksiHarian_model.ts:472-519](file://backend/src/model/produksiHarian/produksiHarian.ts#L472-L519)
- [inventory_model.ts:366-496](file://backend/src/model/inventory/inventory.ts#L366-L496)
- [resolver.ts:66-93](file://backend/src/model/bom/resolver.ts#L66-L93)
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [imageStorage.ts:60-88](file://backend/src/lib/imageStorage.ts#L60-L88)

### Database Errors Caught and Transformed into User-Friendly Responses
Patterns observed:
- Controllers catch domain errors thrown by models and convert them into user-friendly JSON responses.
- Unknown errors are converted to generic 500 responses with safe messages.
- Some handlers explicitly check for specific domain error codes to choose between 400, 404, or 409.

Examples:
- ProduksiHarian controller:
  - Uses `respondError` to map known domain errors to status codes and messages.
- StokItem controller:
  - Handles `InventoryError` and `StokKurangError` specifically.
  - Falls back to generic messages for unexpected errors.

Note:
- Database-level errors (e.g., Prisma exceptions) are not centrally transformed here; they surface as generic 500 unless caught by controller try/catch.

**Section sources**
- [produksiHarian.ts:57-74](file://backend/src/controller/produksiHarian/produksiHarian.ts#L57-L74)
- [stokItem.ts:147-152](file://backend/src/controller/stokItem/stokItem.ts#L147-L152)
- [stokItem.ts:203-211](file://backend/src/controller/stokItem/stokItem.ts#L203-L211)

### Logging Strategies for Debugging and Monitoring
Observed logging:
- Minimal console logging in image storage for upload failures.
- No centralized logger integration found in the analyzed files.

Recommendations:
- Add structured logging at controller boundaries for all incoming requests and outgoing responses.
- Log domain error codes and messages for monitoring dashboards.
- Avoid logging sensitive data (tokens, credentials, PII).
- Integrate with a logging service (e.g., Winston, Pino) and correlate logs with request IDs.

**Section sources**
- [imageStorage.ts:55-56](file://backend/src/lib/imageStorage.ts#L55-L56)

### Retry Mechanisms for Transient Failures
Observed behavior:
- No built-in retry mechanisms for transient failures in the analyzed controllers or models.
- Idempotency keys are used to prevent duplicate writes (e.g., warehouse transfers), but retries are not implemented automatically.

Recommendations:
- Implement exponential backoff for external service calls and transient database errors.
- Use idempotency keys consistently to make retries safe.
- Surface retryable errors with clear codes so clients can decide whether to retry.

**Section sources**
- [inventory_model.ts:402-431](file://backend/src/model/inventory/inventory.ts#L402-L431)

### Circuit Breaker Patterns for External Service Calls
Observed behavior:
- No circuit breaker implementation found in the analyzed files.
- Firebase Admin SDK verification throws typed errors for configuration and token validation.

Recommendations:
- Wrap external service calls (Firebase, ERP integrations) with circuit breakers to fail fast when downstream services are unhealthy.
- Provide fallback responses or degraded functionality where appropriate.
- Monitor failure rates and open/close circuit states via observability tools.

**Section sources**
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)

### Guidelines for Implementing Robust Error Handling in New Features
- Define domain-specific error classes with stable codes.
- Validate inputs early in controllers; return 400 with clear messages.
- Throw domain errors from models for business rule violations.
- Map domain errors to HTTP status codes in controllers using a central helper function.
- Return standardized JSON payloads: `{ code, message }` plus contextual fields when necessary.
- Avoid exposing internal stack traces or secrets in error responses.
- Add structured logging for debugging and monitoring.
- Use idempotency keys for write operations to support safe retries.
- Consider adding a global Express error middleware later to centralize logging and error formatting.

**Section sources**
- [produksiHarian.ts:57-74](file://backend/src/controller/produksiHarian/produksiHarian.ts#L57-L74)
- [inventory_model.ts:5-28](file://backend/src/model/inventory/inventory.ts#L5-L28)
- [resolver.ts:12-25](file://backend/src/model/bom/resolver.ts#L12-L25)
- [AGENTS.md:378-392](file://backend/AGENTS.md#L378-L392)

## Dependency Analysis
Domain error dependencies:
- Controllers depend on model-defined error classes.
- Models may depend on lower-level libraries (Prisma, Firebase, Sharp, Multer) and translate their exceptions into domain errors.

```mermaid
classDiagram
class ProduksiHarianController {
+getOptionsHandler()
+listLokasiHandler()
+listStokGudangHandler()
+bomPreviewHandler()
+listProduksiHandler()
+getProduksiHandler()
+createProduksiHandler()
+createPenerimaanHandler()
-respondError(res, error)
}
class ProduksiHarianModel {
+getProduksiOptions()
+listLokasi()
+listStokGudang()
+getBomPreview()
+listProduksi()
+getProduksiById()
+createProduksi()
+createPenerimaan()
}
class InventoryModel {
+consumeItemAtLocation()
+transferItemBetweenWarehouses()
+getItemStockAtLocation()
+postInventoryMovementInTransaction()
}
class BomResolver {
+resolveEffectiveBomForVariant()
+resolveEffectiveBomForSubassembly()
+explodeVariantBom()
+explodeSubassemblyBom()
}
class FirebaseService {
+verifyFirebaseIdToken()
}
class ImageStorage {
+receiveImage()
+saveOptimizedImage()
+removeStoredImage()
}
ProduksiHarianController --> ProduksiHarianModel : "calls"
ProduksiHarianModel --> InventoryModel : "uses"
ProduksiHarianModel --> BomResolver : "uses"
FirebaseService ..> ProduksiHarianController : "auth integration"
ImageStorage ..> ProduksiHarianController : "upload integration"
```

**Diagram sources**
- [produksiHarian.ts:1-14](file://backend/src/controller/produksiHarian/produksiHarian.ts#L1-L14)
- [produksiHarian_model.ts:1-10](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L10)
- [inventory_model.ts:1-3](file://backend/src/model/inventory/inventory.ts#L1-L3)
- [resolver.ts:1-25](file://backend/src/model/bom/resolver.ts#L1-L25)
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [imageStorage.ts:33-88](file://backend/src/lib/imageStorage.ts#L33-L88)

**Section sources**
- [produksiHarian.ts:1-14](file://backend/src/controller/produksiHarian/produksiHarian.ts#L1-L14)
- [produksiHarian_model.ts:1-10](file://backend/src/model/produksiHarian/produksiHarian.ts#L1-L10)
- [inventory_model.ts:1-3](file://backend/src/model/inventory/inventory.ts#L1-L3)
- [resolver.ts:1-25](file://backend/src/model/bom/resolver.ts#L1-L25)
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [imageStorage.ts:33-88](file://backend/src/lib/imageStorage.ts#L33-L88)

## Performance Considerations
- Avoid excessive logging in hot paths; log only essential information.
- Use idempotency keys to prevent duplicate work and reduce reprocessing overhead.
- Keep error messages concise to minimize payload size.
- Batch operations where possible (e.g., bulk queries) to reduce database round trips.
- Consider adding caching for read-heavy endpoints if error-prone lookups become frequent.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Validation errors:
  - Check required fields, types, ranges, and date formats.
  - Ensure numeric fields are positive integers or valid decimals.
- Business rule violations:
  - Verify item existence, location activation, warehouse permissions, and stock levels.
  - Confirm BOM configuration and effectiveness windows.
  - Check idempotency key uniqueness for write operations.
- System errors:
  - Review server logs for unhandled exceptions.
  - Validate environment variables and service account configurations.
  - Test database connectivity and Prisma adapter setup.

Actionable steps:
- Inspect controller catch blocks and model error throws.
- Correlate error codes with documented meanings.
- Reproduce with minimal payloads and capture full request/response pairs.

**Section sources**
- [produksiHarian.ts:57-74](file://backend/src/controller/produksiHarian/produksiHarian.ts#L57-L74)
- [inventory_model.ts:366-496](file://backend/src/model/inventory/inventory.ts#L366-L496)
- [resolver.ts:66-93](file://backend/src/model/bom/resolver.ts#L66-L93)
- [firebase.ts:158-191](file://backend/src/lib/firebase.ts#L158-L191)
- [imageStorage.ts:60-88](file://backend/src/lib/imageStorage.ts#L60-L88)

## Conclusion
RSV Helmet’s backend employs a robust, domain-driven error handling strategy centered around typed domain errors and controller-local response mapping. While there is no global Express error middleware, the approach ensures consistent, user-friendly responses and clear separation of concerns between validation, business logic, and system failures. To further strengthen resilience, consider introducing centralized logging, retry mechanisms with exponential backoff, and circuit breakers for external services.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Status Code Reference
General guidance from project documentation:
- 400: Invalid input.
- 401: Authentication failed.
- 403: Permission denied.
- 404: Resource not found.
- 409: Conflict or duplicate.
- 500: Internal server error.

**Section sources**
- [AGENTS.md:378-392](file://backend/AGENTS.md#L378-L392)
- [dokumentasi-api.md:527-540](file://backend/dokumentasi-api.md#L527-L540)