package gopilot

import (
	"bytes"
	"encoding/csv"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/bread"
	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/i18n"
	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
)

func (e *Engine) canBread(r *web.Request, ability string, dt *models.DataType, record any) bool {
	userID, ok := rbac.CurrentUserID(r)
	if !ok {
		return false
	}
	if dt.PolicyName != nil && *dt.PolicyName != "" {
		if pol, exists := e.Policy(*dt.PolicyName); exists {
			return pol.Can(r, userID, ability, dt.Name, record)
		}
	}
	if !dt.GeneratePermissions {
		return true
	}
	return rbac.HasPermission(r, userID, ability+"_"+dt.Name)
}

func (e *Engine) handleBreadBrowse(r *web.Request) *web.Response {
	dt, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "browse", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	perPage, _ := strconv.Atoi(r.URL.Query().Get("per_page"))
	filters := map[string]string{}
	for k, vals := range r.URL.Query() {
		if strings.HasPrefix(k, "filter_") && len(vals) > 0 && vals[0] != "" {
			filters[strings.TrimPrefix(k, "filter_")] = vals[0]
		}
	}

	res, err := bread.Browse(r, dt, rows, bread.BrowseOptions{
		Search:          r.URL.Query().Get("q"),
		Filters:         filters,
		OrderBy:         r.URL.Query().Get("order_by"),
		SortOrder:       r.URL.Query().Get("sort_order"),
		Page:            page,
		PerPage:         perPage,
		ShowSoftDeleted: r.URL.Query().Get("showSoftDeleted") == "1",
	})
	if err != nil {
		return web.Fail(err)
	}

	props := e.BaseProps(r)
	props["dataType"] = dt
	props["dataRows"] = rows
	props["result"] = res
	props["search"] = r.URL.Query().Get("q")
	props["orderBy"] = r.URL.Query().Get("order_by")
	props["sortOrder"] = r.URL.Query().Get("sort_order")
	props["filters"] = filters
	props["showSoftDeleted"] = r.URL.Query().Get("showSoftDeleted") == "1"
	props["can"] = map[string]bool{
		"add":    e.canBread(r, "add", dt, nil),
		"read":   e.canBread(r, "read", dt, nil),
		"edit":   e.canBread(r, "edit", dt, nil),
		"delete": e.canBread(r, "delete", dt, nil),
	}
	return inertia.Render("Admin/Bread/Browse", props)
}

func (e *Engine) handleBreadExport(r *web.Request) *web.Response {
	dt, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "browse", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	res, err := bread.Browse(r, dt, rows, bread.BrowseOptions{
		Search:          r.URL.Query().Get("q"),
		OrderBy:         r.URL.Query().Get("order_by"),
		SortOrder:       r.URL.Query().Get("sort_order"),
		Page:            1,
		PerPage:         5000,
		ShowSoftDeleted: r.URL.Query().Get("showSoftDeleted") == "1",
	})
	if err != nil {
		return web.Fail(err)
	}

	var cols []models.DataRow
	for _, row := range rows {
		if row.Browse && row.Type != "password" {
			cols = append(cols, row)
		}
	}

	var buf bytes.Buffer
	w := csv.NewWriter(&buf)
	header := make([]string, len(cols))
	for i, c := range cols {
		header[i] = c.DisplayName
	}
	_ = w.Write(header)

	for _, rec := range res.Rows {
		line := make([]string, len(cols))
		for i, c := range cols {
			var v any
			if c.Type == "relationship" {
				v = rec["_rel_"+c.Field]
			} else {
				v = rec[c.Field]
			}
			if v != nil {
				line[i] = fmt.Sprint(v)
			}
		}
		_ = w.Write(line)
	}
	w.Flush()

	return web.Text(buf.String()).
		WithHeader("Content-Type", "text/csv; charset=utf-8").
		WithHeader("Content-Disposition", fmt.Sprintf(`attachment; filename="%s.csv"`, dt.Slug))
}

func (e *Engine) breadMultilingualProp(r *web.Request, table string, recordID int64) map[string]any {
	byLocale := map[string]map[string]string{}
	if e.Config.Multilingual.Enabled && recordID > 0 {
		if byCol, err := i18n.GetForRecord(r, table, recordID); err == nil {
			for col, locMap := range byCol {
				for loc, val := range locMap {
					if byLocale[loc] == nil {
						byLocale[loc] = map[string]string{}
					}
					byLocale[loc][col] = val
				}
			}
		}
	}
	return map[string]any{
		"enabled":       e.Config.Multilingual.Enabled,
		"defaultLocale": e.Config.Multilingual.Default,
		"locales":       e.Config.Multilingual.Locales,
		"translations":  byLocale,
	}
}

