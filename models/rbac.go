package models

import (
	"time"

	"go.laravel.com/model"
)

// Role mirrors Voyager's roles table.
type Role struct {
	model.Model

	ID          int64     `json:"id"`
	Name        string    `json:"name"`
	DisplayName string    `json:"display_name"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

func (Role) TableName() string { return "roles" }

// Permission mirrors Voyager's permissions table (key + optional table_name).
type Permission struct {
	model.Model

	ID        int64     `json:"id"`
	Key       string    `json:"key"`
	Table     *string   `db:"table_name" json:"table_name"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (Permission) TableName() string { return "permissions" }

// PermissionRole is the pivot linking roles and permissions.
type PermissionRole struct {
	model.Model

	ID           int64     `json:"id"`
	PermissionID int64     `json:"permission_id"`
	RoleID       int64     `json:"role_id"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

func (PermissionRole) TableName() string { return "permission_role" }

// UserRole is the pivot linking users to one or more roles.
type UserRole struct {
	model.Model

	ID        int64     `json:"id"`
	UserID    int64     `json:"user_id"`
	RoleID    int64     `json:"role_id"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (UserRole) TableName() string { return "user_roles" }
