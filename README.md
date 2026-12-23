# GoPilot — The Missing Admin Panel for Laravel Go

**GoPilot** is a standalone, Voyager-inspired dynamic admin panel built natively for **Laravel Go (`go.laravel.com v0.5.0+`)**, **Inertia v3**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

## Features (Voyager Parity + Improvements)

- **One-Line Package Installation**: Implements `laravel.Package` — drop `gopilot.New(...)` into `bootstrap/app.go`.
- **Dynamic BREAD Builder & Runtime Engine**: Turn any SQLite, PostgreSQL, or MySQL table into a Browse/Read/Edit/Add/Delete interface with search, filters, server-side pagination, bulk delete, soft-delete restore, drag-and-drop ordering, and `belongsTo`/`belongsToMany` relationships.
- **22+ FormFields & ContentTypes**: `text`, `text_area`, `rich_text_box`, `markdown_editor`, `code_editor`, `number`, `password` (auto-hashed), `checkbox`, `multiple_checkbox`, `radio_btn`, `select_dropdown`, `select_multiple`, `date`, `time`, `timestamp`, `color`, `hidden`, `file`, `image`, `multiple_images`, `media_picker`, `coordinates`, and `relationship`.
- **Visual Database Schema Manager (`/admin/database`)**: Inspect, create, alter, and drop SQL tables from the browser across SQLite, PostgreSQL, and MySQL.
- **Full RBAC (`/admin/roles`)**: `roles`, `permissions`, `permission_role`, `user_roles`, auto-generated 5-action BREAD permissions, and swappable Go `Policy` hooks.
- **Live Menu Builder (`/admin/menus`)**: Nested menu trees with instant sidebar updates (`engine.MenuTree(ctx, "admin")`).
- **Grouped Settings & Branding (`/admin/settings`)**: Cached typed settings (`engine.Setting(ctx, "site.title", "...")`) with live accent color, sidebar color, and logo customization.
- **Media Manager (`/admin/media`)**: Folder navigation, byte-sniffed MIME upload validation, path-traversal protection, rename, move, delete, pure-Go image cropping, and thumbnail generation.
- **Compass & Developer Ops (`/admin/compass`)**: System diagnostics, log viewer/deleter (`storage/logs/*.log`), audit log (`admin_audit_logs`), and built-in SVG icon reference.
- **Multilingual / Translations (`i18n/`)**: Voyager-parity `translations` table with `i18n.Set`, `i18n.Translate` (with fallback), `i18n.GetForRecord`, and `i18n.DeleteForRecord`.
- **Pluggable Dimmer Widgets (`AddDimmer`)**: Register custom permission-gated dashboard cards alongside the built-in dimmers.

---

## Installation

### 1. Add GoPilot to your Laravel Go app
```bash
go get github.com/Thomello/gopilot
```

### 2. Register in `bootstrap/app.go`
```go
import "github.com/Thomello/gopilot"

func Options() laravel.Options {
    return laravel.Options{
        Packages: []laravel.Package{
            gopilot.New(func(c *gopilot.Config) {
                c.Prefix = "/admin"
                c.PrimaryColor = "#E84E31"
                c.SidebarColor = "#0B0D11"
            }),
        },
    }
}
```

### 3. Run Migrations, Install & Create an Admin User
```bash
go run . migrate
go run . gopilot:install
go run . gopilot:admin --email=admin@admin.com --password=secret --create
```

Visit **`/admin/login`** to open GoPilot!

---

## Customizing GoPilot

### Lifecycle Events
```go
pilot := gopilot.New()
pilot.Events.Listen(events.BreadDataAdded, func(ctx context.Context, p events.Payload) error {
    // React to any new BREAD record
    return nil
})
```

### Custom Policies
```go
pilot.RegisterPolicy("posts", myPostPolicy{})
```

### Custom Admin Routes
```go
pilot.OnRoutes(func(admin *routing.Router) {
    admin.Get("/admin/reports", myReportsHandler)
})
```

### System Alerts
```go
pilot.AddAlertProvider(func(ctx context.Context) []*gopilot.Alert {
    return []*gopilot.Alert{
        gopilot.NewAlert("notice", "info").WithTitle("Welcome to GoPilot"),
    }
})
```
