---
name: playwright-browser-testing
description: 'Browser tests with the pre-installed Playwright + Chromium: extending docs/validation/harness, which extracts code straight from the docs, plus new tests for the app (worker, IndexedDB, UI flows). Use when writing, running or debugging automated tests.'
metadata:
  owner: Vera (qa-test-engineer)
  shared-with: Iris, Forge, Ledger, Loom, Harbor
---
# Playwright browser tests

Existing harness: `docs/validation/harness/run-tests.sh`:
- downloads the pinned opencv.js and checks its SHA-256;
- extracts code blocks from `docs/01` and `docs/02` (`tools/extract.py`), so **the docs are the code under test**;
- serves `site/` on localhost;
- runs `tools/run.js`;
- writes `results/report.json` and a contact sheet.

Rules:
- Use the pre-installed Playwright: `require('playwright')`, and `chromium.launch()` with no options. **Never `playwright install`.**
- Pass `--trace off` unless debugging.
- New tests for the app go in `tests/` and serve `public/` with `python3 scripts/serve-local.py`, which applies the `netlify.toml` headers. The shipped CSP has `worker-src 'self'` (no `blob:`) and blocks inline scripts, so load workers and helpers such as axe-core from same-origin files. Test real flows: choose a file → preview → save → reload → page still in the library.
- IndexedDB tests: use a fresh `browser.newContext()` per test (isolated storage). Test upgrade-blocked with two pages in one context.
- Every test asserts something measurable. Print a pass/fail table and keep `report.json`.
- Screenshots for humans use `deviceScaleFactor: 2`.
