package gopilot

import (
	"encoding/json"
	"io"

	"go.laravel.com/web"
)

func decodeJSON(r *web.Request, dst any) error {
	if r.Body == nil {
		return nil
	}
	err := json.NewDecoder(r.Body).Decode(dst)
	if err == io.EOF {
		return nil
	}
	return err
}
