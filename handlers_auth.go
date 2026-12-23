package gopilot

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/db"
	"go.laravel.com/hash"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/rate"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
)

type loginForm struct {
	Email    string `json:"email" transform:"lowercase"`
	Password string `json:"password"`
	Remember bool   `json:"remember"`
}

func (f *loginForm) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required, rule.Email),
		rule.Field(&f.Password, rule.Required),
	)
}

func (e *Engine) handleShowLogin(r *web.Request) *web.Response {
	if userID, ok := rbac.CurrentUserID(r); ok && rbac.HasPermission(r, userID, "browse_admin") {
		return web.Redirect(e.Config.Prefix)
	}

	settings := e.SettingsMap(r)
	return inertia.Render("Admin/Login", inertia.Props{
		"prefix":   e.Config.Prefix,
		"version":  Version,
		"branding": e.BrandingFromSettings(settings),
	})
}

func (e *Engine) handleAttemptLogin(r *web.Request) *web.Response {
	form, err := r.Validate[loginForm]()
	if err != nil {
		return web.Fail(err)
	}

	limit := rate.PerMinute(5)
	key := "gopilot-login:" + strings.ToLower(form.Email) + "|" + r.IPNetwork()
	if _, err := rate.Check(r, key, limit); err != nil {
		if tooMany, ok := errors.AsType[*rate.TooManyAttemptsError](err); ok {
			return web.Fail(tooMany.On("email", "Too many login attempts. Please try again shortly."))
		}
		return web.Fail(err)
	}

	if err := auth.Attempt(r, form.Email, form.Password, form.Remember); err != nil {
		_ = rate.Hit(r, key, limit)
		return web.Fail(err)
	}

	userID, ok := rbac.CurrentUserID(r)
	if !ok || !rbac.HasPermission(r, userID, "browse_admin") {
		_ = auth.Logout(r)
		return web.Fail(&web.InputError{
			Fields: validation.Errors{
				{Field: "email", Messages: []string{"This account does not have GoPilot administrator access."}},
			},
		})
	}

	_ = rate.Clear(r, key)
	_ = e.RecordAudit(r, "auth.login", "auth", "", r.IP(), map[string]any{"email": form.Email})
	return web.Redirect(e.Config.Prefix)
}

func (e *Engine) handleLogout(r *web.Request) *web.Response {
	_ = e.RecordAudit(r, "auth.logout", "auth", "", r.IP(), nil)
	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}
	inertia.ClearHistory(r)
	return web.Redirect(e.Config.Prefix + "/login")
}

func (e *Engine) handleProfileShow(r *web.Request) *web.Response {
	userID, ok := rbac.CurrentUserID(r)
	if !ok {
		return web.Redirect(e.Config.Prefix + "/login")
	}

	var (
		id    int64
		name  string
		email string
	)
	if err := db.From(r).QueryRowContext(r, "SELECT id, name, email FROM users WHERE id = ?", userID).Scan(&id, &name, &email); err != nil {
		return web.Fail(err)
	}

	rows, _ := db.From(r).QueryContext(r,
		"SELECT r.display_name FROM roles r INNER JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = ?",
		userID,
	)
	var roles []string
	if rows != nil {
		defer rows.Close()
		for rows.Next() {
			var dn string
			if rows.Scan(&dn) == nil {
				roles = append(roles, dn)
			}
		}
	}

	props := e.BaseProps(r)
	props["profile"] = map[string]any{
		"id":     id,
		"name":   name,
		"email":  email,
		"avatar": e.userAvatar(r, userID),
		"roles":  roles,
	}
	return inertia.Render("Admin/Profile", props)
}

func (e *Engine) userAvatar(ctx context.Context, userID int64) string {
	if userID <= 0 {
		return ""
	}
	if has, err := db.From(ctx).Schema().HasColumn(ctx, "users", "avatar"); err == nil && has {
		var av *string
		if db.From(ctx).QueryRowContext(ctx, "SELECT avatar FROM users WHERE id = ?", userID).Scan(&av) == nil && av != nil && *av != "" {
			return *av
		}
	}
	return e.Setting(ctx, fmt.Sprintf("user.avatar.%d", userID), "")
}

func (e *Engine) saveUserAvatar(ctx context.Context, userID int64, avatarURL string) {
	if has, err := db.From(ctx).Schema().HasColumn(ctx, "users", "avatar"); err == nil && has {
		_, _ = db.Exec(ctx, "UPDATE users SET avatar = ? WHERE id = ?", avatarURL, userID)
		return
	}
	key := fmt.Sprintf("user.avatar.%d", userID)
	val := avatarURL
	if existing, err := model.Query[models.Setting]().Where("key", "=", key).First(ctx); err == nil {
		existing.Value = &val
		_ = model.Save(ctx, &existing)
	} else {
		s := models.Setting{
			Key:         key,
			DisplayName: fmt.Sprintf("User %d Avatar", userID),
			Value:       &val,
			Type:        "image",
			Order:       999,
			Group:       "Internal",
		}
		_ = model.Create(ctx, &s)
	}
	_ = e.Events.Dispatch(ctx, events.SettingUpdated, key)
}

func (e *Engine) handleProfileUpdate(r *web.Request) *web.Response {
	userID, ok := rbac.CurrentUserID(r)
	if !ok {
		return web.Redirect(e.Config.Prefix + "/login")
	}

	var body struct {
		Name     string `json:"name"`
		Email    string `json:"email"`
		Password string `json:"password"`
		Avatar   string `json:"avatar"`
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
		if _, err := db.Exec(r, "UPDATE users SET name = ?, email = ?, password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", name, email, hashed, userID); err != nil {
			return web.Fail(err)
		}
	} else {
		if _, err := db.Exec(r, "UPDATE users SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", name, email, userID); err != nil {
			return web.Fail(err)
		}
	}

	e.saveUserAvatar(r, userID, strings.TrimSpace(body.Avatar))

	_ = e.RecordAudit(r, "profile.update", "users", "", r.IP(), nil)
	inertia.Flash(r, "toast", "Profile updated successfully.")
	return web.Redirect(e.Config.Prefix + "/profile")
}
