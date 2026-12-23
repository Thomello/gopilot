package gopilot

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/bread"
	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
	gpschema "github.com/Thomello/gopilot/schema"
)

// BreadSavePayload is the exported payload for SaveBread (used by HTTP handlers, seeders, and tests).
type BreadSavePayload = breadSavePayload

// BreadRowInput is the exported row input for SaveBread.
type BreadRowInput = breadRowInput

// BreadRowForTest & BreadSavePayloadForTest provide ergonomic constructors for programmatic BREAD registration.
type BreadRowForTest = breadRowInput

func BreadSavePayloadForTest(table, singular, plural string, rows []BreadRowForTest) BreadSavePayload {
	return BreadSavePayload{
		Name:                table,
		Slug:                table,
		DisplayNameSingular: singular,
		DisplayNamePlural:   plural,
		GeneratePermissions: true,
		ServerSide:          true,
		Rows:                rows,
	}
}

type breadSavePayload struct {
	Name                string              `json:"name"`
	Slug                string              `json:"slug"`
	DisplayNameSingular string              `json:"display_name_singular"`
	DisplayNamePlural   string              `json:"display_name_plural"`
	Icon                string              `json:"icon"`
	ModelName           string              `json:"model_name"`
	PolicyName          string              `json:"policy_name"`
	Description         string              `json:"description"`
	GeneratePermissions bool                `json:"generate_permissions"`
	ServerSide          bool                `json:"server_side"`
	Details             models.DataTypeDetails `json:"details"`
	Rows                []breadRowInput     `json:"rows"`
}

type breadRowInput struct {
	ID          int64  `json:"id,omitempty"`
	Field       string `json:"field"`
	Type        string `json:"type"`
	DisplayName string `json:"display_name"`
	Required    bool   `json:"required"`
	Browse      bool   `json:"browse"`
	Read        bool   `json:"read"`
	Edit        bool   `json:"edit"`
	Add         bool   `json:"add"`
	Delete      bool   `json:"delete"`
	Details     string `json:"details"`
	Order       int    `json:"order"`
}

func (e *Engine) handleBreadBuilderIndex(r *web.Request) *web.Response {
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
		rows = append(rows, row)
	}

	props := e.BaseProps(r)
	props["tables"] = rows
	return inertia.Render("Admin/BreadBuilder/Index", props)
}

func (e *Engine) handleBreadBuilderEdit(r *web.Request) *web.Response {
	table := r.PathValue("table")
	if e.IsHiddenTable(table) {
		return web.Abort(http.StatusForbidden)
	}
	spec, err := gpschema.InspectTable(r, table)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	var dt models.DataType
	var rows []models.DataRow
	mode := "create"

	if existing, err := model.Query[models.DataType]().Where("name", "=", table).First(r); err == nil {
		mode = "edit"
		dt = existing
		rows, _ = model.Query[models.DataRow]().Where("data_type_id", "=", existing.ID).OrderBy("order").Get(r)
	} else {
		singular := strings.TrimSuffix(humanize(table), "s")
		dt = models.DataType{
			Name:                table,
			Slug:                table,
			DisplayNameSingular: singular,
			DisplayNamePlural:   humanize(table),
			GeneratePermissions: true,
			ServerSide:          true,
		}
		for i, col := range spec.Columns {
			isMeta := col.Name == "id" || col.Name == "created_at" || col.Name == "updated_at" || col.Name == "deleted_at"
			rows = append(rows, models.DataRow{
				Field:       col.Name,
				Type:        bread.InferFormFieldType(col.Name, col.Type),
				DisplayName: humanize(col.Name),
				Required:    col.NotNull && !isMeta,
				Browse:      col.Name != "password" && col.Name != "deleted_at",
				Read:        col.Name != "password",
				Edit:        !isMeta,
				Add:         !isMeta,
				Delete:      !isMeta,
				Order:       i + 1,
			})
		}
	}

	allTables, _ := gpschema.ListTables(r)

	props := e.BaseProps(r)
	props["mode"] = mode
	props["table"] = spec
	props["dataType"] = dt
	props["dataTypeDetails"] = dt.ParsedDetails()
	props["rows"] = rows
	props["formFields"] = bread.DefaultFormFields()
	props["allTables"] = allTables
	return inertia.Render("Admin/BreadBuilder/Edit", props)
}

func (e *Engine) handleBreadBuilderSave(r *web.Request) *web.Response {
	table := r.PathValue("table")
	if e.IsHiddenTable(table) {
		return web.Abort(http.StatusForbidden)
	}

	var payload breadSavePayload
	if err := decodeJSON(r, &payload); err != nil {
		return web.Fail(err)
	}
	payload.Name = table
	if strings.TrimSpace(payload.Slug) == "" {
		payload.Slug = table
	}

	dt, isNew, err := e.SaveBread(r, payload)
	if err != nil {
		return web.Fail(err)
	}

	if isNew {
		inertia.Flash(r, "toast", fmt.Sprintf("BREAD created for %q.", dt.DisplayNamePlural))
	} else {
		inertia.Flash(r, "toast", fmt.Sprintf("BREAD updated for %q.", dt.DisplayNamePlural))
	}
	return web.Redirect(e.Config.Prefix + "/bread")
}

