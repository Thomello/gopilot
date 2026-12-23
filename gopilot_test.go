package gopilot_test

import (
	"context"
	"testing"

	laravel "go.laravel.com"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"

	"github.com/Thomello/gopilot"
	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/rbac"
)

func openTestDB(t *testing.T) context.Context {
	t.Helper()
	conn, err := db.Open(db.Config{
		URL: "sqlite::memory:",
	}, sqlite.Driver)
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	t.Cleanup(func() { _ = conn.Close() })

	ctx := conn.Context(context.Background())
	for _, m := range gopilot.Migrations() {
		if err := m.Run(ctx); err != nil {
			t.Fatalf("migration %s failed: %v", m.Name, err)
		}
	}
	return ctx
}

func TestEngineImplementsLaravelPackage(t *testing.T) {
	eng := gopilot.New(func(c *gopilot.Config) {
		c.Prefix = "backoffice/"
	})

	var _ laravel.Package = eng

	if eng.Config.Prefix != "/backoffice" {
		t.Fatalf("expected normalized prefix /backoffice, got %q", eng.Config.Prefix)
	}
	if !eng.IsHiddenTable("migrations") || eng.IsHiddenTable("posts") {
		t.Fatalf("unexpected IsHiddenTable behavior")
	}

	eng.AddAlertProvider(func(_ context.Context) []*gopilot.Alert {
		return []*gopilot.Alert{
			gopilot.NewAlert("storage", "warning").WithTitle("Missing symlink"),
		}
	})
	alerts := eng.CollectAlerts(context.Background())
	if len(alerts) != 1 || alerts[0].Title != "Missing symlink" {
		t.Fatalf("expected 1 alert, got %+v", alerts)
	}
}

func TestSeedCoreRBACMenusAndSettings(t *testing.T) {
	ctx := openTestDB(t)
	eng := gopilot.New()

	if err := gopilot.SeedCore(ctx, eng); err != nil {
		t.Fatalf("SeedCore failed: %v", err)
	}

	// Verify idempotency
	if err := gopilot.SeedCore(ctx, eng); err != nil {
		t.Fatalf("second SeedCore failed: %v", err)
	}

	// Verify default branding setting & cache invalidation event
	if got := eng.Setting(ctx, "admin.primary_color", ""); got != "#E84E31" {
		t.Fatalf("expected #E84E31 primary color, got %q", got)
	}
	if err := eng.Events.Dispatch(ctx, events.SettingUpdated, nil); err != nil {
		t.Fatalf("SettingUpdated dispatch failed: %v", err)
	}

	// Verify admin menu tree
	tree := eng.MenuTree(ctx, "admin")
	if len(tree) < 5 {
		t.Fatalf("expected seeded admin menu items, got %d", len(tree))
	}

	// Verify RBAC assignment & permission resolution
	if err := rbac.AssignRole(ctx, 1, "admin"); err != nil {
		t.Fatalf("AssignRole failed: %v", err)
	}
	if !rbac.HasRole(ctx, 1, "admin") {
		t.Fatalf("expected user 1 to have admin role")
	}
	for _, key := range []string{"browse_admin", "browse_bread", "browse_database", "browse_media", "browse_compass", "edit_roles"} {
		if !rbac.HasPermission(ctx, 1, key) {
			t.Fatalf("expected admin user to have permission %q", key)
		}
	}

	// Verify dynamic BREAD permission generation
	perms, err := rbac.GeneratePermissionsFor(ctx, "posts")
	if err != nil || len(perms) != 5 {
		t.Fatalf("expected 5 generated permissions for posts, got %d (err=%v)", len(perms), err)
	}
	if err := rbac.GrantPermissionsToRole(ctx, "admin", perms); err != nil {
		t.Fatalf("GrantPermissionsToRole failed: %v", err)
	}
	if !rbac.HasPermission(ctx, 1, "delete_posts") {
		t.Fatalf("expected admin to have delete_posts")
	}
}
