# Web implementation references: backdrop-filter, reduced transparency and motion

**Sources:**
- MDN *backdrop-filter*: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter>
- MDN *prefers-reduced-transparency*: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-transparency>
- MDN *prefers-reduced-motion*: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- `backdrop-filter` "lets you apply graphical effects such as blurring or color shifting to the area behind an element. Because it applies to everything *behind* the element, to see the effect the element or its background needs to be transparent or partially transparent."
- `prefers-reduced-transparency` "is used to detect if a user has enabled a setting on their device to reduce the transparent or translucent layer effects used on the device. Switching on such a setting can help improve contrast and readability." MDN marks it **experimental**, so browser support varies.
- `prefers-reduced-motion` detects "a setting on their device to minimize the amount of non-essential motion". Scaling or panning large objects can trigger vestibular discomfort.

## Rules
- Always pair blur with a fill colour that is readable on its own. If `backdrop-filter` is unsupported, or `prefers-reduced-transparency` is unsupported, the user still gets a legible surface.
- Wrap blur in `@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))`. Safari needs the `-webkit-` prefix.
- Loom implements and Vera tests. Our token file and toolbar (`../examples/01-*`) are the reference.