func saveBreadTranslations(r *web.Request, table string, recordID int64, input map[string]any) {
	if recordID <= 0 {
		return
	}
	raw, ok := input["_translations"].(map[string]any)
	if !ok {
		return
	}
	for locale, fieldsAny := range raw {
		fields, ok := fieldsAny.(map[string]any)
		if !ok {
			continue
		}
		for col, val := range fields {
			s := strings.TrimSpace(fmt.Sprint(val))
			if s != "" {
				_ = i18n.Set(r, table, col, recordID, locale, s)
			}
		}
	}
}

func (e *Engine) handleBreadCreate(r *web.Request) *web.Response {
	dt, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "add", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	props := e.BaseProps(r)
	props["mode"] = "create"
	props["dataType"] = dt
	props["dataRows"] = rows
	props["record"] = map[string]any{}
	props["relationOptions"] = loadAllRelationOptions(r, rows)
	props["multilingual"] = e.breadMultilingualProp(r, dt.Name, 0)
	return inertia.Render("Admin/Bread/Form", props)
}

func (e *Engine) handleBreadStore(r *web.Request) *web.Response {
	dt, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "add", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	input := map[string]any{}
	if err := decodeJSON(r, &input); err != nil {
		return web.Fail(err)
	}

	id, err := bread.Create(r, dt, rows, input)
	if err != nil {
		return web.Fail(err)
	}
	if e.Config.Multilingual.Enabled {
		saveBreadTranslations(r, dt.Name, id, input)
	}

	_ = e.RecordAudit(r, "bread.create", dt.Name, strconv.FormatInt(id, 10), r.IP(), nil)
	_ = e.Events.Dispatch(r, events.BreadDataAdded, dt, map[string]any{"id": id})
	inertia.Flash(r, "toast", fmt.Sprintf("%s created successfully.", dt.DisplayNameSingular))
	return web.Redirect(e.Config.Prefix + "/r/" + dt.Slug)
}

func (e *Engine) handleBreadRead(r *web.Request) *web.Response {
	dt, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	record, err := bread.Read(r, dt, rows, r.PathValue("id"))
	if err != nil {
		if errors.Is(err, bread.ErrNotFound) {
			return web.Abort(http.StatusNotFound)
		}
		return web.Fail(err)
	}
	if !e.canBread(r, "read", dt, record) {
		return web.Abort(http.StatusForbidden)
	}

	props := e.BaseProps(r)
	props["dataType"] = dt
	props["dataRows"] = rows
	props["record"] = record
	props["can"] = map[string]bool{
		"edit":   e.canBread(r, "edit", dt, record),
		"delete": e.canBread(r, "delete", dt, record),
	}
	return inertia.Render("Admin/Bread/Read", props)
}

func (e *Engine) handleBreadEdit(r *web.Request) *web.Response {
	dt, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	record, err := bread.Read(r, dt, rows, r.PathValue("id"))
	if err != nil {
		if errors.Is(err, bread.ErrNotFound) {
			return web.Abort(http.StatusNotFound)
		}
		return web.Fail(err)
	}
	if !e.canBread(r, "edit", dt, record) {
		return web.Abort(http.StatusForbidden)
	}

	recID, _ := strconv.ParseInt(r.PathValue("id"), 10, 64)
	props := e.BaseProps(r)
	props["mode"] = "edit"
	props["dataType"] = dt
	props["dataRows"] = rows
	props["record"] = record
	props["relationOptions"] = loadAllRelationOptions(r, rows)
	props["multilingual"] = e.breadMultilingualProp(r, dt.Name, recID)
	return inertia.Render("Admin/Bread/Form", props)
}

func (e *Engine) handleBreadUpdate(r *web.Request) *web.Response {
	dt, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "edit", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	input := map[string]any{}
	if err := decodeJSON(r, &input); err != nil {
		return web.Fail(err)
	}

	id := r.PathValue("id")
	if err := bread.Update(r, dt, rows, id, input); err != nil {
		return web.Fail(err)
	}
	if e.Config.Multilingual.Enabled {
		recID, _ := strconv.ParseInt(id, 10, 64)
		saveBreadTranslations(r, dt.Name, recID, input)
	}

	_ = e.RecordAudit(r, "bread.update", dt.Name, id, r.IP(), nil)
	_ = e.Events.Dispatch(r, events.BreadDataUpdated, dt, map[string]any{"id": id})
	inertia.Flash(r, "toast", fmt.Sprintf("%s updated successfully.", dt.DisplayNameSingular))
	return web.Redirect(e.Config.Prefix + "/r/" + dt.Slug)
}

