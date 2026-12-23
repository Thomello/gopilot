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
		return web.Abort(http.StatusUnprocessableEntity)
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
		MenuID:    menuID,
		Title:     strings.TrimSpace(in.Title),
		URL:       strings.TrimSpace(in.URL),
		Target:    in.Target,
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
	strPtr := func(s string) *string {
		s = strings.TrimSpace(s)
		if s == "" {
			return nil
		}
		return &s
	}

	item.Title = strings.TrimSpace(in.Title)
	item.URL = strings.TrimSpace(in.URL)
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
	// Promote any children to top-level before deleting parent
	_, _ = db.Exec(r, "UPDATE menu_items SET parent_id = NULL WHERE parent_id = ?", itemID)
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

// SaveMenuOrder recursively updates parent_id and order for a nested menu tree inside a transaction.
func SaveMenuOrder(ctx context.Context, menuID int64, nodes []MenuOrderNode) error {
	return db.Transaction(ctx, func(tx context.Context) error {
		var walk func(list []MenuOrderNode, parentID *int64) error
		walk = func(list []MenuOrderNode, parentID *int64) error {
			for idx, n := range list {
				if _, err := db.Exec(tx,
					`UPDATE menu_items SET parent_id = ?, "order" = ? WHERE id = ? AND menu_id = ?`,
					parentID, idx+1, n.ID, menuID,
				); err != nil {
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
