---
name: accessibility-design
description: 'Designing accessible UI: contrast (including over glass), prefers-reduced-transparency and prefers-reduced-motion, keyboard paths, screen-reader names and announcements, focus order and touch targets. Use when designing or building any control.'
metadata:
  owner: Wren (ux-designer-apple-hig)
  shared-with: Sable, Loom, Vera
---
# Accessibility by design

- **Contrast:** WCAG 2.2 AA. Text 4.5:1, UI components and focus rings 3:1. Over glass, check against the busiest backdrop or use the fallback fill.
- **Preferences:**
  - `prefers-reduced-transparency` gives solid surfaces.
  - `prefers-reduced-motion` turns off morphs and parallax.
  - `prefers-color-scheme` sets the theme.
  - `forced-colors` must keep borders and focus visible.
- **Keyboard:** every action is reachable with Tab/Shift-Tab and has a visible `:focus-visible`. Sliders work with the arrow keys; Esc closes sheets; focus returns to the trigger.
- **Screen readers:**
  - Native elements first, with `aria-label` only where text is missing.
  - Sliders announce their values ("Detail 6 of 10").
  - Processing state uses `aria-live="polite"` ("Generating…", "Ready").
  - Images get alt text ("Coloring page: <title>").
- **Touch:** targets ≥ 44 px, with no hover-only actions.
- Verified by Vera (`accessibility-audit`).
