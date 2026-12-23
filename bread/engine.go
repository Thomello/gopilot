package bread

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"github.com/Thomello/gopilot/models"
	gpschema "github.com/Thomello/gopilot/schema"
)

var ErrNotFound = errors.New("bread: record not found")

// BrowseOptions controls search, filtering, sorting, pagination, and soft-deleted visibility.
type BrowseOptions struct {
	Search          string
	Filters         map[string]string
	OrderBy         string
	SortOrder       string // "asc" or "desc"
	Page            int
	PerPage         int
	ShowSoftDeleted bool
}

// BrowseResult is returned to the Inertia Browse page.
type BrowseResult struct {
	Rows            []map[string]any `json:"rows"`
	Total           int64            `json:"total"`
	Page            int              `json:"page"`
	PerPage         int              `json:"perPage"`
	LastPage        int              `json:"lastPage"`
	UsesSoftDeletes bool             `json:"usesSoftDeletes"`
}

// RelationOption is a single id/label pair for relationship dropdowns.
type RelationOption struct {
	ID    any    `json:"id"`
	Label string `json:"label"`
}

// LoadDataType fetches a DataType and its ordered DataRows by slug.
func LoadDataType(ctx context.Context, slug string) (*models.DataType, []models.DataRow, error) {
	dt, err := model.Query[models.DataType]().Where("slug", "=", slug).First(ctx)
	if err != nil {
		return nil, nil, ErrNotFound
	}
	rows, err := model.Query[models.DataRow]().Where("data_type_id", "=", dt.ID).OrderBy("order").Get(ctx)
	if err != nil {
		return nil, nil, err
	}
	return &dt, rows, nil
}

// Browse queries records for a DataType with search, filters, sorting, pagination, and belongsTo hydration.
func Browse(ctx context.Context, dt *models.DataType, dataRows []models.DataRow, opts BrowseOptions) (*BrowseResult, error) {
	if err := gpschema.ValidateIdentifier(dt.Name); err != nil {
		return nil, err
	}
	tableSpec, err := gpschema.InspectTable(ctx, dt.Name)
	if err != nil {
		return nil, err
	}

	validCols := map[string]bool{}
	for _, c := range tableSpec.Columns {
		validCols[c.Name] = true
	}
	usesSoftDeletes := validCols["deleted_at"]

	if opts.Page < 1 {
		opts.Page = 1
	}
	if opts.PerPage < 1 || opts.PerPage > 100 {
		opts.PerPage = 15
	}

	var whereClauses []string
	var args []any

	if usesSoftDeletes && !opts.ShowSoftDeleted {
		whereClauses = append(whereClauses, "deleted_at IS NULL")
	}

	if q := strings.TrimSpace(opts.Search); q != "" {
		var searchCols []string
		for _, r := range dataRows {
			if r.Browse && validCols[r.Field] && r.Type != "password" && r.Type != "relationship" {
				searchCols = append(searchCols, r.Field)
			}
		}
		if len(searchCols) > 0 {
			var parts []string
			pattern := "%" + strings.ToLower(q) + "%"
			for _, col := range searchCols {
				parts = append(parts, fmt.Sprintf("LOWER(CAST(%s AS TEXT)) LIKE ?", col))
				args = append(args, pattern)
			}
			whereClauses = append(whereClauses, "("+strings.Join(parts, " OR ")+")")
		}
	}

	for col, val := range opts.Filters {
		if val == "" || !validCols[col] {
			continue
		}
		whereClauses = append(whereClauses, fmt.Sprintf("%s = ?", col))
		args = append(args, val)
	}

	whereSQL := ""
	if len(whereClauses) > 0 {
		whereSQL = " WHERE " + strings.Join(whereClauses, " AND ")
	}

	// Count total
	countSQL := "SELECT COUNT(*) FROM " + dt.Name + whereSQL
	var total int64
	if err := db.From(ctx).QueryRowContext(ctx, countSQL, args...).Scan(&total); err != nil {
		return nil, err
	}

	// Order clause
	details := dt.ParsedDetails()
	orderCol := opts.OrderBy
	if orderCol == "" || !validCols[orderCol] {
		if details.OrderColumn != "" && validCols[details.OrderColumn] {
			orderCol = details.OrderColumn
		} else if validCols["id"] {
			orderCol = "id"
		} else if len(tableSpec.Columns) > 0 {
			orderCol = tableSpec.Columns[0].Name
		}
	}
	sortDir := strings.ToUpper(opts.SortOrder)
	if sortDir != "ASC" && sortDir != "DESC" {
		if strings.EqualFold(details.OrderDirection, "asc") {
			sortDir = "ASC"
		} else {
			sortDir = "DESC"
		}
	}

	offset := (opts.Page - 1) * opts.PerPage
	querySQL := fmt.Sprintf("SELECT * FROM %s%s ORDER BY %s %s LIMIT ? OFFSET ?", dt.Name, whereSQL, orderCol, sortDir)
	queryArgs := append(append([]any(nil), args...), opts.PerPage, offset)

	records, err := queryMaps(ctx, querySQL, queryArgs...)
	if err != nil {
		return nil, err
	}

	// Hydrate belongsTo relationship labels
	hydrateBelongsTo(ctx, dataRows, records)

	lastPage := int(math.Ceil(float64(total) / float64(opts.PerPage)))
	if lastPage < 1 {
		lastPage = 1
	}

	return &BrowseResult{
		Rows:            records,
		Total:           total,
		Page:            opts.Page,
		PerPage:         opts.PerPage,
		LastPage:        lastPage,
		UsesSoftDeletes: usesSoftDeletes,
	}, nil
}

