package gopilot

// Config mirrors Laravel Voyager's config/voyager.php with strongly typed Go defaults
// tailored for Laravel Go (go.laravel.com).
type Config struct {
	// Prefix is the URL prefix where GoPilot mounts all admin routes. Default: "/admin".
	Prefix string

	// PrimaryColor is the default accent color (Laravel Go red: #E84E31).
	PrimaryColor string

	// SidebarColor is the default sidebar background color (Obsidian night: #0B0D11).
	SidebarColor string

	// ShowDevTips displays "How to use" code snippets in Menus and Settings.
	ShowDevTips bool

	// CompassInProduction allows accessing /admin/compass when APP_ENV != local.
	CompassInProduction bool

	// StorageDisk is the filesystem disk name used for uploads & Media Manager.
	StorageDisk string

	// HiddenFiles controls whether dotfiles are visible in the Media Manager.
	HiddenFiles bool

	// HiddenTables lists system tables excluded from the Database Manager & BREAD Builder.
	HiddenTables []string

	// User configures admin user defaults & registration hooks.
	User UserConfig

	// Bread configures automatic procedures when creating/deleting BREAD resources.
	Bread BreadAutomationConfig

	// Media configures allowed uploads, root path, and optional image processing.
	Media MediaConfig

	// Multilingual configures multi-locale BREAD translations.
	Multilingual MultilingualConfig

	// Dashboard configures default dimmer widgets and navbar dropdown items.
	Dashboard DashboardConfig
}

type UserConfig struct {
	AddDefaultRoleOnRegister bool
	DefaultRole              string
	DefaultAvatar            string
	Redirect                 string
	DefaultAdminEmail        string
	DefaultAdminPassword     string
}

type BreadAutomationConfig struct {
	// AddMenuItem automatically inserts a link in DefaultMenu when a BREAD is created.
	AddMenuItem bool
	DefaultMenu string

	// AddPermission automatically creates browse/read/edit/add/delete permissions for a BREAD table.
	AddPermission bool
	DefaultRole   string
}

type MediaConfig struct {
	AllowedMimeTypes  []string // Empty or ["*"] allows any MIME type.
	Path              string
	ShowFolders       bool
	AllowUpload       bool
	AllowMove         bool
	AllowDelete       bool
	AllowCreateFolder bool
	AllowRename       bool
	Thumbnails        []ThumbnailSpec
	Watermark         *WatermarkSpec
}

type ThumbnailSpec struct {
	Type   string // "fit", "crop", "scale"
	Name   string
	Width  int
	Height int
}

type WatermarkSpec struct {
	Source   string
	Position string // "top-left", "top-right", "bottom-left", "bottom-right", "center"
	X        int
	Y        int
	Size     int // percentage of target image width
}

type MultilingualConfig struct {
	Enabled bool
	Default string
	Locales []string
}

type DashboardConfig struct {
	NavbarItems []NavbarItem
}

type NavbarItem struct {
	Label       string `json:"label"`
	URL         string `json:"url"`
	Icon        string `json:"icon"`
	TargetBlank bool   `json:"target_blank"`
}

// DefaultConfig returns Voyager-compatible defaults styled with the Laravel Go Starter Kit aesthetic.
func DefaultConfig() Config {
	return Config{
		Prefix:              "/admin",
		PrimaryColor:        "#E84E31",
		SidebarColor:        "#0B0D11",
		ShowDevTips:         true,
		CompassInProduction: false,
		StorageDisk:         "public",
		HiddenFiles:         false,
		HiddenTables: []string{
			"migrations",
			"data_rows",
			"data_types",
			"menu_items",
			"password_resets",
			"password_reset_tokens",
			"permission_role",
			"personal_access_tokens",
			"sessions",
			"settings",
			"user_roles",
			"admin_audit_logs",
		},
		User: UserConfig{
			AddDefaultRoleOnRegister: true,
			DefaultRole:              "user",
			DefaultAvatar:            "users/default.png",
			Redirect:                 "/admin",
			DefaultAdminEmail:        "admin@admin.com",
			DefaultAdminPassword:     "password",
		},
		Bread: BreadAutomationConfig{
			AddMenuItem:   true,
			DefaultMenu:   "admin",
			AddPermission: true,
			DefaultRole:   "admin",
		},
		Media: MediaConfig{
			AllowedMimeTypes: []string{
				"image/jpeg",
				"image/png",
				"image/gif",
				"image/webp",
				"image/svg+xml",
				"video/mp4",
				"application/pdf",
			},
			Path:              "/",
			ShowFolders:       true,
			AllowUpload:       true,
			AllowMove:         true,
			AllowDelete:       true,
			AllowCreateFolder: true,
			AllowRename:       true,
		},
		Multilingual: MultilingualConfig{
			Enabled: false,
			Default: "en",
			Locales: []string{"en"},
		},
		Dashboard: DashboardConfig{
			NavbarItems: []NavbarItem{
				{Label: "Profile", URL: "/admin/profile", Icon: "user"},
				{Label: "View Site", URL: "/", Icon: "home", TargetBlank: true},
			},
		},
	}
}
