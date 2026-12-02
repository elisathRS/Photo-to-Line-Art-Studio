---
name: print-layout
description: 'Print-ready coloring pages: @page size for A4 and US Letter, margins, scaling the line art to fit, line weight on paper, print CSS that hides app chrome. Use when building or testing print and PDF output.'
metadata:
  owner: Wren (ux-designer-apple-hig)
  shared-with: Iris, Sable, Loom, Vera
---
# Print layout

- A print stylesheet: `@media print { .app-chrome { display:none } }`, which prints only the page image.
- Paper: `@page { size: A4 portrait; margin: 12mm; }`. Offer A4 / Letter and portrait / landscape (auto-pick from the image aspect).
- The image is scaled to fit inside the margins (`max-width:100%; max-height:100vh; object-fit:contain`) and centered.
- **Line weight on paper:** at 2000 px over ~190 mm (≈ 267 dpi), thickness 1 ≈ 0.1 mm, which is too thin for children's crayons. Recommend thickness ≥ 2 by default for printing. **Unverified on real printers**, so Vera should test a physical print.
- Pure black (#000) lines on white; no anti-aliased gray fill. Optional title/footer line in small type.
- Test via the browser's print preview and `page.pdf()` in Playwright (Chromium).
