package gopilot

import (
	"context"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
	gpschema "github.com/Thomello/gopilot/schema"
)

// Branding holds dynamic theme settings rendered by AdminLayout and Login.
type Branding struct {
	Title        string `json:"title"`
	Description  string `json:"description"`
	PrimaryColor string `json:"primaryColor"`
	SidebarColor string `json:"sidebarColor"`
	LogoURL      string `json:"logoUrl"`
	LoginBgURL   string `json:"loginBgUrl"`
	LoaderURL    string `json:"loaderUrl"`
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
	MetricTable string `json:"metricTable,omitempty"`
	Count       int64  `json:"count"`
	Removable   bool   `json:"removable,omitempty"`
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
		LoaderURL:    get("admin.loader", ""),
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
		"prefix":        e.Config.Prefix,
		"version":       Version,
		"showDevTips":   e.Config.ShowDevTips,
		"branding":      e.BrandingFromSettings(settings),
		"adminMenu":     e.MenuTree(r, e.Config.Bread.DefaultMenu),
		"breadNav":      dataTypes,
		"permissions":   rbac.UserPermissions(r, userID),
		"alerts":        e.CollectAlerts(r),
		"profileAvatar": e.userAvatar(r, userID),
	}
}

func (e *Engine) handleDashboard(r *web.Request) *web.Response {
	props := e.BaseProps(r)

	usersCount := safeTableCount(r, "users")
	rolesCount := safeTableCount(r, "roles")
	breadCount := safeTableCount(r, "data_types")
	tables, _ := gpschema.ListTables(r)
	visibleTables := 0
	for _, t := range tables {
		if !e.IsHiddenTable(t) {
			visibleTables++
		}
	}

	dimmers := e.loadDashboardDimmers(r, usersCount, rolesCount, breadCount)

	userID, _ := rbac.CurrentUserID(r)
	if customDimmers := e.ResolveDimmers(r, userID); len(customDimmers) > 0 {
		dimmers = append(dimmers, customDimmers...)
	}

	// Recent users (best-effort if users table exists)
	type recentUser struct {
		ID        int64  `db:"id" json:"id"`
		Name      string `db:"name" json:"name"`
		Email     string `db:"email" json:"email"`
		CreatedAt string `db:"created_at" json:"created_at"`
	}
	var recentUsers []recentUser
	if has, err := db.From(r).Schema().HasTable(r, "users"); err == nil && has {
		recentUsers, _ = db.Select[recentUser](r, "SELECT id, name, email, CAST(created_at AS CHAR) AS created_at FROM users ORDER BY id DESC LIMIT 5")
		if len(recentUsers) == 0 {
			recentUsers, _ = db.Select[recentUser](r, "SELECT id, name, email, COALESCE(CAST(created_at AS TEXT), '') AS created_at FROM users ORDER BY id DESC LIMIT 5")
		}
	}

	recentAudit, _ := model.Query[models.AuditLog]().OrderByDesc("id").Limit(6).Get(r)

	// 7-day admin activity trend for Dashboard SVG chart
	type activityPoint struct {
		Label string `json:"label"`
		Date  string `json:"date"`
		Count int    `json:"count"`
	}
	dayCounts := map[string]int{}
	allRecentAudit, _ := model.Query[models.AuditLog]().OrderByDesc("id").Limit(300).Get(r)
	for _, a := range allRecentAudit {
		d := a.CreatedAt.Format("2006-01-02")
		dayCounts[d]++
	}
	now := time.Now()
	chart := make([]activityPoint, 7)
	for i := 0; i < 7; i++ {
		day := now.AddDate(0, 0, -(6 - i))
		dateStr := day.Format("2006-01-02")
		chart[i] = activityPoint{
			Label: day.Format("Mon"),
			Date:  dateStr,
			Count: dayCounts[dateStr],
		}
	}

	props["dimmers"] = dimmers
	props["stats"] = map[string]int64{
		"users":  usersCount,
		"roles":  rolesCount,
		"bread":  breadCount,
		"tables": int64(visibleTables),
	}
	props["recentUsers"] = recentUsers
	props["recentAudit"] = recentAudit
	props["activityChart"] = chart

	return inertia.Render("Admin/Dashboard", props)
}

