---
name: regression-gate
description: 'The merge gate: what must be green before any change lands (harness run, app tests, a11y scan, docs evidence updated), and how failures are reported and routed. Use before merging or when deciding whether work is done.'
metadata:
  owner: Vera (qa-test-engineer)
  shared-with: Atlas, Harbor
---
# Regression gate

Nothing merges to `main` unless:
1. `docs/validation/harness/run-tests.sh` passes (pipeline and worker), if `line-art.js`, the worker, the engine or `opencv.js` changed.
2. App tests in `tests/` pass in Chromium (and in any other browsers available). Serve the site with `python3 scripts/serve-local.py` so the real `netlify.toml` headers (including the CSP) apply; never test against a looser server.
3. The axe scan has no serious or critical issues, if the UI changed.
4. Docs are updated, with the evidence marks (🧪 only for what was executed in this run).
5. For deploy changes: the post-deploy checks pass on the Deploy Preview (Harbor).

Process:
- Vera runs the gate and posts a table with check, result and evidence (path to the report or screenshot).
- A failure goes back to **Atlas** with the failing check, a repro and the probable owner. Vera does not fix other agents' files.
- Never skip, disable or loosen a test to get green.
