---
name: gopilot-architecture
description: >-
  Core package architecture, bootstrapping, configuration, routing, hooks/events,
  swappable models, and CLI commands for GoPilot — a Voyager-equivalent admin panel
  for Laravel Go (go.laravel.com). Use when setting up the GoPilot module structure,
  service provider, route registration, or CLI tooling.
---

# GoPilot Core Architecture & Bootstrapping

GoPilot is a standalone, reusable admin panel package for **Laravel Go (`go.laravel.com v0.5.0+`)** that mirrors the architecture and developer experience of **Laravel Voyager (`tcg/voyager`)**, paired with **Inertia v3 + React 19 + TypeScript + Tailwind CSS v4**.

---

## 1. Voyager → GoPilot Architectural Mapping

| Voyager (PHP / Laravel) | GoPilot (Go / `go.laravel.com`) | Responsibility |
| :--- | :--- | :--- |
| `TCG\Voyager\Voyager` (`src/Voyager.php`) | `gopilot.Engine` (`engine.go`) | Central registry for models, form fields, actions, widgets, alerts, settings cache, and version info |
| `VoyagerServiceProvider` | `gopilot.Boot(app)` / `gopilot.RegisterRoutes(r)` | Wires middleware, migrations, policies/gates, default form fields, event listeners, and Inertia shared props |
| `config/voyager.php` | `gopilot.Config` (`config.go`) | Strongly typed Go config struct with env/override defaults |
| `routes/voyager.php` | `gopilot.Routes(router, cfg)` (`routes.go`) | Mounts static admin tool routes + dynamic BREAD routes under configurable prefix (default `/admin`) |
| `src/Models/*` | `models/` (`DataType`, `DataRow`, `Menu`, `MenuItem`, `Role`, `Permission`, `Setting`, `Translation`) | Database models backed by `go.laravel.com/model` + `go.laravel.com/database` |
| `src/Http/Controllers/*` | `handlers/` (`auth.go`, `dashboard.go`, `bread.go`, `bread_builder.go`, `database.go`, `media.go`, `menus.go`, `settings.go`, `roles.go`, `users.go`, `compass.go`) | HTTP handlers returning Inertia responses or JSON |
| `src/Events/*` & `Listeners/*` | `events/` (`Bus`, typed lifecycle hooks) | Dispatches `BreadAdded`, `BreadDataAdded/Updated/Deleted`, `TableChanged`, `SettingUpdated`, `RoutingAdmin`, etc. |
| `src/Commands/*` | `console/` (`gopilot:install`, `gopilot:admin`, `gopilot:make-model`) | CLI commands registered with Laravel Go's console runner |

---

## 2. Recommended Directory Layout

```text
gopilot/
├── go.mod                        # Module (e.g. github.com/<org>/gopilot)
├── engine.go                     # Central GoPilot Engine singleton/instance
├── config.go                     # Config struct + Defaults()
├── routes.go                     # Routes(r *routing.Router, eng *Engine)
├── middleware.go                 # RequireAdmin, ShareAdminProps, AuditMiddleware
├── alerts.go                     # Alert builder (Title, Text, Button) + AlertsCollection
├── events/
│   └── events.go                 # Typed lifecycle events & listener registry
├── models/
│   ├── data_type.go              # data_types table
│   ├── data_row.go               # data_rows table
│   ├── menu.go                   # menus & menu_items tables
│   ├── rbac.go                   # roles, permissions, permission_role, user_roles
│   ├── setting.go                # settings table
│   └── translation.go            # translations table
├── database/
│   ├── migrations/               # Ordered Go migrations (0001..0010)
│   ├── seeders/                  # Default roles, permissions, admin menu, settings
│   └── schema/                   # Cross-dialect inspector & DDL updater (SQLite/Postgres/MySQL)
├── bread/
│   ├── engine.go                 # Dynamic SQL query builder for Browse/Read/Edit/Add/Delete
│   ├── relationships.go          # belongsTo, hasOne, hasMany, belongsToMany resolver
│   ├── actions.go                # ActionInterface + View, Edit, Delete, Restore actions
│   ├── formfields/               # 22+ FormField handlers + AfterFormField handlers
│   └── contenttypes/             # Input decoders/processors per field type
├── media/
│   ├── manager.go                # Filesystem operations (list, upload, move, rename, delete)
│   └── image.go                  # Resize, thumbnail generation, crop, watermark
├── widgets/
│   ├── dimmer.go                 # DimmerInterface + BaseDimmer + built-in dimmers
│   └── registry.go               # 3-per-row grouping & permission filtering
├── handlers/                     # HTTP handlers for all /admin/* endpoints
├── console/                      # Artisan-style CLI commands
└── resources/
    ├── css/gopilot.css           # Tailwind v4 theme + component classes
    └── js/
        ├── layouts/AdminLayout.tsx
        ├── components/           # Reusable UI primitives, FormFields, MediaPicker, Modals
        ├── hooks/                # useBranding, useTheme, usePermissions
        ├── types/                # TypeScript definitions for BREAD, Menu, Media, RBAC
        └── pages/Admin/          # Inertia React pages mirroring every Voyager screen
```

---

## 3. Configuration (`config.go`)

Mirror `config/voyager.php` as a clean Go struct with sensible defaults:

