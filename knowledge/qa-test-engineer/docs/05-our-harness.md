# Our own test harness (internal reference)

**Source:** this repository: `docs/validation/README.md` and `docs/validation/harness/`. Also `knowledge/_tools/` (the runner for these knowledge examples).

## Facts to rely on
- `docs/validation/harness/run-tests.sh` downloads opencv.js 4.13.0 and checks its SHA-256 (`63366510…8aa0`). It extracts the code blocks from docs/01 and docs/02, so **the docs are the code under test**. It then runs them in Chromium and writes `results/report.json` and a contact sheet.
- `knowledge/_tools/run-examples.mjs` runs every example in `knowledge/*/examples`:
  - `*.html` pages report `window.EXAMPLE_RESULT`;
  - `*.pw.mjs`, `*.test.mjs` and `*.test.py` print `PASS`/`FAIL` lines.
  - It writes `knowledge/_tools/report.json`.
- Both use the **pre-installed** Playwright. Node ESM can't import it by name, so use `createRequire(import.meta.url)('playwright')`, which honours `NODE_PATH`.
- Lessons found while building the knowledge examples:
  - `spawnSync` blocks the runner's own HTTP server; use async `spawn`.
  - A sync `<script>` in `<head>` runs before `<body>` exists.
  - **Resolving a Promise with the opencv.js `cv` object freezes the page** (it is a thenable).
