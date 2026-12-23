---
name: gopilot-formfields-and-content-types
description: >-
  Complete registry of all 22+ Voyager-compatible FormFields, AfterFormFields, and
  ContentType input processors for GoPilot — covering backend Go handlers, JSON
  details schemas, validation, and Inertia React input components.
---

# GoPilot FormFields & ContentTypes

Voyager separates **rendering an input** (`FormFields`) from **processing/saving its submitted value** (`ContentTypes`). GoPilot preserves this exact two-layer extensibility in Go + React.

---

## 1. Go Interfaces

### FormField Handler (`bread/formfields/handler.go`)
```go
type Handler interface {
    Codename() string           // e.g. "text", "rich_text_box", "image"
    Name() string               // human label in BREAD Builder dropdown
    Supports(driver string) bool // e.g. coordinates may check spatial/json support
    SerializeProps(row *models.DataRow, dataType *models.DataType, value any) map[string]any
}
```
Host apps can register custom fields via `engine.AddFormField(myHandler)` and map a matching React component in `formFieldRegistry[codename]`.

### AfterFormField Handler (`bread/formfields/after.go`)
- Runs after each field renders (e.g., `DescriptionHandler` renders `row.details.description` as helper caption below the input).

### ContentType Processor (`bread/contenttypes/processor.go`)
```go
type Processor interface {
    Handle(ctx context.Context, req *web.Request, row *models.DataRow, slug string, existingValue any) (any, bool, error)
    // returns (processedValue, shouldWriteColumn, error)
}
```

---

## 2. All 22+ Built-in FormFields & ContentTypes

| Codename | Input UI (React + Tailwind) | Backend `ContentType` Behavior | Key `details` JSON Options |
| :--- | :--- | :--- | :--- |
| `text` | `.input-field` text input + optional slug auto-generator | Trims/stores string; supports `null` option | `default`, `null`, `slugify: { origin, forceUpdate }` |
| `text_area` | Multi-line `.input-field` textarea | String | `default`, `rows` |
| `rich_text_box` | WYSIWYG editor (TipTap or Quill) with image upload to `/admin/upload` | Sanitizes/stores HTML | `toolbar` |
| `markdown_editor` | Split-pane Markdown editor + live preview | Stores raw Markdown | `default` |
| `code_editor` | Monospace code editor (CodeMirror/Monaco) with syntax highlighting | Stores raw code string | `language` (`json`, `html`, `css`, `js`, `sql`), `theme` |
| `number` | Numeric `.input-field` | Parses `int64`/`float64` | `min`, `max`, `step`, `default` |
| `password` | Masked input with show/hide toggle | If empty on Edit → `shouldWrite = false` (keeps existing hash); otherwise hashes via `go.laravel.com/hashing` | `placeholder` |
| `checkbox` | Styled pill toggle switch (`on` / `off` labels) | Converts truthy → `1`/`true`, falsy → `0`/`false` | `on`, `off`, `checked` |
| `multiple_checkbox` | Grid of styled checkboxes | Stores JSON array of selected keys | `options: { key: label }` |
| `radio_btn` | Pill radio group | Stores selected option key | `default`, `options: { key: label }` |
| `select_dropdown` | Styled `<select>` or searchable combobox | Stores selected value | `default`, `options: { key: label }` |
| `select_multiple` | Multi-select pill chips | Stores JSON array | `options: { key: label }` |
| `date` | Date picker (`type="date"`) | Formats `YYYY-MM-DD` | `format` |
| `time` | Time picker (`type="time"`) | Formats `HH:MM:SS` | `format` |
| `timestamp` | DateTime picker | Parses ISO/RFC3339 timestamp | `format` |
| `color` | Color swatch + hex mono input | Stores `#RRGGBB` | `default` |
| `hidden` | `<input type="hidden">` | Preserves default/value | `default` |
| `file` | Drag-drop file uploader + download/remove pills | Stores to `storage/{slug}/{YYYYMM}/`, saves JSON `[{ download_link, original_name }]` | `allowed_mimetypes`, `max_size` |
| `image` | Image dropzone + thumbnail preview + remove button | Saves image + generates configured resize/crop thumbnails via `media/image.go` | `resize: { width, height }`, `quality`, `upsize`, `thumbnails: [{ name, scale\|crop\|fit }]` |
| `multiple_images` | Multi-image sortable grid + per-image remove (`POST /admin/r/{slug}/remove`) | Merges new uploads with existing JSON array | Same as `image` |
| `media_picker` | Opens GoPilot Media Manager modal to pick existing/new files | Stores path or JSON array of paths | `max`, `min`, `expanded`, `show_folders`, `allow_upload`, `allow_move`, `allow_delete`, `base_path` |
| `coordinates` | Interactive map pin picker (Leaflet/OSM or Google Maps) + lat/lng inputs | Stores GeoJSON/WKT or `{ lat, lng }` JSON | `lat`, `lng`, `zoom` |
| `relationship` | AJAX searchable select (`belongsTo`/`hasOne`) or multi-select tagger (`belongsToMany`) | Writes FK column or syncs pivot table after parent save | `model`, `table`, `type`, `column`, `key`, `label`, `pivot_table`, `taggable` |

---

## 3. Shared `details` JSON Conventions

Every `data_row.details` JSON supports these cross-cutting keys (matching Voyager):
- `display`: `{ "width": "6", "id": "custom_id" }` — controls 12-column grid span in Edit/Add forms.
- `validation`: `{ "rule": "required|max:255", "messages": { "required": "Custom message" }, "edit": { "rule": "..." }, "add": { "rule": "..." } }`.
- `description`: helper text rendered underneath the field by `DescriptionHandler`.
- `slugify`: `{ "origin": "title", "forceUpdate": false }` — client-side auto-slugging as user types in the origin field.
- `badgeColors`: `{ "published": "emerald", "draft": "amber", "archived": "zinc" }` — renders colored mono badges on Browse/Read.

---

## 4. Frontend Registry (`resources/js/components/FormFields/index.tsx`)

Maintain a typed React registry:
```tsx
export const formFieldRegistry: Record<string, ComponentType<FormFieldProps>> = {
    text: TextField,
    text_area: TextAreaField,
    rich_text_box: RichTextField,
    // ... all 22+ fields
};
```
Every component receives `{ row, value, onChange, error, record, mode, slug }` and uses `.input-label`, `.input-field`, and `laravelgostarterkit` dark/light styling.
