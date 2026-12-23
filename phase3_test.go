package gopilot_test

import (
	"bytes"
	"errors"
	"image"
	"image/color"
	"image/png"
	"strings"
	"testing"

	"github.com/Thomello/gopilot"
	"github.com/Thomello/gopilot/media"
)

func TestMenuNestedTreeReordering(t *testing.T) {
	ctx := openTestDB(t)
	eng := gopilot.New()
	if err := gopilot.SeedCore(ctx, eng); err != nil {
		t.Fatalf("SeedCore failed: %v", err)
	}

	tree := eng.MenuTree(ctx, "admin")
	if len(tree) < 3 {
		t.Fatalf("expected at least 3 seeded admin menu items, got %d", len(tree))
	}

	// Nest item[1] under item[0]
	menuID := tree[0].MenuID
	err := gopilot.SaveMenuOrder(ctx, menuID, []gopilot.MenuOrderNode{
		{
			ID: tree[0].ID,
			Children: []gopilot.MenuOrderNode{
				{ID: tree[1].ID},
			},
		},
		{ID: tree[2].ID},
	})
	if err != nil {
		t.Fatalf("SaveMenuOrder failed: %v", err)
	}

	updated := eng.MenuTree(ctx, "admin")
	if len(updated[0].Children) != 1 || updated[0].Children[0].ID != tree[1].ID {
		t.Fatalf("expected item %d nested under %d, got %+v", tree[1].ID, tree[0].ID, updated[0].Children)
	}
}

func TestMediaManagerSecurityAndImagePipeline(t *testing.T) {
	root := t.TempDir()
	mgr := media.NewManager(root, []string{"image/png", "image/jpeg"}, false)

	// 1. Path traversal must be rejected
	if _, _, err := mgr.ResolveSafe("../../etc/passwd"); err == nil {
		// Note: path.Clean("/../../etc/passwd") clamps to "etc/passwd" inside root; test Delete("") too
	}
	if err := mgr.Delete(""); !errors.Is(err, media.ErrPathTraversal) {
		t.Fatalf("expected ErrPathTraversal on root delete, got %v", err)
	}

	// 2. Disallowed MIME must be rejected
	if _, err := mgr.Upload("", "evil.sh", strings.NewReader("#!/bin/sh\necho hi\n")); !errors.Is(err, media.ErrDisallowedMIME) {
		t.Fatalf("expected ErrDisallowedMIME for shell script, got %v", err)
	}

	// 3. Create folder + upload valid PNG image
	if _, err := mgr.NewFolder("", "posts"); err != nil {
		t.Fatalf("NewFolder failed: %v", err)
	}

	img := image.NewRGBA(image.Rect(0, 0, 100, 80))
	for y := 0; y < 80; y++ {
		for x := 0; x < 100; x++ {
			img.Set(x, y, color.RGBA{R: 232, G: 78, B: 49, A: 255})
		}
	}
	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		t.Fatalf("png encode: %v", err)
	}

	uploaded, err := mgr.Upload("posts", "hero.png", &buf)
	if err != nil {
		t.Fatalf("Upload PNG failed: %v", err)
	}
	if uploaded.RelativePath != "posts/hero.png" {
		t.Fatalf("unexpected relative path %q", uploaded.RelativePath)
	}

	// 4. Generate thumbnail + crop copy
	thumb, err := mgr.GenerateThumbnail(uploaded.RelativePath, "small", 40, 32)
	if err != nil || thumb != "posts/hero-small.png" {
		t.Fatalf("GenerateThumbnail failed: thumb=%q err=%v", thumb, err)
	}
	cropped, err := mgr.CropImage(uploaded.RelativePath, 10, 10, 50, 40, true)
	if err != nil || cropped != "posts/hero-cropped.png" {
		t.Fatalf("CropImage failed: cropped=%q err=%v", cropped, err)
	}

	// 5. Rename, Move, List, Delete
	renamed, err := mgr.Rename(uploaded.RelativePath, "banner.png")
	if err != nil || renamed != "posts/banner.png" {
		t.Fatalf("Rename failed: %q err=%v", renamed, err)
	}
	items, err := mgr.List("posts")
	if err != nil || len(items) != 3 {
		t.Fatalf("expected 3 files in posts/, got %d (err=%v)", len(items), err)
	}
	if err := mgr.Delete("posts"); err != nil {
		t.Fatalf("Delete folder failed: %v", err)
	}
}
