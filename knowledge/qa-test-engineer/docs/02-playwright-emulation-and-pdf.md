# Playwright: emulating user preferences, and printing to PDF

**Sources:**
- Playwright *Emulation*: <https://playwright.dev/docs/emulation> (source <https://github.com/microsoft/playwright/blob/main/docs/src/emulation.md>)
- Playwright API *Page* (`emulateMedia`, `pdf`): <https://playwright.dev/docs/api/class-page> (source <https://github.com/microsoft/playwright/blob/main/docs/src/api/class-page.md>)

Retrieved 2026-12-02.

## What the docs say
- `page.emulateMedia({ colorScheme })`: `'light'`, `'dark'`, or `null` to disable. `'no-preference'` is deprecated.
- `reducedMotion`: "Emulates `'prefers-reduced-motion'` media feature, supported values are `'reduce'`, `'no-preference'`. Passing `null` disables reduced motion emulation."
- `forcedColors`: `'active'` or `'none'`. `contrast` (since v1.51): `'more'` or `'no-preference'`.
- `media: 'print'` emulates print media.
- `page.pdf()` "generates a pdf of the page with `print` css media". `preferCSSPageSize` gives "any CSS `@page` size declared in the page priority" over the `width`/`height`/`format` options.

## Gaps and how we fill them
- There is **no `emulateMedia` option for `prefers-reduced-transparency`**. Use the Chrome DevTools Protocol:
  `(await context.newCDPSession(page)).send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] })`.
  🧪 Used in `knowledge/ui-designer-apple-liquid-glass/examples/01-glass-toolbar.pw.mjs`. This is Chromium only.
- `page.pdf()` is Chromium only. 🧪 `knowledge/frontend-engineer/examples/03-print-page.pw.mjs` checks for one A4 page.