// Read fetches a single record by primary key id and hydrates belongsTo + belongsToMany relations.
func Read(ctx context.Context, dt *models.DataType, dataRows []models.DataRow, id string) (map[string]any, error) {
	if err := gpschema.ValidateIdentifier(dt.Name); err != nil {
		return nil, err
	}
	records, err := queryMaps(ctx, "SELECT * FROM "+dt.Name+" WHERE id = ? LIMIT 1", id)
	if err != nil {
		return nil, err
	}
	if len(records) == 0 {
		return nil, ErrNotFound
	}
	hydrateBelongsTo(ctx, dataRows, records)
	hydrateBelongsToMany(ctx, dataRows, records[0])
	return records[0], nil
}

// Create validates and inserts a new record, returning its inserted ID.
func Create(ctx context.Context, dt *models.DataType, dataRows []models.DataRow, input map[string]any) (int64, error) {
	if err := gpschema.ValidateIdentifier(dt.Name); err != nil {
		return 0, err
	}
	tableSpec, err := gpschema.InspectTable(ctx, dt.Name)
	if err != nil {
		return 0, err
	}
	validCols := map[string]bool{}
	for _, c := range tableSpec.Columns {
		validCols[c.Name] = true
	}

	cols := []string{}
	vals := []any{}
	placeholders := []string{}
	written := map[string]bool{}

	for _, row := range dataRows {
		if !row.Add || row.Field == "id" || !validCols[row.Field] {
			continue
		}
		raw, present := input[row.Field]
		if row.Required && (!present || strings.TrimSpace(asString(raw)) == "") && row.Type != "checkbox" {
			return 0, fmt.Errorf("%s is required", row.DisplayName)
		}
		val, shouldWrite, err := ProcessContentType(ctx, row, raw, false)
		if err != nil {
			return 0, err
		}
		if !shouldWrite {
			continue
		}
		cols = append(cols, row.Field)
		vals = append(vals, val)
		placeholders = append(placeholders, "?")
		written[row.Field] = true
	}

	now := time.Now().UTC().Format("2006-01-02 15:04:05")
	if validCols["created_at"] && !written["created_at"] {
		cols = append(cols, "created_at")
		vals = append(vals, now)
		placeholders = append(placeholders, "?")
	}
	if validCols["updated_at"] && !written["updated_at"] {
		cols = append(cols, "updated_at")
		vals = append(vals, now)
		placeholders = append(placeholders, "?")
	}

	if len(cols) == 0 {
		return 0, fmt.Errorf("no writable fields provided for %s", dt.Name)
	}

	sqlStr := fmt.Sprintf("INSERT INTO %s (%s) VALUES (%s)", dt.Name, strings.Join(cols, ", "), strings.Join(placeholders, ", "))
	res, err := db.Exec(ctx, sqlStr, vals...)
	if err != nil {
		return 0, err
	}
	id, _ := res.LastInsertId()

	if err := syncBelongsToMany(ctx, dataRows, id, input); err != nil {
		return id, err
	}
	return id, nil
}

