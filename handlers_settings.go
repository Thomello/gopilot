package gopilot

import (
	"fmt"
	"net/http"
	"sort"
	"strconv"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/models"
)

type settingGroupView struct {
	Group    string           `json:"group"`
	Settings []models.Setting `json:"settings"`
}

func (e *Engine) handleSettingsIndex(r *web.Request) *web.Response {
	all, err := model.Query[models.Setting]().OrderBy("order").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	byGroup := map[string][]models.Setting{}
	for _, s := range all {
		g := strings.TrimSpace(s.Group)
		if strings.EqualFold(g, "Internal") {
			continue
		}
		if g == "" {
			g = "Site"
		}
		byGroup[g] = append(byGroup[g], s)
	}

	groupNames := make([]string, 0, len(byGroup))
	for g := range byGroup {
		groupNames = append(groupNames, g)
	}
	sort.Slice(groupNames, func(i, j int) bool {
		if groupNames[i] == "Site" {
			return true
		}
		if groupNames[j] == "Site" {
			return false
		}
		if groupNames[i] == "Admin" {
			return true
		}
		if groupNames[j] == "Admin" {
			return false
		}
		return groupNames[i] < groupNames[j]
	})

	groups := make([]settingGroupView, 0, len(groupNames))
	for _, g := range groupNames {
		list := byGroup[g]
		sort.SliceStable(list, func(i, j int) bool { return list[i].Order < list[j].Order })
		groups = append(groups, settingGroupView{Group: g, Settings: list})
	}

	props := e.BaseProps(r)
	props["groups"] = groups
	return inertia.Render("Admin/Settings/Index", props)
}

func (e *Engine) handleSettingsStore(r *web.Request) *web.Response {
	var body struct {
		DisplayName string `json:"display_name"`
		Key         string `json:"key"`
		Type        string `json:"type"`
		Group       string `json:"group"`
		Details     string `json:"details"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	key := strings.ToLower(strings.TrimSpace(body.Key))
	group := strings.TrimSpace(body.Group)
	if group == "" {
		group = "Site"
	}
	if key == "" || strings.TrimSpace(body.DisplayName) == "" {
		return web.Abort(http.StatusUnprocessableEntity)
	}
	if !strings.Contains(key, ".") {
		key = strings.ToLower(group) + "." + key
	}
	if body.Type == "" {
		body.Type = "text"
	}

	cnt, _ := model.Query[models.Setting]().Where("group", "=", group).Count(r)
	empty := ""
	var detailsPtr *string
	if strings.TrimSpace(body.Details) != "" {
		d := strings.TrimSpace(body.Details)
		detailsPtr = &d
	}

	s := models.Setting{
		Key:         key,
		DisplayName: strings.TrimSpace(body.DisplayName),
		Value:       &empty,
		Details:     detailsPtr,
		Type:        body.Type,
		Order:       cnt + 1,
		Group:       group,
	}
	if err := model.Create(r, &s); err != nil {
		return web.Fail(err)
	}

	_ = e.Events.Dispatch(r, events.SettingUpdated, &s)
	inertia.Flash(r, "toast", fmt.Sprintf("Setting %q added.", s.DisplayName))
	return web.Redirect(e.Config.Prefix + "/settings")
}

func (e *Engine) handleSettingsUpdate(r *web.Request) *web.Response {
	var body struct {
		Values map[string]string `json:"values"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}

	for key, val := range body.Values {
		s, err := model.Query[models.Setting]().Where("key", "=", key).First(r)
		if err != nil {
			continue
		}
		v := val
		s.Value = &v
		if err := model.Save(r, &s); err != nil {
			return web.Fail(err)
		}
	}

	_ = e.Events.Dispatch(r, events.SettingUpdated, body.Values)
	inertia.Flash(r, "toast", "Settings saved successfully.")
	return web.Redirect(e.Config.Prefix + "/settings")
}

func (e *Engine) handleSettingsDestroy(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	_, _ = db.Table("settings").Where("id", "=", id).Delete(r)
	_ = e.Events.Dispatch(r, events.SettingUpdated, id)

	inertia.Flash(r, "toast", "Setting deleted.")
	return web.Redirect(e.Config.Prefix + "/settings")
}

func (e *Engine) handleSettingsMove(r *web.Request, delta int) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	s, err := model.Query[models.Setting]().Where("id", "=", id).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	groupItems, _ := model.Query[models.Setting]().Where("group", "=", s.Group).OrderBy("order").Get(r)
	for i, item := range groupItems {
		if item.ID == s.ID {
			target := i + delta
			if target >= 0 && target < len(groupItems) {
				other := groupItems[target]
				s.Order, other.Order = other.Order, s.Order
				_ = model.Save(r, &s)
				_ = model.Save(r, &other)
			}
			break
		}
	}

	_ = e.Events.Dispatch(r, events.SettingUpdated, &s)
	return web.Redirect(e.Config.Prefix + "/settings")
}

func (e *Engine) handleSettingsDeleteValue(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	s, err := model.Query[models.Setting]().Where("id", "=", id).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	empty := ""
	s.Value = &empty
	_ = model.Save(r, &s)
	_ = e.Events.Dispatch(r, events.SettingUpdated, &s)

	inertia.Flash(r, "toast", fmt.Sprintf("Cleared value for %q.", s.DisplayName))
	return web.Redirect(e.Config.Prefix + "/settings")
}
