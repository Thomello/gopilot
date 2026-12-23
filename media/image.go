package media

import (
	"fmt"
	"image"
	"image/gif"
	"image/jpeg"
	"image/png"
	"os"
	"path/filepath"
	"strings"

	"golang.org/x/image/draw"
)

// CropImage crops srcPath to (x, y, width, height) and either overwrites srcPath or saves a `-cropped` sibling copy.
func (m *Manager) CropImage(relPath string, x, y, width, height int, createCopy bool) (string, error) {
	if width <= 0 || height <= 0 {
		return "", fmt.Errorf("invalid crop dimensions %dx%d", width, height)
	}
	absPath, cleanRel, err := m.ResolveSafe(relPath)
	if err != nil {
		return "", err
	}

	f, err := os.Open(absPath)
	if err != nil {
		return "", err
	}
	img, format, err := image.Decode(f)
	_ = f.Close()
	if err != nil {
		return "", err
	}

	bounds := img.Bounds()
	rect := image.Rect(x, y, x+width, y+height).Intersect(bounds)
	if rect.Empty() {
		return "", fmt.Errorf("crop rectangle is outside image bounds")
	}

	dst := image.NewRGBA(image.Rect(0, 0, rect.Dx(), rect.Dy()))
	draw.Copy(dst, image.Point{}, img, rect, draw.Src, nil)

	targetAbs := absPath
	targetRel := cleanRel
	if createCopy {
		ext := filepath.Ext(absPath)
		targetAbs = strings.TrimSuffix(absPath, ext) + "-cropped" + ext
		targetRel = strings.TrimSuffix(cleanRel, ext) + "-cropped" + ext
	}

	if err := encodeImage(targetAbs, dst, format); err != nil {
		return "", err
	}
	return targetRel, nil
}

// GenerateThumbnail creates a resized `<stem>-<name>.<ext>` sibling file (exact Voyager naming convention).
func (m *Manager) GenerateThumbnail(relPath, thumbName string, width, height int) (string, error) {
	if width <= 0 && height <= 0 {
		return "", fmt.Errorf("thumbnail requires width or height")
	}
	absPath, cleanRel, err := m.ResolveSafe(relPath)
	if err != nil {
		return "", err
	}

	f, err := os.Open(absPath)
	if err != nil {
		return "", err
	}
	src, format, err := image.Decode(f)
	_ = f.Close()
	if err != nil {
		return "", err
	}

	sb := src.Bounds()
	if width <= 0 {
		width = sb.Dx() * height / sb.Dy()
	}
	if height <= 0 {
		height = sb.Dy() * width / sb.Dx()
	}

	dst := image.NewRGBA(image.Rect(0, 0, width, height))
	draw.CatmullRom.Scale(dst, dst.Bounds(), src, sb, draw.Over, nil)

	ext := filepath.Ext(absPath)
	targetAbs := strings.TrimSuffix(absPath, ext) + "-" + thumbName + ext
	targetRel := strings.TrimSuffix(cleanRel, ext) + "-" + thumbName + ext

	if err := encodeImage(targetAbs, dst, format); err != nil {
		return "", err
	}
	return targetRel, nil
}

func encodeImage(path string, img image.Image, format string) error {
	out, err := os.Create(path)
	if err != nil {
		return err
	}
	defer out.Close()

	switch strings.ToLower(format) {
	case "png":
		return png.Encode(out, img)
	case "gif":
		return gif.Encode(out, img, nil)
	default:
		return jpeg.Encode(out, img, &jpeg.Options{Quality: 85})
	}
}
