---
name: gopilot-ui-design-system
description: >-
  Visual design system, Tailwind CSS v4 tokens, typography, color palette, layout
  chrome, and React/Inertia UI component patterns for GoPilot, copied directly from
  laravelgostarterkit. Use when building or styling any GoPilot page, layout, form,
  table, modal, or widget.
---

# GoPilot UI & Design System (Laravel Go Starter Kit Aesthetic)

GoPilot adopts the exact visual identity of **`C:\xampp\htdocs\nuru\laravelgostarterkit`** — a crisp, high-contrast editorial SaaS aesthetic blending warm paper light surfaces, deep obsidian night surfaces, bold Laravel red (`#E84E31`) and Gopher cyan (`#00ADD8`) accents, pill-shaped controls, and generous `rounded-3xl` cards.

---

## 1. Color Palette & Theme Tokens

Use **Tailwind CSS v4** (`@import 'tailwindcss';`) with class-based dark mode (`@custom-variant dark (&:where(.dark, .dark *));`) and these exact `@theme` tokens:

```css
@theme {
    --font-sans: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
    --font-serif: 'Instrument Serif', ui-serif, Georgia, serif;
    --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

    --color-primary: #E84E31;
    --color-laravel: #E84E31;
    --color-laravel-dark: #C93E24;
    --color-gopher: #00ADD8;
    --color-ink: #1D3549;
    --color-paper: #FAF9F6;
    --color-night: #0B0D11;
    --color-night-800: #12151B;
    --color-night-700: #191D25;
    --color-night-600: #232833;
}
```

### Surface Hierarchy
| Mode | Page Background | Card Surface (`.surface`) | Muted Surface (`.surface-muted`) | Borders |
| :--- | :--- | :--- | :--- | :--- |
| **Light** | `bg-paper` (`#FAF9F6`) | `bg-white` | `bg-zinc-50` | `border-zinc-200/90` |
| **Dark** | `bg-night` (`#0B0D11`) | `bg-night-800` (`#12151B`) | `bg-night-700` (`#191D25`) | `border-white/10` |
| **Sidebar** | Always dark obsidian (`#0B0D11` default, dynamically overridable via `siteBranding.sidebarColor`) | Active item: `bg-white/10 text-white` | Hover: `hover:bg-white/5` | `border-white/10` |

---

## 2. Typography Rules

- **Primary UI (`font-sans`)**: `Plus Jakarta Sans` — crisp geometric sans; use `font-extrabold tracking-tight` for headings and `font-bold` for buttons/tabs.
- **Editorial Accent (`font-serif` / `.accent-serif`)**: `Instrument Serif` italic (`font-serif font-normal italic tracking-normal`) for hero/login accents or empty-state callouts.
- **Technical / Data (`font-mono`)**: `JetBrains Mono` — used for IDs (`#42`), slugs, SQL column types, timestamps, route paths, role/permission keys, and eyebrow badges (`text-[10px] font-semibold uppercase tracking-widest`).

---

## 3. Core Component Classes (`@layer components`)

Every GoPilot page MUST use these standardized component primitives instead of ad-hoc styles:

- **Buttons (always pill-shaped `rounded-full`)**:
  - `.btn-primary`: `bg-laravel text-white hover:bg-laravel-dark active:scale-[0.98]`
  - `.btn-dark`: `bg-zinc-900 text-white dark:bg-white dark:text-zinc-900`
  - `.btn-secondary`: `border border-zinc-300 bg-white text-zinc-900 hover:border-zinc-900 dark:border-white/15 dark:bg-white/5 dark:text-white`
  - `.btn-ghost`: subtle hover tint (`hover:bg-zinc-900/5 dark:hover:bg-white/10`)
  - Destructive action: `rounded-full bg-rose-600 text-white hover:bg-rose-700` or ghost rose icon button.
- **Surfaces & Containers**:
  - `.surface`: `rounded-3xl border border-zinc-200/90 bg-white dark:border-white/10 dark:bg-night-800`
  - `.surface-muted`: `rounded-3xl border border-zinc-200/90 bg-zinc-50 dark:border-white/10 dark:bg-night-700`
  - `.chip`: `inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold text-zinc-700 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300`
  - `.eyebrow`: `inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-laravel`
