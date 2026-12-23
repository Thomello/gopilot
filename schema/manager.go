package schema

import (
	"context"
	"fmt"
	"regexp"
	"strings"

	"go.laravel.com/db"
)

var validIdent = regexp.MustCompile(`^[a-zA-Z_][a-zA-Z0-9_]{0,63}$`)

// ValidateIdentifier ensures table, column, and index names are strictly safe SQL identifiers.
func ValidateIdentifier(name string) error {
	if !validIdent.MatchString(name) {
		return fmt.Errorf("invalid SQL identifier %q (must match ^[a-zA-Z_][a-zA-Z0-9_]{0,63}$)", name)
	}
	return nil
}

// ColumnSpec is GoPilot's canonical, dialect-neutral column definition (Voyager Table Editor format).
type ColumnSpec struct {
	Name          string  `json:"name"`
	OldName       string  `json:"oldName,omitempty"`
	Type          string  `json:"type"` // integer, bigint, string, text, boolean, float, decimal, date, datetime, timestamp, json, binary, uuid
	Length        int     `json:"length,omitempty"`
	NotNull       bool    `json:"notnull"`
	Unsigned      bool    `json:"unsigned"`
	AutoIncrement bool    `json:"autoincrement"`
	Index         string  `json:"index,omitempty"` // "", "PRIMARY", "UNIQUE", "INDEX"
	Default       *string `json:"default,omitempty"`
	Comment       string  `json:"comment,omitempty"`
}

// IndexSpec describes a table index.
type IndexSpec struct {
	Name    string   `json:"name"`
	Columns []string `json:"columns"`
	Type    string   `json:"type"` // "PRIMARY", "UNIQUE", "INDEX"
}

// TableSpec describes a full SQL table for inspection, creation, or alteration.
type TableSpec struct {
	Name    string       `json:"name"`
	OldName string       `json:"oldName,omitempty"`
	Columns []ColumnSpec `json:"columns"`
	Indexes []IndexSpec  `json:"indexes,omitempty"`
}

// TypeGroup groups canonical SQL types for the Database Table Editor dropdown.
type TypeGroup struct {
	Group string   `json:"group"`
	Types []string `json:"types"`
}

func SupportedTypes() []TypeGroup {
	return []TypeGroup{
		{Group: "Numbers", Types: []string{"integer", "bigint", "float", "decimal", "boolean"}},
		{Group: "Strings", Types: []string{"string", "text", "char", "uuid"}},
		{Group: "Date and Time", Types: []string{"date", "datetime", "timestamp", "time"}},
		{Group: "Lists & Binary", Types: []string{"json", "binary"}},
	}
}

// ListTables returns all non-internal database table names.
func ListTables(ctx context.Context) ([]string, error) {
	infos, err := db.From(ctx).Schema().Tables(ctx)
	if err != nil {
		return nil, err
	}
	names := make([]string, 0, len(infos))
	for _, info := range infos {
		if strings.HasPrefix(info.Name, "sqlite_") {
			continue
		}
		names = append(names, info.Name)
	}
	return names, nil
}

// InspectTable returns canonical column & index metadata for an existing table.
func InspectTable(ctx context.Context, table string) (*TableSpec, error) {
	if err := ValidateIdentifier(table); err != nil {
		return nil, err
	}
	sb := db.From(ctx).Schema()
	has, err := sb.HasTable(ctx, table)
	if err != nil {
		return nil, err
	}
	if !has {
		return nil, fmt.Errorf("table %q does not exist", table)
	}

	cols, err := sb.Columns(ctx, table)
	if err != nil {
		return nil, err
	}
	idxs, err := sb.Indexes(ctx, table)
	if err != nil {
		return nil, err
	}

	colIndex := map[string]string{}
	indexSpecs := make([]IndexSpec, 0, len(idxs))
	for _, idx := range idxs {
		t := "INDEX"
		if idx.Primary {
			t = "PRIMARY"
		} else if idx.Unique {
			t = "UNIQUE"
		}
		indexSpecs = append(indexSpecs, IndexSpec{
			Name:    idx.Name,
			Columns: idx.Columns,
			Type:    t,
		})
		if len(idx.Columns) == 1 {
			colIndex[idx.Columns[0]] = t
		}
	}

	colSpecs := make([]ColumnSpec, 0, len(cols))
	for _, c := range cols {
		colSpecs = append(colSpecs, ColumnSpec{
			Name:          c.Name,
			OldName:       c.Name,
			Type:          normalizeType(c.Type),
			NotNull:       !c.Nullable,
			AutoIncrement: c.AutoIncrement,
			Index:         colIndex[c.Name],
			Default:       c.Default,
			Comment:       c.Comment,
		})
	}

	return &TableSpec{
		Name:    table,
		OldName: table,
		Columns: colSpecs,
		Indexes: indexSpecs,
	}, nil
}

// CreateTable creates a new SQL table across SQLite, PostgreSQL, or MySQL using db.SchemaBuilder.
func CreateTable(ctx context.Context, spec *TableSpec) error {
	if err := ValidateIdentifier(spec.Name); err != nil {
		return err
	}
	if len(spec.Columns) == 0 {
		return fmt.Errorf("table %q must have at least one column", spec.Name)
	}
	seen := map[string]bool{}
	for _, c := range spec.Columns {
		if err := ValidateIdentifier(c.Name); err != nil {
			return err
		}
		lower := strings.ToLower(c.Name)
		if seen[lower] {
			return fmt.Errorf("duplicate column name %q", c.Name)
		}
		seen[lower] = true
	}

	return db.From(ctx).Schema().Create(ctx, spec.Name, func(table *db.Blueprint) {
		for _, c := range spec.Columns {
			applyColumn(table, c)
		}
	})
}

