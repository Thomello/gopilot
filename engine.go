package gopilot

import (
	"context"
	"strings"
	"sync"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/routing"

	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/models"
)

const Version = "0.1.12"

// Engine is the central GoPilot runtime (equivalent to TCG\Voyager\Voyager + VoyagerServiceProvider).
// It implements laravel.Package so host apps install GoPilot in bootstrap/app.go via:
//
//	Packages: []laravel.Package{
//	    gopilot.New(func(c *gopilot.Config) {
//	        c.Prefix = "/admin"
//	    }),
//	}
type Engine struct {
	Config Config
	Events *events.Bus

	mu           sync.RWMutex
	settingCache map[string]string
	policies     map[string]Policy
	routeHooks   []func(r *routing.Router)
	alertHooks   []func(ctx context.Context) []*Alert
	dimmers      []Dimmer
	booted       bool
}

// Policy mirrors Voyager's BasePolicy contract for custom per-DataType authorization.
type Policy interface {
	Can(ctx context.Context, userID int64, ability string, tableName string, record any) bool
}

// Option customizes Config when constructing GoPilot.
type Option func(*Config)

// New constructs a GoPilot Engine implementing laravel.Package.
func New(opts ...Option) *Engine {
	cfg := DefaultConfig()
	for _, opt := range opts {
		if opt != nil {
			opt(&cfg)
		}
	}
	cfg.Prefix = normalizePrefix(cfg.Prefix)

	eng := &Engine{
		Config:   cfg,
		Events:   events.NewBus(),
		policies: make(map[string]Policy),
	}

	eng.registerCoreListeners()
	return eng
}

// Register implements laravel.Package.
// Laravel Go may invoke Register more than once (e.g. during migration collection),
// so all registrations here are idempotent.
func (e *Engine) Register(app *laravel.Registrar) error {
	app.Migrations(Migrations()...)
	app.Seeders(Seeders(e)...)
	app.Commands(Commands(e)...)
	app.Web(func(route *routing.Router, cfg *config.Config) {
		e.registerRoutes(route, cfg)
	})
	return nil
}

// RegisterPolicy binds a named custom policy (referenced by data_types.policy_name).
func (e *Engine) RegisterPolicy(name string, p Policy) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.policies[name] = p
}

// Policy returns a registered custom policy by name, if any.
func (e *Engine) Policy(name string) (Policy, bool) {
	e.mu.RLock()
	defer e.mu.RUnlock()
	p, ok := e.policies[name]
	return p, ok
}

// OnRoutes allows host apps to append custom routes inside GoPilot's authenticated /admin group.
func (e *Engine) OnRoutes(fn func(r *routing.Router)) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.routeHooks = append(e.routeHooks, fn)
}

// AddAlertProvider registers a callback that contributes system alerts on admin page loads.
func (e *Engine) AddAlertProvider(fn func(ctx context.Context) []*Alert) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.alertHooks = append(e.alertHooks, fn)
}

// CollectAlerts runs all registered alert providers and returns active alerts.
func (e *Engine) CollectAlerts(ctx context.Context) []*Alert {
	e.mu.RLock()
	hooks := append([]func(context.Context) []*Alert(nil), e.alertHooks...)
	e.mu.RUnlock()

	var out []*Alert
	for _, h := range hooks {
		out = append(out, h(ctx)...)
	}
	return out
}

// ClearSettingsCache invalidates the in-memory settings cache.
func (e *Engine) ClearSettingsCache() {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.settingCache = nil
}

// IsHiddenTable returns true if table should be hidden from Database Manager / BREAD Builder.
func (e *Engine) IsHiddenTable(table string) bool {
	t := strings.ToLower(strings.TrimSpace(table))
	for _, hidden := range e.Config.HiddenTables {
		if strings.EqualFold(hidden, t) {
			return true
		}
	}
	return false
}

func (e *Engine) registerCoreListeners() {
	e.Events.Listen(events.SettingUpdated, func(_ context.Context, _ events.Payload) error {
		e.ClearSettingsCache()
		return nil
	})

	// Voyager AddBreadMenuItem listener
	e.Events.Listen(events.BreadAdded, func(ctx context.Context, payload events.Payload) error {
		if !e.Config.Bread.AddMenuItem {
			return nil
		}
		dt, ok := payload.Data.(*models.DataType)
		if !ok || dt == nil {
			return nil
		}
		menu, err := model.Query[models.Menu]().Where("name", "=", e.Config.Bread.DefaultMenu).First(ctx)
		if err != nil {
			return nil
		}
		url := e.Config.Prefix + "/r/" + dt.Slug
		if _, err := model.Query[models.MenuItem]().Where("menu_id", "=", menu.ID).Where("url", "=", url).First(ctx); err == nil {
			return nil
		}
		cnt, _ := model.Query[models.MenuItem]().Where("menu_id", "=", menu.ID).Count(ctx)
		item := models.MenuItem{
			MenuID:    menu.ID,
			Title:     dt.DisplayNamePlural,
			URL:       url,
			Target:    "_self",
			IconClass: dt.Icon,
			Order:     cnt + 1,
		}
		return model.Create(ctx, &item)
	})

	// Voyager DeleteBreadMenuItem listener
	e.Events.Listen(events.BreadDeleted, func(ctx context.Context, payload events.Payload) error {
		dt, ok := payload.Data.(*models.DataType)
		if !ok || dt == nil {
			return nil
		}
		url := e.Config.Prefix + "/r/" + dt.Slug
		_, err := db.Table("menu_items").Where("url", "=", url).Delete(ctx)
		return err
	})
}

func normalizePrefix(p string) string {
	p = strings.TrimSpace(p)
	if p == "" {
		return "/admin"
	}
	if !strings.HasPrefix(p, "/") {
		p = "/" + p
	}
	return strings.TrimRight(p, "/")
}
