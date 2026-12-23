package models

import (
	"time"

	"go.laravel.com/model"
)

// Translation mirrors Voyager's translations table for multilingual BREAD fields.
type Translation struct {
	model.Model

	ID         int64     `json:"id"`
	Table      string    `db:"table_name" json:"table_name"`
	ColumnName string    `json:"column_name"`
	ForeignKey int64     `json:"foreign_key"`
	Locale     string    `json:"locale"`
	Value      string    `json:"value"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

func (Translation) TableName() string { return "translations" }

// AuditLog records administrative actions for Compass / Diagnostics.
type AuditLog struct {
	model.Model

	ID         int64     `json:"id"`
	ActorID    *int64    `json:"actor_id"`
	ActorEmail *string   `json:"actor_email"`
	Action     string    `json:"action"`
	Resource   string    `json:"resource"`
	RecordID   *string   `json:"record_id"`
	IPAddress  *string   `json:"ip_address"`
	Metadata   *string   `json:"metadata"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

func (AuditLog) TableName() string { return "admin_audit_logs" }