- **Form Controls**:
  - `.input-label`: `block text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400`
  - `.input-field`: `mt-1.5 block w-full rounded-2xl border border-zinc-300 bg-white px-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:border-laravel focus:ring-2 focus:ring-laravel/20 dark:border-white/15 dark:bg-night-700 dark:text-white`
- **Status Badges** (pill-shaped `rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase`):
  - `laravel`: `bg-laravel/15 text-laravel`
  - `gopher`: `bg-gopher/15 text-gopher`
  - `emerald`: `bg-emerald-500/15 text-emerald-700 dark:text-emerald-300`
  - `amber`: `bg-amber-500/15 text-amber-700 dark:text-amber-300`
  - `rose`: `bg-rose-500/15 text-rose-700 dark:text-rose-300`
  - `zinc`: `bg-zinc-200/80 text-zinc-700 dark:bg-white/10 dark:text-zinc-300`
- **Utilities**:
  - `.bg-grid`: subtle `44px × 44px` technical grid background for login screen and hero banners.
  - `.sidebar-scroll-dark` / `.sidebar-scroll-light`: slim `5px` custom scrollbars.

---

## 4. Admin Shell (`layouts/AdminLayout.tsx`)

Structure the persistent shell identically to `laravelgostarterkit`:
1. **Left Sidebar (`w-64`, fixed on desktop, slide-over drawer on mobile)**:
   - Dark surface (`bg-night` or dynamic `sidebarColor`), `.sidebar-scroll-dark`.
   - Brand header: 36×36 rounded-xl logo badge (`bg-laravel` shield or uploaded logo) + `appName` + `GOPILOT` / `ADMIN CONSOLE` mono eyebrow.
   - **Admin Menu** section: driven live by DB `menu_items` (with quick `Edit` link to `/admin/menus`) + auto-discovered BREAD resources not yet manually linked.
   - **Tools** section (permission-gated): BREAD Builder, Database Manager, Media Manager, Menu Builder, Roles & Permissions, Settings, Compass.
   - **Footer**: Signed-in admin avatar/name/role, link to `/admin/profile`, "View Site" (`target="_blank"`), and `POST /admin/logout` form button.
2. **Sticky Topbar**:
   - Mobile hamburger toggle + breadcrumb trail + page `title` & optional `subtitle`.
   - Right side: Global quick-search trigger, `ThemeToggle` (light/dark persisted in `localStorage`), optional `actions` slot (e.g., `+ Add Post`, `+ Add Image Card`).
3. **Alert & Flash Banner Zone**:
   - Renders Voyager-style system `alerts` (warning/info/success/danger with optional action button, e.g., missing storage symlink) and Inertia `flash.toast` / `flash.status` pills.
4. **Main Content Area**:
   - `bg-paper dark:bg-night min-h-screen`, padded container (`px-4 py-6 sm:px-6 lg:px-8`).

---

## 5. Standard Page Patterns

- **Data Tables (BREAD Browse, Users, Audit)**:
  - Wrapped in `.surface overflow-hidden`.
  - Top toolbar: record count `.chip`, pill filter `<select>`s, Reset link, search input, bulk delete button when checkboxes selected.
  - Table header: `bg-zinc-50/80 dark:bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-zinc-500`.
  - Rows: `divide-y divide-zinc-200/70 dark:divide-white/5 hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]`.
  - Right-aligned action pills (`View`, `Edit`, `Delete` / `Restore`).
- **Forms (BREAD Edit/Add, Settings, BREAD Builder)**:
  - Responsive 12-column CSS grid honoring each `DataRow`'s `details.display.width` (e.g., `6` = half width, `12` = full width).
  - Sticky bottom or top-right save bar with `.btn-primary` and inline validation errors (`text-xs font-semibold text-rose-600 dark:text-rose-400`).
- **Modals & Drawers**:
  - Backdrop `bg-night/70 backdrop-blur-xs`, centered `.surface` panel (`max-w-lg` or `max-w-4xl` for Media Picker / Relationship modal), Escape key & backdrop click to close.
- **Dynamic Branding Hook (`useSiteBranding`)**:
  - Applies `--color-laravel` / `--color-primary` CSS variable dynamically from DB settings (`admin.primary_color`), plus custom `sidebarColor`, `logoUrl`, and `loginBgUrl`.
