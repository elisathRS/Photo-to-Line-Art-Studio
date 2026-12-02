# User preference media queries the front end must honour

**Sources:**
- MDN *prefers-reduced-motion*: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion>
- MDN *prefers-reduced-transparency*: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency>
- MDN *backdrop-filter*: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- `prefers-reduced-motion` detects a device setting "to minimize the amount of non-essential motion". Scaling or panning large objects can trigger vestibular discomfort.
- `prefers-reduced-transparency` detects a setting "to reduce the transparent or translucent layer effects". It is **experimental**, so support varies.
- `backdrop-filter` needs the element or its background to be "transparent or partially transparent" for the effect to show.

## How we apply it
- Use Sable's tokens; never write raw colours or durations in components. The tokens already switch for dark mode, reduced motion and reduced transparency (`knowledge/ui-designer-apple-liquid-glass/examples/01-tokens.css`, 🧪 `01-glass-toolbar.pw.mjs`).
- Never rely on `prefers-reduced-transparency` alone. The non-blurred fill must be legible by itself (see Sable's `06-web-backdrop-filter-and-preferences.md`).
