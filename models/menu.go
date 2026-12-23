package models

import (
	"time"

	"go.laravel.com/model"
)

// Menu represents a named navigation menu (e.g., "admin", "main", "footer").
type Menu struct {
	model.Model

	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (Menu) TableName() string { return "menus" }

// MenuItem represents a single link or nested node inside a Menu.
type MenuItem struct {
	model.Model

	ID         int64     `json:"id"`
	MenuID     int64     `json:"menu_id"`
	Title      string    `json:"title"`
	URL        string    `json:"url"`
	Target     string    `json:"target"`
	IconClass  *string   `json:"icon_class"`
	Color      *string   `json:"color"`
	ParentID   *int64    `json:"parent_id"`
	Order      int       `json:"order"`
	Route      *string   `json:"route"`
	Parameters *string   `json:"parameters"`
	CreatedAt  time.Time `json:"created_at"`
	UpdatedAt  time.Time `json:"updated_at"`
}

func (MenuItem) TableName() string { return "menu_items" }

// MenuNode is a resolved nested tree node sent to Inertia/UI views.
type MenuNode struct {
	ID        int64      `json:"id"`
	MenuID    int64      `json:"menu_id"`
	Title     string     `json:"title"`
	URL       string     `json:"url"`
	Target    string     `json:"target"`
	IconClass string     `json:"icon_class"`
	Color     string     `json:"color,omitempty"`
	ParentID  *int64     `json:"parent_id"`
	Order     int        `json:"order"`
	Route     string     `json:"route,omitempty"`
	Children  []MenuNode `json:"children,omitempty"`
}