func (e *Engine) handleBreadDestroy(r *web.Request) *web.Response {
	dt, _, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "delete", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	id := r.PathValue("id")
	if _, err := bread.Delete(r, dt, id); err != nil {
		return web.Fail(err)
	}

	_ = e.RecordAudit(r, "bread.delete", dt.Name, id, r.IP(), nil)
	_ = e.Events.Dispatch(r, events.BreadDataDeleted, dt, map[string]any{"id": id})
	inertia.Flash(r, "toast", fmt.Sprintf("%s deleted.", dt.DisplayNameSingular))
	return web.Redirect(e.Config.Prefix + "/r/" + dt.Slug)
}

func (e *Engine) handleBreadBulkAction(r *web.Request) *web.Response {
	dt, _, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "delete", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	var body struct {
		Action string   `json:"action"`
		IDs    []string `json:"ids"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	if body.Action == "delete" {
		for _, id := range body.IDs {
			_, _ = bread.Delete(r, dt, id)
		}
		inertia.Flash(r, "toast", fmt.Sprintf("Deleted %d %s.", len(body.IDs), strings.ToLower(dt.DisplayNamePlural)))
	}
	return web.Redirect(e.Config.Prefix + "/r/" + dt.Slug)
}

func (e *Engine) handleBreadRestore(r *web.Request) *web.Response {
	dt, _, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "delete", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	id := r.PathValue("id")
	if err := bread.Restore(r, dt, id); err != nil {
		return web.Fail(err)
	}

	e.RecordAudit(r, "bread.restore", dt.Name, id, r.IP(), nil)
	_ = e.Events.Dispatch(r, events.BreadDataRestored, dt, map[string]any{"id": id})
	inertia.Flash(r, "toast", fmt.Sprintf("%s restored.", dt.DisplayNameSingular))
	return web.Redirect(e.Config.Prefix + "/r/" + dt.Slug)
}

func (e *Engine) handleBreadDuplicate(r *web.Request) *web.Response {
	dt, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "add", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	origID := r.PathValue("id")
	record, err := bread.Read(r, dt, rows, origID)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	clone := map[string]any{}
	for _, row := range rows {
		if !row.Add || row.Field == "id" || row.Field == "created_at" || row.Field == "updated_at" || row.Field == "deleted_at" || row.Type == "password" {
			continue
		}
		v, ok := record[row.Field]
		if !ok || v == nil {
			continue
		}
		if (row.Field == "slug" || row.Field == "email") && fmt.Sprint(v) != "" {
			clone[row.Field] = fmt.Sprintf("%s-copy-%d", fmt.Sprint(v), len(origID))
		} else if (row.Field == "title" || row.Field == "name") && fmt.Sprint(v) != "" {
			clone[row.Field] = fmt.Sprint(v) + " (Copy)"
		} else {
			clone[row.Field] = v
		}
	}

	newID, err := bread.Create(r, dt, rows, clone)
	if err != nil {
		return web.Fail(err)
	}
	_ = e.RecordAudit(r, "bread.duplicate", dt.Name, strconv.FormatInt(newID, 10), r.IP(), map[string]any{"source_id": origID})
	inertia.Flash(r, "toast", fmt.Sprintf("%s duplicated. You can now edit the copy.", dt.DisplayNameSingular))
	return web.Redirect(fmt.Sprintf("%s/r/%s/%d/edit", e.Config.Prefix, dt.Slug, newID))
}

func (e *Engine) handleBreadOrderUpdate(r *web.Request) *web.Response {
	dt, _, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	if !e.canBread(r, "edit", dt, nil) {
		return web.Abort(http.StatusForbidden)
	}

	var body struct {
		Order []int64 `json:"order"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	if err := bread.UpdateOrder(r, dt, body.Order); err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"ok": true})
}

func (e *Engine) handleBreadRelation(r *web.Request) *web.Response {
	_, rows, err := bread.LoadDataType(r, r.PathValue("slug"))
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	field := r.URL.Query().Get("type")
	search := r.URL.Query().Get("search")

	for _, row := range rows {
		if row.Field == field && row.Type == "relationship" {
			opts, err := bread.RelationOptions(r, row, search)
			if err != nil {
				return web.Fail(err)
			}
			return web.JSON(map[string]any{"results": opts})
		}
	}
	return web.JSON(map[string]any{"results": []any{}})
}

func loadAllRelationOptions(r *web.Request, rows []models.DataRow) map[string][]bread.RelationOption {
	out := map[string][]bread.RelationOption{}
	for _, row := range rows {
		if row.Type == "relationship" {
			if opts, err := bread.RelationOptions(r, row, ""); err == nil {
				out[row.Field] = opts
			}
		}
	}
	return out
}