// Update validates and updates an existing record by id.
func Update(ctx context.Context, dt *models.DataType, dataRows []models.DataRow, id string, input map[string]any) error {
	if err := gpschema.ValidateIdentifier(dt.Name); err != nil {
		return err
	}
	tableSpec, err := gpschema.InspectTable(ctx, dt.Name)
	if err != nil {
		return err
	}
	validCols := map[string]bool{}
	for _, c := range tableSpec.Columns {
		validCols[c.Name] = true
	}

	sets := []string{}
	vals := []any{}
	written := map[string]bool{}

	for _, row := range dataRows {
		if !row.Edit || row.Field == "id" || !validCols[row.Field] {
			continue
		}
		raw, present := input[row.Field]
		if !present && row.Type != "checkbox" {
			continue
		}
		val, shouldWrite, err := ProcessContentType(ctx, row, raw, true)
		if err != nil {
			return err
		}
		if !shouldWrite {
			continue
		}
		sets = append(sets, row.Field+" = ?")
		vals = append(vals, val)
		written[row.Field] = true
	}

	if validCols["updated_at"] && !written["updated_at"] {
		sets = append(sets, "updated_at = ?")
		vals = append(vals, time.Now().UTC().Format("2006-01-02 15:04:05"))
	}

	if len(sets) > 0 {
		sqlStr := fmt.Sprintf("UPDATE %s SET %s WHERE id = ?", dt.Name, strings.Join(sets, ", "))
		vals = append(vals, id)
		if _, err := db.Exec(ctx, sqlStr, vals...); err != nil {
			return err
		}
	}

	if numID, err := strconv.ParseInt(id, 10, 64); err == nil {
		if err := syncBelongsToMany(ctx, dataRows, numID, input); err != nil {
			return err
		}
	}
	return nil
}

// Delete soft-deletes if deleted_at exists and is NULL; otherwise force-deletes.
func Delete(ctx context.Context, dt *models.DataType, id string) (forceDeleted bool, err error) {
	if err := gpschema.ValidateIdentifier(dt.Name); err != nil {
		return false, err
	}
	hasSoftDelete, _ := db.From(ctx).Schema().HasColumn(ctx, dt.Name, "deleted_at")
	if hasSoftDelete {
		rec, err := queryMaps(ctx, "SELECT deleted_at FROM "+dt.Name+" WHERE id = ? LIMIT 1", id)
		if err == nil && len(rec) > 0 && rec[0]["deleted_at"] == nil {
			now := time.Now().UTC().Format("2006-01-02 15:04:05")
			_, err := db.Exec(ctx, "UPDATE "+dt.Name+" SET deleted_at = ? WHERE id = ?", now, id)
			return false, err
		}
	}

	_, err = db.Exec(ctx, "DELETE FROM "+dt.Name+" WHERE id = ?", id)
	return true, err
}

// Restore clears deleted_at on a soft-deleted record.
func Restore(ctx context.Context, dt *models.DataType, id string) error {
	if err := gpschema.ValidateIdentifier(dt.Name); err != nil {
		return err
	}
	hasSoftDelete, _ := db.From(ctx).Schema().HasColumn(ctx, dt.Name, "deleted_at")
	if !hasSoftDelete {
		return nil
	}
	_, err := db.Exec(ctx, "UPDATE "+dt.Name+" SET deleted_at = NULL WHERE id = ?", id)
	return err
}

