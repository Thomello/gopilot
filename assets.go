package gopilot

import (
	"embed"
	"io/fs"
	"os"
	"path/filepath"
)

//go:embed all:resources
var embeddedResources embed.FS

// PublishAssets copies GoPilot's embedded React/Inertia pages, layouts, components,
// and Tailwind v4 CSS into the host app's project directory (default ".").
// Existing files are preserved unless force is true.
func PublishAssets(projectRoot string, force bool) (written int, skipped int, err error) {
	if projectRoot == "" {
		projectRoot = "."
	}

	err = fs.WalkDir(embeddedResources, "resources", func(path string, d fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			return walkErr
		}
		dest := filepath.Join(projectRoot, filepath.FromSlash(path))
		if d.IsDir() {
			return os.MkdirAll(dest, 0o755)
		}
		if !force {
			if _, statErr := os.Stat(dest); statErr == nil {
				skipped++
				return nil
			}
		}
		data, readErr := embeddedResources.ReadFile(path)
		if readErr != nil {
			return readErr
		}
		if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
			return err
		}
		if writeErr := os.WriteFile(dest, data, 0o644); writeErr != nil {
			return writeErr
		}
		written++
		return nil
	})
	return written, skipped, err
}
