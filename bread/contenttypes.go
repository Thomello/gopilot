package bread

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/hash"

	"github.com/Thomello/gopilot/models"
)

// ProcessContentType converts raw submitted input for a DataRow into its DB-ready value.
// Returns (value, shouldWrite, error). Mirrors Voyager's Http/Controllers/ContentTypes/*.
func ProcessContentType(ctx context.Context, row models.DataRow, raw any, isEdit bool) (any, bool, error) {
	details := row.ParsedDetails()

	switch row.Type {
	case "password":
		s := strings.TrimSpace(asString(raw))
		if s == "" && isEdit {
			// Preserve existing password hash when left blank on Edit.
			return nil, false, nil
		}
		if s == "" {
			return nil, true, nil
		}
		hashed, err := hash.Make(ctx, s)
		if err != nil {
			return nil, false, err
		}
		return hashed, true, nil

	case "checkbox":
		return toBoolInt(raw), true, nil

	case "number":
		s := strings.TrimSpace(asString(raw))
		if s == "" {
			return nil, true, nil
		}
		if strings.Contains(s, ".") {
			f, err := strconv.ParseFloat(s, 64)
			if err != nil {
				return nil, false, fmt.Errorf("%s must be a valid number", row.DisplayName)
			}
			return f, true, nil
		}
		n, err := strconv.ParseInt(s, 10, 64)
		if err != nil {
			return nil, false, fmt.Errorf("%s must be a valid integer", row.DisplayName)
		}
		return n, true, nil

	case "multiple_checkbox", "select_multiple", "multiple_images":
		switch v := raw.(type) {
		case nil:
			return "[]", true, nil
		case string:
			if strings.TrimSpace(v) == "" {
				return "[]", true, nil
			}
			return v, true, nil
		default:
			b, err := json.Marshal(v)
			if err != nil {
				return nil, false, err
			}
			return string(b), true, nil
		}

	case "timestamp":
		s := strings.TrimSpace(asString(raw))
		if s == "" {
			return nil, true, nil
		}
		for _, layout := range []string{time.RFC3339, "2006-01-02T15:04", "2006-01-02 15:04:05", "2006-01-02"} {
			if t, err := time.Parse(layout, s); err == nil {
				return t.UTC().Format("2006-01-02 15:04:05"), true, nil
			}
		}
		return s, true, nil

	case "coordinates":
		if raw == nil {
			return nil, true, nil
		}
		if s, ok := raw.(string); ok {
			return s, true, nil
		}
		b, err := json.Marshal(raw)
		if err != nil {
			return nil, false, err
		}
		return string(b), true, nil

	case "relationship":
		// Relationship rows (belongsTo/hasMany/belongsToMany) are handled separately
		// by SyncRelationships; skip writing a synthetic column directly.
		relType, _ := details["type"].(string)
		if relType == "belongsTo" {
			col, _ := details["column"].(string)
			if col != "" && col == row.Field {
				s := strings.TrimSpace(asString(raw))
				if s == "" {
					return nil, true, nil
				}
				return s, true, nil
			}
		}
		return nil, false, nil

	default:
		s := asString(raw)
		if nullVal, ok := details["null"].(string); ok && s == nullVal {
			return nil, true, nil
		}
		if raw == nil {
			return nil, true, nil
		}
		return s, true, nil
	}
}

func asString(v any) string {
	if v == nil {
		return ""
	}
	switch x := v.(type) {
	case string:
		return x
	case fmt.Stringer:
		return x.String()
	case float64:
		if x == float64(int64(x)) {
			return strconv.FormatInt(int64(x), 10)
		}
		return strconv.FormatFloat(x, 'f', -1, 64)
	case int:
		return strconv.Itoa(x)
	case int64:
		return strconv.FormatInt(x, 10)
	case bool:
		if x {
			return "1"
		}
		return "0"
	default:
		b, _ := json.Marshal(x)
		return string(b)
	}
}

func toBoolInt(v any) int {
	switch x := v.(type) {
	case bool:
		if x {
			return 1
		}
		return 0
	case int:
		if x != 0 {
			return 1
		}
		return 0
	case int64:
		if x != 0 {
			return 1
		}
		return 0
	case float64:
		if x != 0 {
			return 1
		}
		return 0
	case string:
		s := strings.ToLower(strings.TrimSpace(x))
		if s == "1" || s == "true" || s == "on" || s == "yes" {
			return 1
		}
		return 0
	default:
		return 0
	}
}
