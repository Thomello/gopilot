---
name: gopilot-bread-engine
description: >-
  Complete BREAD (Browse, Read, Edit, Add, Delete) Builder and Runtime CRUD Engine
  for GoPilot — covering data_types, data_rows, server-side search/sort/pagination,
  bulk delete, soft-delete restore, drag-and-drop ordering, custom actions, and
  Eloquent-style relationships (belongsTo, hasOne, hasMany, belongsToMany).
---

# GoPilot BREAD Builder & Runtime Engine

BREAD (**B**rowse, **R**ead, **E**dit, **A**dd, **D**elete) is the heart of Voyager and GoPilot. Any database table can be turned into a full-featured admin CRUD interface purely through database metadata (`data_types` + `data_rows`) with zero boilerplate code.

---

## 1. Metadata Schema

### `data_types`
- `id` (PK)
- `name` (unique table name, e.g., `posts`)
- `slug` (unique URL slug, e.g., `posts`)
- `display_name_singular` (`Post`), `display_name_plural` (`Posts`)
- `icon` (icon name, e.g., `file-text`)
- `model_name` (optional Go model identifier)
- `policy_name` (optional custom policy key)
- `controller` (optional custom handler override)
- `description` (subtitle shown in `AdminLayout`)
- `generate_permissions` (bool)
- `server_side` (bool — enables server-side pagination/search/sorting vs. client-side)
- `details` (JSON):
  - `order_column`: column used for default sorting & drag-and-drop ordering
  - `order_display_column`: column displayed on the `/order` page
  - `order_direction`: `"asc"` | `"desc"`
  - `default_search_key`: default searchable column
  - `scope`: optional named query scope

### `data_rows`
- `id` (PK), `data_type_id` (FK → `data_types.id`, cascade delete)
- `field` (column name or synthetic relationship name)
- `type` (form field codename, e.g., `text`, `rich_text_box`, `image`, `relationship`, etc.)
- `display_name` (human label)
- `required` (bool)
- `browse`, `read`, `edit`, `add`, `delete` (5 visibility/permission booleans)
- `details` (JSON: validation rules, default, options, display width, relationship config, image thumbnails, etc.)
- `order` (int — controls field order in forms & tables)

---

## 2. BREAD Builder (`/admin/bread`)

Protected by `browse_bread`:
- **Index (`/admin/bread`)**: Lists all tables from `SchemaManager`; shows "Add BREAD to this table" or "Edit BREAD / Browse / Delete BREAD".
- **Create/Edit (`/admin/bread/{table}/create`, `/admin/bread/{table}/edit`)**:
  - Top `.surface` card: `DataType` settings (table name, slug, singular/plural display names, icon picker, description, server-side toggle, ordering options, default search key, generate permissions toggle).
  - Drag-and-drop sortable **Rows Editor**: Every column from the DB table appears as a row with:
    - Drag handle (updates `order`), Column name & SQL type badge
    - 5 checkboxes: `Browse`, `Read`, `Edit`, `Add`, `Delete`
    - `Input Type` selector (all 22+ registered FormFields)
    - `Display Name` input
    - `Optional Details (JSON)` editor with live JSON syntax validation
  - **Relationships Panel** + **"Create a Relationship" Modal**:
    - Supports `belongsTo`, `hasOne`, `hasMany`, `belongsToMany` (with pivot table selector).
    - Saves as a `data_rows` entry with `type = "relationship"` and structured `details`:
      ```json
      {
        "model": "Category",
        "table": "categories",
        "type": "belongsTo",
        "column": "category_id",
        "key": "id",
        "label": "name",
        "pivot_table": "post_tag",
        "pivot": "0",
        "taggable": "0"
      }
      ```
  - On Save: persists `data_types` + `data_rows`, fires `BreadAdded` / `BreadUpdated` (triggering `AddBreadMenuItem` & `AddBreadPermission`).

---

## 3. Runtime BREAD Engine (`bread/engine.go`)

Handles all `/admin/r/{slug}` operations dynamically using parameterized SQL (strictly whitelisting all column names against `data_rows` and `SchemaManager`):

1. **Browse (`GET /admin/r/{slug}`)**:
   - Checks `Can(user, "browse", dataType)`.
   - Supports `?q=` search across searchable columns (or `?key=<col>&filter=contains|equals&s=<term>`), `?order_by=<col>&sort_order=asc|desc`, `?page=1&per_page=15`, and `?showSoftDeleted=1` (if table has `deleted_at`).
   - Eager-loads relationship labels for `browse == true` relationship rows (batch `WHERE id IN (...)` query to avoid N+1).
   - Evaluates registered **Row Actions** per record.
2. **Read (`GET /admin/r/{slug}/{id}`)**:
   - Checks `Can(user, "read", dataType, record)`.
   - Renders `read == true` fields with rich formatters (image previews, formatted dates, relationship links, markdown/HTML preview).
3. **Add & Edit (`Create`/`Store`, `Edit`/`Update`)**:
   - Checks `add` / `edit` permission.
   - Runs validation rules declared in `data_row.details.validation` (e.g., `required`, `max:255`, `unique:posts,slug`).
   - Passes each field through its `ContentType` processor (`bread/contenttypes/`) to handle uploads, password hashing, checkbox booleans, JSON arrays, and `belongsToMany` pivot syncing.
   - Fires `BreadDataAdded` / `BreadDataUpdated` and flashes toast message.
4. **Delete, Bulk Delete & Restore**:
   - Single delete (`DELETE /admin/r/{slug}/{id}`) and bulk delete (`POST /admin/r/{slug}/action` with `ids[]`).
   - If table has `deleted_at`: soft-deletes first; deleting an already soft-deleted record performs force-delete and cleans up associated uploaded files (`BreadImagesDeleted`).
   - `POST /admin/r/{slug}/{id}/restore` sets `deleted_at = NULL` and fires `BreadDataRestored`.
5. **Drag-and-Drop Ordering (`GET/POST /admin/r/{slug}/order`)**:
   - Available when `data_type.details.order_column` is configured.
   - Renders sortable list of `order_display_column` and batch-updates `order_column` in a transaction.
6. **AJAX Relationship Search (`GET /admin/r/{slug}/relation?type=<field>&search=<q>&page=1`)**:
   - Returns paginated `{ results: [{ id, text }], pagination: { more } }` for searchable dropdowns & taggable `belongsToMany` pickers.

---

## 4. Pluggable Row Actions (`bread/actions.go`)

Mirror Voyager's `ActionInterface`:
```go
type Action interface {
    Name() string
    Title() string
    Icon() string
    Policy() string // e.g., "read", "edit", "delete"
    Route(dataType *models.DataType, record map[string]any) string
    ShouldActionDisplayOnDataType(dataType *models.DataType) bool
    ShouldActionDisplayOnRow(dataType *models.DataType, record map[string]any) bool
    MassAction() bool
}
```
Built-in actions: `ViewAction`, `EditAction`, `DeleteAction`, `RestoreAction`. Host apps can call `engine.AddAction(...)` or `engine.ReplaceAction(...)`.
