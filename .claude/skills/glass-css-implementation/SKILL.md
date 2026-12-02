---
name: glass-css-implementation
description: Implementing glass surfaces in CSS with backdrop-filter, @supports fallbacks, reduced-transparency handling and a GPU performance budget. Use when coding toolbars, sheets or panels styled as glass.
metadata:
  owner: Loom (frontend-engineer)
  shared-with: Sable, Vera
---
# Glass in CSS

```css
.glass {
  background: var(--glass-fill);
  border: 1px solid var(--glass-stroke);
  box-shadow: var(--shadow-2);
}
@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .glass {
    -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.5);
    backdrop-filter: blur(var(--glass-blur)) saturate(1.5);
  }
}
@media (prefers-reduced-transparency: reduce) {
  .glass { background: var(--glass-fallback-fill); backdrop-filter: none; -webkit-backdrop-filter: none; }
}
```
- Budget: at most ~3 blurred surfaces on screen. Never blur full-screen layers or elements that animate every frame. Profile on a low-end phone (Performance panel → GPU).
- Text on glass must meet contrast against the busiest backdrop (`accessibility-design`).
- Firefox and older browsers: the solid fill must look intentional, not broken.
