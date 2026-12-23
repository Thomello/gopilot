package gopilot

import (
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"github.com/Thomello/gopilot/events"
	"github.com/Thomello/gopilot/media"
)

func (e *Engine) mediaManager() *media.Manager {
	root := filepath.Join("storage", "app", "public")
	return media.NewManager(root, e.Config.Media.AllowedMimeTypes, e.Config.HiddenFiles)
}

func (e *Engine) handleMediaFolders(r *web.Request) *web.Response {
	root := filepath.Join("storage", "app", "public")
	_ = os.MkdirAll(root, 0o755)
	folders := []string{""}
	_ = filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil || !d.IsDir() || p == root {
			return nil
		}
		if !e.Config.HiddenFiles && strings.HasPrefix(d.Name(), ".") {
			return filepath.SkipDir
		}
		if rel, relErr := filepath.Rel(root, p); relErr == nil {
			folders = append(folders, filepath.ToSlash(rel))
		}
		return nil
	})
	return web.JSON(map[string]any{"folders": folders})
}

func (e *Engine) handleMediaIndex(r *web.Request) *web.Response {
	props := e.BaseProps(r)
	props["mediaConfig"] = e.Config.Media
	return inertia.Render("Admin/Media/Index", props)
}

func (e *Engine) handleMediaFiles(r *web.Request) *web.Response {
	var body struct {
		Folder string `json:"folder"`
	}
	_ = decodeJSON(r, &body)
	items, err := e.mediaManager().List(body.Folder)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"files": items})
}

func (e *Engine) handleMediaNewFolder(r *web.Request) *web.Response {
	var body struct {
		Folder string `json:"folder"`
		Name   string `json:"name"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	created, err := e.mediaManager().NewFolder(body.Folder, body.Name)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"success": true, "path": created})
}

func jsonError(status int, msg string) *web.Response {
	resp := web.JSON(map[string]any{"success": false, "error": msg})
	resp.Status = status
	return resp
}

type mediaUploadForm struct {
	UploadPath string      `json:"upload_path"`
	File       *web.Upload `json:"file"`
}

func (e *Engine) handleMediaUpload(r *web.Request) *web.Response {
	form, err := r.Bind[mediaUploadForm]()
	if err != nil {
		return jsonError(422, err.Error())
	}
	if form.File == nil {
		return jsonError(422, "no file uploaded")
	}

	f, err := form.File.Open()
	if err != nil {
		return jsonError(422, err.Error())
	}
	defer f.Close()

	mgr := e.mediaManager()
	item, err := mgr.Upload(form.UploadPath, form.File.Name, f)
	if err != nil {
		return jsonError(422, err.Error())
	}

	// Generate configured thumbnails for uploaded images
	for _, thumb := range e.Config.Media.Thumbnails {
		_, _ = mgr.GenerateThumbnail(item.RelativePath, thumb.Name, thumb.Width, thumb.Height)
	}

	_ = e.Events.Dispatch(r, events.MediaFileAdded, item)
	return web.JSON(map[string]any{"success": true, "file": item})
}

func (e *Engine) handleMediaMove(r *web.Request) *web.Response {
	var body struct {
		Files       []string `json:"files"`
		Destination string   `json:"destination"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	mgr := e.mediaManager()
	for _, f := range body.Files {
		if _, err := mgr.Move(f, body.Destination); err != nil {
			return web.Fail(err)
		}
	}
	return web.JSON(map[string]any{"success": true})
}

func (e *Engine) handleMediaRename(r *web.Request) *web.Response {
	var body struct {
		File    string `json:"file"`
		NewName string `json:"new_name"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	renamed, err := e.mediaManager().Rename(body.File, body.NewName)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"success": true, "path": renamed})
}

func (e *Engine) handleMediaDelete(r *web.Request) *web.Response {
	var body struct {
		Files []string `json:"files"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	mgr := e.mediaManager()
	for _, f := range body.Files {
		if err := mgr.Delete(f); err != nil {
			return web.Fail(err)
		}
		_ = e.Events.Dispatch(r, events.FileDeleted, f)
	}
	return web.JSON(map[string]any{"success": true})
}

func (e *Engine) handleMediaCrop(r *web.Request) *web.Response {
	var body struct {
		Image      string `json:"image"`
		X          int    `json:"x"`
		Y          int    `json:"y"`
		Width      int    `json:"width"`
		Height     int    `json:"height"`
		CreateCopy bool   `json:"create_copy"`
	}
	if err := decodeJSON(r, &body); err != nil {
		return web.Fail(err)
	}
	out, err := e.mediaManager().CropImage(body.Image, body.X, body.Y, body.Width, body.Height, body.CreateCopy)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(map[string]any{"success": true, "path": out})
}
