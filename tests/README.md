# App tests (Vera)

Run: `node tests/run-all.mjs` (optional filter: `node tests/run-all.mjs 09`). Uses the pre-installed Playwright + Chromium; never `playwright install`.
- Starts `scripts/serve-local.py`, so the real `netlify.toml` headers and CSP apply. `APP_URL=http://127.0.0.1:PORT` tests another server (e.g. a Deploy Preview); `STATIC_NO_HEADERS=1` falls back to the header-less `lib/server.mjs` (debug only).
- Output: table of PASS / FAIL / SKIP and `tests/results/report.json`. SKIP means **not run** (skeleton or app files missing), never pass. Exit code 1 on any FAIL.
- `specs/*.test.mjs` are one process each; shared helpers in `lib/harness.mjs` (check, skip, todo, newPage, axeScan, inkStats).
- `fixtures/`: two synthetic CC0 photos made by `make-samples.py` (deterministic).
- `vendor/axe.min.js`: axe-core 4.14.1 from npm (MPL-2.0, license copied next to it), sha256 `29348999…ed95c`.
- All nine specs run for real (Wave 5). `lib/ui.mjs` holds the UI helpers (data-testid selectors, `settle()`, `loadPhoto()`, `copy()` to read wording from `public/js/copy.js`, `watchCsp()` for CSP violations in page and worker, `slowPipeline()` busy-wait test double).
- Pipeline/worker harness (tests the code in docs/01, docs/02): `bash docs/validation/harness/run-tests.sh`.

## Last full run (2026-12-03, Chromium 158 only)

`node tests/run-all.mjs`: **PASS 240, FAIL 0, NOT RUN 3** (firefox and webkit: not run). Run twice in a row, identical both times (exit 0). About 3 minutes.

| Spec | PASS | FAIL | NOT RUN |
|---|---|---|---|
| 01 engine under real CSP | 9 | 0 | 0 |
| 02 generate from samples | 16 | 0 | 0 |
| 03 binary + ink + UI sweeps (line-art v5, monotonic in Detail) | 46 | 0 | 0 |
| 04 save / reload / library / print / camera | 48 | 0 | 0 |
| 05 blocked upgrade + banners | 20 | 0 | 1 (`db.onclose` cannot be forced) |
| 06 reset (incl. Try again while queued: no 2nd delete, focus, Cancel disabled, Esc ignored) | 33 | 0 | 0 |
| 07 cancel | 14 | 0 | 0 |
| 08 info pages | 17 | 0 | 0 |
| 09 a11y, 320 px, emulation | 37 | 0 | 2 (keyboard-only flow, screen reader: manual) |

Spec 05's final wait (banner clears after the old tab closes) now allows 45 s instead of 15 s: it still waits on the real signal (banner gone) and asserts the same thing; the earlier 15 s timeout failed once under load. `tools/contact-sheet-detail.mjs` (not part of the gate) writes `results/contact-sheet-detail.png`: Detail 1, 3, 5, 7, 10 on sample-pet, sample-landscape and baboon (human judgement, not a test).

Per-spec detail is in `tests/results/report.json`; axe results in `tests/results/axe-09.json`; sweeps in `tests/results/ink-03-ui.json`.

Writing notes: wait for the engine with `state: 'attached'` (the chip hides after ready); from 900 px the "More options" button is hidden (extras always shown); a routed `line-art.js` test double is the way to slow a worker (CPU throttling does not); a route-fulfilled worker script carries no CSP unless you pass the header.
