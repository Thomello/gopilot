package gopilot

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
)

// Seeders returns GoPilot's default database seeders (VoyagerDatabaseSeeder equivalent).
func Seeders(eng *Engine) []laravel.Seeder {
	return []laravel.Seeder{
		{
			Name: "gopilot",
			Run: func(ctx context.Context) error {
				return SeedCore(ctx, eng)
			},
		},
	}
}

// SeedCore idempotently populates roles, permissions, admin menu, and default settings.
func SeedCore(ctx context.Context, eng *Engine) error {
	if err := seedRoles(ctx); err != nil {
		return err
	}
	if err := seedPermissions(ctx); err != nil {
		return err
	}
	if err := seedAdminMenu(ctx, eng.Config.Prefix); err != nil {
		return err
	}
	if err := seedSettings(ctx, eng.Config); err != nil {
		return err
	}
	if err := seedUsersBread(ctx); err != nil {
		return err
	}
	return nil
}

func seedUsersBread(ctx context.Context) error {
	if has, err := db.From(ctx).Schema().HasTable(ctx, "users"); err != nil || !has {
		return nil
	}
	if _, err := model.Query[models.DataType]().Where("slug", "=", "users").First(ctx); err == nil {
		return nil
	}

	icon := "users"
	desc := "Manage application users and administrator accounts."
	details := `{"order_column":"id","order_direction":"desc"}`
	dt := models.DataType{
		Name:                "users",
		Slug:                "users",
		DisplayNameSingular: "User",
		DisplayNamePlural:   "Users",
		Icon:                &icon,
		Description:         &desc,
		GeneratePermissions: true,
		ServerSide:          true,
		Details:             &details,
	}
	if err := model.Create(ctx, &dt); err != nil {
		return err
	}

	rows := []models.DataRow{
		{DataTypeID: dt.ID, Field: "id", Type: "number", DisplayName: "ID", Required: false, Browse: true, Read: true, Edit: false, Add: false, Delete: false, Order: 1},
		{DataTypeID: dt.ID, Field: "name", Type: "text", DisplayName: "Name", Required: true, Browse: true, Read: true, Edit: true, Add: true, Delete: true, Order: 2},
		{DataTypeID: dt.ID, Field: "email", Type: "text", DisplayName: "Email", Required: true, Browse: true, Read: true, Edit: true, Add: true, Delete: true, Order: 3},
		{DataTypeID: dt.ID, Field: "password", Type: "password", DisplayName: "Password", Required: false, Browse: false, Read: false, Edit: true, Add: true, Delete: false, Order: 4},
		{DataTypeID: dt.ID, Field: "created_at", Type: "timestamp", DisplayName: "Created At", Required: false, Browse: true, Read: true, Edit: false, Add: false, Delete: false, Order: 5},
	}
	for i := range rows {
		if err := model.Create(ctx, &rows[i]); err != nil {
			return err
		}
	}
	return nil
}

func seedRoles(ctx context.Context) error {
	defaults := []models.Role{
		{Name: "admin", DisplayName: "Administrator"},
		{Name: "user", DisplayName: "Normal User"},
	}
	for i := range defaults {
		if _, err := model.Query[models.Role]().Where("name", "=", defaults[i].Name).First(ctx); err != nil {
			if err := model.Create(ctx, &defaults[i]); err != nil {
				return err
			}
		}
	}
	return nil
}

func seedPermissions(ctx context.Context) error {
	var all []models.Permission

	for _, key := range rbac.GlobalPermissions {
		p, err := rbac.EnsurePermission(ctx, key, nil)
		if err != nil {
			return err
		}
		all = append(all, p)
	}

	coreTables := []string{"menus", "roles", "users", "settings"}
	for _, tbl := range coreTables {
		perms, err := rbac.GeneratePermissionsFor(ctx, tbl)
		if err != nil {
			return err
		}
		all = append(all, perms...)
	}

	return rbac.GrantPermissionsToRole(ctx, "admin", all)
}

