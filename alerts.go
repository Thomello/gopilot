package gopilot

// Alert mirrors Voyager's composable Alert system (Title, Text, Button) rendered
// at the top of the AdminLayout.
type Alert struct {
	Name    string           `json:"name"`
	Type    string           `json:"type"` // "info", "warning", "success", "danger"
	Title   string           `json:"title,omitempty"`
	Text    string           `json:"text,omitempty"`
	Buttons []AlertButton    `json:"buttons,omitempty"`
}

type AlertButton struct {
	Label string `json:"label"`
	Link  string `json:"link"`
	Style string `json:"style,omitempty"` // "primary", "secondary", "danger"
}

func NewAlert(name, alertType string) *Alert {
	return &Alert{
		Name: name,
		Type: alertType,
	}
}

func (a *Alert) WithTitle(title string) *Alert {
	a.Title = title
	return a
}

func (a *Alert) WithText(text string) *Alert {
	a.Text = text
	return a
}

func (a *Alert) WithButton(label, link string, style ...string) *Alert {
	s := "primary"
	if len(style) > 0 && style[0] != "" {
		s = style[0]
	}
	a.Buttons = append(a.Buttons, AlertButton{
		Label: label,
		Link:  link,
		Style: s,
	})
	return a
}
