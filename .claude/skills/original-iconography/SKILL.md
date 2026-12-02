---
name: original-iconography
description: Creating the app's own icon set and app icons (SVG UI glyphs, favicon, web-app manifest icons) without Apple-proprietary assets such as SF Symbols. Use when adding any icon or brand asset.
metadata:
  owner: Sable (ui-designer-apple-liquid-glass)
  shared-with: Loom, Harbor
---
# Original iconography

- **SF Symbols and Apple glyphs may not be used**: their licence covers Apple platforms only. Draw our own icons, or use an openly licensed set whose licence is recorded in `public/icons/LICENSES.md`.
- UI icons: inline SVG on a 24×24 grid, 1.5–2 px stroke, `stroke="currentColor"` so they follow the theme. Each icon has a label (in a visible label or `aria-label`), or `aria-hidden="true"` when decorative.
- App icons: favicon SVG plus PNG 192/512 and maskable 512 for `manifest.webmanifest`, and an `apple-touch-icon` 180×180.
- Keep the set small: camera, photo, sliders, save, library, print, download, trash, undo, more, close.
- Harbor checks that the icon files are deployed and served with the right types.
