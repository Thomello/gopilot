package models

import (
	"encoding/json"
	"time"

	"go.laravel.com/model"
)

// DataType represents a BREAD-enabled database table (Voyager's data_types table).
type DataType struct {
	model.Model

	ID                  int64     `json:"id"`
	Name                string    `json:"name"`
	Slug                string    `json:"slug"`
	DisplayNameSingular string    `json:"display_name_singular"`
	DisplayNamePlural   string    `json:"display_name_plural"`
	Icon                *string   `json:"icon"`
	ModelName           *string   `json:"model_name"`
	PolicyName          *string   `json:"policy_name"`
	Controller          *string   `json:"controller"`
	Description         *string   `json:"description"`
	GeneratePermissions bool      `json:"generate_permissions"`
	ServerSide          bool      `json:"server_side"`
	Details             *string   `json:"details"`
	CreatedAt           time.Time `json:"created_at"`
	UpdatedAt           time.Time `json:"updated_at"`
}

func (DataType) TableName() string { return "data_types" }

// DataTypeDetails holds the structured JSON stored in DataType.Details.
type DataTypeDetails struct {
	OrderColumn        string `json:"order_column,omitempty"`
	OrderDisplayColumn string `json:"order_display_column,omitempty"`
	OrderDirection     string `json:"order_direction,omitempty"`
	DefaultSearchKey   string `json:"default_search_key,omitempty"`
	Scope              string `json:"scope,omitempty"`
}

func (d *DataType) ParsedDetails() DataTypeDetails {
	var out DataTypeDetails
	if d.Details != nil && *d.Details != "" {
		_ = json.Unmarshal([]byte(*d.Details), &out)
	}
	return out
}

// DataRow represents a single field or relationship on a DataType (Voyager's data_rows table).
type DataRow struct {
	model.Model

	ID          int64   `json:"id"`
	DataTypeID  int64   `json:"data_type_id"`
	Field       string  `json:"field"`
	Type        string  `json:"type"`
	DisplayName string  `json:"display_name"`
	Required    bool    `json:"required"`
	Browse      bool    `json:"browse"`
	Read        bool    `json:"read"`
	Edit        bool    `json:"edit"`
	Add         bool    `json:"add"`
	Delete      bool    `json:"delete"`
	Details     *string `json:"details"`
	Order       int     `json:"order"`
}

func (DataRow) TableName() string { return "data_rows" }

// ParsedDetails returns DataRow.Details as a generic map for formfield/contenttype handlers.
func (r *DataRow) ParsedDetails() map[string]any {
	out := map[string]any{}
	if r.Details != nil && *r.Details != "" {
		_ = json.Unmarshal([]byte(*r.Details), &out)
	}
	return out
}
