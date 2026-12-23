---
name: gopilot-auth-and-rbac
description: >-
  Admin authentication, profile management, user impersonation, and Role-Based Access
  Control (roles, permissions, permission_role, user_roles, policies, and gates) for
  GoPilot, matching Laravel Voyager's exact RBAC model in Laravel Go.
---

# GoPilot Authentication & RBAC (Roles, Permissions & Policies)

GoPilot implements Voyager's complete Role-Based Access Control system: a primary role plus optional additional roles per user, granular permission keys, auto-generated BREAD permissions, and policy/gate enforcement on every route and UI element.

---

## 1. Database Schema

### `roles`
- `id` (PK), `name` (unique slug, e.g., `admin`, `user`, `editor`), `display_name` (`Administrator`), `created_at`, `updated_at`.

### `permissions`
- `id` (PK), `key` (unique string, e.g., `browse_admin`, `edit_posts`), `table_name` (nullable string, e.g., `posts` — `NULL` for global/tool permissions), `created_at`, `updated_at`.

### `permission_role` (pivot)
- `permission_id` (FK → `permissions.id`, cascade delete)
- `role_id` (FK → `roles.id`, cascade delete)
- Composite PK `(permission_id, role_id)`.

### `user_roles` (pivot for multi-role support)
- `user_id` (FK → `users.id`, cascade delete)
- `role_id` (FK → `roles.id`, cascade delete)
- Composite PK `(user_id, role_id)`.

### `users` additions (migration)
- `role_id` (nullable FK → `roles.id`, primary role)
- `avatar` (string, default `users/default.png`)
- `settings` (JSON/text, stores user locale, theme preference, etc.)

---

## 2. Core Permissions & Auto-Generation

### Built-in Global Permissions (`table_name = NULL`)
- `browse_admin` — required to access `/admin` at all
- `browse_bread` — access BREAD Builder
- `browse_database` — access Database Schema Manager
- `browse_media` — access Media Manager
- `browse_compass` — access Compass / Logs / Diagnostics

### Built-in Table Permissions (5 per table)
For every BREAD table `<table>`, `GeneratePermissionsFor(table)` idempotently inserts:
- `browse_<table>`
- `read_<table>`
- `edit_<table>`
- `add_<table>`
- `delete_<table>`

Core seeded tables: `menus`, `roles`, `users`, `settings`. When a new BREAD is created and `cfg.Bread.AddPermission == true`, these 5 permissions are automatically generated and attached to `cfg.Bread.DefaultRole` (`admin`).

---

## 3. Go Authorization API (`rbac/policy.go`)

Mirror Voyager's `VoyagerUser` trait and `BasePolicy`:

```go
// Check if user has a specific permission key across primary role + user_roles
func HasPermission(ctx context.Context, userID int64, key string) bool

// Check if user has a role by name
func HasRole(ctx context.Context, userID int64, roleName string) bool

// Policy check for BREAD actions: ability in {"browse", "read", "edit", "add", "delete"}
func Can(ctx context.Context, userID int64, ability string, dataType *models.DataType, record any) bool
```

### Custom Policy Override
Each `data_types` row supports an optional `policy_name` string (registered in `engine.RegisterPolicy(name, policyImpl)`). If set, GoPilot delegates `Can(...)` to that custom policy; otherwise it falls back to `BasePolicy` checking `HasPermission(userID, ability + "_" + dataType.Name)`.

Built-in policies (matching Voyager):
- `UserPolicy`: users can always `read`/`edit` their own profile; cannot delete themselves; changing `role_id` requires `edit_users`.
- `SettingPolicy`, `MenuItemPolicy`, `PostPolicy`.

---

## 4. Admin Auth Flow & Middleware

1. **`GET /admin/login` & `POST /admin/login`**:
   - Dedicated split-screen login page (left: `.bg-grid` brand/background image from `admin.login_bg_url`; right: `.surface` form).
   - Validates credentials via `go.laravel.com/auth` + `hashing.Check`, checks `HasPermission(user.ID, "browse_admin")`, regenerates session, redirects to `/admin` (or intended URL).
   - Rate-limited (`middleware.ThrottlePerMinute(10)`).
2. **`RequireAdmin` Middleware**:
   - Unauthenticated → redirect to `/admin/login`.
   - Authenticated without `browse_admin` → `403 Forbidden`.
   - Attaches resolved `PermissionSet` (`map[string]bool`) to request context AND shares it to Inertia (`auth.permissions`) so React components can conditionally show/hide buttons and menu items.
3. **`GET /admin/profile` & `PATCH /admin/profile`**:
   - Edit name, email, password, avatar upload, and preferred locale.
4. **Admin Users & Impersonation**:
   - `/admin/users` (or BREAD `/admin/r/users`): assign primary role + additional roles, suspend/unsuspend, and impersonate user (`POST /admin/users/{id}/impersonate` storing `impersonator_id` in session + persistent banner to stop impersonation).

---

## 5. Roles & Permissions UI (`pages/Admin/Roles/Edit.tsx`)

Match Voyager's iconic grouped checkbox matrix styled in `laravelgostarterkit` surfaces:
- Top card: Role `name` (slug) and `display_name`.
- Grouped permission cards (one per `table_name`, plus a "General / Tools" group for `NULL` table permissions).
- Each group header has a **"Select All / Deselect All"** toggle pill.
- Individual permission checkboxes (`Browse`, `Read`, `Edit`, `Add`, `Delete`) save via `PUT /admin/roles/{id}` syncing `permission_role`.
