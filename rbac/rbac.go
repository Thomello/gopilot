package rbac

import (
	"context"
	"strconv"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"github.com/Thomello/gopilot/models"
)

// Core global permissions matching Laravel Voyager's VoyagerServiceProvider::$gates.
var GlobalPermissions = []string{
	"browse_admin",
	"browse_bread",
	"browse_database",
	"browse_media",
	"browse_compass",
}

// BreadAbilities are the 5 standard permissions generated per BREAD table.
var BreadAbilities = []string{"browse", "read", "edit", "add", "delete"}

// CurrentUserID extracts the authenticated user's numeric ID from context via go.laravel.com/auth.
func CurrentUserID(ctx context.Context) (int64, bool) {
	raw := strings.TrimSpace(auth.ID(ctx))
	if raw == "" {
		return 0, false
	}
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id <= 0 {
		return 0, false
	}
	return id, true
}

// GeneratePermissionsFor idempotently creates browse/read/edit/add/delete permissions
// for tableName (mirroring Voyager's Permission::generateFor($table_name)).
func GeneratePermissionsFor(ctx context.Context, tableName string) ([]models.Permission, error) {
	tableName = strings.TrimSpace(tableName)
	var created []models.Permission

	for _, ability := range BreadAbilities {
		key := ability + "_" + tableName
		perm, err := EnsurePermission(ctx, key, &tableName)
		if err != nil {
			return nil, err
		}
		created = append(created, perm)
	}
	return created, nil
}

// EnsurePermission finds or creates a permission by key.
func EnsurePermission(ctx context.Context, key string, tableName *string) (models.Permission, error) {
	existing, err := model.Query[models.Permission]().Where("key", "=", key).First(ctx)
	if err == nil {
		return existing, nil
	}
	p := models.Permission{
		Key:   key,
		Table: tableName,
	}
	if err := model.Create(ctx, &p); err != nil {
		return models.Permission{}, err
	}
	return p, nil
}

// RemovePermissionsFor deletes all permissions belonging to tableName.
func RemovePermissionsFor(ctx context.Context, tableName string) error {
	perms, err := model.Query[models.Permission]().Where("table_name", "=", tableName).Get(ctx)
	if err != nil {
		return err
	}
	for _, p := range perms {
		_, _ = db.Table("permission_role").Where("permission_id", "=", p.ID).Delete(ctx)
		_, _ = db.Table("permissions").Where("id", "=", p.ID).Delete(ctx)
	}
	return nil
}

// GrantPermissionsToRole attaches permissions to roleName (e.g. "admin") idempotently.
func GrantPermissionsToRole(ctx context.Context, roleName string, perms []models.Permission) error {
	role, err := model.Query[models.Role]().Where("name", "=", roleName).First(ctx)
	if err != nil {
		return err
	}
	for _, p := range perms {
		count, _ := model.Query[models.PermissionRole]().
			Where("role_id", "=", role.ID).
			Where("permission_id", "=", p.ID).
			Count(ctx)
		if count == 0 {
			pr := models.PermissionRole{
				PermissionID: p.ID,
				RoleID:       role.ID,
			}
			if err := model.Create(ctx, &pr); err != nil {
				return err
			}
		}
	}
	return nil
}

// AssignRole assigns roleName to userID in user_roles idempotently.
func AssignRole(ctx context.Context, userID int64, roleName string) error {
	role, err := model.Query[models.Role]().Where("name", "=", roleName).First(ctx)
	if err != nil {
		return err
	}
	count, _ := model.Query[models.UserRole]().
		Where("user_id", "=", userID).
		Where("role_id", "=", role.ID).
		Count(ctx)
	if count > 0 {
		return nil
	}
	ur := models.UserRole{
		UserID: userID,
		RoleID: role.ID,
	}
	return model.Create(ctx, &ur)
}

// UserRoleIDs returns all role IDs attached to userID via user_roles (and optional users.role_id if present).
func UserRoleIDs(ctx context.Context, userID int64) ([]int64, error) {
	rows, err := model.Query[models.UserRole]().Where("user_id", "=", userID).Get(ctx)
	if err != nil {
		return nil, err
	}
	seen := map[int64]bool{}
	var ids []int64
	for _, r := range rows {
		if !seen[r.RoleID] {
			seen[r.RoleID] = true
			ids = append(ids, r.RoleID)
		}
	}

	// Also honor Voyager's optional primary users.role_id column if the host app added it.
	if hasCol, err := db.From(ctx).Schema().HasColumn(ctx, "users", "role_id"); err == nil && hasCol {
		type roleIDRow struct {
			RoleID *int64 `db:"role_id"`
		}
		if row, err := db.SelectOne[roleIDRow](ctx, "SELECT role_id FROM users WHERE id = ?", userID); err == nil && row.RoleID != nil && *row.RoleID > 0 {
			if !seen[*row.RoleID] {
				ids = append(ids, *row.RoleID)
			}
		}
	}

	return ids, nil
}

// HasRole returns true if userID holds roleName.
func HasRole(ctx context.Context, userID int64, roleName string) bool {
	role, err := model.Query[models.Role]().Where("name", "=", strings.TrimSpace(roleName)).First(ctx)
	if err != nil {
		return false
	}
	ids, err := UserRoleIDs(ctx, userID)
	if err != nil {
		return false
	}
	for _, id := range ids {
		if id == role.ID {
			return true
		}
	}
	return false
}

// UserPermissions returns a map of all permission keys granted to userID across all their roles.
func UserPermissions(ctx context.Context, userID int64) map[string]bool {
	out := map[string]bool{}
	roleIDs, err := UserRoleIDs(ctx, userID)
	if err != nil || len(roleIDs) == 0 {
		return out
	}

	type permKeyRow struct {
		Key string `db:"key"`
	}
	rows, err := db.Select[permKeyRow](ctx,
		"SELECT DISTINCT p.key FROM permissions p INNER JOIN permission_role pr ON pr.permission_id = p.id WHERE pr.role_id IN (?)",
		db.In(roleIDs),
	)
	if err != nil {
		return out
	}
	for _, r := range rows {
		out[r.Key] = true
	}
	return out
}

// HasPermission returns true if userID has the given permission key.
func HasPermission(ctx context.Context, userID int64, key string) bool {
	perms := UserPermissions(ctx, userID)
	return perms[key]
}

// SyncRolePermissions replaces all permissions on roleID with permissionIDs inside a transaction.
func SyncRolePermissions(ctx context.Context, roleID int64, permissionIDs []int64) error {
	return db.Transaction(ctx, func(tx context.Context) error {
		if _, err := db.Table("permission_role").Where("role_id", "=", roleID).Delete(tx); err != nil {
			return err
		}
		seen := map[int64]bool{}
		for _, pid := range permissionIDs {
			if pid <= 0 || seen[pid] {
				continue
			}
			seen[pid] = true
			pr := models.PermissionRole{
				PermissionID: pid,
				RoleID:       roleID,
			}
			if err := model.Create(tx, &pr); err != nil {
				return err
			}
		}
		return nil
	})
}
