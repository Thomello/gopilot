package media

import (
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/gabriel-vasile/mimetype"
)

var (
	ErrPathTraversal = errors.New("media: path escapes storage root")
	ErrDisallowedMIME = errors.New("media: file MIME type is not allowed")
)

// Item represents a file or folder inside the Media Manager.
type Item struct {
	Name         string `json:"name"`
	Type         string `json:"type"` // "folder" or MIME type
	Path         string `json:"path"` // public URL path e.g. /storage/posts/hero.jpg
	RelativePath string `json:"relative_path"`
	Size         int64  `json:"size"`
	LastModified int64  `json:"last_modified"`
}

// Manager handles safe filesystem operations inside RootDir (e.g. storage/app/public).
type Manager struct {
	RootDir          string
	PublicURLPrefix  string // default "/storage"
	HiddenFiles      bool
	AllowedMimeTypes []string
}

func NewManager(rootDir string, allowedMimes []string, hiddenFiles bool) *Manager {
	return &Manager{
		RootDir:          rootDir,
		PublicURLPrefix:  "/storage",
		HiddenFiles:      hiddenFiles,
		AllowedMimeTypes: allowedMimes,
	}
}

// ResolveSafe normalizes relPath and guarantees the resulting absolute path stays inside RootDir.
func (m *Manager) ResolveSafe(relPath string) (string, string, error) {
	cleaned := path.Clean("/" + strings.ReplaceAll(relPath, "\\", "/"))
	cleaned = strings.TrimPrefix(cleaned, "/")
	if strings.Contains(cleaned, "\x00") {
		return "", "", ErrPathTraversal
	}

	rootAbs, err := filepath.Abs(m.RootDir)
	if err != nil {
		return "", "", err
	}
	targetAbs, err := filepath.Abs(filepath.Join(rootAbs, filepath.FromSlash(cleaned)))
	if err != nil {
		return "", "", err
	}

	relCheck, err := filepath.Rel(rootAbs, targetAbs)
	if err != nil || relCheck == ".." || strings.HasPrefix(relCheck, ".."+string(filepath.Separator)) {
		return "", "", ErrPathTraversal
	}
	return targetAbs, cleaned, nil
}

// List returns folders first, then files inside folder.
func (m *Manager) List(folder string) ([]Item, error) {
	if err := os.MkdirAll(m.RootDir, 0o755); err != nil {
		return nil, err
	}
	dirAbs, dirRel, err := m.ResolveSafe(folder)
	if err != nil {
		return nil, err
	}
	entries, err := os.ReadDir(dirAbs)
	if err != nil {
		return nil, err
	}

	var folders, files []Item
	for _, entry := range entries {
		name := entry.Name()
		if !m.HiddenFiles && strings.HasPrefix(name, ".") {
			continue
		}
		info, err := entry.Info()
		if err != nil {
			continue
		}
		rel := name
		if dirRel != "" {
			rel = dirRel + "/" + name
		}
		publicPath := strings.TrimRight(m.PublicURLPrefix, "/") + "/" + rel

		if entry.IsDir() {
			folders = append(folders, Item{
				Name:         name,
				Type:         "folder",
				Path:         publicPath,
				RelativePath: rel,
				LastModified: info.ModTime().Unix(),
			})
			continue
		}

		mimeStr := "application/octet-stream"
		if detected, err := mimetype.DetectFile(filepath.Join(dirAbs, name)); err == nil {
			mimeStr = detected.String()
		}
		files = append(files, Item{
			Name:         name,
			Type:         mimeStr,
			Path:         publicPath,
			RelativePath: rel,
			Size:         info.Size(),
			LastModified: info.ModTime().Unix(),
		})
	}

	sort.Slice(folders, func(i, j int) bool { return strings.ToLower(folders[i].Name) < strings.ToLower(folders[j].Name) })
	sort.Slice(files, func(i, j int) bool { return strings.ToLower(files[i].Name) < strings.ToLower(files[j].Name) })
	return append(folders, files...), nil
}

// NewFolder creates a subdirectory inside folder.
func (m *Manager) NewFolder(folder, name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" || strings.ContainsAny(name, `/\`) {
		return "", fmt.Errorf("invalid folder name %q", name)
	}
	rel := path.Join(folder, name)
	abs, cleanRel, err := m.ResolveSafe(rel)
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(abs, 0o755); err != nil {
		return "", err
	}
	return cleanRel, nil
}

