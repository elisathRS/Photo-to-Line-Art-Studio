# Print CSS: @page and @media print

**Source:** MDN *@page*: <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@page> (read from <https://github.com/mdn/content>). Retrieved 2026-12-02.

## What the docs say
- "The `@page` at-rule is a CSS at-rule used to modify different aspects of printed pages. It targets and modifies the page's dimensions, orientation, and margins."
- `size` "specifies the target size and orientation of the page box's containing block". Examples: `size: 8.5in 9in;` and `size: a4 landscape;`.

## How we apply it
- `@page { size: A4 portrait; margin: 12mm; }`, or Letter for US users. Orientation follows the image's aspect ratio.
- `@media print` hides all app chrome. The page image is scaled to fit the printable area with `object-fit: contain` and never split across sheets (`break-inside: avoid`).
- Line weight on paper is Wren and Iris's concern; see the `print-layout` skill.
- 🧪 `../examples/03-print-page.pw.mjs`:
  - chrome visible on screen, hidden in print media;
  - Chromium's `page.pdf({ preferCSSPageSize: true })` produces **one A4 page** (MediaBox checked).
  - Real printers and Safari/Firefox print dialogs are ❓ untested.
