---
name: gopilot-media-manager
description: >-
  Full Media Manager for GoPilot (/admin/media) and embeddable Media Picker modal:
  filesystem abstraction, folder navigation, drag-and-drop upload, MIME validation,
  move/rename/delete, and image cropping/thumbnails/watermarks.
---

# GoPilot Media Manager & Image Pipeline

GoPilot replicates Voyager's Media Manager (`VoyagerMediaController` + `media/manager.blade.php`) with a clean Go filesystem/image backend and a responsive React media browser that works both as a full-page tool (`/admin/media`) and as an embeddable modal for `media_picker` BREAD fields.

---

## 1. Routes & Permissions

All routes require `browse_media` permission:
- `GET /admin/media` — Renders `Admin/Media/Index` Inertia page.
- `POST /admin/media/files` — Lists folders and files in `{ folder: "/path" }` (returns name, type, mime, size, last_modified, public URL, relative path, thumbnail URL).
- `POST /admin/media/new_folder` — Creates directory inside current folder.
- `POST /admin/media/upload` — Multipart upload (supports single/multi file, MIME allowlist check, optional auto-thumbnails & watermark).
- `POST /admin/media/move` — Moves one or more files/folders to a destination folder.
- `POST /admin/media/rename` — Renames a file or folder.
- `POST /admin/media/delete` — Deletes selected files or folders (recursive for folders) and fires `FileDeleted`.
- `POST /admin/media/crop` — Crops an image at `{ image, x, y, width, height, createMode: "overwrite" | "copy" }`.

---

## 2. Backend Filesystem & Security (`media/manager.go`)

- Built on `go.laravel.com/filesystem` (using `cfg.StorageDisk`, default `public` → `storage/app/public`, served at `/storage/*`).
- **Path Traversal Prevention**: Always normalize paths with `path.Clean`, strip leading `..`, verify the resolved path stays strictly inside the configured `cfg.Media.Path` root, and reject null bytes or symlinks escaping root.
- **Hidden Files**: Skip dotfiles (`.gitignore`, `.DS_Store`) unless `cfg.HiddenFiles == true`.
- **MIME Verification**: Sniff actual file bytes via `mimetype.DetectReader` (not just extension) against `cfg.Media.AllowedMimeTypes` (or `"*"` for all).
- **Events**: Dispatch `MediaFileAdded` on upload and `FileDeleted` on removal.

---

## 3. Image Processing Pipeline (`media/image.go`)

Voyager uses Intervention Image; in Go, use pure-Go image libraries (`golang.org/x/image/draw` + standard `image/jpeg`, `image/png`, `image/gif`, plus WebP support):
- **Resize**: Maintain aspect ratio when only `width` or `height` is provided; respect `upsize: false`.
- **Thumbnails**: For each configured thumbnail (`fit`, `crop`, `scale`), save sibling file `<basename>-<thumbName>.<ext>` (exact Voyager naming convention so `Thumbnail(path, "cropped")` resolves seamlessly).
- **Crop**: Supports interactive crop coordinates from the Media Manager UI (`overwrite` or `save as new copy`).
- **Watermark**: Optional overlay image at configured position (`top-left`, `top-right`, `bottom-left`, `bottom-right`, `center`) with `x`, `y`, and `size` percentage.

---

## 4. Media Manager & Picker UI (`components/MediaManager.tsx`)

Styled with `laravelgostarterkit` `.surface`, pill buttons, and dark/light support:
- **Toolbar**:
  - `Upload` (`.btn-primary`, also supports drag-and-drop anywhere onto the grid)
  - `Add Folder` (`.btn-secondary`)
  - `Refresh`, `Move`, `Rename`, `Delete`, `Crop` (enabled when an image is selected)
  - View toggle (Grid / List) + instant filename filter input
- **Breadcrumb Bar**: Clickable path segments (`Media Library / posts / 2026`).
- **Split Workspace**:
  - Left/Main pane: Responsive thumbnail grid (images show live previews; folders, videos, PDFs, audio, and docs show crisp SVG icons + file size). Multi-select with Shift/Ctrl or checkboxes.
  - Right Inspector pane: Selected file preview, dimensions, MIME type, file size, last modified, copyable public URL (`font-mono`), and quick action buttons.
- **Reusable Picker Mode (`<MediaPickerModal />`)**:
  - Same `MediaManager` component mounted in a `max-w-5xl` modal with `selectionMode="single" | "multiple"` and `onSelect(paths[])` callback for `media_picker` BREAD fields and Settings image inputs.
