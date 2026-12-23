package gopilot

import (
	"net/http"

	"go.laravel.com/web"

	"github.com/Thomello/gopilot/rbac"
)

// RequireAdmin mirrors Voyager's VoyagerAdminMiddleware (`admin.user`).
// Unauthenticated requests redirect to `<prefix>/login`; authenticated users without
// `browse_admin` permission receive 403 Forbidden.
type RequireAdmin struct {
	Engine *Engine
}

func (m RequireAdmin) Handle(r *web.Request, next web.Next) *web.Response {
	userID, ok := rbac.CurrentUserID(r)
	if !ok {
		return web.Redirect(m.Engine.Config.Prefix + "/login")
	}

	if !rbac.HasPermission(r, userID, "browse_admin") {
		return web.Abort(http.StatusForbidden)
	}

	return next(r)
}

// RequirePermission creates a route middleware enforcing a specific permission key
// (e.g. `browse_bread`, `browse_database`, `browse_media`, `browse_compass`).
func (e *Engine) RequirePermission(key string) web.MiddlewareFunc {
	return func(r *web.Request, next web.Next) *web.Response {
		userID, ok := rbac.CurrentUserID(r)
		if !ok {
			return web.Redirect(e.Config.Prefix + "/login")
		}
		if !rbac.HasPermission(r, userID, key) {
			return web.Abort(http.StatusForbidden)
		}
		return next(r)
	}
}
