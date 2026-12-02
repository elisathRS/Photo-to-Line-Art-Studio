# Motion and layout

**Sources:**
- Apple HIG *Motion*: <https://developer.apple.com/design/human-interface-guidelines/motion> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/motion.json>)
- Apple HIG *Layout*: <https://developer.apple.com/design/human-interface-guidelines/layout> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/layout.json>)
- Apple HIG *Accessibility*: <https://developer.apple.com/design/human-interface-guidelines/accessibility> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json>)

Retrieved 2026-12-02.

## What the HIG says
- Motion:
  - "Add motion purposefully, supporting the experience without overshadowing it."
  - **"Make motion optional."** "Avoid using it as the only way to communicate important information."
  - "Aim for brevity and precision in feedback animations." "In apps, generally avoid adding motion to UI interactions that occur frequently." "Let people cancel motion."
- Accessibility: with Reduce Motion on, an app should reduce "automatic and repetitive animations, including zooming, scaling, and peripheral motion", for example "tightening animation springs to reduce bounce effects".
- Layout:
  - "Order content by relative importance." "Group related items." "Use progressive disclosure." "Differentiate controls from content."
  - "Design a layout that adapts gracefully and consistently."
  - "Determine layout based on size classes, not device type or orientation."
  - A safe area "isn't covered on the edge by a hardware feature or another view".

## How we apply it
- Transitions of 150–250 ms, ease-out, and only on state changes the user caused. `--motion-fast` drops to 0 under `prefers-reduced-motion`. 🧪 `../examples/01-glass-toolbar.pw.mjs` checks this.
- No motion while a slider is dragged; the preview simply updates.
- Layout by available width (CSS container or media queries), not by device. Phone: canvas on top, controls in a bottom sheet. ≥ 900 px: two panes.
- Pad the floating toolbar with `env(safe-area-inset-bottom)`.
