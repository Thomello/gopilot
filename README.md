# GoPilot — The Missing Admin Panel for Laravel Go

**GoPilot** is a dynamic, **Laravel Voyager-inspired** administration package (`laravel.Package`) built natively for **Laravel Go (`go.laravel.com v0.5.0`)**, **Inertia v3**, **React 19**, **TypeScript**, and **Tailwind CSS v4**.

Install it into any Laravel Go application to get a full Visual Database Manager, dynamic BREAD (Browse, Read, Edit, Add, Delete) CRUD builder, Role-Based Access Control, Drag-and-Drop Menu Builder, Media Manager with Visual Cropper & Lightbox, Grouped Settings & Live Branding, Compass Developer Ops, Global `Ctrl+K` Command Palette, and Dark Mode out of the box.

---

## Features

- **Dynamic BREAD Engine (`/admin/r/{slug}`)** — Generate complete CRUD interfaces for any database table with 22+ FormFields (Rich Text WYSIWYG, Markdown Split-Preview, Code Editor, Drag-and-Drop Image/Gallery/File Upload, Color Picker, Coordinates, Searchable Relationships, Auto-Slug), clickable column sorting, column filters, CSV export, one-click record duplication, drag-and-drop record ordering, soft deletes, and multilingual translations (`i18n`).
- **Visual Database Schema Manager (`/admin/database`)** — Create, inspect, alter, drop, and JSON-export tables across SQLite, PostgreSQL, MySQL, and MariaDB.
- **Users & Role-Based Access Control (`/admin/users`, `/admin/roles`)** — Multi-role user management with avatar upload, server-side pagination, self-lockout protection, and Voyager-style grouped permission matrices.
- **Drag-and-Drop Menu Builder (`/admin/menus`)** — Visual nested sidebar/navigation tree builder with live icon previews and smart 3-mode destination picker.
- **Media Manager (`/admin/media`)** — Folder browser, drag-and-drop multi-file upload, grid/list views, rename/move/delete, interactive drag-to-crop canvas, and full-screen image lightbox.
- **Grouped Settings & Live Branding (`/admin/settings`)** — Customize admin title, primary accent color (with live preview), logo, login background, and page transition loader.
- **Compass & Developer Ops (`/admin/compass`)** — Runtime diagnostics, 46+ searchable built-in icons (`#icons`), safe maintenance command runner (`#commands`), log viewer (`#logs`), and security audit trail (`#audit`).
- **Modern UX** — Global `Ctrl+K` Command Palette, Obsidian & Slate Dark Mode, 7-day Dashboard activity chart, customizable Dashboard Dimmer cards, and rate-limited Admin Login.

---

## Requirements

- **Go 1.24+**
- **Laravel Go (`go.laravel.com v0.5.0+`)** with Inertia + React + Tailwind CSS v4
- **Database**: SQLite, PostgreSQL, MySQL, or MariaDB (`mariadb://...` for MariaDB)

---

## Quick Installation

### 1. Add GoPilot to your Laravel Go app

```bash
go get github.com/Thomello/gopilot@v0.3.0
```

### 2. Register GoPilot in `bootstrap/app.go`

Import `github.com/Thomello/gopilot` and add `gopilot.New()` to `Packages`:

```go
package bootstrap

import (
	laravel "go.laravel.com"
	"github.com/Thomello/gopilot"
)

func App() *laravel.Application {
	return laravel.Configure(
		laravel.Config{
			Packages: []laravel.Package{
				gopilot.New(),
			},
		},
	)
}
```

### 3. Run the GoPilot Installer & Create an Admin User

```bash
go run . gopilot:install
go run . gopilot:admin admin@example.com --create
```

`gopilot:install` runs migrations, seeds core roles/permissions/menus/settings, publishes React pages & `gopilot.css`, and wires `@import './gopilot.css';` into `resources/css/app.css`.

### 4. Start your server & sign in

```bash
laravel dev
```

Visit **`http://127.0.0.1:8000/admin`** and log in with your admin credentials!

---

## Configuration & Customization

Pass a custom `gopilot.Config` to `gopilot.NewWithConfig(...)`:

```go
admin := gopilot.NewWithConfig(gopilot.Config{
	Prefix:              "/admin",
	PrimaryColor:        "#E84E31",
	SidebarColor:        "#12151B",
	CompassInProduction: false,
	Multilingual: gopilot.MultilingualConfig{
		Enabled: true,
		Default: "en",
		Locales: []string{"en", "fr", "es"},
	},
})

// Register custom admin routes inside the authenticated admin group
admin.Routes(func(r *routing.Router) {
	r.Get("/admin/reports", myReportsHandler)
})
```

### Reading Settings in Go

```go
siteTitle := admin.Setting(ctx, "site.title", "My App")
```

---

## Upgrading

```bash
go get github.com/Thomello/gopilot@latest
go run . gopilot:install --force
```

---

## License

MIT © [Thomello](https://github.com/Thomello/gopilot)
