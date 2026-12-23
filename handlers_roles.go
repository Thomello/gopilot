package gopilot

import (
	"context"
	"fmt"
	"net/http"
	"sort"
	"strconv"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
)

type roleForm struct {
	Name          string  `json:"name" transform:"lowercase"`
	DisplayName   string  `json:"display_name"`
	PermissionIDs []int64 `json:"permission_ids"`
}

func (f *roleForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required, rule.Max(64)),
		rule.Field(&f.DisplayName, rule.Required, rule.Max(120)),
	)
}

type permissionGroup struct {
	Group       string              `json:"group"`
	Permissions []models.Permission `json:"permissions"`
}

func groupedPermissions(r *web.Request) []permissionGroup {
	perms, _ := model.Query[models.Permission]().OrderBy("id").Get(r)
	byGroup := map[string][]models.Permission{}
	for _, p := range perms {
		g := "General"
		if p.Table != nil && strings.TrimSpace(*p.Table) != "" {
			g = *p.Table
		}
		byGroup[g] = append(byGroup[g], p)
	}

	keys := make([]string, 0, len(byGroup))
	for k := range byGroup {
		keys = append(keys, k)
	}
	sort.Slice(keys, func(i, j int) bool {
		if keys[i] == "General" {
			return true
		}
		if keys[j] == "General" {
			return false
		}
		return keys[i] < keys[j]
	})

	groups := make([]permissionGroup, 0, len(keys))
	for _, k := range keys {
		groups = append(groups, permissionGroup{
			Group:       k,
			Permissions: byGroup[k],
		})
	}
	return groups
}

func (e *Engine) handleRolesIndex(r *web.Request) *web.Response {
	roles, err := model.Query[models.Role]().OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	type roleSummary struct {
		models.Role
		PermissionCount int64 `json:"permission_count"`
		UserCount       int64 `json:"user_count"`
	}
	summaries := make([]roleSummary, 0, len(roles))
	for _, role := range roles {
		permCnt, _ := model.Query[models.PermissionRole]().Where("role_id", "=", role.ID).Count(r)
		userCnt, _ := model.Query[models.UserRole]().Where("role_id", "=", role.ID).Count(r)
		summaries = append(summaries, roleSummary{
			Role:            role,
			PermissionCount: int64(permCnt),
			UserCount:       int64(userCnt),
		})
	}

	props := e.BaseProps(r)
	props["roles"] = summaries
	return inertia.Render("Admin/Roles/Index", props)
}

func (e *Engine) handleRolesCreate(r *web.Request) *web.Response {
	userID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, userID, "add_roles") {
		return web.Abort(http.StatusForbidden)
	}

	props := e.BaseProps(r)
	props["mode"] = "create"
	props["role"] = models.Role{}
	props["selectedPermissionIds"] = []int64{}
	props["permissionGroups"] = groupedPermissions(r)
	return inertia.Render("Admin/Roles/Edit", props)
}

func (e *Engine) handleRolesStore(r *web.Request) *web.Response {
	userID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, userID, "add_roles") {
		return web.Abort(http.StatusForbidden)
	}

	form, err := r.Validate[roleForm]()
	if err != nil {
		return web.Fail(err)
	}

	role := models.Role{
		Name:        strings.TrimSpace(form.Name),
		DisplayName: strings.TrimSpace(form.DisplayName),
	}
	if err := model.Create(r, &role); err != nil {
		return web.Fail(err)
	}
	if err := rbac.SyncRolePermissions(r, role.ID, form.PermissionIDs); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", fmt.Sprintf("Role %q created.", role.DisplayName))
	return web.Redirect(e.Config.Prefix + "/roles")
}

func (e *Engine) handleRolesEdit(r *web.Request) *web.Response {
	userID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, userID, "edit_roles") {
		return web.Abort(http.StatusForbidden)
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	role, err := model.Query[models.Role]().Where("id", "=", id).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	pivots, _ := model.Query[models.PermissionRole]().Where("role_id", "=", role.ID).Get(r)
	selected := make([]int64, 0, len(pivots))
	for _, p := range pivots {
		selected = append(selected, p.PermissionID)
	}

	props := e.BaseProps(r)
	props["mode"] = "edit"
	props["role"] = role
	props["selectedPermissionIds"] = selected
	props["permissionGroups"] = groupedPermissions(r)
	return inertia.Render("Admin/Roles/Edit", props)
}

func (e *Engine) handleRolesUpdate(r *web.Request) *web.Response {
	userID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, userID, "edit_roles") {
		return web.Abort(http.StatusForbidden)
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	role, err := model.Query[models.Role]().Where("id", "=", id).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	form, err := r.Validate[roleForm]()
	if err != nil {
		return web.Fail(err)
	}

	role.Name = strings.TrimSpace(form.Name)
	role.DisplayName = strings.TrimSpace(form.DisplayName)
	if err := model.Save(r, &role); err != nil {
		return web.Fail(err)
	}
	if err := rbac.SyncRolePermissions(r, role.ID, form.PermissionIDs); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", fmt.Sprintf("Role %q updated.", role.DisplayName))
	return web.Redirect(e.Config.Prefix + "/roles")
}

func (e *Engine) handleRolesDestroy(r *web.Request) *web.Response {
	userID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, userID, "delete_roles") {
		return web.Abort(http.StatusForbidden)
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	role, err := model.Query[models.Role]().Where("id", "=", id).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if role.Name == "admin" {
		inertia.Flash(r, "toast", "The core admin role cannot be deleted.")
		return web.Redirect(e.Config.Prefix + "/roles")
	}

	if err := db.Transaction(r, func(tx context.Context) error {
		if _, err := db.Table("permission_role").Where("role_id", "=", role.ID).Delete(tx); err != nil {
			return err
		}
		if _, err := db.Table("user_roles").Where("role_id", "=", role.ID).Delete(tx); err != nil {
			return err
		}
		_, err := db.Table("roles").Where("id", "=", role.ID).Delete(tx)
		return err
	}); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", fmt.Sprintf("Role %q deleted.", role.DisplayName))
	return web.Redirect(e.Config.Prefix + "/roles")
}
