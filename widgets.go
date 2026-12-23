package gopilot

import (
	"context"
	"os"
	"path/filepath"
)

// Dimmer mirrors Voyager's BaseDimmer widget interface for pluggable dashboard cards.
type Dimmer interface {
	ShouldBeDisplayed(ctx context.Context, userID int64) bool
	Render(ctx context.Context) DimmerCard
}

// AddDimmer registers a custom dashboard dimmer widget on the Engine.
func (e *Engine) AddDimmer(d Dimmer) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.dimmers = append(e.dimmers, d)
}

// ResolveDimmers evaluates registered dimmers filtered by ShouldBeDisplayed.
func (e *Engine) ResolveDimmers(ctx context.Context, userID int64) []DimmerCard {
	e.mu.RLock()
	list := make([]Dimmer, len(e.dimmers))
	copy(list, e.dimmers)
	e.mu.RUnlock()

	var cards []DimmerCard
	for _, d := range list {
		if d.ShouldBeDisplayed(ctx, userID) {
			cards = append(cards, d.Render(ctx))
		}
	}
	return cards
}

// StorageHealthAlertProvider checks that storage/app/public exists (Voyager's symlink alert equivalent).
func StorageHealthAlertProvider(_ context.Context) []*Alert {
	pubDir := filepath.Join("storage", "app", "public")
	if _, err := os.Stat(pubDir); os.IsNotExist(err) {
		return []*Alert{
			NewAlert("missing-storage-dir", "warning").
				WithTitle("Public Storage Directory Missing").
				WithText("Create storage/app/public so Media Manager and BREAD image uploads can be saved."),
		}
	}
	return nil
}
