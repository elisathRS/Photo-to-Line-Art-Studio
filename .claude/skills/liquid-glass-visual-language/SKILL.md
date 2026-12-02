---
name: liquid-glass-visual-language
description: 'Apple-inspired ''Liquid Glass'' visual language for the web app: translucent layered materials, depth, specular highlights, and calm motion, applied to toolbars, sheets and controls over the image canvas. Use when designing or reviewing visual surfaces.'
metadata:
  owner: Sable (ui-designer-apple-liquid-glass)
  shared-with: Wren, Loom
---
# Liquid Glass visual language

Intent: the photo and the line art are the content. Glass chrome floats above them and **defers** to them.

- **Layers:**
  - Canvas (opaque, the paper-white page).
  - A glass layer for the toolbar, slider panel and sheets (translucent with blur).
  - An overlay layer for alerts.
  - Never stack glass on glass more than once.
- **Material:** a translucent fill (light: white at ~55–70 %; dark: near-black at ~45–60 %), `backdrop-filter: blur(20–30px) saturate(1.5)`, a 1 px inner highlight on the top edge and a soft shadow for lift.
- **Shape:** generous continuous-looking corner radii (12–28 px, matched to the size of the surface). Use capsule buttons for primary actions.
- **Motion:** short (150–250 ms), ease-out, morph from the control the user touched. Disable it under `prefers-reduced-motion`.
- **Fallback:** `prefers-reduced-transparency`, or no `backdrop-filter` support, switches to a solid tinted surface with the same layout.
- Use **no Apple assets**: no SF Symbols, Apple wallpapers, or trademarked names in the UI. This is a style influence, not a copy.
- Deliverable: `docs/design/visual-spec.md` (tokens and component specs) and `public/css/tokens.css`.
