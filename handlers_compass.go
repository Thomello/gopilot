package gopilot

import (
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/schema"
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

func (e *Engine) handleCompassCommand(r *web.Request) *web.Response {
	cfg := config.From(r)
	if !e.Config.CompassInProduction && strings.EqualFold(string(cfg.App.Env), "production") {
		return web.Abort(http.StatusForbidden)
	}

	var body struct {
		Command string `json:"command"`
	}
	if err := decodeJSON(r, &body); err != nil {
		resp := web.JSON(map[string]any{"output": "Invalid command request."})
		resp.Status = http.StatusBadRequest
		return resp
	}

	var out strings.Builder
	switch strings.TrimSpace(body.Command) {
	case "seed:core":
		if err := SeedCore(r, e); err != nil {
			out.WriteString("Error running core seeders: " + err.Error() + "\n")
		} else {
			out.WriteString("✓ Core roles, permissions, menus, and default settings verified/seeded.\n")
		}
	case "storage:check":
		pubRoot := filepath.Join("storage", "app", "public")
		_ = os.MkdirAll(pubRoot, 0o755)
		var count int
		var totalBytes int64
		_ = filepath.Walk(pubRoot, func(_ string, info os.FileInfo, err error) error {
			if err == nil && !info.IsDir() {
				count++
				totalBytes += info.Size()
			}
			return nil
		})
		out.WriteString(fmt.Sprintf("Storage Root : %s\n", pubRoot))
		out.WriteString(fmt.Sprintf("Total Files  : %d\n", count))
		out.WriteString(fmt.Sprintf("Disk Usage   : %.2f MB\n", float64(totalBytes)/(1024*1024)))
	case "db:tables":
		tables, err := schema.ListTables(r)
		if err != nil {
			out.WriteString("Error listing tables: " + err.Error() + "\n")
		} else {
			out.WriteString(fmt.Sprintf("Found %d tables:\n", len(tables)))
			for _, t := range tables {
				out.WriteString(fmt.Sprintf("  - %s\n", t))
			}
		}
	case "bread:list":
		dts, err := model.Query[models.DataType]().OrderBy("name").Get(r)
		if err != nil {
			out.WriteString("Error loading BREAD resources: " + err.Error() + "\n")
		} else if len(dts) == 0 {
			out.WriteString("No BREAD resources registered yet.\n")
		} else {
			out.WriteString(fmt.Sprintf("Registered BREAD resources (%d):\n", len(dts)))
			for _, dt := range dts {
				out.WriteString(fmt.Sprintf("  - %-20s -> %s/r/%s (%s)\n", dt.Name, e.Config.Prefix, dt.Slug, dt.DisplayNamePlural))
			}
		}
	case "audit:clear":
		if _, err := db.Table("admin_audit_logs").Delete(r); err != nil {
			out.WriteString("Error clearing audit logs: " + err.Error() + "\n")
		} else {
			out.WriteString("✓ Cleared admin_audit_logs table.\n")
		}
	default:
		out.WriteString("Unknown command: " + body.Command + "\n")
	}

	_ = e.RecordAudit(r, "compass.command", "compass", body.Command, r.IP(), nil)
	return web.JSON(map[string]any{"output": out.String()})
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