func seedAdminMenu(ctx context.Context, prefix string) error {
	menu, err := model.Query[models.Menu]().Where("name", "=", "admin").First(ctx)
	if err != nil {
		menu = models.Menu{Name: "admin"}
		if err := model.Create(ctx, &menu); err != nil {
			return err
		}
	}

	count, _ := model.Query[models.MenuItem]().Where("menu_id", "=", menu.ID).Count(ctx)
	if count > 0 {
		// Upgrade legacy /admin/r/users link to dedicated /admin/users manager
		_, _ = db.Exec(ctx, "UPDATE menu_items SET url = ? WHERE menu_id = ? AND url = ?", prefix+"/users", menu.ID, prefix+"/r/users")
		return nil
	}

	strPtr := func(s string) *string { return &s }

	items := []models.MenuItem{
		{MenuID: menu.ID, Title: "Dashboard", URL: prefix, Target: "_self", IconClass: strPtr("dashboard"), Order: 1},
		{MenuID: menu.ID, Title: "Media", URL: prefix + "/media", Target: "_self", IconClass: strPtr("image"), Order: 2},
		{MenuID: menu.ID, Title: "Users", URL: prefix + "/users", Target: "_self", IconClass: strPtr("users"), Order: 3},
		{MenuID: menu.ID, Title: "Roles", URL: prefix + "/roles", Target: "_self", IconClass: strPtr("shield"), Order: 4},
		{MenuID: menu.ID, Title: "Menu Builder", URL: prefix + "/menus", Target: "_self", IconClass: strPtr("menu"), Order: 5},
		{MenuID: menu.ID, Title: "Database", URL: prefix + "/database", Target: "_self", IconClass: strPtr("database"), Order: 6},
		{MenuID: menu.ID, Title: "BREAD", URL: prefix + "/bread", Target: "_self", IconClass: strPtr("layers"), Order: 7},
		{MenuID: menu.ID, Title: "Compass", URL: prefix + "/compass", Target: "_self", IconClass: strPtr("compass"), Order: 8},
		{MenuID: menu.ID, Title: "Settings", URL: prefix + "/settings", Target: "_self", IconClass: strPtr("settings"), Order: 9},
	}

	for i := range items {
		if err := model.Create(ctx, &items[i]); err != nil {
			return err
		}
	}
	return nil
}

func seedSettings(ctx context.Context, cfg Config) error {
	strPtr := func(s string) *string { return &s }

	defaults := []models.Setting{
		{Key: "site.title", DisplayName: "Site Title", Value: strPtr("GoPilot"), Type: "text", Order: 1, Group: "Site"},
		{Key: "site.description", DisplayName: "Site Description", Value: strPtr("Powered by Laravel Go & GoPilot"), Type: "text", Order: 2, Group: "Site"},
		{Key: "site.logo", DisplayName: "Site Logo", Value: strPtr(""), Type: "image", Order: 3, Group: "Site"},
		{Key: "admin.title", DisplayName: "Admin Title", Value: strPtr("GoPilot"), Type: "text", Order: 1, Group: "Admin"},
		{Key: "admin.description", DisplayName: "Admin Description", Value: strPtr("Welcome to GoPilot — the missing admin for Laravel Go."), Type: "text", Order: 2, Group: "Admin"},
		{Key: "admin.primary_color", DisplayName: "Primary Accent Color", Value: strPtr(cfg.PrimaryColor), Type: "color", Order: 3, Group: "Admin"},
		{Key: "admin.sidebar_color", DisplayName: "Sidebar Color", Value: strPtr(cfg.SidebarColor), Type: "color", Order: 4, Group: "Admin"},
		{Key: "admin.icon_image", DisplayName: "Admin Icon Image", Value: strPtr(""), Type: "image", Order: 5, Group: "Admin"},
		{Key: "admin.bg_image", DisplayName: "Admin Login Background", Value: strPtr(""), Type: "image", Order: 6, Group: "Admin"},
		{Key: "admin.loader", DisplayName: "Admin Loader", Value: strPtr(""), Type: "image", Order: 7, Group: "Admin"},
	}

	for i := range defaults {
		if _, err := model.Query[models.Setting]().Where("key", "=", defaults[i].Key).First(ctx); err != nil {
			if err := model.Create(ctx, &defaults[i]); err != nil {
				return err
			}
		}
	}
	return nil
}
