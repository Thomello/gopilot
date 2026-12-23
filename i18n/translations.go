package i18n

import (
	"context"
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"github.com/Thomello/gopilot/models"
)

// Set upserts a translation for (table, column, foreignKey, locale).
func Set(ctx context.Context, table, column string, foreignKey int64, locale, value string) error {
	locale = strings.ToLower(strings.TrimSpace(locale))
	existing, err := model.Query[models.Translation]().
		Where("table_name", "=", table).
		Where("column_name", "=", column).
		Where("foreign_key", "=", foreignKey).
		Where("locale", "=", locale).
		First(ctx)
	if err == nil {
		existing.Value = value
		return model.Save(ctx, &existing)
	}

	tr := models.Translation{
		Table:      table,
		ColumnName: column,
		ForeignKey: foreignKey,
		Locale:     locale,
		Value:      value,
	}
	return model.Create(ctx, &tr)
}

// GetForRecord returns map[column][locale]value for a single record.
func GetForRecord(ctx context.Context, table string, foreignKey int64) (map[string]map[string]string, error) {
	rows, err := model.Query[models.Translation]().
		Where("table_name", "=", table).
		Where("foreign_key", "=", foreignKey).
		Get(ctx)
	if err != nil {
		return nil, err
	}
	out := map[string]map[string]string{}
	for _, r := range rows {
		if out[r.ColumnName] == nil {
			out[r.ColumnName] = map[string]string{}
		}
		out[r.ColumnName][r.Locale] = r.Value
	}
	return out, nil
}

// Translate returns the translated value for locale, or fallback when not present.
func Translate(ctx context.Context, table, column string, foreignKey int64, locale, fallback string) string {
	locale = strings.ToLower(strings.TrimSpace(locale))
	tr, err := model.Query[models.Translation]().
		Where("table_name", "=", table).
		Where("column_name", "=", column).
		Where("foreign_key", "=", foreignKey).
		Where("locale", "=", locale).
		First(ctx)
	if err != nil || strings.TrimSpace(tr.Value) == "" {
		return fallback
	}
	return tr.Value
}

// DeleteForRecord cleans up all translations when a BREAD record is force-deleted.
func DeleteForRecord(ctx context.Context, table string, foreignKey int64) error {
	_, err := db.Table("translations").
		Where("table_name", "=", table).
		Where("foreign_key", "=", foreignKey).
		Delete(ctx)
	return err
}
