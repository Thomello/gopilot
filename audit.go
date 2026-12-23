package gopilot

import (
	"context"
	"encoding/json"
	"strings"

	"go.laravel.com/model"

	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
)

// RecordAudit writes an entry to admin_audit_logs for Compass / security observability.
func (e *Engine) RecordAudit(ctx context.Context, action, resource, recordID, ip string, meta map[string]any) error {
	var actorIDPtr *int64
	if uid, ok := rbac.CurrentUserID(ctx); ok {
		actorIDPtr = &uid
	}
	var recPtr *string
	if strings.TrimSpace(recordID) != "" {
		v := strings.TrimSpace(recordID)
		recPtr = &v
	}
	var ipPtr *string
	if strings.TrimSpace(ip) != "" {
		v := strings.TrimSpace(ip)
		ipPtr = &v
	}
	var metaPtr *string
	if len(meta) > 0 {
		if b, err := json.Marshal(meta); err == nil {
			s := string(b)
			metaPtr = &s
		}
	}

	entry := models.AuditLog{
		ActorID:   actorIDPtr,
		Action:    action,
		Resource:  resource,
		RecordID:  recPtr,
		IPAddress: ipPtr,
		Metadata:  metaPtr,
	}
	return model.Create(ctx, &entry)
}
