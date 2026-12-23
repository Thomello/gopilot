package gopilot_test

import (
	"fmt"
	"testing"

	"github.com/Thomello/gopilot"
	"github.com/Thomello/gopilot/bread"
	"github.com/Thomello/gopilot/models"
	"github.com/Thomello/gopilot/rbac"
	gpschema "github.com/Thomello/gopilot/schema"
)

func TestDatabaseManagerLifecycle(t *testing.T) {
	ctx := openTestDB(t)

	// Reject SQL injection table name
	if err := gpschema.CreateTable(ctx, &gpschema.TableSpec{Name: "posts; DROP TABLE users"}); err == nil {
		t.Fatalf("expected invalid identifier error")
	}

	// Create table
	err := gpschema.CreateTable(ctx, &gpschema.TableSpec{
		Name: "articles",
		Columns: []gpschema.ColumnSpec{
			{Name: "id", Type: "bigint", NotNull: true, AutoIncrement: true},
			{Name: "title", Type: "string", NotNull: true},
			{Name: "views", Type: "integer", NotNull: false},
		},
	})
	if err != nil {
		t.Fatalf("CreateTable failed: %v", err)
	}

	spec, err := gpschema.InspectTable(ctx, "articles")
	if err != nil || len(spec.Columns) != 3 {
		t.Fatalf("InspectTable expected 3 columns, got %d (err=%v)", len(spec.Columns), err)
	}

	// Alter table: add column `summary`
	spec.Columns = append(spec.Columns, gpschema.ColumnSpec{Name: "summary", Type: "text", NotNull: false})
	if err := gpschema.AlterTable(ctx, "articles", spec); err != nil {
		t.Fatalf("AlterTable failed: %v", err)
	}

	updated, err := gpschema.InspectTable(ctx, "articles")
	if err != nil || len(updated.Columns) != 4 {
		t.Fatalf("expected 4 columns after AlterTable, got %d (err=%v)", len(updated.Columns), err)
	}

	// Drop table
	if err := gpschema.DropTable(ctx, "articles"); err != nil {
		t.Fatalf("DropTable failed: %v", err)
	}
}

