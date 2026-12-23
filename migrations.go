package gopilot

import (
	"context"

	"go.laravel.com/db"
	"go.laravel.com/schema"
)

// Migrations returns all GoPilot database migrations in dependency order,
// mirroring Voyager's full schema (BREAD, Menus, RBAC, Settings, Translations, Audit).
func Migrations() []db.Migration {
	return []db.Migration{
		{Name: "2026_01_01_000001_gopilot_create_roles_and_permissions_tables", Run: migrateRolesAndPermissions},
		{Name: "2026_01_01_000002_gopilot_create_data_types_and_rows_tables", Run: migrateDataTypesAndRows},
		{Name: "2026_01_01_000003_gopilot_create_menus_tables", Run: migrateMenus},
		{Name: "2026_01_01_000004_gopilot_create_settings_table", Run: migrateSettings},
		{Name: "2026_01_01_000005_gopilot_create_translations_table", Run: migrateTranslations},
		{Name: "2026_01_01_000006_gopilot_create_audit_logs_table", Run: migrateAuditLogs},
	}
}

func migrateRolesAndPermissions(ctx context.Context) error {
	if err := schema.Create(ctx, "roles", func(table *schema.Blueprint) {
		table.ID()
		table.String("name").Unique()
		table.String("display_name")
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "permissions", func(table *schema.Blueprint) {
		table.ID()
		table.String("key").Unique()
		table.String("table_name").Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}

	if err := schema.Create(ctx, "permission_role", func(table *schema.Blueprint) {
		table.ID()
		table.BigInteger("permission_id")
		table.BigInteger("role_id")
		table.Timestamps()
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "user_roles", func(table *schema.Blueprint) {
		table.ID()
		table.BigInteger("user_id")
		table.BigInteger("role_id")
		table.Timestamps()
	})
}

func migrateDataTypesAndRows(ctx context.Context) error {
	if err := schema.Create(ctx, "data_types", func(table *schema.Blueprint) {
		table.ID()
		table.String("name").Unique()
		table.String("slug").Unique()
		table.String("display_name_singular")
		table.String("display_name_plural")
		table.String("icon").Nullable()
		table.String("model_name").Nullable()
		table.String("policy_name").Nullable()
		table.String("controller").Nullable()
		table.String("description").Nullable()
		table.Boolean("generate_permissions").Default(false)
		table.Boolean("server_side").Default(false)
		table.Text("details").Nullable()
		table.Timestamps()
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "data_rows", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("data_type_id").Constrained().CascadeOnDelete()
		table.String("field")
		table.String("type")
		table.String("display_name")
		table.Boolean("required").Default(false)
		table.Boolean("browse").Default(true)
		table.Boolean("read").Default(true)
		table.Boolean("edit").Default(true)
		table.Boolean("add").Default(true)
		table.Boolean("delete").Default(true)
		table.Text("details").Nullable()
		table.Integer("order").Default(1)
	})
}

func migrateMenus(ctx context.Context) error {
	if err := schema.Create(ctx, "menus", func(table *schema.Blueprint) {
		table.ID()
		table.String("name").Unique()
		table.Timestamps()
	}); err != nil {
		return err
	}

	return schema.Create(ctx, "menu_items", func(table *schema.Blueprint) {
		table.ID()
		table.ForeignID("menu_id").Constrained().CascadeOnDelete()
		table.String("title")
		table.String("url").Default("")
		table.String("target").Default("_self")
		table.String("icon_class").Nullable()
		table.String("color").Nullable()
		table.BigInteger("parent_id").Nullable()
		table.Integer("order").Default(0)
		table.String("route").Nullable()
		table.Text("parameters").Nullable()
		table.Timestamps()
	})
}

func migrateSettings(ctx context.Context) error {
	return schema.Create(ctx, "settings", func(table *schema.Blueprint) {
		table.ID()
		table.String("key").Unique()
		table.String("display_name")
		table.Text("value").Nullable()
		table.Text("details").Nullable()
		table.String("type").Default("text")
		table.Integer("order").Default(1)
		table.String("group").Default("Site")
	})
}

func migrateTranslations(ctx context.Context) error {
	return schema.Create(ctx, "translations", func(table *schema.Blueprint) {
		table.ID()
		table.String("table_name")
		table.String("column_name")
		table.BigInteger("foreign_key")
		table.String("locale")
		table.Text("value")
		table.Timestamps()
	})
}

func migrateAuditLogs(ctx context.Context) error {
	return schema.Create(ctx, "admin_audit_logs", func(table *schema.Blueprint) {
		table.ID()
		table.BigInteger("actor_id").Nullable()
		table.String("actor_email").Nullable()
		table.String("action")
		table.String("resource")
		table.String("record_id").Nullable()
		table.String("ip_address").Nullable()
		table.Text("metadata").Nullable()
		table.Timestamps()
	})
}
