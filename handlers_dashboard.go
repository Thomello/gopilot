package gopilot

import (
	"context"
	"sort"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
)

// Branding holds dynamic theme settings rendered by AdminLayout and Login.
type Branding struct {
	Title        string `json:"title"`
	Description  string `json:"description"`
	PrimaryColor string `json:"primaryColor"`
	SidebarColor string `json:"sidebarColor"`
	LogoURL      string `json:"logoUrl"`
	LoginBgURL   string `json:"loginBgUrl"`
}

// DimmerCard represents a Voyager-style visual dashboard card.
type DimmerCard struct {
	ID          string `json:"id"`
	Icon        string `json:"icon"`
	Title       string `json:"title"`
	Description string `json:"description"`
	ImageURL    string `json:"imageUrl"`
	ButtonLabel string `json:"buttonLabel"`
	LinkURL     string `json:"linkUrl"`
	Count       int64  `json:"count"`
}

// SettingsMap returns all settings as key -> value, using the Engine's in-memory cache.
func (e *Engine) SettingsMap(ctx context.Context) map[string]string {
	e.mu.RLock()
	if e.settingCache != nil {
		cp := make(map[string]string, len(e.settingCache))
		for k, v := range e.settingCache {
			cp[k] = v
		}
		e.mu.RUnlock()
		return cp
	}
	e.mu.RUnlock()

	rows, err := model.Query[models.Setting]().OrderBy("order").Get(ctx)
	out := make(map[string]string, len(rows))
	if err == nil {
		for _, s := range rows {
			if s.Value != nil {
				out[s.Key] = *s.Value
			}
		}
		e.mu.Lock()
		e.settingCache = out
		e.mu.Unlock()
	}

	cp := make(map[string]string, len(out))
	for k, v := range out {
		cp[k] = v
	}
	return cp
}

// Setting retrieves a single setting value with a fallback default (Voyager::setting()).
func (e *Engine) Setting(ctx context.Context, key, fallback string) string {
	if v := e.SettingsMap(ctx)[key]; v != "" {
		return v
	}
	return fallback
}

func (e *Engine) BrandingFromSettings(s map[string]string) Branding {
	get := func(k, def string) string {
		if v := s[k]; v != "" {
			return v
		}
		return def
	}
	return Branding{
		Title:        get("admin.title", "GoPilot"),
		Description:  get("admin.description", "The missing admin panel for Laravel Go."),
		PrimaryColor: get("admin.primary_color", e.Config.PrimaryColor),
		SidebarColor: get("admin.sidebar_color", e.Config.SidebarColor),
		LogoURL:      get("admin.icon_image", get("site.logo", "")),
		LoginBgURL:   get("admin.bg_image", ""),
	}
}

// MenuTree returns the nested menu tree for menuName (e.g. "admin").
func (e *Engine) MenuTree(ctx context.Context, menuName string) []models.MenuNode {
	menu, err := model.Query[models.Menu]().Where("name", "=", menuName).First(ctx)
	if err != nil {
		return nil
	}
	items, err := model.Query[models.MenuItem]().Where("menu_id", "=", menu.ID).OrderBy("order").Get(ctx)
	if err != nil {
		return nil
	}

	byParent := map[int64][]models.MenuItem{}
	for _, it := range items {
		var pid int64
		if it.ParentID != nil {
			pid = *it.ParentID
		}
		byParent[pid] = append(byParent[pid], it)
	}

	var build func(parentID int64) []models.MenuNode
	build = func(parentID int64) []models.MenuNode {
		list := byParent[parentID]
		sort.SliceStable(list, func(i, j int) bool { return list[i].Order < list[j].Order })
		nodes := make([]models.MenuNode, 0, len(list))
		for _, it := range list {
			icon := ""
			if it.IconClass != nil {
				icon = *it.IconClass
			}
			color := ""
			if it.Color != nil {
				color = *it.Color
			}
			route := ""
			if it.Route != nil {
				route = *it.Route
			}
			nodes = append(nodes, models.MenuNode{
				ID:        it.ID,
				MenuID:    it.MenuID,
				Title:     it.Title,
				URL:       it.URL,
				Target:    it.Target,
				IconClass: icon,
				Color:     color,
				ParentID:  it.ParentID,
				Order:     it.Order,
				Route:     route,
				Children:  build(it.ID),
			})
		}
		return nodes
	}

	return build(0)
}

// BaseProps builds the standard GoPilot shared props passed to every Inertia admin page.
func (e *Engine) BaseProps(r *web.Request) inertia.Props {
	userID, _ := rbac.CurrentUserID(r)
	settings := e.SettingsMap(r)
	dataTypes, _ := model.Query[models.DataType]().OrderBy("display_name_plural").Get(r)

	return inertia.Props{
		"prefix":      e.Config.Prefix,
		"version":     Version,
		"showDevTips": e.Config.ShowDevTips,
		"branding":    e.BrandingFromSettings(settings),
		"adminMenu":   e.MenuTree(r, e.Config.Bread.DefaultMenu),
		"breadNav":    dataTypes,
		"permissions": rbac.UserPermissions(r, userID),
		"alerts":      e.CollectAlerts(r),
	}
}

func (e *Engine) handleDashboard(r *web.Request) *web.Response {
	props := e.BaseProps(r)

	usersCount := safeTableCount(r, "users")
	rolesCount := safeTableCount(r, "roles")
	breadCount := safeTableCount(r, "data_types")

	dimmers := []DimmerCard{
		{
			ID:          "users",
			Icon:        "users",
			Title:       "Users",
			Description: "Manage accounts, roles, and access across your entire Laravel Go application.",
			ImageURL:    "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80",
			ButtonLabel: "View all users",
			LinkURL:     e.Config.Prefix + "/r/users",
			Count:       usersCount,
		},
		{
			ID:          "roles",
			Icon:        "shield",
			Title:       "Roles & Permissions",
			Description: "Fine-grained RBAC matrix controlling every BREAD action and admin tool.",
			ImageURL:    "https://images.unsplash.com/photo-1555949963-ff9fe0c870eb?auto=format&fit=crop&w=900&q=80",
			ButtonLabel: "Manage roles",
			LinkURL:     e.Config.Prefix + "/roles",
			Count:       rolesCount,
		},
		{
			ID:          "bread",
			Icon:        "layers",
			Title:       "BREAD Resources",
			Description: "Turn any SQLite, PostgreSQL, or MySQL table into a dynamic CRUD panel.",
			ImageURL:    "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80",
			ButtonLabel: "Open BREAD Builder",
			LinkURL:     e.Config.Prefix + "/bread",
			Count:       breadCount,
		},
	}

	userID, _ := rbac.CurrentUserID(r)
	if customDimmers := e.ResolveDimmers(r, userID); len(customDimmers) > 0 {
		dimmers = append(dimmers, customDimmers...)
	}

	props["dimmers"] = dimmers
	props["stats"] = map[string]int64{
		"users": usersCount,
		"roles": rolesCount,
		"bread": breadCount,
	}

	return inertia.Render("Admin/Dashboard", props)
}

func safeTableCount(ctx context.Context, table string) int64 {
	if has, err := db.From(ctx).Schema().HasTable(ctx, table); err != nil || !has {
		return 0
	}
	n, err := db.Table(table).Count(ctx)
	if err != nil {
		return 0
	}
	return int64(n)
}