// UpdateOrder batch-updates the configured order_column for drag-and-drop ordering.
func UpdateOrder(ctx context.Context, dt *models.DataType, orderedIDs []int64) error {
	if err := gpschema.ValidateIdentifier(dt.Name); err != nil {
		return err
	}
	orderCol := dt.ParsedDetails().OrderColumn
	if orderCol == "" {
		return fmt.Errorf("data type %q has no order_column configured", dt.Slug)
	}
	if err := gpschema.ValidateIdentifier(orderCol); err != nil {
		return err
	}

	return db.Transaction(ctx, func(tx context.Context) error {
		for idx, id := range orderedIDs {
			if _, err := db.Exec(tx, fmt.Sprintf("UPDATE %s SET %s = ? WHERE id = ?", dt.Name, orderCol), idx+1, id); err != nil {
				return err
			}
		}
		return nil
	})
}

// RelationOptions returns selectable id/label pairs for a relationship DataRow.
func RelationOptions(ctx context.Context, row models.DataRow, search string) ([]RelationOption, error) {
	d := row.ParsedDetails()
	table, _ := d["table"].(string)
	keyCol, _ := d["key"].(string)
	labelCol, _ := d["label"].(string)
	if keyCol == "" {
		keyCol = "id"
	}
	if labelCol == "" {
		labelCol = "name"
	}
	if err := gpschema.ValidateIdentifier(table); err != nil {
		return nil, err
	}
	if err := gpschema.ValidateIdentifier(keyCol); err != nil {
		return nil, err
	}
	if err := gpschema.ValidateIdentifier(labelCol); err != nil {
		return nil, err
	}

	var sqlStr string
	var args []any
	if q := strings.TrimSpace(search); q != "" {
		sqlStr = fmt.Sprintf("SELECT %s AS id, %s AS label FROM %s WHERE LOWER(CAST(%s AS TEXT)) LIKE ? ORDER BY %s ASC LIMIT 50", keyCol, labelCol, table, labelCol, labelCol)
		args = append(args, "%"+strings.ToLower(q)+"%")
	} else {
		sqlStr = fmt.Sprintf("SELECT %s AS id, %s AS label FROM %s ORDER BY %s ASC LIMIT 50", keyCol, labelCol, table, labelCol)
	}

	rows, err := queryMaps(ctx, sqlStr, args...)
	if err != nil {
		return nil, err
	}
	out := make([]RelationOption, 0, len(rows))
	for _, r := range rows {
		out = append(out, RelationOption{
			ID:    r["id"],
			Label: asString(r["label"]),
		})
	}
	return out, nil
}

func hydrateBelongsTo(ctx context.Context, dataRows []models.DataRow, records []map[string]any) {
	if len(records) == 0 {
		return
	}
	for _, row := range dataRows {
		if row.Type != "relationship" {
			continue
		}
		d := row.ParsedDetails()
		if relType, _ := d["type"].(string); relType != "belongsTo" {
			continue
		}
		table, _ := d["table"].(string)
		fkCol, _ := d["column"].(string)
		keyCol, _ := d["key"].(string)
		labelCol, _ := d["label"].(string)
		if keyCol == "" {
			keyCol = "id"
		}
		if gpschema.ValidateIdentifier(table) != nil || gpschema.ValidateIdentifier(keyCol) != nil || gpschema.ValidateIdentifier(labelCol) != nil {
			continue
		}

		// Collect unique FK values
		fkVals := []any{}
		seen := map[string]bool{}
		for _, rec := range records {
			v := rec[fkCol]
			if v == nil {
				continue
			}
			s := asString(v)
			if s != "" && !seen[s] {
				seen[s] = true
				fkVals = append(fkVals, v)
			}
		}
		if len(fkVals) == 0 {
			continue
		}

		placeholders := strings.Repeat("?,", len(fkVals))
		placeholders = strings.TrimRight(placeholders, ",")
		sqlStr := fmt.Sprintf("SELECT %s AS k, %s AS lbl FROM %s WHERE %s IN (%s)", keyCol, labelCol, table, keyCol, placeholders)
		refRows, err := queryMaps(ctx, sqlStr, fkVals...)
		if err != nil {
			continue
		}
		labelMap := map[string]string{}
		for _, ref := range refRows {
			labelMap[asString(ref["k"])] = asString(ref["lbl"])
		}
		for _, rec := range records {
			if v := rec[fkCol]; v != nil {
				rec["_rel_"+row.Field] = labelMap[asString(v)]
			}
		}
	}
}

