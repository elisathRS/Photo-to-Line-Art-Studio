# axe-core: automated accessibility checks

**Source:** axe-core *API documentation*: <https://github.com/dequelabs/axe-core/blob/develop/doc/API.md>. Retrieved 2026-12-02. Version used: **axe-core 4.14.1** (npm), fetched by `knowledge/_tools/fetch-deps.sh`.

## What the docs say
- The API "is used to analyze web page content and return a JSON object that lists any accessibility violations found".
- Steps: load axe into the page, then "call analyze JavaScript API (`axe.run`)".
- `axe.run(context, options, callback)` returns a Promise when no callback is given. Options:
  - `runOnly` limits "which rules are executed, based on names or tags", e.g. `runOnly: ['wcag2a', 'wcag2aa']`;
  - `resultTypes` limits "which result types are processed and aggregated", e.g. `['violations']`.
- Each violation has an `id` (rule), an `impact` (`minor`, `moderate`, `serious`, `critical`), `help`, `helpUrl` and `nodes`.

## How we apply it (the accessibility-audit skill)
- In Playwright: `page.addScriptTag({ path: '…/axe.min.js' })`, then `page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa'] }, resultTypes: ['violations'] }))`.
- **Gate: zero `serious` or `critical` violations** on every screen state (empty, adjust, library, error).
- Automated scans catch only part of the problems. Keyboard-only and screen-reader passes stay manual and are reported as manual.
- 🧪 `../examples/03-axe-scan.pw.mjs`:
  - a deliberately broken page yields `image-alt`, `label`, `color-contrast` and `button-name`;
  - the fixed page has no serious or critical violations.
