package gopilot

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/models"
	gpschema "github.com/Thomello/gopilot/schema"
)

type databaseTableRow struct {
	Name       string `json:"name"`
	HasBread   bool   `json:"hasBread"`
	BreadSlug  string `json:"breadSlug,omitempty"`
	BreadID    int64  `json:"breadId,omitempty"`
	ColumnHint int    `json:"columnCount"`
}

func (e *Engine) handleDatabaseIndex(r *web.Request) *web.Response {
	tables, err := gpschema.ListTables(r)
	if err != nil {
		return web.Fail(err)
	}

	dataTypes, _ := model.Query[models.DataType]().Get(r)
	dtByTable := map[string]models.DataType{}
	for _, dt := range dataTypes {
		dtByTable[dt.Name] = dt
	}

	rows := make([]databaseTableRow, 0, len(tables))
	for _, name := range tables {
		if e.IsHiddenTable(name) {
			continue
		}
		row := databaseTableRow{Name: name}
		if dt, ok := dtByTable[name]; ok {
			row.HasBread = true
			row.BreadSlug = dt.Slug
			row.BreadID = dt.ID
		}
		if spec, err := gpschema.InspectTable(r, name); err == nil {
			row.ColumnHint = len(spec.Columns)
		}
		rows = append(rows, row)
	}

	props := e.BaseProps(r)
	props["tables"] = rows
	return inertia.Render("Admin/Database/Index", props)
}

func (e *Engine) handleDatabaseCreate(r *web.Request) *web.Response {
	props := e.BaseProps(r)
	props["mode"] = "create"
	props["table"] = gpschema.TableSpec{
		Columns: []gpschema.ColumnSpec{
			{Name: "id", Type: "bigint", NotNull: true, Unsigned: true, AutoIncrement: true, Index: "PRIMARY"},
		},
	}
	props["typeGroups"] = gpschema.SupportedTypes()
	return inertia.Render("Admin/Database/Edit", props)
}

func (e *Engine) handleDatabaseStore(r *web.Request) *web.Response {
	var spec gpschema.TableSpec
	if err := decodeJSON(r, &spec); err != nil {
		return web.Fail(err)
	}
	if e.IsHiddenTable(spec.Name) {
		return web.Abort(http.StatusForbidden)
	}
	if err := gpschema.CreateTable(r, &spec); err != nil {
		return web.Fail(err)
	}

	_ = e.RecordAudit(r, "database.create", "database", spec.Name, r.IP(), nil)
	_ = e.Events.Dispatch(r, events.TableAdded, spec.Name)
	inertia.Flash(r, "toast", fmt.Sprintf("Table %q created successfully.", spec.Name))
	return web.Redirect(e.Config.Prefix + "/database")
}

func (e *Engine) handleDatabaseExport(r *web.Request) *web.Response {
	table := r.PathValue("table")
	if e.IsHiddenTable(table) {
		return web.Abort(http.StatusForbidden)
	}
	spec, err := gpschema.InspectTable(r, table)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	rows, err := db.From(r).QueryContext(r, "SELECT * FROM "+table+" LIMIT 2000")
	if err != nil {
		return web.Fail(err)
	}
	defer rows.Close()

	cols, _ := rows.Columns()
	data := make([]map[string]any, 0)
	for rows.Next() {
		vals := make([]any, len(cols))
		ptrs := make([]any, len(cols))
		for i := range vals {
			ptrs[i] = &vals[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			continue
		}
		rec := make(map[string]any, len(cols))
		for i, col := range cols {
			if strings.Contains(strings.ToLower(col), "password") {
				rec[col] = "[REDACTED]"
				continue
			}
			if b, ok := vals[i].([]byte); ok {
				rec[col] = string(b)
			} else {
				rec[col] = vals[i]
			}
		}
		data = append(data, rec)
	}

	payload, err := json.MarshalIndent(map[string]any{
		"table":   table,
		"columns": spec.Columns,
		"count":   len(data),
		"rows":    data,
	}, "", "  ")
	if err != nil {
		return web.Fail(err)
	}

	_ = e.RecordAudit(r, "database.export", "database", table, r.IP(), map[string]any{"rows": len(data)})
	return web.Text(string(payload)).
		WithHeader("Content-Type", "application/json; charset=utf-8").
		WithHeader("Content-Disposition", fmt.Sprintf(`attachment; filename="%s.json"`, table))
}

func (e *Engine) handleDatabaseShow(r *web.Request) *web.Response {
	table := r.PathValue("table")
	if e.IsHiddenTable(table) {
		return web.Abort(http.StatusForbidden)
	}
	spec, err := gpschema.InspectTable(r, table)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	return web.JSON(spec)
}

func (e *Engine) handleDatabaseEdit(r *web.Request) *web.Response {
	table := r.PathValue("table")
	if e.IsHiddenTable(table) {
		return web.Abort(http.StatusForbidden)
	}
	spec, err := gpschema.InspectTable(r, table)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	props := e.BaseProps(r)
	props["mode"] = "edit"
	props["table"] = spec
	props["typeGroups"] = gpschema.SupportedTypes()
	return inertia.Render("Admin/Database/Edit", props)
}

func (e *Engine) handleDatabaseUpdate(r *web.Request) *web.Response {
	table := r.PathValue("table")
	if e.IsHiddenTable(table) {
		return web.Abort(http.StatusForbidden)
	}
	var spec gpschema.TableSpec
	if err := decodeJSON(r, &spec); err != nil {
		return web.Fail(err)
	}
	if err := gpschema.AlterTable(r, table, &spec); err != nil {
		return web.Fail(err)
	}

	_ = e.RecordAudit(r, "database.update", "database", spec.Name, r.IP(), nil)
	_ = e.Events.Dispatch(r, events.TableUpdated, spec.Name)
	inertia.Flash(r, "toast", fmt.Sprintf("Table %q updated successfully.", spec.Name))
	return web.Redirect(e.Config.Prefix + "/database")
}

func (e *Engine) handleDatabaseDestroy(r *web.Request) *web.Response {
	table := r.PathValue("table")
	if e.IsHiddenTable(table) {
		return web.Abort(http.StatusForbidden)
	}
	if err := gpschema.DropTable(r, table); err != nil {
		return web.Fail(err)
	}
	_ = e.RecordAudit(r, "database.drop", "database", table, r.IP(), nil)

	_ = e.Events.Dispatch(r, events.TableDeleted, table)
	inertia.Flash(r, "toast", fmt.Sprintf("Table %q dropped.", table))
	return web.Redirect(e.Config.Prefix + "/database")
}
