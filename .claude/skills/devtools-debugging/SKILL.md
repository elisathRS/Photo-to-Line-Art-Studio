---
name: devtools-debugging
description: 'Diagnosing problems with Chrome DevTools: Application → IndexedDB / Storage / Service workers, worker threads in Sources, Console contexts, Memory and Task Manager for Wasm leaks, Network for opencv.js. Use when investigating a hang, leak, missing data or load failure.'
metadata:
  owner: Vera (qa-test-engineer)
  shared-with: Iris, Forge, Ledger, Loom, Harbor
---
# DevTools debugging

Full procedures and the failure-mode table (A–K): `docs/05-troubleshooting-hangs-devtools.md`.

Fast map from symptom to panel:
- "Loading engine…" forever: **Network**, where `opencv.js` must be 200 with `application/javascript`. Then the **Console** for `EvalError` (CSP) or `Unexpected token '<'`.
- Spinner never ends: **Sources → Threads → cv-worker.js**, pause it. In the Console, switch context to the worker.
- Memory climbing: **Task Manager** (Shift+Esc) for the worker's memory. In a dev build, log `cv.HEAPU8.length`.
- Library won't open: **Application → IndexedDB → line-art-studio**. Check the version and look for other tabs (blocked upgrade).
- Storage full: **Application → Storage** (usage vs quota).
- IndexedDB views don't update live, so click Refresh.
