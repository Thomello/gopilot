---
name: gopilot-dashboard-widgets-and-compass
description: >-
  Dashboard Dimmer Widgets (3-per-row visual cards with live metrics) and Compass /
  Developer Ops (/admin/compass: log viewer, CLI command runner, system diagnostics,
  audit log, icon reference, and system alerts) for GoPilot.
---

# GoPilot Dashboard Widgets (Dimmers) & Compass

This skill covers the two operational pillars of Voyager's admin experience: the visual **Dashboard Dimmer Widgets** and the **Compass** developer toolkit, enhanced with `laravelgostarterkit`'s Audit Log and Diagnostics.

---

## 1. Dashboard Dimmer Widgets (`widgets/`)

Voyager's dashboard is famous for its bold image-backed "Dimmer" cards arranged in 3-column rows. GoPilot supports **both** code-registered Go Dimmers and UI-customizable DB Dimmers.

### Go Dimmer Interface (`widgets/dimmer.go`)
```go
type Dimmer interface {
    ID() string
    ShouldBeDisplayed(ctx context.Context, userID int64) bool
    Data(ctx context.Context) DimmerData
}

type DimmerData struct {
    Icon        string `json:"icon"`
    Title       string `json:"title"`       // e.g. "42 Users"
    Text        string `json:"text"`        // e.g. "You have 42 users in your database..."
    ImageURL    string `json:"imageUrl"`
    ButtonLabel string `json:"buttonLabel"` // e.g. "View all users"
    LinkURL     string `json:"linkUrl"`     // e.g. "/admin/r/users"
    MetricValue *int64 `json:"metricValue,omitempty"`
}
```

### Grouping & Built-in Dimmers
- `engine.Dimmers(ctx, userID)` filters by `ShouldBeDisplayed`, then chunks visible dimmers into groups of 3 (1 card = full width, 2 cards = `grid-cols-2`, 3 cards = `grid-cols-3` on `lg:`).
- Built-in dimmers: `UserDimmer`, plus optional CMS dimmers (`PostDimmer`, `PageDimmer`) when those tables exist.
- **UI-Managed Custom Cards**: Admins can also pin/remove custom image cards from the dashboard (`POST /admin/widgets`, `DELETE /admin/widgets/{id}`), persisted in `settings` (`admin.dashboard_widgets`) with optional live metric keys (`users`, `resources`, or any BREAD table row count).

### Visual Design (`pages/Admin/Dashboard.tsx`)
- Each Dimmer card is a `rounded-3xl overflow-hidden relative min-h-[210px]` card with a dark gradient scrim (`from-night/90 via-night/65 to-night/40`) over the background image, crisp white typography, optional mono metric pill (`bg-laravel text-white`), and `.btn-primary` CTA button.
- Below the dimmer grid: compact KPI strip + Recent Activity / Recent Users `.surface` cards.

---

## 2. System Alerts (`alerts.go`)

Mirror Voyager's `Alert` builder (`Title`, `Text`, `Button`, `Type`: `info|warning|success|danger`):
- Collected via the `AlertsCollecting` event on every admin page load.
- Built-in health alert: **Missing Storage Directory / Symlink Check** — detects if public storage is misconfigured and offers a one-click `?fix-missing-storage=1` repair action.
- Built-in security alert: **Default Admin Credentials Notice** — reminds the admin to change `admin@admin.com / password` on fresh installs.

---

## 3. Compass & Developer Ops (`/admin/compass`)

Protected by `browse_compass` permission AND disabled in production unless `cfg.CompassInProduction == true`.

### Tab 1: System Diagnostics & Resources
- Go runtime version, `go.laravel.com` version, GoPilot version, DB driver & connection status, storage disk status, memory/goroutine stats, and quick links to GoPilot / Laravel Go documentation.

### Tab 2: Log Viewer (`compass/logs.go`)
- Scans `storage/logs/*.log`.
- Lists log files in a sidebar with size and modified timestamp; supports **View**, **Download**, and **Delete** (single or delete all).
- Parses structured/line log entries into level-badged rows (`ERROR` rose, `WARN` amber, `INFO` gopher cyan, `DEBUG` zinc) with expandable stack traces and search/level filters.

### Tab 3: Console Command Runner (`compass/commands.go`)
- Safe allowlisted runner for registered Laravel Go / GoPilot console commands (`migrate:status`, `cache:clear`, `route:list`, `gopilot:install`, etc.) with optional arguments input and live monospace terminal output box (`bg-night text-zinc-100 font-mono rounded-2xl`).
- Strictly blocks arbitrary shell injection (invokes registered Go command handlers directly, never `sh -c`).

### Tab 4: Audit Log (`compass/audit.go`)
- Automatically records admin mutations via `AuditMiddleware` / BREAD event listeners (`actor_id`, `action`, `resource`, `record_id`, `ip_address`, `metadata_json`, `created_at`) in `admin_audit_logs`.
- Filterable by actor, resource, and action.

### Tab 5: Icon Reference
- Visual searchable grid of all built-in GoPilot SVG icons with click-to-copy icon names for use in Menu Builder and BREAD Builder.
