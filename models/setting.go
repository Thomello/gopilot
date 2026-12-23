package models

import "go.laravel.com/model"

// Setting mirrors Voyager's settings table (grouped typed key-value pairs).
type Setting struct {
	model.Model

	ID          int64   `json:"id"`
	Key         string  `json:"key"`
	DisplayName string  `json:"display_name"`
	Value       *string `json:"value"`
	Details     *string `json:"details"`
	Type        string  `json:"type"`
	Order       int     `json:"order"`
	Group       string  `json:"group"`
}

func (Setting) TableName() string { return "settings" }