// Upload validates MIME bytes and writes reader into folder/filename (auto-deduplicating if name exists).
func (m *Manager) Upload(folder, filename string, r io.Reader) (*Item, error) {
	if err := os.MkdirAll(m.RootDir, 0o755); err != nil {
		return nil, err
	}
	base := filepath.Base(strings.ReplaceAll(filename, "\\", "/"))
	if base == "" || base == "." || base == ".." {
		return nil, fmt.Errorf("invalid filename %q", filename)
	}

	data, err := io.ReadAll(r)
	if err != nil {
		return nil, err
	}
	detected := mimetype.Detect(data)
	if !m.isMimeAllowed(detected.String()) {
		return nil, fmt.Errorf("%w: %s", ErrDisallowedMIME, detected.String())
	}

	dirAbs, dirRel, err := m.ResolveSafe(folder)
	if err != nil {
		return nil, err
	}
	if err := os.MkdirAll(dirAbs, 0o755); err != nil {
		return nil, err
	}

	ext := filepath.Ext(base)
	stem := strings.TrimSuffix(base, ext)
	candidate := base
	for i := 1; i < 1000; i++ {
		if _, err := os.Stat(filepath.Join(dirAbs, candidate)); os.IsNotExist(err) {
			break
		}
		candidate = fmt.Sprintf("%s-%d%s", stem, i, ext)
	}

	fullPath := filepath.Join(dirAbs, candidate)
	if err := os.WriteFile(fullPath, data, 0o644); err != nil {
		return nil, err
	}

	rel := candidate
	if dirRel != "" {
		rel = dirRel + "/" + candidate
	}
	return &Item{
		Name:         candidate,
		Type:         detected.String(),
		Path:         strings.TrimRight(m.PublicURLPrefix, "/") + "/" + rel,
		RelativePath: rel,
		Size:         int64(len(data)),
		LastModified: time.Now().Unix(),
	}, nil
}

// Rename renames a file or folder within its parent directory.
func (m *Manager) Rename(relPath, newName string) (string, error) {
	newName = strings.TrimSpace(newName)
	if newName == "" || strings.ContainsAny(newName, `/\`) {
		return "", fmt.Errorf("invalid name %q", newName)
	}
	oldAbs, oldRel, err := m.ResolveSafe(relPath)
	if err != nil {
		return "", err
	}
	newRel := path.Join(path.Dir(oldRel), newName)
	if path.Dir(oldRel) == "." {
		newRel = newName
	}
	newAbs, cleanNewRel, err := m.ResolveSafe(newRel)
	if err != nil {
		return "", err
	}
	if err := os.Rename(oldAbs, newAbs); err != nil {
		return "", err
	}
	return cleanNewRel, nil
}

// Move relocates relPath into destFolder.
func (m *Manager) Move(relPath, destFolder string) (string, error) {
	srcAbs, srcRel, err := m.ResolveSafe(relPath)
	if err != nil {
		return "", err
	}
	destRel := path.Join(destFolder, path.Base(srcRel))
	destAbs, cleanDestRel, err := m.ResolveSafe(destRel)
	if err != nil {
		return "", err
	}
	if err := os.MkdirAll(filepath.Dir(destAbs), 0o755); err != nil {
		return "", err
	}
	if err := os.Rename(srcAbs, destAbs); err != nil {
		return "", err
	}
	return cleanDestRel, nil
}

// Delete removes a file or folder recursively.
func (m *Manager) Delete(relPath string) error {
	abs, cleanRel, err := m.ResolveSafe(relPath)
	if err != nil {
		return err
	}
	if cleanRel == "" {
		return ErrPathTraversal
	}
	return os.RemoveAll(abs)
}

func (m *Manager) isMimeAllowed(mimeStr string) bool {
	if len(m.AllowedMimeTypes) == 0 {
		return true
	}
	baseMime := strings.TrimSpace(strings.Split(mimeStr, ";")[0])
	for _, allowed := range m.AllowedMimeTypes {
		allowed = strings.TrimSpace(allowed)
		if allowed == "*" || strings.EqualFold(allowed, mimeStr) || strings.EqualFold(allowed, baseMime) {
			return true
		}
		if strings.HasSuffix(allowed, "/*") {
			prefix := strings.TrimSuffix(allowed, "*")
			if strings.HasPrefix(strings.ToLower(baseMime), strings.ToLower(prefix)) {
				return true
			}
		}
	}
	return false
}
