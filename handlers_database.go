package gopilot

import (
	"fmt"
	"net/http"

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

	_ = e.Events.Dispatch(r, events.TableAdded, spec.Name)
	inertia.Flash(r, "toast", fmt.Sprintf("Table %q created successfully.", spec.Name))
	return web.Redirect(e.Config.Prefix + "/database")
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

	_ = e.Events.Dispatch(r, events.TableDeleted, table)
	inertia.Flash(r, "toast", fmt.Sprintf("Table %q dropped.", table))
	return web.Redirect(e.Config.Prefix + "/database")
}
