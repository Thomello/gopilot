package bread

// FormFieldMeta describes a registered Voyager-compatible FormField shown in the BREAD Builder.
type FormFieldMeta struct {
	Codename string `json:"codename"`
	Name     string `json:"name"`
	Category string `json:"category"`
}

// DefaultFormFields lists all 22+ built-in Voyager FormFields.
func DefaultFormFields() []FormFieldMeta {
	return []FormFieldMeta{
		{Codename: "text", Name: "Text", Category: "Text"},
		{Codename: "text_area", Name: "Text Area", Category: "Text"},
		{Codename: "rich_text_box", Name: "Rich Textbox", Category: "Text"},
		{Codename: "markdown_editor", Name: "Markdown Editor", Category: "Text"},
		{Codename: "code_editor", Name: "Code Editor", Category: "Text"},
		{Codename: "number", Name: "Number", Category: "Numbers"},
		{Codename: "password", Name: "Password", Category: "Auth"},
		{Codename: "hidden", Name: "Hidden", Category: "Basic"},
		{Codename: "checkbox", Name: "Checkbox (Toggle)", Category: "Choices"},
		{Codename: "multiple_checkbox", Name: "Multiple Checkbox", Category: "Choices"},
		{Codename: "radio_btn", Name: "Radio Button", Category: "Choices"},
		{Codename: "select_dropdown", Name: "Select Dropdown", Category: "Choices"},
		{Codename: "select_multiple", Name: "Select Multiple", Category: "Choices"},
		{Codename: "date", Name: "Date", Category: "Date & Time"},
		{Codename: "time", Name: "Time", Category: "Date & Time"},
		{Codename: "timestamp", Name: "Timestamp", Category: "Date & Time"},
		{Codename: "color", Name: "Color Picker", Category: "Visual"},
		{Codename: "image", Name: "Image", Category: "Media"},
		{Codename: "multiple_images", Name: "Multiple Images", Category: "Media"},
		{Codename: "file", Name: "File", Category: "Media"},
		{Codename: "media_picker", Name: "Media Picker", Category: "Media"},
		{Codename: "coordinates", Name: "Coordinates (Map)", Category: "Spatial"},
		{Codename: "relationship", Name: "Relationship", Category: "Relations"},
	}
}

// InferFormFieldType picks a smart default Voyager FormField type from a column name and SQL type.
func InferFormFieldType(colName, sqlType string) string {
	switch colName {
	case "password":
		return "password"
	case "avatar", "image", "thumbnail", "photo", "cover", "logo":
		return "image"
	case "body", "content":
		return "rich_text_box"
	case "excerpt", "description", "meta_description":
		return "text_area"
	case "color", "accent_color":
		return "color"
	}

	switch sqlType {
	case "boolean":
		return "checkbox"
	case "integer", "bigint", "float", "decimal":
		return "number"
	case "text":
		return "text_area"
	case "date":
		return "date"
	case "time":
		return "time"
	case "datetime", "timestamp":
		return "timestamp"
	case "json":
		return "code_editor"
	default:
		return "text"
	}
}
