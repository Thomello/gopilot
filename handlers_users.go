package gopilot

import (
	"context"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
)

type adminUserView struct {
	ID        int64    `json:"id"`
	Name      string   `json:"name"`
	Email     string   `json:"email"`
	Avatar    string   `json:"avatar"`
	Roles     []string `json:"roles"`
	RoleIDs   []int64  `json:"role_ids"`
	CreatedAt string   `json:"created_at"`
}

func (e *Engine) handleUsersIndex(r *web.Request) *web.Response {
	search := strings.TrimSpace(r.URL.Query().Get("q"))
	roleFilter := strings.TrimSpace(r.URL.Query().Get("role"))
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	const perPage = 15

	var where []string
	var args []any
	if search != "" {
		pattern := "%" + strings.ToLower(search) + "%"
		where = append(where, "(LOWER(u.name) LIKE ? OR LOWER(u.email) LIKE ?)")
		args = append(args, pattern, pattern)
	}

	sqlStr := "SELECT u.id, u.name, u.email, COALESCE(CAST(u.created_at AS CHAR), '') FROM users u"
	if len(where) > 0 {
		sqlStr += " WHERE " + strings.Join(where, " AND ")
	}
	sqlStr += " ORDER BY u.id DESC"

	rows, err := db.From(r).QueryContext(r, sqlStr, args...)
	if err != nil {
		// SQLite fallback (CAST AS TEXT instead of CHAR)
		sqlStr = strings.ReplaceAll(sqlStr, "AS CHAR", "AS TEXT")
		rows, err = db.From(r).QueryContext(r, sqlStr, args...)
		if err != nil {
			return web.Fail(err)
		}
	}
	defer rows.Close()

	allRoles, _ := model.Query[models.Role]().OrderBy("id").Get(r)
	roleByID := map[int64]models.Role{}
	for _, rl := range allRoles {
		roleByID[rl.ID] = rl
	}

	userRolesRows, _ := model.Query[models.UserRole]().Get(r)
	rolesByUser := map[int64][]models.Role{}
	for _, ur := range userRolesRows {
		if rl, ok := roleByID[ur.RoleID]; ok {
			rolesByUser[ur.UserID] = append(rolesByUser[ur.UserID], rl)
		}
	}

	matched := make([]adminUserView, 0)
	for rows.Next() {
		var u adminUserView
		if err := rows.Scan(&u.ID, &u.Name, &u.Email, &u.CreatedAt); err != nil {
			continue
		}
		matchedRole := roleFilter == ""
		for _, rl := range rolesByUser[u.ID] {
			u.Roles = append(u.Roles, rl.DisplayName)
			u.RoleIDs = append(u.RoleIDs, rl.ID)
			if strings.EqualFold(rl.Name, roleFilter) {
				matchedRole = true
			}
		}
		if matchedRole {
			matched = append(matched, u)
		}
	}

	total := len(matched)
	lastPage := (total + perPage - 1) / perPage
	if lastPage < 1 {
		lastPage = 1
	}
	if page > lastPage {
		page = lastPage
	}
	start := (page - 1) * perPage
	end := start + perPage
	if start > total {
		start = total
	}
	if end > total {
		end = total
	}
	users := matched[start:end]
	for i := range users {
		users[i].Avatar = e.userAvatar(r, users[i].ID)
	}

	currentID, _ := rbac.CurrentUserID(r)

	props := e.BaseProps(r)
	props["users"] = users
	props["allRoles"] = allRoles
	props["search"] = search
	props["roleFilter"] = roleFilter
	props["currentUserId"] = currentID
	props["pagination"] = map[string]int{
		"page":     page,
		"perPage":  perPage,
		"total":    total,
		"lastPage": lastPage,
	}
	return inertia.Render("Admin/Users/Index", props)
}

func (e *Engine) handleUsersCreate(r *web.Request) *web.Response {
	userID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, userID, "add_users") {
		return web.Abort(http.StatusForbidden)
	}

	allRoles, _ := model.Query[models.Role]().OrderBy("id").Get(r)
	props := e.BaseProps(r)
	props["mode"] = "create"
	props["user"] = adminUserView{Roles: []string{}, RoleIDs: []int64{}}
	props["allRoles"] = allRoles
	return inertia.Render("Admin/Users/Edit", props)
}