func TestBreadFullLifecycleWithRelationshipsAndSoftDeletes(t *testing.T) {
	ctx := openTestDB(t)
	eng := gopilot.New()
	if err := gopilot.SeedCore(ctx, eng); err != nil {
		t.Fatalf("SeedCore failed: %v", err)
	}

	// 1. Create categories + posts tables via Database Manager
	if err := gpschema.CreateTable(ctx, &gpschema.TableSpec{
		Name: "categories",
		Columns: []gpschema.ColumnSpec{
			{Name: "id", Type: "bigint", NotNull: true, AutoIncrement: true},
			{Name: "name", Type: "string", NotNull: true},
		},
	}); err != nil {
		t.Fatalf("create categories failed: %v", err)
	}

	if err := gpschema.CreateTable(ctx, &gpschema.TableSpec{
		Name: "posts",
		Columns: []gpschema.ColumnSpec{
			{Name: "id", Type: "bigint", NotNull: true, AutoIncrement: true},
			{Name: "category_id", Type: "bigint", NotNull: false},
			{Name: "title", Type: "string", NotNull: true},
			{Name: "published", Type: "boolean", NotNull: false},
			{Name: "sort_order", Type: "integer", NotNull: false},
			{Name: "deleted_at", Type: "timestamp", NotNull: false},
			{Name: "created_at", Type: "timestamp", NotNull: false},
			{Name: "updated_at", Type: "timestamp", NotNull: false},
		},
	}); err != nil {
		t.Fatalf("create posts failed: %v", err)
	}

	// 2. Register BREAD for categories & posts via SaveBread
	catDT, _, err := eng.SaveBread(ctx, gopilot.BreadSavePayloadForTest("categories", "Category", "Categories", []gopilot.BreadRowForTest{
		{Field: "name", Type: "text", DisplayName: "Name", Required: true, Browse: true, Read: true, Edit: true, Add: true},
	}))
	if err != nil {
		t.Fatalf("SaveBread categories failed: %v", err)
	}

	// Verify auto-permission & auto-menu item creation
	_ = rbac.AssignRole(ctx, 1, "admin")
	if !rbac.HasPermission(ctx, 1, "browse_categories") {
		t.Fatalf("expected auto-generated browse_categories permission")
	}

	catDTLoaded, catRows, err := bread.LoadDataType(ctx, catDT.Slug)
	if err != nil {
		t.Fatalf("LoadDataType categories failed: %v", err)
	}
	catID, err := bread.Create(ctx, catDTLoaded, catRows, map[string]any{"name": "Engineering"})
	if err != nil || catID <= 0 {
		t.Fatalf("create category failed: id=%d err=%v", catID, err)
	}

	// Save BREAD for posts with belongsTo relationship to categories
	postDT, _, err := eng.SaveBread(ctx, gopilot.BreadSavePayloadForTest("posts", "Post", "Posts", []gopilot.BreadRowForTest{
		{Field: "category_id", Type: "number", DisplayName: "Category ID", Browse: false, Read: false, Edit: true, Add: true},
		{
			Field: "post_belongsto_category", Type: "relationship", DisplayName: "Category",
			Browse: true, Read: true, Edit: false, Add: false,
			Details: `{"type":"belongsTo","table":"categories","column":"category_id","key":"id","label":"name"}`,
		},
		{Field: "title", Type: "text", DisplayName: "Title", Required: true, Browse: true, Read: true, Edit: true, Add: true},
		{Field: "published", Type: "checkbox", DisplayName: "Published", Browse: true, Read: true, Edit: true, Add: true},
		{Field: "sort_order", Type: "number", DisplayName: "Sort Order", Browse: true, Read: true, Edit: true, Add: true},
	}))
	if err != nil {
		t.Fatalf("SaveBread posts failed: %v", err)
	}

	dt, rows, err := bread.LoadDataType(ctx, postDT.Slug)
	if err != nil {
		t.Fatalf("LoadDataType posts failed: %v", err)
	}

	// 3. Create 2 posts
	id1, err := bread.Create(ctx, dt, rows, map[string]any{
		"category_id": catID,
		"title":       "Hello GoPilot",
		"published":   true,
		"sort_order":  2,
	})
	if err != nil {
		t.Fatalf("create post 1 failed: %v", err)
	}
	id2, err := bread.Create(ctx, dt, rows, map[string]any{
		"category_id": catID,
		"title":       "Second Post",
		"published":   false,
		"sort_order":  1,
	})
	if err != nil {
		t.Fatalf("create post 2 failed: %v", err)
	}

	// 4. Browse with search + verify belongsTo label hydration
	res, err := bread.Browse(ctx, dt, rows, bread.BrowseOptions{Search: "gopilot"})
	if err != nil || res.Total != 1 || len(res.Rows) != 1 {
		t.Fatalf("expected 1 search result, got total=%d len=%d err=%v", res.Total, len(res.Rows), err)
	}
	if res.Rows[0]["_rel_post_belongsto_category"] != "Engineering" {
		t.Fatalf("expected hydrated belongsTo label Engineering, got %v", res.Rows[0]["_rel_post_belongsto_category"])
	}

	// 5. Update + Read
	if err := bread.Update(ctx, dt, rows, fmt.Sprintf("%d", id1), map[string]any{"title": "Updated GoPilot"}); err != nil {
		t.Fatalf("Update failed: %v", err)
	}
	rec, err := bread.Read(ctx, dt, rows, fmt.Sprintf("%d", id1))
	if err != nil || rec["title"] != "Updated GoPilot" {
		t.Fatalf("Read expected Updated GoPilot, got %v (err=%v)", rec["title"], err)
	}

	// 6. Soft-delete, verify hidden from default Browse, Restore, then Force-delete
	forced, err := bread.Delete(ctx, dt, fmt.Sprintf("%d", id2))
	if err != nil || forced {
		t.Fatalf("expected soft delete (forced=false), got forced=%v err=%v", forced, err)
	}
	afterSoft, _ := bread.Browse(ctx, dt, rows, bread.BrowseOptions{})
	if afterSoft.Total != 1 {
		t.Fatalf("expected 1 active post after soft delete, got %d", afterSoft.Total)
	}
	if err := bread.Restore(ctx, dt, fmt.Sprintf("%d", id2)); err != nil {
		t.Fatalf("Restore failed: %v", err)
	}
	afterRestore, _ := bread.Browse(ctx, dt, rows, bread.BrowseOptions{})
	if afterRestore.Total != 2 {
		t.Fatalf("expected 2 posts after restore, got %d", afterRestore.Total)
	}

	// 7. RelationOptions helper
	relRow := models.DataRow{Type: "relationship", Details: rows[1].Details}
	opts, err := bread.RelationOptions(ctx, relRow, "eng")
	if err != nil || len(opts) != 1 || opts[0].Label != "Engineering" {
		t.Fatalf("expected 1 relation option Engineering, got %+v (err=%v)", opts, err)
	}
}