// SaveBread persists a DataType and its DataRows, firing BreadAdded/BreadUpdated
// (which triggers automatic menu item & permission creation just like Voyager).
func (e *Engine) SaveBread(ctx context.Context, payload breadSavePayload) (*models.DataType, bool, error) {
	if err := gpschema.ValidateIdentifier(payload.Name); err != nil {
		return nil, false, err
	}

	detailsBytes, _ := json.Marshal(payload.Details)
	detailsStr := string(detailsBytes)
	strPtr := func(s string) *string {
		if strings.TrimSpace(s) == "" {
			return nil
		}
		v := strings.TrimSpace(s)
		return &v
	}

	var dt models.DataType
	isNew := false

	err := db.Transaction(ctx, func(tx context.Context) error {
		existing, findErr := model.Query[models.DataType]().Where("name", "=", payload.Name).First(tx)
		if findErr != nil {
			isNew = true
			dt = models.DataType{
				Name:                payload.Name,
				Slug:                strings.TrimSpace(payload.Slug),
				DisplayNameSingular: strings.TrimSpace(payload.DisplayNameSingular),
				DisplayNamePlural:   strings.TrimSpace(payload.DisplayNamePlural),
				Icon:                strPtr(payload.Icon),
				ModelName:           strPtr(payload.ModelName),
				PolicyName:          strPtr(payload.PolicyName),
				Description:         strPtr(payload.Description),
				GeneratePermissions: payload.GeneratePermissions,
				ServerSide:          payload.ServerSide,
				Details:             &detailsStr,
			}
			if err := model.Create(tx, &dt); err != nil {
				return err
			}
		} else {
			dt = existing
			dt.Slug = strings.TrimSpace(payload.Slug)
			dt.DisplayNameSingular = strings.TrimSpace(payload.DisplayNameSingular)
			dt.DisplayNamePlural = strings.TrimSpace(payload.DisplayNamePlural)
			dt.Icon = strPtr(payload.Icon)
			dt.ModelName = strPtr(payload.ModelName)
			dt.PolicyName = strPtr(payload.PolicyName)
			dt.Description = strPtr(payload.Description)
			dt.GeneratePermissions = payload.GeneratePermissions
			dt.ServerSide = payload.ServerSide
			dt.Details = &detailsStr
			if err := model.Save(tx, &dt); err != nil {
				return err
			}
			if _, err := db.Table("data_rows").Where("data_type_id", "=", dt.ID).Delete(tx); err != nil {
				return err
			}
		}

		for i, rowIn := range payload.Rows {
			order := rowIn.Order
			if order <= 0 {
				order = i + 1
			}
			row := models.DataRow{
				DataTypeID:  dt.ID,
				Field:       strings.TrimSpace(rowIn.Field),
				Type:        strings.TrimSpace(rowIn.Type),
				DisplayName: strings.TrimSpace(rowIn.DisplayName),
				Required:    rowIn.Required,
				Browse:      rowIn.Browse,
				Read:        rowIn.Read,
				Edit:        rowIn.Edit,
				Add:         rowIn.Add,
				Delete:      rowIn.Delete,
				Details:     strPtr(rowIn.Details),
				Order:       order,
			}
			if err := model.Create(tx, &row); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, false, err
	}

	if dt.GeneratePermissions && e.Config.Bread.AddPermission {
		if perms, err := rbac.GeneratePermissionsFor(ctx, dt.Name); err == nil {
			_ = rbac.GrantPermissionsToRole(ctx, e.Config.Bread.DefaultRole, perms)
		}
	}

	if isNew {
		_ = e.Events.Dispatch(ctx, events.BreadAdded, &dt)
	} else {
		_ = e.Events.Dispatch(ctx, events.BreadUpdated, &dt)
	}
	return &dt, isNew, nil
}

func (e *Engine) handleBreadBuilderDestroy(r *web.Request) *web.Response {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}
	dt, err := model.Query[models.DataType]().Where("id", "=", id).First(r)
	if err != nil {
		return web.Abort(http.StatusNotFound)
	}

	if err := db.Transaction(r, func(tx context.Context) error {
		if _, err := db.Table("data_rows").Where("data_type_id", "=", dt.ID).Delete(tx); err != nil {
			return err
		}
		_, err := db.Table("data_types").Where("id", "=", dt.ID).Delete(tx)
		return err
	}); err != nil {
		return web.Fail(err)
	}

	_ = rbac.RemovePermissionsFor(r, dt.Name)
	_ = e.Events.Dispatch(r, events.BreadDeleted, &dt)

	inertia.Flash(r, "toast", fmt.Sprintf("BREAD removed for %q.", dt.Name))
	return web.Redirect(e.Config.Prefix + "/bread")
}

func humanize(s string) string {
	parts := strings.Split(strings.ReplaceAll(s, "-", "_"), "_")
	for i, p := range parts {
		if len(p) > 0 {
			parts[i] = strings.ToUpper(p[:1]) + p[1:]
		}
	}
	return strings.Join(parts, " ")
}
