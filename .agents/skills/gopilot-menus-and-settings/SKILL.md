---
name: gopilot-menus-and-settings
description: >-
  Live nested Menu Builder (/admin/menus) and Grouped Settings & Branding Manager
  (/admin/settings) for GoPilot — matching Voyager's menus, menu_items, and settings
  tables with real-time sidebar and theme integration.
---

# GoPilot Menu Builder & Settings Manager

Both Menus and Settings are core Voyager pillars that make the admin panel (and host app frontend) dynamically configurable without code deploys.

---

## 1. Menu Builder (`/admin/menus`)

### Database Schema
- **`menus`**: `id`, `name` (unique, e.g., `admin`, `main`, `footer`), `created_at`, `updated_at`.
- **`menu_items`**:
  - `id`, `menu_id` (FK → `menus.id`, cascade delete)
  - `title` (display label)
  - `url` (static URL, e.g., `/admin/r/posts`)
  - `target` (`_self` | `_blank`)
  - `icon_class` (SVG icon key, e.g., `dashboard`, `users`, `file-text`, `layers`, `settings`)
  - `color` (optional hex accent)
  - `parent_id` (nullable self-FK for nested submenus)
  - `order` (int)
  - `route` (optional named route, e.g., `admin.dashboard`)
  - `parameters` (nullable JSON route params)
  - `created_at`, `updated_at`

### Routes & Permissions
- Standard BREAD on `menus` (`browse_menus`, `add_menus`, `edit_menus`, `delete_menus`).
- `GET /admin/menus/{menu}/builder` — Visual nested Menu Builder UI.
- `POST /admin/menus/{menu}/order` — Accepts nested tree JSON `[{ id, children: [...] }]` and updates `parent_id` and `order` in a single DB transaction.
- `POST /admin/menus/{menu}/item` — Add menu item.
- `PUT /admin/menus/{menu}/item` — Update menu item.
- `DELETE /admin/menus/{menu}/item/{id}` — Delete menu item (and reparent or cascade children).
- `POST /admin/menus/{menu}/reset` — Optional convenience action to reset the `admin` menu to default items.

### Helper & Sidebar Integration
- Provide `gopilot.Menu(ctx, "admin")` returning a resolved, permission-filtered nested tree (hides items whose target BREAD/tool the current user lacks permission to browse).
- Automatically shared to Inertia as `adminMenu` so `AdminLayout.tsx` renders the live sidebar and collapsible submenus.
- Show optional Voyager-style **Dev Tip** chip (`How to use: gopilot.Menu(ctx, "main")`) when `cfg.ShowDevTips == true`.

### Menu Builder UI (`pages/Admin/Menus/Builder.tsx`)
- Drag-and-drop nested tree (supporting reorder + nesting via `@dnd-kit` or accessible drag/move controls) styled in `.surface` cards.
- Add/Edit Item modal: Title, Link Type toggle (`Static URL` vs. `Named Route` + JSON parameters), Icon selector with live SVG preview, Open-in (`Same Tab` / `New Tab`), optional accent color.

---

## 2. Grouped Settings Manager (`/admin/settings`)

### Database Schema (`settings`)
- `id`, `key` (unique dot-notation key, e.g., `site.title`, `admin.primary_color`, `admin.bg_image`)
- `display_name` (human label)
- `value` (nullable text)
- `details` (nullable JSON — e.g., options for `select_dropdown` / `radio_btn`)
- `type` (`text`, `text_area`, `rich_text_box`, `code_editor`, `checkbox`, `radio_btn`, `select_dropdown`, `image`, `file`)
- `order` (int)
- `group` (tab name, e.g., `Site`, `Admin`, `Mail`, `SEO`)

### Routes & Permissions (`browse_settings`, `edit_settings`, `add_settings`, `delete_settings`)
- `GET /admin/settings` — Tabbed settings page grouped by `group`.
- `POST /admin/settings` — Create a new setting (Name, Key, Type, Group, optional JSON details).
- `PUT /admin/settings` — Batch-save all settings in the active group (handles file/image uploads and checkboxes).
- `DELETE /admin/settings/{id}` — Delete a setting.
- `POST /admin/settings/{id}/move_up` & `move_down` — Swap `order` within the same group.
- `PUT /admin/settings/{id}/delete_value` — Clear an uploaded image/file value.

### Caching & Runtime Access
- `gopilot.Setting(ctx, "site.title", "Default")` reads from an in-memory/Redis cache (`SettingCache`).
- Any `PUT`/`POST`/`DELETE` on settings dispatches `SettingUpdated` → `ClearCachedSettingValue` listener invalidates the cache immediately.

### Default Seeded Settings (Branding + Voyager Parity)
- **Site group**: `site.title`, `site.description`, `site.logo`, `site.google_analytics_tracking_id`
- **Admin group**: `admin.title`, `admin.description`, `admin.primary_color` (`#E84E31`), `admin.sidebar_color` (`#0B0D11`), `admin.icon_image`, `admin.bg_image` (login screen background), `admin.loader`

### Settings UI (`pages/Admin/Settings/Index.tsx`)
- Pill group tabs across the top (`Site`, `Admin`, + any custom groups).
- Each setting card displays its `display_name`, mono key pill (`site.title` + copy-to-clipboard dev tip), move-up/down arrows, delete button, and its typed input (reusing `FormFields` components).
- Bottom `.surface-muted` collapsible panel: **"+ Add New Setting"**.
- Dedicated **Admin Credentials** section (from `laravelgostarterkit`) to update the seeded default admin email/password and dismiss the default-credentials warning banner.
