package gopilot

import (
	"context"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/models"
)

type menuItemInput struct {
	ID         int64  `json:"id,omitempty"`
	Title      string `json:"title"`
	URL        string `json:"url"`
	Target     string `json:"target"`
	IconClass  string `json:"icon_class"`
	Color      string `json:"color"`
	Route      string `json:"route"`
	Parameters string `json:"parameters"`
}

type menuOrderNode struct {
	ID       int64           `json:"id"`
	Children []menuOrderNode `json:"children,omitempty"`
}

type quickDestination struct {
	Label string `json:"label"`
	URL   string `json:"url"`
	Group string `json:"group"`
	Icon  string `json:"icon"`
}

func (e *Engine) availableDestinations(ctx context.Context) []quickDestination {
	p := e.Config.Prefix
	dests := []quickDestination{
		{Label: "Dashboard", URL: p, Group: "Admin Tools", Icon: "dashboard"},
		{Label: "Media Manager", URL: p + "/media", Group: "Admin Tools", Icon: "image"},
		{Label: "Users", URL: p + "/users", Group: "Admin Tools", Icon: "users"},
		{Label: "Roles & Permissions", URL: p + "/roles", Group: "Admin Tools", Icon: "shield"},
		{Label: "Menu Builder", URL: p + "/menus", Group: "Admin Tools", Icon: "menu"},
		{Label: "Database Manager", URL: p + "/database", Group: "Admin Tools", Icon: "database"},
		{Label: "BREAD Builder", URL: p + "/bread", Group: "Admin Tools", Icon: "layers"},
		{Label: "Compass", URL: p + "/compass", Group: "Admin Tools", Icon: "compass"},
		{Label: "Settings", URL: p + "/settings", Group: "Admin Tools", Icon: "settings"},
		{Label: "My Profile", URL: p + "/profile", Group: "Admin Tools", Icon: "users"},
		{Label: "Site Home (/)", URL: "/", Group: "Site", Icon: "link"},
	}

	dts, _ := model.Query[models.DataType]().OrderBy("display_name_plural").Get(ctx)
	for _, dt := range dts {
		ic := "layers"
		if dt.Icon != nil && *dt.Icon != "" {
			ic = *dt.Icon
		}
		dests = append(dests, quickDestination{
			Label: dt.DisplayNamePlural + " (BREAD)",
			URL:   p + "/r/" + dt.Slug,
			Group: "BREAD Resources",
			Icon:  ic,
		})
	}
	return dests
}

// normalizeAndValidateMenuURL cleans accidental duplicate prefixes (e.g. /admin/admin/users)
// and verifies internal admin links point to a real GoPilot tool or active BREAD slug.
func (e *Engine) normalizeAndValidateMenuURL(ctx context.Context, rawURL string) (string, error) {
	u := strings.TrimSpace(rawURL)
	if u == "" || u == "#" {
		return "#", nil
	}
	if strings.HasPrefix(u, "http://") || strings.HasPrefix(u, "https://") || strings.HasPrefix(u, "mailto:") {
		return u, nil
	}

	// Ensure leading slash for internal paths
	if !strings.HasPrefix(u, "/") {
		u = "/" + u
	}

	// Collapse accidental duplicate prefix like /admin/admin/users -> /admin/users
	p := e.Config.Prefix
	dup := p + p + "/"
	for strings.HasPrefix(u, dup) {
		u = p + "/" + strings.TrimPrefix(u, dup)
	}
	u = strings.TrimRight(u, "/")
	if u == "" {
		u = "/"
	}

	// If targeting the GoPilot admin prefix, validate against known tools & active BREAD slugs
	if u == p || strings.HasPrefix(u, p+"/") {
		validExact := map[string]bool{
			p:               true,
			p + "/media":    true,
			p + "/users":    true,
			p + "/roles":    true,
			p + "/menus":    true,
			p + "/database": true,
			p + "/bread":    true,
			p + "/compass":  true,
			p + "/settings": true,
			p + "/profile":  true,
		}
		if validExact[u] {
			return u, nil
		}
		if strings.HasPrefix(u, p+"/r/") {
			slug := strings.Split(strings.TrimPrefix(u, p+"/r/"), "/")[0]
			if _, err := model.Query[models.DataType]().Where("slug", "=", slug).First(ctx); err == nil {
				return u, nil
			}
			return "", fmt.Errorf("no active BREAD resource found for %q — create its BREAD first or pick an existing page", u)
		}
		return "", fmt.Errorf("%q is not a valid GoPilot admin route — choose from Admin Pages or enter a valid site/external URL", u)
	}

	return u, nil
}

