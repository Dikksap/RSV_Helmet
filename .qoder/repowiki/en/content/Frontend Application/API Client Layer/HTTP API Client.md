# HTTP API Client

<cite>
**Referenced Files in This Document**   
- [auth.ts](file://frontend/src/api/auth.ts)
- [errors.ts](file://frontend/src/api/errors.ts)
- [barang.ts](file://frontend/src/api/barang.ts)
- [productionOrders.ts](file://frontend/src/api/productionOrders.ts)
- [masterData.ts](file://frontend/src/api/masterData.ts)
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
This document explains the HTTP API client implementation used by the RSV Helmet frontend. The client is built on the browser `fetch` API and organized as a thin base layer plus domain-specific service modules. It provides:

- Base HTTP configuration through environment-driven API URLs.
- Authentication token management using local storage.
- Request headers injection for authenticated endpoints.
- Centralized error handling, network status reporting, and user-facing messages.
- Domain service modules for authentication, barang (items), production orders, and master data.
- Patterns for handling JSON responses, binary blobs, pagination, and 401 session recovery.

The goal is to make it easy for developers to understand how requests are made, how authentication works, how errors are handled, and how new API modules should be added.

## Project Structure
The HTTP client lives under `frontend/src/api`. Each file represents either shared infrastructure or a domain module:

- Shared infrastructure:
  - `auth.ts`: authentication, token/user state, permission helpers, avatar handling, and a low-level `authFetch`.
  - `errors.ts`: connection event reporting and message formatting utilities.
- Domain modules:
  - `barang.ts`: item-related queries, scanning, generation, statistics, and CRUD operations.
  - `productionOrders.ts`: production order lifecycle, scheduling, capacity, and realization APIs.
  - `masterData.ts`: styles, colors, sizes, status transitions, and status definitions.

```mermaid
graph TB
subgraph "Frontend API Layer"
Auth["auth.ts<br/>Authentication, tokens, permissions"]
Errors["errors.ts<br/>Connection events, error messages"]
Barang["barang.ts<br/>Item queries, scan, generate, CRUD"]
ProdOrders["productionOrders.ts<br/>Orders, schedule, capacities, realization"]
Master["masterData.ts<br/>Styles, colors, sizes, status config"]
end
Auth --> Errors
Barang --> Auth
ProdOrders --> Auth
Master --> Auth
```

**Diagram sources**
- [auth.ts:1-16](file://frontend/src/api/auth.ts#L1-L16)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)
- [productionOrders.ts:1-66](file://frontend/src/api/productionOrders.ts#L1-L66)
- [masterData.ts:1-65](file://frontend/src/api/masterData.ts#L1-L65)

**Section sources**
- [auth.ts:1-16](file://frontend/src/api/auth.ts#L1-L16)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)
- [productionOrders.ts:1-66](file://frontend/src/api/productionOrders.ts#L1-L66)
- [masterData.ts:1-65](file://frontend/src/api/masterData.ts#L1-L65)

## Core Components
The core components form a layered approach:

1. **Base HTTP behavior**
   - `auth.ts` defines `apiUrl` from `VITE_API_URL`, with a development fallback.
   - `authFetch` wraps `fetch`, reports connection status, and converts network failures into user-friendly errors.
   - Domain modules define their own small fetch wrappers that merge `authHeaders()` into request headers.

2. **Authentication and token management**
   - Tokens and user profiles are stored in `localStorage`.
   - `setAuth`, `clearAuth`, `getToken`, `getUser`, `isAuthenticated`, and `isAdmin` manage session state.
   - `authHeaders` returns an `Authorization` header when a token exists.
   - `checkSession` validates the current token against `/auth/me` and refreshes stored user and permissions.
   - `redirectToLogin` clears session state and navigates to the login page.

3. **Error handling and user feedback**
   - `getApiErrorMessage` normalizes network errors, especially `TypeError` cases indicating backend unavailability.
   - `getHttpErrorMessage` maps HTTP status codes and server messages into user-friendly strings.
   - `reportApiConnection` dispatches a global `rsv:api-connection` event so UI components can show connection notices.

4. **Domain service patterns**
   - Each domain module imports `authHeaders` and uses a local helper to call `fetch` with authenticated headers.
   - Modules parse responses, throw typed errors, and return strongly typed domain objects.
   - Some modules handle binary responses (`Blob`) for exports and avatars.

**Section sources**
- [auth.ts:4-16](file://frontend/src/api/auth.ts#L4-L16)
- [auth.ts:267-317](file://frontend/src/api/auth.ts#L267-L317)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)
- [productionOrders.ts:53-89](file://frontend/src/api/productionOrders.ts#L53-L89)
- [masterData.ts:38-65](file://frontend/src/api/masterData.ts#L38-L65)

## Architecture Overview
The HTTP client architecture follows a simple but effective pattern:

- Environment-based base URL.
- Centralized authentication state.
- Per-module request helpers.
- Consistent error mapping.
- Optional binary response handling.

```mermaid
sequenceDiagram
participant UI as "UI Component"
participant Module as "Domain Module"
participant Fetch as "Browser fetch"
participant Server as "RSV Backend"
UI->>Module : Call domain function
Module->>Module : Build URL + params
Module->>Fetch : fetch(apiUrl + path, { headers : authHeaders() })
Fetch->>Server : HTTP request
Server-->>Fetch : Response
alt Success
Fetch-->>Module : Response
Module->>Module : Parse JSON/Blob
Module-->>UI : Typed result
else Network failure
Fetch-->>Module : Error
Module->>Module : Map to user error
Module-->>UI : Throw error
else HTTP error
Fetch-->>Module : Non-ok response
Module->>Module : Read body + map status
Module-->>UI : Throw mapped error
end
```

**Diagram sources**
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)
- [auth.ts:306-317](file://frontend/src/api/auth.ts#L306-L317)
- [barang.ts:5-7](file://frontend/src/api/barang.ts#L5-L7)
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)
- [masterData.ts:38-65](file://frontend/src/api/masterData.ts#L38-L65)

## Detailed Component Analysis

### Authentication and Token Management
The authentication module is the central authority for session state. It handles:

- Email/password login.
- Google login via Firebase ID token exchange.
- Logout.
- Profile update.
- Avatar retrieval, upload, and deletion.
- Session validation.
- Permission caching.
- Local storage helpers.
- Login redirection.

Key responsibilities:

| Area | Responsibility |
| --- | --- |
| Base request wrapper | `authFetch` calls the API, reports connection status, and throws normalized errors. |
| Login flows | `login` and `loginWithGoogle` return `{ token, user }`. |
| Session persistence | `setAuth` stores token and user; `clearAuth` removes them. |
| Header injection | `authHeaders` adds `Authorization: Bearer <token>` when available. |
| Session check | `checkSession` validates the token and updates stored user and permissions. |
| Permissions | `getUserPermissions` and `hasPermission` expose cached permissions. |
| Redirects | `redirectToLogin` clears state and navigates to `/login?session=expired`. |
| Role routing | `homeForRole` maps roles to default home routes. |

```mermaid
flowchart TD
Start(["Call auth function"]) --> HasToken{"Has token?"}
HasToken --> |No| PublicRequest["Call public endpoint"]
HasToken --> |Yes| AddHeader["Add Authorization header"]
AddHeader --> SendRequest["Send request"]
PublicRequest --> SendRequest
SendRequest --> Ok{"Response ok?"}
Ok --> |No| Handle401{"Status 401?"}
Handle401 --> |Yes| Redirect["Clear auth and redirect to login"]
Handle401 --> |No| MapError["Map HTTP error"]
Ok --> |Yes| ParseBody["Parse JSON or Blob"]
ParseBody --> Return(["Return typed result"])
MapError --> Throw(["Throw user-friendly error"])
Redirect --> Throw
```

**Diagram sources**
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)
- [auth.ts:38-55](file://frontend/src/api/auth.ts#L38-L55)
- [auth.ts:62-91](file://frontend/src/api/auth.ts#L62-L91)
- [auth.ts:93-105](file://frontend/src/api/auth.ts#L93-L105)
- [auth.ts:118-137](file://frontend/src/api/auth.ts#L118-L137)
- [auth.ts:139-153](file://frontend/src/api/auth.ts#L139-L153)
- [auth.ts:235-250](file://frontend/src/api/auth.ts#L235-L250)
- [auth.ts:270-317](file://frontend/src/api/auth.ts#L270-L317)

**Section sources**
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)
- [auth.ts:38-55](file://frontend/src/api/auth.ts#L38-L55)
- [auth.ts:62-91](file://frontend/src/api/auth.ts#L62-L91)
- [auth.ts:93-105](file://frontend/src/api/auth.ts#L93-L105)
- [auth.ts:118-137](file://frontend/src/api/auth.ts#L118-L137)
- [auth.ts:139-153](file://frontend/src/api/auth.ts#L139-L153)
- [auth.ts:155-233](file://frontend/src/api/auth.ts#L155-L233)
- [auth.ts:235-317](file://frontend/src/api/auth.ts#L235-L317)

### Error Handling System
The error system separates three concerns:

1. **Network errors**: When `fetch` cannot reach the server, `getApiErrorMessage` returns a consistent backend-unavailable message.
2. **HTTP errors**: `getHttpErrorMessage` prioritizes server-provided messages, then maps common statuses like 500 and 404.
3. **Connection state**: `reportApiConnection` emits `rsv:api-connection` so UI components can display connection notices.

```mermaid
flowchart TD
Error["Error occurs"] --> Type{"Error type"}
Type --> |TypeError| Network["Backend unavailable"]
Type --> |Error with message| UseMessage["Use provided message"]
Type --> |Other| Fallback["Use fallback message"]
Network --> Report["Dispatch rsv:api-connection"]
UseMessage --> Report
Fallback --> Report
Report --> UserFeedback["UI shows connection notice"]
```

**Diagram sources**
- [errors.ts:1-21](file://frontend/src/api/errors.ts#L1-L21)
- [errors.ts:23-38](file://frontend/src/api/errors.ts#L23-L38)
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)

**Section sources**
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [auth.ts:6-16](file://frontend/src/api/auth.ts#L6-L16)

### Barang Service Module
The barang module implements item-related functionality:

- Listing items with pagination and filters.
- Searching items.
- Exporting data as JSON or CSV.
- Batch date-range queries.
- Finish-good monthly statistics.
- Item statistics and variant recap.
- Status summary and general summary.
- Full list fetching with deduplication.
- Today’s lightweight KPI stats.
- Barcode generation info and batch generation.
- Single-item scan and bulk scan.
- CRUD operations for items.
- Bulk status updates.
- Item history.

Request patterns:

- Uses a local `apiFetch` that merges `authHeaders()`.
- Builds query parameters with `URLSearchParams`.
- Parses JSON responses into typed interfaces.
- Throws descriptive errors for non-ok responses.
- Handles binary responses for export downloads.

```mermaid
classDiagram
class BarangService {
+getBarangPage(params)
+searchBarang(q, limit, pernahRetur)
+exportBarang(params)
+getBatchRentangTanggal(params)
+getFinishgoodPerBulan(params)
+getBarangStats(params)
+getBarangRekapVariant(params)
+getStatusSummary()
+getBarangSummary()
+getBarang()
+getBarangTodayStats(date)
+getGenerateInfo(variantId)
+generateBarang(variantId, jumlah)
+getScanBarang(kodeBarang)
+bulkScanBarang(kodeBarang, status, keterangan)
+createBarang(payload)
+getBarangById(id)
+updateBarang(id, payload)
+deleteBarang(id)
+bulkStatusBarang(items)
+getRiwayatBarang(id)
}
```

**Diagram sources**
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [barang.ts:117-132](file://frontend/src/api/barang.ts#L117-L132)
- [barang.ts:153-183](file://frontend/src/api/barang.ts#L153-L183)
- [barang.ts:209-232](file://frontend/src/api/barang.ts#L209-L232)
- [barang.ts:255-276](file://frontend/src/api/barang.ts#L255-L276)
- [barang.ts:278-296](file://frontend/src/api/barang.ts#L278-L296)
- [barang.ts:317-336](file://frontend/src/api/barang.ts#L317-L336)
- [barang.ts:354-370](file://frontend/src/api/barang.ts#L354-L370)
- [barang.ts:372-396](file://frontend/src/api/barang.ts#L372-L396)
- [barang.ts:415-447](file://frontend/src/api/barang.ts#L415-L447)
- [barang.ts:484-508](file://frontend/src/api/barang.ts#L484-L508)
- [barang.ts:510-549](file://frontend/src/api/barang.ts#L510-L549)
- [barang.ts:581-611](file://frontend/src/api/barang.ts#L581-L611)
- [barang.ts:619-649](file://frontend/src/api/barang.ts#L619-L649)

**Section sources**
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)
- [barang.ts:88-115](file://frontend/src/api/barang.ts#L88-L115)
- [barang.ts:153-183](file://frontend/src/api/barang.ts#L153-L183)
- [barang.ts:372-396](file://frontend/src/api/barang.ts#L372-L396)
- [barang.ts:415-447](file://frontend/src/api/barang.ts#L415-L447)
- [barang.ts:484-549](file://frontend/src/api/barang.ts#L484-L549)
- [barang.ts:581-649](file://frontend/src/api/barang.ts#L581-L649)

### Production Orders Service Module
The production orders module manages production planning and execution:

- List production orders.
- Create, update, and delete orders.
- Manage order items.
- Get order summaries.
- Fetch production capacities.
- Fetch and edit schedules.
- Save schedule targets and allocations.
- Fetch and save production realization.
- Replace production capacities.

Request patterns:

- Uses a generic `request<T>` helper for GET-like calls.
- Uses a generic `mutate<T>` helper for POST/PUT/DELETE calls.
- Adds `Content-Type: application/json` and `authHeaders()` to mutation requests.
- Parses JSON bodies and throws errors with server messages when available.

```mermaid
sequenceDiagram
participant UI as "Production UI"
participant Prod as "productionOrders.ts"
participant Fetch as "Browser fetch"
participant Server as "Backend"
UI->>Prod : getProductionOrders()
Prod->>Fetch : GET /production-orders
Fetch->>Server : Request with Authorization
Server-->>Fetch : JSON list
Fetch-->>Prod : Response
Prod-->>UI : ProductionOrderListItem[]
UI->>Prod : createOrder(body)
Prod->>Fetch : POST /production-orders
Fetch->>Server : Request with Authorization + JSON body
Server-->>Fetch : JSON detail
Fetch-->>Prod : Response
Prod-->>UI : ProductionOrderDetail
```

**Diagram sources**
- [productionOrders.ts:53-66](file://frontend/src/api/productionOrders.ts#L53-L66)
- [productionOrders.ts:68-70](file://frontend/src/api/productionOrders.ts#L68-L70)
- [productionOrders.ts:72-89](file://frontend/src/api/productionOrders.ts#L72-L89)
- [productionOrders.ts:91-106](file://frontend/src/api/productionOrders.ts#L91-L106)
- [productionOrders.ts:108-131](file://frontend/src/api/productionOrders.ts#L108-L131)
- [productionOrders.ts:147-151](file://frontend/src/api/productionOrders.ts#L147-L151)
- [productionOrders.ts:198-224](file://frontend/src/api/productionOrders.ts#L198-L224)
- [productionOrders.ts:257-273](file://frontend/src/api/productionOrders.ts#L257-L273)
- [productionOrders.ts:275-295](file://frontend/src/api/productionOrders.ts#L275-L295)

**Section sources**
- [productionOrders.ts:1-66](file://frontend/src/api/productionOrders.ts#L1-L66)
- [productionOrders.ts:68-131](file://frontend/src/api/productionOrders.ts#L68-L131)
- [productionOrders.ts:147-224](file://frontend/src/api/productionOrders.ts#L147-L224)
- [productionOrders.ts:257-295](file://frontend/src/api/productionOrders.ts#L257-L295)

### Master Data Service Module
The master data module manages reference data:

- Styles: list, get, create, update, delete.
- Colors: list, get, create, update, delete.
- Sizes: list, get, create, update, delete.
- Status transitions: list, set, delete.
- Status definitions: list, get, create, update, delete.

Request patterns:

- Uses a local `request<T>` helper.
- Always sets `Content-Type: application/json`.
- Merges `authHeaders()` into every request.
- On 401, redirects to login before throwing.
- Handles empty responses by returning `undefined`.

```mermaid
flowchart TD
Call["Call masterData function"] --> Build["Build URL + options"]
Build --> Headers["Merge Content-Type + authHeaders"]
Headers --> Fetch["fetch(apiUrl + path)"]
Fetch --> Ok{"Response ok?"}
Ok --> |No| Check401{"Status 401?"}
Check401 --> |Yes| Redirect["redirectToLogin()"]
Check401 --> |No| MapError["Extract message or fallback"]
Ok --> |Yes| Parse["Read text and parse JSON"]
Parse --> Return(["Return typed value"])
Redirect --> Throw(["Throw session expired error"])
MapError --> Throw
```

**Diagram sources**
- [masterData.ts:38-65](file://frontend/src/api/masterData.ts#L38-L65)
- [masterData.ts:67-122](file://frontend/src/api/masterData.ts#L67-L122)

**Section sources**
- [masterData.ts:1-65](file://frontend/src/api/masterData.ts#L1-L65)
- [masterData.ts:67-122](file://frontend/src/api/masterData.ts#L67-L122)

## Dependency Analysis
The dependency relationships between API modules are straightforward:

- `auth.ts` depends only on `errors.ts` and Firebase integration helpers.
- Domain modules depend on `auth.ts` for headers and session helpers.
- `errors.ts` is independent and reusable across modules.

```mermaid
graph LR
Errors["errors.ts"] --> Auth["auth.ts"]
Auth --> Barang["barang.ts"]
Auth --> ProdOrders["productionOrders.ts"]
Auth --> Master["masterData.ts"]
```

**Diagram sources**
- [auth.ts:1-1](file://frontend/src/api/auth.ts#L1-L1)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [barang.ts:1-1](file://frontend/src/api/barang.ts#L1-L1)
- [productionOrders.ts:1-1](file://frontend/src/api/productionOrders.ts#L1-L1)
- [masterData.ts:1-1](file://frontend/src/api/masterData.ts#L1-L1)

**Section sources**
- [auth.ts:1-16](file://frontend/src/api/auth.ts#L1-L16)
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [barang.ts:1-7](file://frontend/src/api/barang.ts#L1-L7)
- [productionOrders.ts:1-66](file://frontend/src/api/productionOrders.ts#L1-L66)
- [masterData.ts:1-65](file://frontend/src/api/masterData.ts#L1-L65)

## Performance Considerations
- **Pagination vs full list**: `getBarang` fetches all pages and deduplicates items. For read-heavy lists, consider caching results at the UI or service layer.
- **Lightweight KPI queries**: `getBarangTodayStats` uses a single-day filter instead of downloading the full history, reducing bandwidth and processing time.
- **Binary responses**: Export and avatar endpoints return `Blob`. Avoid unnecessary re-fetching by caching blob URLs or data URLs where appropriate.
- **Concurrent requests**: Several functions use `Promise.all` for parallel page fetching. Ensure downstream consumers handle partial failures gracefully.
- **Environment configuration**: Using `VITE_API_URL` avoids hardcoding URLs and supports different environments without code changes.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Common Issues

| Symptom | Likely Cause | Recommended Action |
| --- | --- | --- |
| Network error message about backend availability | `TypeError` from `fetch`, usually due to CORS, wrong base URL, or offline state | Verify `VITE_API_URL`, backend running, and network connectivity. |
| Repeated 401 redirects | Expired or invalid JWT | Call `checkSession`; if still failing, clear auth and redirect to login. |
| Export download fails | Non-ok response or missing permissions | Inspect response body; ensure authenticated admin session for protected endpoints. |
| Avatar not updating | Cached avatar or failed upload/delete | Clear avatar cache key and retry; verify server response. |
| Generic “Request failed” message | Missing server-side `message` field | Improve backend error response format or add more specific client-side mapping. |

### Network Error Recovery
- The base `authFetch` reports connection status via `reportApiConnection`.
- UI components can listen to `rsv:api-connection` to show banners or disable features when the backend is unreachable.
- For transient network issues, callers may implement retry logic around domain functions. There is no built-in automatic retry in the current client.

### User Feedback Mechanisms
- Connection events: `rsv:api-connection`.
- Session expiration: `redirectToLogin` clears state and navigates to `/login?session=expired`.
- HTTP error messages: `getHttpErrorMessage` provides readable fallbacks for 500, 404, and other statuses.

**Section sources**
- [errors.ts:1-38](file://frontend/src/api/errors.ts#L1-L38)
- [auth.ts:139-153](file://frontend/src/api/auth.ts#L139-L153)
- [auth.ts:235-250](file://frontend/src/api/auth.ts#L235-L250)
- [auth.ts:311-317](file://frontend/src/api/auth.ts#L311-L317)

## Conclusion
The RSV Helmet HTTP API client is a focused, fetch-based layer that emphasizes:

- Clear separation between authentication state and domain services.
- Consistent error mapping and user-friendly messages.
- Strongly typed domain responses.
- Simple, repeatable request patterns per module.
- Explicit handling of binary responses and session recovery.

When adding new API modules, follow the existing patterns:

1. Import `authHeaders` from `auth.ts`.
2. Define typed request/response interfaces.
3. Build URLs and query parameters explicitly.
4. Parse responses safely.
5. Throw descriptive errors for non-ok responses.
6. Use `reportApiConnection` indirectly through `authFetch` when appropriate.
7. Handle 401 by relying on centralized redirect logic where possible.

[No sources needed since this section summarizes without analyzing specific files]