```go
type Config struct {
    Prefix              string   // default: "/admin"
    PrimaryColor        string   // default: "#E84E31" (Laravel Go accent)
    ShowDevTips         bool     // default: true
    CompassInProduction bool     // default: false
    HiddenTables        []string // default: migrations, data_rows, data_types, menu_items, sessions, password_reset_tokens, permission_role, personal_access_tokens, settings
    StorageDisk         string   // default: "public"
    HiddenFiles         bool     // default: false
    User                UserConfig
    Bread               BreadAutomationConfig
    Media               MediaConfig
    Multilingual        MultilingualConfig
    Dashboard           DashboardConfig
}
```

Key automation flags (matching Voyager's `bread` config):
- `AddMenuItem`: `true` — automatically inserts a link in the `admin` menu when a BREAD is created.
- `DefaultMenu`: `"admin"`
- `AddPermission`: `true` — automatically generates `browse/read/edit/add/delete_<table>` permissions and assigns them to `DefaultRole` (`"admin"`).

---

## 4. Routing Architecture (`routes.go`)

Register all routes under `cfg.Prefix` (default `/admin`):
1. **Public Admin Routes**:
   - `GET /admin/login` → `handlers.ShowLogin`
   - `POST /admin/login` → `handlers.AttemptLogin`
2. **Authenticated Admin Group** (`middleware: RequireAdmin`, `ShareAdminProps`):
   - `GET /admin` → `handlers.Dashboard`
   - `POST /admin/logout` → `handlers.Logout`
   - `GET /admin/profile` → `handlers.Profile`
   - `POST /admin/upload` → `handlers.RichTextUpload`
   - **Dynamic BREAD Routes**:
     - `GET /admin/r/{slug}` → `Browse`
     - `GET /admin/r/{slug}/create` → `Create`
     - `POST /admin/r/{slug}` → `Store`
     - `GET /admin/r/{slug}/order` → `OrderView`
     - `POST /admin/r/{slug}/order` → `UpdateOrder`
     - `POST /admin/r/{slug}/action` → `BulkAction`
     - `GET /admin/r/{slug}/relation` → `RelationOptions` (JSON for AJAX selects)
     - `POST /admin/r/{slug}/remove` → `RemoveMedia`
     - `GET /admin/r/{slug}/{id}` → `Read`
     - `GET /admin/r/{slug}/{id}/edit` → `Edit`
     - `PATCH /admin/r/{slug}/{id}` → `Update`
     - `DELETE /admin/r/{slug}/{id}` → `Destroy`
     - `POST /admin/r/{slug}/{id}/restore` → `Restore` (soft deletes)
   - **Admin Tool Routes**:
     - `/admin/bread/*` (BREAD Builder + Relationships)
     - `/admin/database/*` (Schema Manager)
     - `/admin/menus/*` (Menu Builder)
     - `/admin/media/*` (Media Manager)
     - `/admin/settings/*` (Settings & Branding)
     - `/admin/roles/*`, `/admin/permissions/*`, `/admin/users/*` (RBAC & Users)
     - `/admin/compass/*` (Logs, Commands, Diagnostics, Audit)

> **Design Note**: Using `/admin/r/{slug}` (instead of bare `/admin/{slug}`) prevents collisions with static tool routes (`/admin/media`, `/admin/menus`, `/admin/settings`, `/admin/bread`, `/admin/database`, `/admin/compass`) and avoids needing to re-register routes at runtime when a user adds a new BREAD table!

---

## 5. Lifecycle Events & Extensibility

Provide an in-process event bus matching Voyager's events so host apps can hook into every admin action without modifying GoPilot source:
- `BreadAdded`, `BreadUpdated`, `BreadDeleted`
- `BreadDataAdded`, `BreadDataUpdated`, `BreadDataDeleted`, `BreadDataRestored`
- `TableAdded`, `TableUpdated`, `TableDeleted`
- `MediaFileAdded`, `FileDeleted`
- `SettingUpdated`
- `AlertsCollecting` (e.g., checks if public storage symlink/directory is missing and pushes a warning alert)

Built-in listeners:
- `AddBreadMenuItem` / `DeleteBreadMenuItem`
- `AddBreadPermission`
- `ClearCachedSettingValue`

---

## 6. CLI Commands (`console/`)

- `gopilot:install` — Runs GoPilot migrations, seeds default `admin` and `user` roles, core permissions, default `admin` menu, and initial settings; ensures storage directory exists.
- `gopilot:admin <email> [--create]` — Promotes an existing user to `admin` role or interactively creates a new admin user.
- `gopilot:make-model <Name>` — Scaffolds a `go.laravel.com/model` struct compatible with GoPilot BREAD.

---

## 7. Implementation Checklist
1. Initialize `go.mod` targeting `go.laravel.com v0.5.0+` and create `engine.go`, `config.go`, `routes.go`.
2. Define core migrations for `data_types`, `data_rows`, `menus`, `menu_items`, `roles`, `permissions`, `permission_role`, `user_roles`, `settings`, `translations`.
3. Implement `events` bus and wire default listeners (`AddBreadMenuItem`, `AddBreadPermission`, `ClearCachedSettingValue`).
4. Implement `ShareAdminProps` middleware so every Inertia admin page automatically receives `adminMenu`, `adminNav`, `siteBranding`, `alerts`, `permissions`, and `auth.user`.
5. Register CLI commands (`gopilot:install`, `gopilot:admin`).
