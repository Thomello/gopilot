package gopilot_test

import (
	"context"
	"testing"

	"go.laravel.com/model"

	"github.com/Thomello/gopilot"
	"github.com/Thomello/gopilot/i18n"
	"github.com/Thomello/gopilot/models"
)

type sampleDimmer struct {
	visible bool
}

func (d sampleDimmer) ShouldBeDisplayed(_ context.Context, _ int64) bool { return d.visible }
func (d sampleDimmer) Render(_ context.Context) gopilot.DimmerCard {
	return gopilot.DimmerCard{ID: "custom", Title: "Custom Metric", Count: 99}
}

func TestMultilingualAuditAndDimmerWidgets(t *testing.T) {
	ctx := openTestDB(t)
	eng := gopilot.New()

	// 1. Multilingual translations upsert, lookup, fallback, and delete
	if err := i18n.Set(ctx, "posts", "title", 10, "fr", "Bonjour GoPilot"); err != nil {
		t.Fatalf("i18n.Set fr failed: %v", err)
	}
	if err := i18n.Set(ctx, "posts", "title", 10, "fr", "Salut GoPilot"); err != nil {
		t.Fatalf("i18n.Set upsert failed: %v", err)
	}
	if got := i18n.Translate(ctx, "posts", "title", 10, "fr", "Hello"); got != "Salut GoPilot" {
		t.Fatalf("expected Salut GoPilot, got %q", got)
	}
	if got := i18n.Translate(ctx, "posts", "title", 10, "es", "Hello"); got != "Hello" {
		t.Fatalf("expected fallback Hello, got %q", got)
	}

	recTrans, err := i18n.GetForRecord(ctx, "posts", 10)
	if err != nil || recTrans["title"]["fr"] != "Salut GoPilot" {
		t.Fatalf("GetForRecord unexpected result: %+v (err=%v)", recTrans, err)
	}
	if err := i18n.DeleteForRecord(ctx, "posts", 10); err != nil {
		t.Fatalf("DeleteForRecord failed: %v", err)
	}
	if got := i18n.Translate(ctx, "posts", "title", 10, "fr", "Fallback"); got != "Fallback" {
		t.Fatalf("expected Fallback after delete, got %q", got)
	}

	// 2. Audit log recording
	if err := eng.RecordAudit(ctx, "bread.create", "posts", "10", "127.0.0.1", map[string]any{"title": "Test"}); err != nil {
		t.Fatalf("RecordAudit failed: %v", err)
	}
	auditCount, err := model.Query[models.AuditLog]().Count(ctx)
	if err != nil || auditCount != 1 {
		t.Fatalf("expected 1 audit log, got %d (err=%v)", auditCount, err)
	}

	// 3. Pluggable Dimmer widgets
	eng.AddDimmer(sampleDimmer{visible: true})
	eng.AddDimmer(sampleDimmer{visible: false})
	cards := eng.ResolveDimmers(ctx, 1)
	if len(cards) != 1 || cards[0].Title != "Custom Metric" || cards[0].Count != 99 {
		t.Fatalf("unexpected resolved dimmers: %+v", cards)
	}
}
