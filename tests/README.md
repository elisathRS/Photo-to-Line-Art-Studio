# App tests (Vera)

Run: `node tests/run-all.mjs` (optional filter: `node tests/run-all.mjs 09`). Uses the pre-installed Playwright + Chromium; never `playwright install`.
- Serves `public/` itself (`lib/server.mjs`, `application/wasm` MIME). To test against another server (e.g. Harbor's header/CSP server or a Deploy Preview) set `APP_URL=http://127.0.0.1:PORT`.
- Output: table of PASS / FAIL / SKIP and `tests/results/report.json`. SKIP means **not run** (skeleton or app files missing), never pass. Exit code 1 on any FAIL.
- `specs/*.test.mjs` are one process each; shared helpers in `lib/harness.mjs` (check, skip, todo, newPage, axeScan, inkStats).
- `fixtures/`: two synthetic CC0 photos made by `make-samples.py` (deterministic).
- `vendor/axe.min.js`: axe-core 4.14.1 from npm (MPL-2.0, license copied next to it), sha256 `29348999…ed95c`.
- Specs 01-08 are skeletons (Wave 5). 09 runs a real axe scan once `public/index.html` exists.
- Pipeline/worker harness (tests the code in docs/01, docs/02): `bash docs/validation/harness/run-tests.sh`.
