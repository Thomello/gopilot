package gopilot

import (
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"
)

// registerRoutes mounts all GoPilot admin routes under e.Config.Prefix (default "/admin").
func (e *Engine) registerRoutes(route *routing.Router, _ *config.Config) {
	prefix := e.Config.Prefix

	// Public Admin Auth Routes (go.laravel.com already serves /storage/{path...})
	route.Get(prefix+"/login", e.handleShowLogin).Name("gopilot.login")
	route.Post(prefix+"/login", e.handleAttemptLogin).Name("gopilot.postlogin")

	// Protected Admin Group (RequireAdmin middleware)
	route.Middleware(RequireAdmin{Engine: e}).Group(func(admin *routing.Router) {
		admin.Get(prefix, e.handleDashboard).Name("gopilot.dashboard")
		admin.Post(prefix+"/widgets", e.handleDashboardWidgetStore).Name("gopilot.widgets.store")
		admin.Delete(prefix+"/widgets/{id}", e.handleDashboardWidgetDestroy).Name("gopilot.widgets.destroy")
		admin.Get(prefix+"/profile", e.handleProfileShow).Name("gopilot.profile")
		admin.Patch(prefix+"/profile", e.handleProfileUpdate).Name("gopilot.profile.update")
		admin.Post(prefix+"/logout", e.handleLogout).Name("gopilot.logout")

		// Users Management (Voyager UserController parity)
		admin.Middleware(e.RequirePermission("browse_users")).Group(func(r *routing.Router) {
			r.Get(prefix+"/users", e.handleUsersIndex).Name("gopilot.users.index")
			r.Get(prefix+"/users/create", e.handleUsersCreate).Name("gopilot.users.create")
			r.Post(prefix+"/users", e.handleUsersStore).Name("gopilot.users.store")
			r.Get(prefix+"/users/{id}/edit", e.handleUsersEdit).Name("gopilot.users.edit")
			r.Put(prefix+"/users/{id}", e.handleUsersUpdate).Name("gopilot.users.update")
			r.Delete(prefix+"/users/{id}", e.handleUsersDestroy).Name("gopilot.users.destroy")
		})

		// Roles & Permissions (RBAC)
		admin.Middleware(e.RequirePermission("browse_roles")).Group(func(r *routing.Router) {
			r.Get(prefix+"/roles", e.handleRolesIndex).Name("gopilot.roles.index")
			r.Get(prefix+"/roles/create", e.handleRolesCreate).Name("gopilot.roles.create")
			r.Post(prefix+"/roles", e.handleRolesStore).Name("gopilot.roles.store")
			r.Get(prefix+"/roles/{id}/edit", e.handleRolesEdit).Name("gopilot.roles.edit")
			r.Put(prefix+"/roles/{id}", e.handleRolesUpdate).Name("gopilot.roles.update")
			r.Delete(prefix+"/roles/{id}", e.handleRolesDestroy).Name("gopilot.roles.destroy")
		})

		// Database Schema Manager
		admin.Middleware(e.RequirePermission("browse_database")).Group(func(r *routing.Router) {
			r.Get(prefix+"/database", e.handleDatabaseIndex).Name("gopilot.database.index")
			r.Get(prefix+"/database/create", e.handleDatabaseCreate).Name("gopilot.database.create")
			r.Post(prefix+"/database", e.handleDatabaseStore).Name("gopilot.database.store")
			r.Get(prefix+"/database/{table}", e.handleDatabaseShow).Name("gopilot.database.show")
			r.Get(prefix+"/database/{table}/export", e.handleDatabaseExport).Name("gopilot.database.export")
			r.Get(prefix+"/database/{table}/edit", e.handleDatabaseEdit).Name("gopilot.database.edit")
			r.Put(prefix+"/database/{table}", e.handleDatabaseUpdate).Name("gopilot.database.update")
			r.Delete(prefix+"/database/{table}", e.handleDatabaseDestroy).Name("gopilot.database.destroy")
		})

		// BREAD Builder
		admin.Middleware(e.RequirePermission("browse_bread")).Group(func(r *routing.Router) {
			r.Get(prefix+"/bread", e.handleBreadBuilderIndex).Name("gopilot.bread.index")
			r.Get(prefix+"/bread/{table}/edit", e.handleBreadBuilderEdit).Name("gopilot.bread.edit")
			r.Post(prefix+"/bread/{table}", e.handleBreadBuilderSave).Name("gopilot.bread.save")
			r.Delete(prefix+"/bread/{id}", e.handleBreadBuilderDestroy).Name("gopilot.bread.destroy")
		})

		// Dynamic BREAD Runtime Routes (/admin/r/{slug}/*)
		admin.Get(prefix+"/r/{slug}", e.handleBreadBrowse).Name("gopilot.r.browse")
		admin.Get(prefix+"/r/{slug}/export", e.handleBreadExport).Name("gopilot.r.export")
		admin.Get(prefix+"/r/{slug}/create", e.handleBreadCreate).Name("gopilot.r.create")
		admin.Post(prefix+"/r/{slug}", e.handleBreadStore).Name("gopilot.r.store")
		admin.Post(prefix+"/r/{slug}/action", e.handleBreadBulkAction).Name("gopilot.r.action")
		admin.Post(prefix+"/r/{slug}/order", e.handleBreadOrderUpdate).Name("gopilot.r.order")
		admin.Get(prefix+"/r/{slug}/relation", e.handleBreadRelation).Name("gopilot.r.relation")
		admin.Get(prefix+"/r/{slug}/{id}", e.handleBreadRead).Name("gopilot.r.read")
		admin.Get(prefix+"/r/{slug}/{id}/edit", e.handleBreadEdit).Name("gopilot.r.edit")
		admin.Put(prefix+"/r/{slug}/{id}", e.handleBreadUpdate).Name("gopilot.r.update")
		admin.Patch(prefix+"/r/{slug}/{id}", e.handleBreadUpdate)
		admin.Delete(prefix+"/r/{slug}/{id}", e.handleBreadDestroy).Name("gopilot.r.destroy")
		admin.Post(prefix+"/r/{slug}/{id}/restore", e.handleBreadRestore).Name("gopilot.r.restore")
		admin.Post(prefix+"/r/{slug}/{id}/duplicate", e.handleBreadDuplicate).Name("gopilot.r.duplicate")

		// Menus Builder
		admin.Middleware(e.RequirePermission("browse_menus")).Group(func(r *routing.Router) {
			r.Get(prefix+"/menus", e.handleMenusIndex).Name("gopilot.menus.index")
			r.Post(prefix+"/menus", e.handleMenusStore).Name("gopilot.menus.store")
			r.Delete(prefix+"/menus/{menu}", e.handleMenusDestroy).Name("gopilot.menus.destroy")
			r.Get(prefix+"/menus/{menu}/builder", e.handleMenuBuilder).Name("gopilot.menus.builder")
			r.Post(prefix+"/menus/{menu}/order", e.handleMenuOrder).Name("gopilot.menus.order")
			r.Post(prefix+"/menus/{menu}/item", e.handleMenuItemAdd).Name("gopilot.menus.item.add")
			r.Put(prefix+"/menus/{menu}/item", e.handleMenuItemUpdate).Name("gopilot.menus.item.update")
			r.Delete(prefix+"/menus/{menu}/item/{id}", e.handleMenuItemDestroy).Name("gopilot.menus.item.destroy")
		})

		// Grouped Settings & Branding
		admin.Middleware(e.RequirePermission("browse_settings")).Group(func(r *routing.Router) {
			r.Get(prefix+"/settings", e.handleSettingsIndex).Name("gopilot.settings.index")
			r.Post(prefix+"/settings", e.handleSettingsStore).Name("gopilot.settings.store")
			r.Put(prefix+"/settings", e.handleSettingsUpdate).Name("gopilot.settings.update")
			r.Delete(prefix+"/settings/{id}", e.handleSettingsDestroy).Name("gopilot.settings.destroy")
			r.Post(prefix+"/settings/{id}/move_up", func(req *web.Request) *web.Response { return e.handleSettingsMove(req, -1) }).Name("gopilot.settings.move_up")
			r.Post(prefix+"/settings/{id}/move_down", func(req *web.Request) *web.Response { return e.handleSettingsMove(req, 1) }).Name("gopilot.settings.move_down")
			r.Put(prefix+"/settings/{id}/delete_value", e.handleSettingsDeleteValue).Name("gopilot.settings.delete_value")
		})

		// Media Manager
		admin.Middleware(e.RequirePermission("browse_media")).Group(func(r *routing.Router) {
			r.Get(prefix+"/media", e.handleMediaIndex).Name("gopilot.media.index")
			r.Post(prefix+"/media/files", e.handleMediaFiles).Name("gopilot.media.files")
			r.Post(prefix+"/media/folders", e.handleMediaFolders).Name("gopilot.media.folders")
			r.Post(prefix+"/media/new_folder", e.handleMediaNewFolder).Name("gopilot.media.new_folder")
			r.Post(prefix+"/media/upload", e.handleMediaUpload).Name("gopilot.media.upload")
			r.Post(prefix+"/media/move", e.handleMediaMove).Name("gopilot.media.move")
			r.Post(prefix+"/media/rename", e.handleMediaRename).Name("gopilot.media.rename")
			r.Post(prefix+"/media/delete", e.handleMediaDelete).Name("gopilot.media.delete")
			r.Post(prefix+"/media/crop", e.handleMediaCrop).Name("gopilot.media.crop")
		})

		// Compass & Developer Ops
		admin.Middleware(e.RequirePermission("browse_compass")).Group(func(r *routing.Router) {
			r.Get(prefix+"/compass", e.handleCompassIndex).Name("gopilot.compass.index")
			r.Post(prefix+"/compass/command", e.handleCompassCommand).Name("gopilot.compass.command")
			r.Delete(prefix+"/compass/logs/{file}", e.handleCompassDeleteLog).Name("gopilot.compass.logs.delete")
		})

		// Host app custom admin route hooks
		e.mu.RLock()
		hooks := make([]func(*routing.Router), len(e.routeHooks))
		copy(hooks, e.routeHooks)
		e.mu.RUnlock()
		for _, hook := range hooks {
			hook(admin)
		}
	})
}
