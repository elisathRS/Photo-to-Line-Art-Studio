---
name: design-tokens-theming
description: 'Design tokens and theming: system font stack, type scale, color, spacing, radii, elevation and light/dark mode as CSS custom properties. Use when defining or consuming any visual value in CSS.'
metadata:
  owner: Sable (ui-designer-apple-liquid-glass)
  shared-with: Wren, Loom
---
# Design tokens and theming

- A single source, `public/css/tokens.css`, owned by Sable. Every component reads `var(--token)`, with **no raw hex/px in components** except hairlines.
- Font: `font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;`. Type scale e.g. 13/15/17/22/28/34 px, with 1.2–1.4 line-height.
- Color:
  - Semantic names (`--color-bg`, `--color-surface-glass`, `--color-text`, `--color-text-secondary`, `--color-accent`, `--color-danger`).
  - Define them in `:root` and override them in `@media (prefers-color-scheme: dark)`.
  - The line-art canvas stays **white paper with black ink** in both themes.
- Spacing on a 4 px grid (`--space-1..8`). Radii `--radius-s/m/l/capsule`. Elevation `--shadow-1..3`.
- Glass tokens: `--glass-blur`, `--glass-fill`, `--glass-stroke`, and `--glass-fallback-fill` for reduced transparency.
- Contrast: body text ≥ 4.5:1 and large text ≥ 3:1, **measured against the worst-case backdrop** behind glass.