func (e *Engine) handleUsersStore(r *web.Request) *web.Response {
	userID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, userID, "add_users") {
		return web.Abort(http.StatusForbidden)
	}

	var body struct {
		Name     string  `json:"name"`
		Email    string  `json:"email"`
		Avatar   string  `json:"avatar"`
		Password string  `json:"password"`
		RoleIDs  []int64 `json:"role_ids"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	name := strings.TrimSpace(body.Name)
	email := strings.ToLower(strings.TrimSpace(body.Email))
	if name == "" || email == "" || strings.TrimSpace(body.Password) == "" {
		return web.Fail(&web.InputError{
			Fields: validation.Errors{
				{Field: "name", Messages: []string{"Name, email, and password are required."}},
			},
		})
	}

	hashed, err := hash.Make(r, body.Password)
	if err != nil {
		return web.Fail(err)
	}

	res, err := db.Exec(r,
		"INSERT INTO users (name, email, password, created_at, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
		name, email, hashed,
	)
	if err != nil {
		return web.Fail(err)
	}
	newID, _ := res.LastInsertId()
	if strings.TrimSpace(body.Avatar) != "" {
		e.saveUserAvatar(r, newID, body.Avatar)
	}
	_ = syncUserRoles(r, newID, body.RoleIDs)
	_ = e.RecordAudit(r, "users.create", "users", strconv.FormatInt(newID, 10), r.IP(), map[string]any{"email": email})

	inertia.Flash(r, "toast", fmt.Sprintf("User %q created.", name))
	return web.Redirect(e.Config.Prefix + "/users")
}

func (e *Engine) handleUsersEdit(r *web.Request) *web.Response {
	userID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, userID, "edit_users") {
		return web.Abort(http.StatusForbidden)
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	var u adminUserView
	err = db.From(r).QueryRowContext(r, "SELECT id, name, email, COALESCE(CAST(created_at AS CHAR), '') FROM users WHERE id = ?", id).Scan(&u.ID, &u.Name, &u.Email, &u.CreatedAt)
	if err != nil {
		err = db.From(r).QueryRowContext(r, "SELECT id, name, email, COALESCE(CAST(created_at AS TEXT), '') FROM users WHERE id = ?", id).Scan(&u.ID, &u.Name, &u.Email, &u.CreatedAt)
		if err != nil {
			return web.Abort(http.StatusNotFound)
		}
	}

	roleIDs, _ := rbac.UserRoleIDs(r, id)
	u.RoleIDs = roleIDs
	u.Avatar = e.userAvatar(r, id)
	allRoles, _ := model.Query[models.Role]().OrderBy("id").Get(r)

	props := e.BaseProps(r)
	props["mode"] = "edit"
	props["user"] = u
	props["allRoles"] = allRoles
	props["isSelf"] = id == userID
	return inertia.Render("Admin/Users/Edit", props)
}

func (e *Engine) handleUsersUpdate(r *web.Request) *web.Response {
	currentID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, currentID, "edit_users") {
		return web.Abort(http.StatusForbidden)
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	var body struct {
		Name     string  `json:"name"`
		Email    string  `json:"email"`
		Avatar   string  `json:"avatar"`
		Password string  `json:"password"`
		RoleIDs  []int64 `json:"role_ids"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	name := strings.TrimSpace(body.Name)
	email := strings.ToLower(strings.TrimSpace(body.Email))
	if name == "" || email == "" {
		return web.Fail(&web.InputError{
			Fields: validation.Errors{
				{Field: "name", Messages: []string{"Name and email are required."}},
			},
		})
	}

	if strings.TrimSpace(body.Password) != "" {
		hashed, err := hash.Make(r, body.Password)
		if err != nil {
			return web.Fail(err)
		}
		if _, err := db.Exec(r, "UPDATE users SET name = ?, email = ?, password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", name, email, hashed, id); err != nil {
			return web.Fail(err)
		}
	} else {
		if _, err := db.Exec(r, "UPDATE users SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", name, email, id); err != nil {
			return web.Fail(err)
		}
	}

	e.saveUserAvatar(r, id, body.Avatar)

	// Voyager UserController parity: prevent self-lockout by preserving own roles when editing yourself
	if id != currentID {
		_ = syncUserRoles(r, id, body.RoleIDs)
	}

	_ = e.RecordAudit(r, "users.update", "users", strconv.FormatInt(id, 10), r.IP(), map[string]any{"email": email})
	inertia.Flash(r, "toast", fmt.Sprintf("User %q updated.", name))
	return web.Redirect(e.Config.Prefix + "/users")
}

func (e *Engine) handleUsersDestroy(r *web.Request) *web.Response {
	currentID, _ := rbac.CurrentUserID(r)
	if !rbac.HasPermission(r, currentID, "delete_users") {
		return web.Abort(http.StatusForbidden)
	}

	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if id == currentID {
		inertia.Flash(r, "toast", "You cannot delete your own administrator account.")
		return web.Redirect(e.Config.Prefix + "/users")
	}

	_, _ = db.Table("user_roles").Where("user_id", "=", id).Delete(r)
	_, _ = db.Table("users").Where("id", "=", id).Delete(r)
	_ = e.RecordAudit(r, "users.delete", "users", strconv.FormatInt(id, 10), r.IP(), nil)

	inertia.Flash(r, "toast", "User deleted.")
	return web.Redirect(e.Config.Prefix + "/users")
}

func syncUserRoles(ctx context.Context, userID int64, roleIDs []int64) error {
	return db.Transaction(ctx, func(tx context.Context) error {
		if _, err := db.Table("user_roles").Where("user_id", "=", userID).Delete(tx); err != nil {
			return err
		}
		seen := map[int64]bool{}
		for _, rid := range roleIDs {
			if rid <= 0 || seen[rid] {
				continue
			}
			seen[rid] = true
			ur := models.UserRole{UserID: userID, RoleID: rid}
			if err := model.Create(tx, &ur); err != nil {
				return err
			}
		}
		return nil
	})
}
