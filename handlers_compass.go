package gopilot

import (
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/models"
)

type logFileInfo struct {
	Name         string `json:"name"`
	Size         int64  `json:"size"`
	LastModified int64  `json:"last_modified"`
}

var builtInIcons = []string{
	"dashboard", "users", "shield", "layers", "database", "image", "menu",
	"compass", "settings", "file-text", "tag", "credit-card", "link", "home",
}

func (e *Engine) handleCompassIndex(r *web.Request) *web.Response {
	cfg := config.From(r)
	if !e.Config.CompassInProduction && strings.EqualFold(string(cfg.App.Env), "production") {
		return web.Abort(http.StatusForbidden)
	}

	logFiles := listLogFiles("storage/logs")
	activeLog := r.URL.Query().Get("log")
	if activeLog == "" && len(logFiles) > 0 {
		activeLog = logFiles[0].Name
	}

	logContent := ""
	if activeLog != "" {
		logContent = readSafeLogFile("storage/logs", activeLog)
	}

	auditLogs, _ := model.Query[models.AuditLog]().OrderByDesc("id").Limit(50).Get(r)

	var mem runtime.MemStats
	runtime.ReadMemStats(&mem)

	props := e.BaseProps(r)
	props["diagnostics"] = map[string]any{
		"goVersion":      runtime.Version(),
		"laravelVersion": laravel.Version,
		"gopilotVersion": Version,
		"os":             runtime.GOOS + "/" + runtime.GOARCH,
		"goroutines":     runtime.NumGoroutine(),
		"allocMB":        float64(mem.Alloc) / (1024 * 1024),
		"appEnv":         cfg.App.Env,
	}
	props["logFiles"] = logFiles
	props["activeLog"] = activeLog
	props["logContent"] = logContent
	props["auditLogs"] = auditLogs
	props["icons"] = builtInIcons

	return inertia.Render("Admin/Compass/Index", props)
}

func (e *Engine) handleCompassDeleteLog(r *web.Request) *web.Response {
	cfg := config.From(r)
	if !e.Config.CompassInProduction && strings.EqualFold(string(cfg.App.Env), "production") {
		return web.Abort(http.StatusForbidden)
	}

	name := filepath.Base(r.PathValue("file"))
	if name == "" || !strings.HasSuffix(name, ".log") {
		return web.Abort(http.StatusBadRequest)
	}
	target := filepath.Join("storage", "logs", name)
	_ = os.Remove(target)

	inertia.Flash(r, "toast", "Log file deleted.")
	return web.Redirect(e.Config.Prefix + "/compass")
}

func listLogFiles(dir string) []logFileInfo {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return []logFileInfo{}
	}
	var out []logFileInfo
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".log") {
			continue
		}
		info, err := entry.Info()
		if err != nil {
			continue
		}
		out = append(out, logFileInfo{
			Name:         entry.Name(),
			Size:         info.Size(),
			LastModified: info.ModTime().Unix(),
		})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].LastModified > out[j].LastModified })
	return out
}

func readSafeLogFile(dir, name string) string {
	base := filepath.Base(name)
	if !strings.HasSuffix(base, ".log") {
		return ""
	}
	data, err := os.ReadFile(filepath.Join(dir, base))
	if err != nil {
		return ""
	}
	const maxBytes = 64 * 1024
	if len(data) > maxBytes {
		return string(data[len(data)-maxBytes:])
	}
	return string(data)
}
