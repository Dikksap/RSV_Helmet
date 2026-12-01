# System Administration

<cite>
**Referenced Files in This Document**
- [KelolaUser.tsx](file://frontend/src/pages/admin/KelolaUser.tsx)
- [user.ts](file://frontend/src/api/user.ts)
- [KelolaKaryawan.tsx](file://frontend/src/pages/admin/KelolaKaryawan.tsx)
- [karyawan.ts](file://frontend/src/api/karyawan.ts)
- [KelolaPermission.tsx](file://frontend/src/pages/admin/KelolaPermission.tsx)
- [role.ts](file://frontend/src/api/role.ts)
- [KelolaDivisi.tsx](file://frontend/src/pages/admin/KelolaDivisi.tsx)
- [divisi.ts](file://frontend/src/api/divisi.ts)
- [KelolaGudang.tsx](file://frontend/src/pages/admin/KelolaGudang.tsx)
- [gudang.ts](file://frontend/src/api/gudang.ts)
- [KelolaBatch.tsx](file://frontend/src/pages/admin/KelolaBatch.tsx)
- [batch.ts](file://frontend/src/api/batch.ts)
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
This document explains the system administration pages in the RSV Helmet application. It focuses on:
- User Management (KelolaUser): creating users, assigning roles and divisions, and managing account lifecycle.
- Employee Management (KelolaKaryawan): maintaining employee records, job titles, and division assignments.
- Permission Management (KelolaPermission): configuring role-based access control, permission grants, and item status visibility per role.
- Division Management (KelolaDivisi), Warehouse Management (KelolaGudang), and Batch Management (KelolaBatch): master data for organizational units, storage locations, and production batches.

The goal is to help administrators understand how these pages work, what data they manage, and how to configure roles, permissions, and master data safely.

## Project Structure
The administration features are implemented as React pages under `frontend/src/pages/admin`. Each page:
- Loads data through a typed API client under `frontend/src/api`.
- Uses shared modal and input styling components.
- Performs local search, validation, create/update/delete operations, and displays notices or errors.

```mermaid
graph TB
subgraph "Frontend Admin Pages"
KU["KelolaUser.tsx"]
KK["KelolaKaryawan.tsx"]
KP["KelolaPermission.tsx"]
KD["KelolaDivisi.tsx"]
KG["KelolaGudang.tsx"]
KB["KelolaBatch.tsx"]
end
subgraph "API Clients"
AU["user.ts"]
AK["karyawan.ts"]
AR["role.ts"]
AD["divisi.ts"]
AG["gudang.ts"]
AB["batch.ts"]
end
KU --> AU
KK --> AK
KP --> AR
KD --> AD
KG --> AG
KB --> AB
```

**Diagram sources**
- [KelolaUser.tsx:1-221](file://frontend/src/pages/admin/KelolaUser.tsx#L1-L221)
- [user.ts:1-63](file://frontend/src/api/user.ts#L1-L63)
- [KelolaKaryawan.tsx:1-171](file://frontend/src/pages/admin/KelolaKaryawan.tsx#L1-L171)
- [karyawan.ts:1-53](file://frontend/src/api/karyawan.ts#L1-L53)
- [KelolaPermission.tsx:1-253](file://frontend/src/pages/admin/KelolaPermission.tsx#L1-L253)
- [role.ts:1-67](file://frontend/src/api/role.ts#L1-L67)
- [KelolaDivisi.tsx:1-160](file://frontend/src/pages/admin/KelolaDivisi.tsx#L1-L160)
- [divisi.ts:1-52](file://frontend/src/api/divisi.ts#L1-L52)
- [KelolaGudang.tsx:1-174](file://frontend/src/pages/admin/KelolaGudang.tsx#L1-L174)
- [gudang.ts:1-47](file://frontend/src/api/gudang.ts#L1-L47)
- [KelolaBatch.tsx:1-186](file://frontend/src/pages/admin/KelolaBatch.tsx#L1-L186)
- [batch.ts:1-58](file://frontend/src/api/batch.ts#L1-L58)

**Section sources**
- [KelolaUser.tsx:1-221](file://frontend/src/pages/admin/KelolaUser.tsx#L1-L221)
- [KelolaKaryawan.tsx:1-171](file://frontend/src/pages/admin/KelolaKaryawan.tsx#L1-L171)
- [KelolaPermission.tsx:1-253](file://frontend/src/pages/admin/KelolaPermission.tsx#L1-L253)
- [KelolaDivisi.tsx:1-160](file://frontend/src/pages/admin/KelolaDivisi.tsx#L1-L160)
- [KelolaGudang.tsx:1-174](file://frontend/src/pages/admin/KelolaGudang.tsx#L1-L174)
- [KelolaBatch.tsx:1-186](file://frontend/src/pages/admin/KelolaBatch.tsx#L1-L186)

## Core Components
Each administration page follows a consistent pattern:
- Load master data on mount using parallel API calls.
- Provide a search box that filters rows locally by key fields.
- Open a modal to add or edit an entity with required-field validation.
- Call create/update endpoints and refresh the list.
- Confirm before delete and handle success/error feedback.

Key responsibilities:
- KelolaUser: user accounts, roles, optional division assignment, password handling, and deletion.
- KelolaKaryawan: employee records with name, job title, and optional division.
- KelolaPermission: role permission matrix and item status visibility configuration.
- KelolaDivisi: organizational unit names and related employee counts.
- KelolaGudang: warehouse codes, names, active/inactive state, and item counts.
- KelolaBatch: production batch numbers, capacity, status, and item counts.

**Section sources**
- [KelolaUser.tsx:17-103](file://frontend/src/pages/admin/KelolaUser.tsx#L17-L103)
- [KelolaKaryawan.tsx:15-80](file://frontend/src/pages/admin/KelolaKaryawan.tsx#L15-L80)
- [KelolaPermission.tsx:20-110](file://frontend/src/pages/admin/KelolaPermission.tsx#L20-L110)
- [KelolaDivisi.tsx:14-74](file://frontend/src/pages/admin/KelolaDivisi.tsx#L14-L74)
- [KelolaGudang.tsx:16-81](file://frontend/src/pages/admin/KelolaGudang.tsx#L16-L81)
- [KelolaBatch.tsx:19-86](file://frontend/src/pages/admin/KelolaBatch.tsx#L19-L86)

## Architecture Overview
The administration UI communicates with backend APIs via typed client modules. Authentication tokens are attached automatically; expired sessions redirect to login.

```mermaid
sequenceDiagram
participant Admin as "Admin Page"
participant Client as "API Client Module"
participant Server as "Backend API"
Admin->>Client : Load master data
Client->>Server : GET /resource
Server-->>Client : JSON payload
Client-->>Admin : Typed data
Admin->>Client : Create/Update/Delete
Client->>Server : POST/PUT/DELETE
Server-->>Client : Success/Error
Client-->>Admin : Update UI or show error
```

**Diagram sources**
- [user.ts:17-45](file://frontend/src/api/user.ts#L17-L45)
- [karyawan.ts:15-43](file://frontend/src/api/karyawan.ts#L15-L43)
- [role.ts:25-53](file://frontend/src/api/role.ts#L25-L53)
- [divisi.ts:14-42](file://frontend/src/api/divisi.ts#L14-L42)
- [gudang.ts:14-34](file://frontend/src/api/gudang.ts#L14-L34)
- [batch.ts:18-46](file://frontend/src/api/batch.ts#L18-L46)

## Detailed Component Analysis

### KelolaUser (User Management)
Purpose:
- Manage application user accounts.
- Assign roles and optional division membership.
- Handle account creation, updates, and deletion.

Key behaviors:
- Loads users and divisions concurrently.
- Filters users by name, email, role, or division name.
- Validates required fields and minimum password length.
- Supports adding new users and editing existing ones, including optional password changes.
- Deletes users after confirmation.

Data model:
- User includes id, name, email, role, optional isActive, optional divisiId, and optional nested divisi object.

```mermaid
flowchart TD
Start(["Open KelolaUser"]) --> Load["Load users and divisions"]
Load --> Filter["Local filter by name/email/role/division"]
Filter --> AddEdit{"Add or Edit?"}
AddEdit --> |Add| ValidateAdd["Validate name, email, password"]
AddEdit --> |Edit| ValidateEdit["Validate name, email, optional password"]
ValidateAdd --> SubmitAdd["Create user"]
ValidateEdit --> SubmitEdit["Update user"]
SubmitAdd --> Refresh["Refresh list"]
SubmitEdit --> Refresh
Filter --> Delete["Delete user after confirmation"]
Delete --> Refresh
```

**Diagram sources**
- [KelolaUser.tsx:28-103](file://frontend/src/pages/admin/KelolaUser.tsx#L28-L103)
- [user.ts:47-62](file://frontend/src/api/user.ts#L47-L62)

Operational examples:
- Set up a new user: open the modal, fill name, email, password, choose role, optionally assign division, then save.
- Change role or division: edit the user, update role or division, save.
- Deactivate or remove: use delete action after confirmation.

**Section sources**
- [KelolaUser.tsx:17-217](file://frontend/src/pages/admin/KelolaUser.tsx#L17-L217)
- [user.ts:5-15](file://frontend/src/api/user.ts#L5-L15)
- [user.ts:47-62](file://frontend/src/api/user.ts#L47-L62)

### KelolaKaryawan (Employee Management)
Purpose:
- Maintain employee master data: name, job title, and division assignment.

Key behaviors:
- Loads employees and divisions concurrently.
- Filters by name, job title, or division name.
- Validates required fields before saving.
- Supports create, update, and delete with confirmation.

Data model:
- Karyawan includes id, nama, jabatan, optional divisiId, optional nested divisi, and timestamps.

```mermaid
flowchart TD
Start(["Open KelolaKaryawan"]) --> Load["Load employees and divisions"]
Load --> Filter["Local filter by name/jabatan/division"]
Filter --> AddEdit{"Add or Edit?"}
AddEdit --> |Add| ValidateAdd["Validate nama and jabatan"]
AddEdit --> |Edit| ValidateEdit["Validate nama and jabatan"]
ValidateAdd --> SubmitAdd["Create employee"]
ValidateEdit --> SubmitEdit["Update employee"]
SubmitAdd --> Refresh["Refresh list"]
SubmitEdit --> Refresh
Filter --> Delete["Delete employee after confirmation"]
Delete --> Refresh
```

**Diagram sources**
- [KelolaKaryawan.tsx:27-80](file://frontend/src/pages/admin/KelolaKaryawan.tsx#L27-L80)
- [karyawan.ts:45-52](file://frontend/src/api/karyawan.ts#L45-L52)

Operational examples:
- Add an employee: enter name and job title, optionally assign division, save.
- Update job title or division: edit the record, change fields, save.
- Remove an employee: confirm deletion.

**Section sources**
- [KelolaKaryawan.tsx:15-167](file://frontend/src/pages/admin/KelolaKaryawan.tsx#L15-L167)
- [karyawan.ts:5-13](file://frontend/src/api/karyawan.ts#L5-L13)
- [karyawan.ts:45-52](file://frontend/src/api/karyawan.ts#L45-L52)

### KelolaPermission (Permission Management)
Purpose:
- Configure role-based access control.
- Grant permissions per role.
- Control visibility of item statuses per role.

Key behaviors:
- Loads roles, permissions, and active status codes.
- Groups permissions by category for a matrix view.
- Allows toggling permission checkboxes per role.
- Allows toggling status visibility checkboxes per role.
- Protects admin role from edits; admin always has full access.
- Saves permission grants and status views separately.

Data model:
- Role includes id, kode, nama, permissions array, and barangStatus array.
- RolePermission includes id, kode, nama, kelompok.
- RoleStatusView includes statusKode and canView.

```mermaid
classDiagram
class Role {
+number id
+string kode
+string nama
+RolePermission[] permissions
+RoleStatusView[] barangStatus
}
class RolePermission {
+number id
+string kode
+string nama
+string kelompok
}
class RoleStatusView {
+string statusKode
+boolean canView
}
Role "1" --> "*" RolePermission : "has"
Role "1" --> "*" RoleStatusView : "has"
```

**Diagram sources**
- [role.ts:5-23](file://frontend/src/api/role.ts#L5-L23)

Operational examples:
- Grant a permission: check the checkbox for the target role, then click Save for that column.
- Configure status visibility: toggle checkboxes for each status code per role, then Save.
- Note: admin role cannot be edited; it always has all permissions and sees all statuses.

**Section sources**
- [KelolaPermission.tsx:20-110](file://frontend/src/pages/admin/KelolaPermission.tsx#L20-L110)
- [role.ts:5-23](file://frontend/src/api/role.ts#L5-L23)
- [role.ts:55-66](file://frontend/src/api/role.ts#L55-L66)

### KelolaDivisi (Division Management)
Purpose:
- Manage organizational units used to group employees and production orders.

Key behaviors:
- Loads divisions and shows employee count per division.
- Filters by division name.
- Validates required name field.
- Warns about employee impact when deleting a division.

Data model:
- Divisi includes id, nama, timestamps, optional _count.karyawan, and optional karyawan array.

```mermaid
flowchart TD
Start(["Open KelolaDivisi"]) --> Load["Load divisions"]
Load --> Filter["Local filter by name"]
Filter --> AddEdit{"Add or Edit?"}
AddEdit --> |Add| ValidateAdd["Validate nama"]
AddEdit --> |Edit| ValidateEdit["Validate nama"]
ValidateAdd --> SubmitAdd["Create division"]
ValidateEdit --> SubmitEdit["Update division"]
SubmitAdd --> Refresh["Refresh list"]
SubmitEdit --> Refresh
Filter --> Delete["Delete division after confirmation"]
Delete --> Refresh
```

**Diagram sources**
- [KelolaDivisi.tsx:25-74](file://frontend/src/pages/admin/KelolaDivisi.tsx#L25-L74)
- [divisi.ts:44-51](file://frontend/src/api/divisi.ts#L44-L51)

Operational examples:
- Add a division: enter name, save.
- Rename a division: edit and save.
- Delete a division: confirm; if employees exist, they will lose their division assignment.

**Section sources**
- [KelolaDivisi.tsx:14-157](file://frontend/src/pages/admin/KelolaDivisi.tsx#L14-L157)
- [divisi.ts:5-12](file://frontend/src/api/divisi.ts#L5-L12)
- [divisi.ts:44-51](file://frontend/src/api/divisi.ts#L44-L51)

### KelolaGudang (Warehouse Management)
Purpose:
- Manage storage locations (warehouses) with codes, names, active/inactive states, and item counts.

Key behaviors:
- Loads warehouses and shows total items across warehouses.
- Filters by code or name.
- Validates required code and name fields.
- Shows item count and active/inactive badge.
- Warns about items becoming locationless when deleting a warehouse.

Data model:
- Gudang includes id, kode, name, isActive, optional jenisItems, optional _count.barang.

```mermaid
flowchart TD
Start(["Open KelolaGudang"]) --> Load["Load warehouses"]
Load --> Filter["Local filter by code/name"]
Filter --> AddEdit{"Add or Edit?"}
AddEdit --> |Add| ValidateAdd["Validate kode and name"]
AddEdit --> |Edit| ValidateEdit["Validate kode and name"]
ValidateAdd --> SubmitAdd["Create warehouse"]
ValidateEdit --> SubmitEdit["Update warehouse"]
SubmitAdd --> Refresh["Refresh list"]
SubmitEdit --> Refresh
Filter --> Delete["Delete warehouse after confirmation"]
Delete --> Refresh
```

**Diagram sources**
- [KelolaGudang.tsx:25-81](file://frontend/src/pages/admin/KelolaGudang.tsx#L25-L81)
- [gudang.ts:36-46](file://frontend/src/api/gudang.ts#L36-L46)

Operational examples:
- Add a warehouse: set unique code and name, optionally set active, save.
- Toggle active/inactive: edit and change status.
- Delete a warehouse: confirm; items inside become unlocated.

**Section sources**
- [KelolaGudang.tsx:16-170](file://frontend/src/pages/admin/KelolaGudang.tsx#L16-L170)
- [gudang.ts:5-12](file://frontend/src/api/gudang.ts#L5-L12)
- [gudang.ts:36-46](file://frontend/src/api/gudang.ts#L36-L46)

### KelolaBatch (Batch Management)
Purpose:
- Manage production batches with auto-incremented batch numbers, capacity, and status.

Key behaviors:
- Loads batches and formats batch labels.
- Filters by formatted label or numeric batch number.
- Validates capacity as non-negative integer when provided.
- Prevents deletion if batch contains items.
- Allows updating capacity and status for existing batches.

Data model:
- Batch includes id, nomorBatch, totalProduksi, kapasitas, status, timestamps, optional _count.barang.
- BatchStatus is either "AKTIF" or "SELESAI".

```mermaid
flowchart TD
Start(["Open KelolaBatch"]) --> Load["Load batches"]
Load --> Filter["Local filter by batch label/number"]
Filter --> AddEdit{"Add or Edit?"}
AddEdit --> |Add| ValidateAdd["Validate kapasitas >= 0 or leave empty"]
AddEdit --> |Edit| ValidateEdit["Validate kapasitas >= 0 or leave empty"]
ValidateAdd --> SubmitAdd["Create batch"]
ValidateEdit --> SubmitEdit["Update batch"]
SubmitAdd --> Refresh["Refresh list"]
SubmitEdit --> Refresh
Filter --> CheckEmpty{"Has items?"}
CheckEmpty --> |Yes| BlockDelete["Block delete"]
CheckEmpty --> |No| Delete["Delete after confirmation"]
Delete --> Refresh
```

**Diagram sources**
- [KelolaBatch.tsx:30-86](file://frontend/src/pages/admin/KelolaBatch.tsx#L30-L86)
- [batch.ts:48-57](file://frontend/src/api/batch.ts#L48-L57)

Operational examples:
- Add a batch: optionally set capacity, save; batch number is assigned automatically.
- Update capacity or mark completed: edit and save.
- Delete a batch: only allowed if no items are associated.

**Section sources**
- [KelolaBatch.tsx:19-182](file://frontend/src/pages/admin/KelolaBatch.tsx#L19-L182)
- [batch.ts:5-16](file://frontend/src/api/batch.ts#L5-L16)
- [batch.ts:48-57](file://frontend/src/api/batch.ts#L48-L57)

## Dependency Analysis
The pages depend on their respective API clients. All clients share common authentication behavior:
- Attach bearer token from local storage.
- On 401 Unauthorized, clear session and redirect to login.
- Parse JSON responses and throw descriptive errors.

```mermaid
graph LR
KU["KelolaUser.tsx"] --> AU["user.ts"]
KK["KelolaKaryawan.tsx"] --> AK["karyawan.ts"]
KP["KelolaPermission.tsx"] --> AR["role.ts"]
KD["KelolaDivisi.tsx"] --> AD["divisi.ts"]
KG["KelolaGudang.tsx"] --> AG["gudang.ts"]
KB["KelolaBatch.tsx"] --> AB["batch.ts"]
AU --> Auth["auth helpers"]
AK --> Auth
AR --> Auth
AD --> Auth
AG --> Auth
AB --> Auth
```

**Diagram sources**
- [user.ts:1-63](file://frontend/src/api/user.ts#L1-L63)
- [karyawan.ts:1-53](file://frontend/src/api/karyawan.ts#L1-L53)
- [role.ts:1-67](file://frontend/src/api/role.ts#L1-L67)
- [divisi.ts:1-52](file://frontend/src/api/divisi.ts#L1-L52)
- [gudang.ts:1-47](file://frontend/src/api/gudang.ts#L1-L47)
- [batch.ts:1-58](file://frontend/src/api/batch.ts#L1-L58)

**Section sources**
- [user.ts:17-45](file://frontend/src/api/user.ts#L17-L45)
- [karyawan.ts:15-43](file://frontend/src/api/karyawan.ts#L15-L43)
- [role.ts:25-53](file://frontend/src/api/role.ts#L25-L53)
- [divisi.ts:14-42](file://frontend/src/api/divisi.ts#L14-L42)
- [gudang.ts:14-34](file://frontend/src/api/gudang.ts#L14-L34)
- [batch.ts:18-46](file://frontend/src/api/batch.ts#L18-L46)

## Performance Considerations
- Parallel loading: Many pages load multiple datasets concurrently (e.g., users and divisions) to reduce perceived latency.
- Local filtering: Search is performed client-side on loaded arrays, which is efficient for small-to-medium datasets.
- Minimal re-renders: State updates are scoped to lists and modals; heavy computations like grouping permissions are memoized.
- Avoid unnecessary network calls: Modals reuse current data until explicitly refreshed after mutations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Session expired: If the backend returns 401, the client clears auth and redirects to login. Ensure the token exists and is valid.
- Missing division list: When division fetch fails, the page still loads users but warns that division options may be incomplete. Retry or check backend availability.
- Validation errors: Required fields must be filled; passwords must meet minimum length; capacities must be non-negative integers.
- Deletion blocked: Deleting divisions, warehouses, or batches may be blocked if related records exist. Remove or reassign related items first.

**Section sources**
- [KelolaUser.tsx:28-53](file://frontend/src/pages/admin/KelolaUser.tsx#L28-L53)
- [KelolaUser.tsx:63-99](file://frontend/src/pages/admin/KelolaUser.tsx#L63-L99)
- [KelolaKaryawan.tsx:27-77](file://frontend/src/pages/admin/KelolaKaryawan.tsx#L27-L77)
- [KelolaPermission.tsx:33-56](file://frontend/src/pages/admin/KelolaPermission.tsx#L33-L56)
- [KelolaDivisi.tsx:25-71](file://frontend/src/pages/admin/KelolaDivisi.tsx#L25-L71)
- [KelolaGudang.tsx:25-78](file://frontend/src/pages/admin/KelolaGudang.tsx#L25-L78)
- [KelolaBatch.tsx:30-83](file://frontend/src/pages/admin/KelolaBatch.tsx#L30-L83)

## Conclusion
The RSV Helmet administration pages provide a consistent, secure, and user-friendly interface for managing users, employees, permissions, divisions, warehouses, and production batches. Administrators can:
- Create and maintain user accounts with appropriate roles and divisions.
- Keep employee records accurate and aligned with organizational structure.
- Configure fine-grained permissions and visibility rules per role.
- Maintain master data for divisions, warehouses, and batches safely, with built-in safeguards against accidental data loss.

[No sources needed since this section summarizes without analyzing specific files]