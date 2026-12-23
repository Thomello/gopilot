package gopilot

import (
	"errors"
	"strings"

	"go.laravel.com/auth"
	"go.laravel.com/inertia"
	"go.laravel.com/rate"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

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

	limit := rate.PerMinute(10)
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
	return web.Redirect(e.Config.Prefix)
}

func (e *Engine) handleLogout(r *web.Request) *web.Response {
	if err := auth.Logout(r); err != nil {
		return web.Fail(err)
	}
	inertia.ClearHistory(r)
	return web.Redirect(e.Config.Prefix + "/login")
}
