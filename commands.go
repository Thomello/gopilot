package gopilot

import (
	"context"
	"flag"
	"fmt"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/console"
	"go.laravel.com/db"
	"go.laravel.com/hash"

	"github.com/Thomello/gopilot/rbac"
)

// Commands returns GoPilot's Artisan-style CLI commands (voyager:install, voyager:admin).
func Commands(eng *Engine) []laravel.Command {
	return []laravel.Command{
		&InstallCommand{eng: eng},
		&AdminCommand{eng: eng},
	}
}

// InstallCommand mirrors `php artisan voyager:install`.
type InstallCommand struct {
	eng *Engine
}

func (*InstallCommand) Name() string        { return "gopilot:install" }
func (*InstallCommand) Description() string { return "Install GoPilot roles, permissions, admin menu, and default settings" }

func (cmd *InstallCommand) Run(ctx context.Context, c *console.Console) error {
	c.Line("Seeding GoPilot core tables (roles, permissions, menus, settings)...")
	if err := SeedCore(ctx, cmd.eng); err != nil {
		return err
	}
	c.Successf("GoPilot v%s installed successfully. Visit %s/login to sign in.", Version, cmd.eng.Config.Prefix)
	return nil
}

// AdminCommand mirrors `php artisan voyager:admin <email> [--create]`.
type AdminCommand struct {
	eng      *Engine
	email    string
	name     string
	password string
	create   bool
}

func (*AdminCommand) Name() string        { return "gopilot:admin" }
func (*AdminCommand) Description() string { return "Promote an existing user to GoPilot admin or create a new admin user" }

func (cmd *AdminCommand) Flags(f *flag.FlagSet) {
	f.StringVar(&cmd.email, "email", "", "Email address of the admin user")
	f.StringVar(&cmd.name, "name", "Administrator", "Display name when creating a new user")
	f.StringVar(&cmd.password, "password", "password", "Password when creating a new user")
	f.BoolVar(&cmd.create, "create", false, "Create the user if they do not already exist")
}

func (cmd *AdminCommand) Run(ctx context.Context, c *console.Console) error {
	email := strings.ToLower(strings.TrimSpace(cmd.email))
	if email == "" && len(c.Args) > 0 {
		email = strings.ToLower(strings.TrimSpace(c.Args[0]))
	}
	if email == "" {
		email = cmd.eng.Config.User.DefaultAdminEmail
	}

	// Ensure roles & permissions exist first.
	if err := SeedCore(ctx, cmd.eng); err != nil {
		return err
	}

	type idRow struct {
		ID int64 `db:"id"`
	}
	row, err := db.SelectOne[idRow](ctx, "SELECT id FROM users WHERE LOWER(email) = ?", email)
	if err != nil {
		if !cmd.create {
			return fmt.Errorf("user %q not found (pass --create to create a new admin account)", email)
		}
		hashed, hashErr := hash.Make(ctx, cmd.password)
		if hashErr != nil {
			return hashErr
		}
		res, insErr := db.Exec(ctx,
			"INSERT INTO users (name, email, password, created_at, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
			cmd.name, email, hashed,
		)
		if insErr != nil {
			return insErr
		}
		id, _ := res.LastInsertId()
		row.ID = id
		c.Line(fmt.Sprintf("Created user %s (%s)", cmd.name, email))
	}

	if err := rbac.AssignRole(ctx, row.ID, "admin"); err != nil {
		return err
	}

	c.Successf("User %s (ID %d) now has full GoPilot Administrator access.", email, row.ID)
	return nil
}