func (e *Engine) handleMenusIndex(r *web.Request) *web.Response {
	menus, err := model.Query[models.Menu]().OrderBy("id").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	type menuSummary struct {
		models.Menu
		ItemCount int64 `json:"item_count"`
	}
	out := make([]menuSummary, 0, len(menus))
	for _, m := range menus {
		cnt, _ := model.Query[models.MenuItem]().Where("menu_id", "=", m.ID).Count(r)
		out = append(out, menuSummary{Menu: m, ItemCount: int64(cnt)})
	}

	props := e.BaseProps(r)
	props["menus"] = out
	return inertia.Render("Admin/Menus/Index", props)
}

func (e *Engine) handleMenusStore(r *web.Request) *web.Response {
	var body struct {
		Name string `json:"name"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	name := strings.ToLower(strings.TrimSpace(body.Name))
	if name == "" {
		return web.Abort(http.StatusUnprocessableEntity)
	}
	m := models.Menu{Name: name}
	if err := model.Create(r, &m); err != nil {
		return web.Fail(err)
	}
	inertia.Flash(r, "toast", fmt.Sprintf("Menu %q created.", name))
	return web.Redirect(e.Config.Prefix + "/menus")
}

func (e *Engine) handleMenusDestroy(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("menu"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	m, err := model.Query[models.Menu]().Where("id", "=", id).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if m.Name == "admin" {
		inertia.Flash(r, "toast", "The core admin menu cannot be deleted.")
		return web.Redirect(e.Config.Prefix + "/menus")
	}
	_, _ = db.Table("menu_items").Where("menu_id", "=", m.ID).Delete(r)
	_, _ = db.Table("menus").Where("id", "=", m.ID).Delete(r)
	inertia.Flash(r, "toast", fmt.Sprintf("Menu %q deleted.", m.Name))
	return web.Redirect(e.Config.Prefix + "/menus")
}

func (e *Engine) handleMenuBuilder(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("menu"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	m, err := model.Query[models.Menu]().Where("id", "=", id).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	props := e.BaseProps(r)
	props["menu"] = m
	props["items"] = e.MenuTree(r, m.Name)
	props["destinations"] = e.availableDestinations(r)
	return inertia.Render("Admin/Menus/Builder", props)
}

func (e *Engine) handleMenuItemAdd(r *web.Request) *web.Response {
	menuID, err := strconv.ParseInt(r.PathValue("menu"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	var in menuItemInput
	if err := decodeJSON(r, &in); err != nil {
		return web.Fail(err)
	}
	if strings.TrimSpace(in.Title) == "" {
		return web.Fail(&web.InputError{
			Fields: validation.Errors{{Field: "title", Messages: []string{"Menu item title is required."}}},
		})
	}
	cleanURL, err := e.normalizeAndValidateMenuURL(r, in.URL)
	if err != nil {
		return web.Fail(&web.InputError{
			Fields: validation.Errors{{Field: "url", Messages: []string{err.Error()}}},
		})
	}
	if in.Target == "" {
		in.Target = "_self"
	}

	cnt, _ := model.Query[models.MenuItem]().Where("menu_id", "=", menuID).Count(r)
	strPtr := func(s string) *string {
		s = strings.TrimSpace(s)
		if s == "" {
			return nil
		}
		return &s
	}

	item := models.MenuItem{
		MenuID:     menuID,
		Title:      strings.TrimSpace(in.Title),
		URL:        cleanURL,
		Target:     in.Target,
		IconClass:  strPtr(in.IconClass),
		Color:      strPtr(in.Color),
		Route:      strPtr(in.Route),
		Parameters: strPtr(in.Parameters),
		Order:      cnt + 1,
	}
	if err := model.Create(r, &item); err != nil {
		return web.Fail(err)
	}

	inertia.Flash(r, "toast", fmt.Sprintf("Menu item %q added.", item.Title))
	return web.Redirect(fmt.Sprintf("%s/menus/%d/builder", e.Config.Prefix, menuID))
}

func (e *Engine) handleMenuItemUpdate(r *web.Request) *web.Response {
	menuID, err := strconv.ParseInt(r.PathValue("menu"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	var in menuItemInput
	if err := decodeJSON(r, &in); err != nil {
		return web.Fail(err)
	}
	item, err := model.Query[models.MenuItem]().Where("id", "=", in.ID).Where("menu_id", "=", menuID).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	cleanURL, err := e.normalizeAndValidateMenuURL(r, in.URL)
	if err != nil {
		return web.Fail(&web.InputError{
			Fields: validation.Errors{{Field: "url", Messages: []string{err.Error()}}},
		})
	}

	strPtr := func(s string) *string {
		s = strings.TrimSpace(s)
		if s == "" {
			return nil
		}
		return &s
	}

	item.Title = strings.TrimSpace(in.Title)
	item.URL = cleanURL
	if in.Target != "" {
		item.Target = in.Target
	}
	item.IconClass = strPtr(in.IconClass)
	item.Color = strPtr(in.Color)
	item.Route = strPtr(in.Route)
	item.Parameters = strPtr(in.Parameters)

	if err := model.Save(r, &item); err != nil {
		return web.Fail(err)
	}
	inertia.Flash(r, "toast", fmt.Sprintf("Menu item %q updated.", item.Title))
	return web.Redirect(fmt.Sprintf("%s/menus/%d/builder", e.Config.Prefix, menuID))
}

func (e *Engine) handleMenuItemDestroy(r *web.Request) *web.Response {
	menuID, _ := strconv.ParseInt(r.PathValue("menu"), 10, 64)
	itemID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	_, _ = db.Table("menu_items").Where("parent_id", "=", itemID).Update(r, db.Values{"parent_id": nil})
	_, _ = db.Table("menu_items").Where("id", "=", itemID).Delete(r)

	inertia.Flash(r, "toast", "Menu item deleted.")
	return web.Redirect(fmt.Sprintf("%s/menus/%d/builder", e.Config.Prefix, menuID))
}

func (e *Engine) handleMenuOrder(r *web.Request) *web.Response {
	menuID, err := strconv.ParseInt(r.PathValue("menu"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	var body struct {
		Order []menuOrderNode `json:"order"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	if err := SaveMenuOrder(r, menuID, body.Order); err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"ok": true})
}

// MenuOrderNode is exported for programmatic/test menu tree reordering.
type MenuOrderNode = menuOrderNode

// SaveMenuOrder recursively updates parent_id and order using db.Table().Update()
// so identifier quoting works natively across MariaDB, MySQL, PostgreSQL, and SQLite.
func SaveMenuOrder(ctx context.Context, menuID int64, nodes []MenuOrderNode) error {
	return db.Transaction(ctx, func(tx context.Context) error {
		var walk func(list []MenuOrderNode, parentID *int64) error
		walk = func(list []MenuOrderNode, parentID *int64) error {
			for idx, n := range list {
				vals := db.Values{
					"parent_id": parentID,
					"order":     idx + 1,
				}
				if _, err := db.Table("menu_items").
					Where("id", "=", n.ID).
					Where("menu_id", "=", menuID).
					Update(tx, vals); err != nil {
					return err
				}
				if len(n.Children) > 0 {
					pid := n.ID
					if err := walk(n.Children, &pid); err != nil {
						return err
					}
				}
			}
			return nil
		}
		return walk(nodes, nil)
	})
}