func (e *Engine) loadDashboardDimmers(ctx context.Context, usersCount, rolesCount, breadCount int64) []DimmerCard {
	defaults := []DimmerCard{
		{
			ID:          "users",
			Icon:        "users",
			Title:       "Users",
			Description: "Manage accounts, roles, and access across your entire Laravel Go application.",
			ImageURL:    "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80",
			ButtonLabel: "View all users",
			LinkURL:     e.Config.Prefix + "/users",
			MetricTable: "users",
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
			MetricTable: "roles",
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
			MetricTable: "data_types",
			Count:       breadCount,
		},
	}

	raw := e.Setting(ctx, "admin.dashboard_widgets", "")
	if raw == "" {
		return defaults
	}
	var saved []DimmerCard
	if err := json.Unmarshal([]byte(raw), &saved); err != nil || len(saved) == 0 {
		return defaults
	}
	for i := range saved {
		if saved[i].MetricTable != "" {
			saved[i].Count = safeTableCount(ctx, saved[i].MetricTable)
		}
		saved[i].Removable = true
	}
	return saved
}

func (e *Engine) handleDashboardWidgetStore(r *web.Request) *web.Response {
	var body struct {
		Title       string `json:"title"`
		Description string `json:"description"`
		ImageURL    string `json:"image_url"`
		ButtonLabel string `json:"button_label"`
		LinkURL     string `json:"link_url"`
		MetricTable string `json:"metric_table"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	if strings.TrimSpace(body.Title) == "" || strings.TrimSpace(body.LinkURL) == "" {
		return web.Redirect(e.Config.Prefix)
	}

	current := e.loadDashboardDimmers(r, safeTableCount(r, "users"), safeTableCount(r, "roles"), safeTableCount(r, "data_types"))
	btn := strings.TrimSpace(body.ButtonLabel)
	if btn == "" {
		btn = "Open"
	}
	img := strings.TrimSpace(body.ImageURL)
	if img == "" {
		img = "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80"
	}
	current = append(current, DimmerCard{
		ID:          fmt.Sprintf("card-%d", time.Now().UnixNano()),
		Title:       strings.TrimSpace(body.Title),
		Description: strings.TrimSpace(body.Description),
		ImageURL:    img,
		ButtonLabel: btn,
		LinkURL:     strings.TrimSpace(body.LinkURL),
		MetricTable: strings.TrimSpace(body.MetricTable),
		Removable:   true,
	})
	_ = e.saveDashboardDimmers(r, current)
	inertia.Flash(r, "toast", fmt.Sprintf("Added %q card to Dashboard.", body.Title))
	return web.Redirect(e.Config.Prefix)
}

func (e *Engine) handleDashboardWidgetDestroy(r *web.Request) *web.Response {
	id := r.PathValue("id")
	current := e.loadDashboardDimmers(r, safeTableCount(r, "users"), safeTableCount(r, "roles"), safeTableCount(r, "data_types"))
	next := make([]DimmerCard, 0, len(current))
	for _, c := range current {
		if c.ID != id {
			next = append(next, c)
		}
	}
	_ = e.saveDashboardDimmers(r, next)
	inertia.Flash(r, "toast", "Dashboard card removed.")
	return web.Redirect(e.Config.Prefix)
}

func (e *Engine) saveDashboardDimmers(ctx context.Context, cards []DimmerCard) error {
	raw, err := json.Marshal(cards)
	if err != nil {
		return err
	}
	val := string(raw)
	existing, err := model.Query[models.Setting]().Where("key", "=", "admin.dashboard_widgets").First(ctx)
	if err == nil {
		existing.Value = &val
		err = model.Save(ctx, &existing)
	} else {
		s := models.Setting{
			Key:         "admin.dashboard_widgets",
			DisplayName: "Dashboard Widgets",
			Value:       &val,
			Type:        "code_editor",
			Order:       99,
			Group:       "Admin",
		}
		err = model.Create(ctx, &s)
	}
	if err == nil {
		_ = e.Events.Dispatch(ctx, events.SettingUpdated, "admin.dashboard_widgets")
	}
	return err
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