// AlterTable applies table rename, column additions, column renames, and column drops.
func AlterTable(ctx context.Context, currentTable string, spec *TableSpec) error {
	if err := ValidateIdentifier(currentTable); err != nil {
		return err
	}
	if err := ValidateIdentifier(spec.Name); err != nil {
		return err
	}

	sb := db.From(ctx).Schema()
	oldSpec, err := InspectTable(ctx, currentTable)
	if err != nil {
		return err
	}

	targetName := currentTable
	if spec.Name != currentTable {
		if err := sb.Rename(ctx, currentTable, spec.Name); err != nil {
			return err
		}
		targetName = spec.Name
	}

	oldCols := map[string]ColumnSpec{}
	for _, c := range oldSpec.Columns {
		oldCols[c.Name] = c
	}

	keptOld := map[string]bool{}
	var toAdd []ColumnSpec
	var toRename [][2]string

	for _, c := range spec.Columns {
		if err := ValidateIdentifier(c.Name); err != nil {
			return err
		}
		if c.OldName != "" {
			if _, exists := oldCols[c.OldName]; exists {
				keptOld[c.OldName] = true
				if c.OldName != c.Name {
					toRename = append(toRename, [2]string{c.OldName, c.Name})
				}
				continue
			}
		}
		if _, exists := oldCols[c.Name]; exists {
			keptOld[c.Name] = true
			continue
		}
		toAdd = append(toAdd, c)
	}

	var toDrop []string
	for name := range oldCols {
		if !keptOld[name] {
			toDrop = append(toDrop, name)
		}
	}

	if len(toAdd) == 0 && len(toRename) == 0 && len(toDrop) == 0 {
		return nil
	}

	return sb.Alter(ctx, targetName, func(table *db.Blueprint) {
		for _, pair := range toRename {
			table.RenameColumn(pair[0], pair[1])
		}
		for _, col := range toAdd {
			// On SQLite, adding a column to an existing table with rows requires nullable or a default.
			if !col.NotNull || col.Default == nil {
				col.NotNull = false
			}
			applyColumn(table, col)
		}
		if len(toDrop) > 0 {
			table.DropColumn(toDrop...)
		}
	})
}

// DropTable drops an existing table.
func DropTable(ctx context.Context, table string) error {
	if err := ValidateIdentifier(table); err != nil {
		return err
	}
	return db.From(ctx).Schema().Drop(ctx, table)
}

func applyColumn(table *db.Blueprint, c ColumnSpec) {
	if c.AutoIncrement {
		if c.Name == "id" {
			table.ID()
			return
		}
		table.BigIncrements(c.Name)
		return
	}

	var col *db.Column
	switch strings.ToLower(c.Type) {
	case "integer", "int":
		col = table.Integer(c.Name)
	case "bigint":
		col = table.BigInteger(c.Name)
	case "float", "double":
		col = table.Double(c.Name)
	case "decimal":
		col = table.Decimal(c.Name, 12, 2)
	case "boolean", "bool":
		col = table.Boolean(c.Name)
	case "text":
		col = table.Text(c.Name)
	case "char":
		col = table.Char(c.Name)
	case "uuid":
		col = table.UUID(c.Name)
	case "date":
		col = table.Date(c.Name)
	case "datetime":
		col = table.DateTime(c.Name)
	case "timestamp":
		col = table.Timestamp(c.Name)
	case "time":
		col = table.Time(c.Name)
	case "json":
		col = table.JSON(c.Name)
	case "binary":
		col = table.Binary(c.Name)
	default:
		col = table.String(c.Name)
	}

	if !c.NotNull {
		col.Nullable()
	}
	if c.Default != nil && *c.Default != "" {
		col.Default(*c.Default)
	}
	if c.Comment != "" {
		col.Comment(c.Comment)
	}

	switch strings.ToUpper(c.Index) {
	case "UNIQUE":
		col.Unique()
	case "INDEX":
		col.Index()
	}
}

func normalizeType(raw string) string {
	t := strings.ToLower(strings.TrimSpace(raw))
	switch {
	case strings.Contains(t, "bigint"):
		return "bigint"
	case strings.Contains(t, "int"):
		return "integer"
	case strings.Contains(t, "bool"):
		return "boolean"
	case strings.Contains(t, "decimal") || strings.Contains(t, "numeric"):
		return "decimal"
	case strings.Contains(t, "float") || strings.Contains(t, "double") || strings.Contains(t, "real"):
		return "float"
	case strings.Contains(t, "json"):
		return "json"
	case strings.Contains(t, "uuid"):
		return "uuid"
	case strings.Contains(t, "timestamp"):
		return "timestamp"
	case strings.Contains(t, "datetime"):
		return "datetime"
	case t == "date":
		return "date"
	case t == "time":
		return "time"
	case strings.Contains(t, "text") || strings.Contains(t, "clob"):
		return "text"
	case strings.Contains(t, "blob") || strings.Contains(t, "bytea") || strings.Contains(t, "binary"):
		return "binary"
	default:
		return "string"
	}
}