func hydrateBelongsToMany(ctx context.Context, dataRows []models.DataRow, record map[string]any) {
	recID := record["id"]
	if recID == nil {
		return
	}
	for _, row := range dataRows {
		if row.Type != "relationship" {
			continue
		}
		d := row.ParsedDetails()
		if relType, _ := d["type"].(string); relType != "belongsToMany" {
			continue
		}
		pivotTable, _ := d["pivot_table"].(string)
		parentKey, _ := d["parent_pivot_key"].(string)
		relatedKey, _ := d["related_pivot_key"].(string)
		if gpschema.ValidateIdentifier(pivotTable) != nil || gpschema.ValidateIdentifier(parentKey) != nil || gpschema.ValidateIdentifier(relatedKey) != nil {
			continue
		}
		rows, err := queryMaps(ctx, fmt.Sprintf("SELECT %s AS rid FROM %s WHERE %s = ?", relatedKey, pivotTable, parentKey), recID)
		if err != nil {
			continue
		}
		ids := make([]any, 0, len(rows))
		for _, r := range rows {
			ids = append(ids, r["rid"])
		}
		record[row.Field] = ids
	}
}

func syncBelongsToMany(ctx context.Context, dataRows []models.DataRow, parentID int64, input map[string]any) error {
	if parentID <= 0 {
		return nil
	}
	for _, row := range dataRows {
		if row.Type != "relationship" {
			continue
		}
		d := row.ParsedDetails()
		if relType, _ := d["type"].(string); relType != "belongsToMany" {
			continue
		}
		raw, present := input[row.Field]
		if !present {
			continue
		}
		pivotTable, _ := d["pivot_table"].(string)
		parentKey, _ := d["parent_pivot_key"].(string)
		relatedKey, _ := d["related_pivot_key"].(string)
		if gpschema.ValidateIdentifier(pivotTable) != nil || gpschema.ValidateIdentifier(parentKey) != nil || gpschema.ValidateIdentifier(relatedKey) != nil {
			continue
		}

		var relatedIDs []any
		switch list := raw.(type) {
		case []any:
			relatedIDs = list
		case []int64:
			for _, v := range list {
				relatedIDs = append(relatedIDs, v)
			}
		}

		if err := db.Transaction(ctx, func(tx context.Context) error {
			if _, err := db.Exec(tx, fmt.Sprintf("DELETE FROM %s WHERE %s = ?", pivotTable, parentKey), parentID); err != nil {
				return err
			}
			for _, rid := range relatedIDs {
				if _, err := db.Exec(tx, fmt.Sprintf("INSERT INTO %s (%s, %s) VALUES (?, ?)", pivotTable, parentKey, relatedKey), parentID, rid); err != nil {
					return err
				}
			}
			return nil
		}); err != nil {
			return err
		}
	}
	return nil
}

func queryMaps(ctx context.Context, query string, args ...any) ([]map[string]any, error) {
	rows, err := db.From(ctx).QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	cols, err := rows.Columns()
	if err != nil {
		return nil, err
	}

	var result []map[string]any
	for rows.Next() {
		rawVals := make([]any, len(cols))
		scanPtrs := make([]any, len(cols))
		for i := range rawVals {
			scanPtrs[i] = &rawVals[i]
		}
		if err := rows.Scan(scanPtrs...); err != nil {
			return nil, err
		}
		rec := make(map[string]any, len(cols))
		for i, col := range cols {
			switch v := rawVals[i].(type) {
			case []byte:
				rec[col] = string(v)
			case sql.NullString:
				if v.Valid {
					rec[col] = v.String
				} else {
					rec[col] = nil
				}
			default:
				rec[col] = v
			}
		}
		result = append(result, rec)
	}
	return result, rows.Err()
}
