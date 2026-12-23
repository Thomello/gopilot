---
name: gopilot-multilingual-and-publishing
description: >-
  Multilingual/Translations support (translations table, locale switcher in BREAD)
  and Go module packaging, asset embedding, seeders, and feature testing strategy
  for distributing GoPilot as a reusable Laravel Go package.
---

# GoPilot Multilingual Support, Packaging & Testing

This skill covers Voyager's **Multilingual / Translations** engine and how to package, embed, and test **GoPilot** so any Laravel Go app can install it cleanly with `go get` and a few lines of wiring.

---

## 1. Multilingual / Translations Engine (`i18n/`)

Activated when `cfg.Multilingual.Enabled == true` with `Default: "en"` and `Locales: []string{"en", "fr", "es", ...}`.

### Database Schema (`translations`)
Exact Voyager schema:
- `id` (PK)
- `table_name` (string, indexed)
- `column_name` (string)
- `foreign_key` (bigint — ID of the translated row)
- `locale` (string, e.g., `fr`, `es`, `de`)
- `value` (text)
- `created_at`, `updated_at`
- Unique index on `(table_name, column_name, foreign_key, locale)`.

### Runtime Behavior
- **Opt-in per BREAD / Column**: A `data_type` or `data_row` marks translatable columns (`details.translatable: true` or via `Translatable` config).
- **Default Locale**: Always stored directly on the main table row; non-default locales are stored in `translations`.
- **Read / Browse**: Batch-loads translations for the displayed records (`WHERE table_name = ? AND foreign_key IN (...)`) and attaches `_translations: { field: { en: "...", fr: "..." } }` to each Inertia record.
- **Edit / Add**:
  - Top-right **Language Selector** pill bar (`en | fr | es`) switches active locale in-place without losing unsaved edits in other locales.
  - On submit, GoPilot saves the default locale to the base table and upserts non-default locales into `translations`.
- **Delete**: Force-deleting a record cascades and deletes matching rows from `translations`.
- **Admin UI Localization**: UI chrome strings live in `lang/*.json` (using `go.laravel.com/lang`) with user-level locale preference stored in `users.settings`.

---

## 2. Reusable Go Package & Distribution Architecture

Design GoPilot so a host Laravel Go app integrates it in **3 steps**:

```go
// 1. Initialize engine with config
pilot := gopilot.New(gopilot.DefaultConfig())

// 2. Register routes under /admin
pilot.Routes(router)

// 3. Register migrations & console commands
pilot.RegisterMigrations(migrator)
pilot.RegisterCommands(console)
```

### Frontend Asset Strategy
Since Laravel Go uses **Inertia v3 + React 19 + Vite**:
1. **Exported React Package / Entry**: Publish or vendor GoPilot's `resources/js` pages (`Admin/*`), `AdminLayout.tsx`, `FormFields/*`, `MediaManager.tsx`, and `gopilot.css` so the host app's Vite bundler resolves `Admin/*` pages cleanly with zero duplicate React instances.
2. **Tailwind v4 `@source`**: Include `@source` pointing to GoPilot's React files so Tailwind compiles all utility classes automatically.
3. **Optional Standalone Embedded Assets (`go:embed`)**: Support an optional pre-built asset bundle mode via `embed.FS` served at `/admin/gopilot-assets/*` (mirroring Voyager's `/admin/voyager-assets`) for apps that don't want to compile GoPilot's frontend in their own Vite pipeline.

---

## 3. Seeders & Fresh Install Experience (`database/seeders/`)

Mirror Voyager's `VoyagerDatabaseSeeder`:
1. `RolesTableSeeder`: `admin` (Administrator), `user` (Normal User).
2. `PermissionsTableSeeder`: Global tool permissions (`browse_admin`, `browse_bread`, `browse_database`, `browse_media`, `browse_compass`) + table permissions for `menus`, `roles`, `users`, `settings`.
3. `PermissionRoleTableSeeder`: Assigns all permissions to `admin`.
4. `MenusTableSeeder` + `MenuItemsTableSeeder`: Creates `admin` menu with Dashboard, Media, Users, Roles, Tools (Menu Builder, Database, BREAD, Compass), Settings.
5. `SettingsTableSeeder`: Seeds default Site and Admin branding settings (`#E84E31` primary, `#0B0D11` sidebar).
6. `DataTypesTableSeeder` + `DataRowsTableSeeder`: Seeds default BREAD definitions for `users`, `menus`, and `roles`.
7. Optional `DummySeeder`: Seeds sample `posts`, `pages`, `categories`, and default `admin@admin.com / password` account for quick demoing.

---

## 4. Testing Strategy (`tests/`)

Every GoPilot subsystem must have Go feature tests (`go test ./...`) using an in-memory SQLite database:
- **Auth & RBAC Tests**: Unauthenticated redirect, non-admin 403, permission matrix enforcement on every route, custom policy override, user impersonation start/stop.
- **Database Manager Tests**: Create table, add/rename/drop columns, add unique index, drop table, and rejection of hidden/system tables & SQL injection identifiers.
- **BREAD Engine Tests**: Create BREAD → verify auto-menu + auto-permissions → Browse (search, sort, paginate, filter) → Create (validation + file upload + password hash) → Read → Edit → Soft-delete → Restore → Force-delete → Bulk delete → Drag-and-drop order → `belongsTo` & `belongsToMany` relationships.
- **Media Manager Tests**: List, create folder, upload valid/invalid MIME, path traversal rejection, move, rename, crop, delete.
- **Menus & Settings Tests**: Nested tree reorder, setting batch update + cache invalidation, image setting upload & value deletion.
- **Multilingual Tests**: Multi-locale save, fallback to default locale, cascade cleanup on delete.
- **Frontend Verification**: `npm run types:check` (`tsc --noEmit`) and `npm run build` must pass with zero errors.
