# v1 build summary: who did what

**Live app:** https://phototolineartstudio.netlify.app/ (deployed by the user on Netlify from this repository).

This is the orchestrator's record of how the v1 app was built: which expert did each part, where work was handed from one expert to another, and how each part was reviewed. Every hand-off went **expert → orchestrator → expert**. Commit hashes are on `main`.

## How it was run

- **The request:** the user asked the orchestrator (Atlas, `.claude/agents/orchestrator.md`) to build and ship the app.
- **Atlas's first run** produced the plan:
  - the wave plan;
  - decision record [`decisions/0001`](decisions/0001-v1-build-ownership-and-worker-contract.md), which assigns owners to new files and fixes the `LineArt` contract between the pipeline and the worker so those two could be built in parallel;
  - a check that opencv.js 4.13.0 could be downloaded (`297e65e`).
- **Who ran the waves:** that first run was started as a nested subagent without the `Agent` tool, so it could not launch experts itself. The orchestrating session therefore ran Atlas's wave plan exactly as written. It launched each expert under its own agent definition, passed every HANDOFF block on to the next expert, made the routing decisions below, and committed each owner's files separately.
- **Fix:** Quill later added a check to Atlas's definition so a nested Atlas reports this immediately (`8e32d39`).

## Waves and hand-offs

| Wave | Expert (agent) | Did | Handed to |
|---|---|---|---|
| 1 | Iris (`opencv-js-expert`) | `public/js/line-art.js`: edge-preserving bilateral smoothing, auto-threshold Canny plus Lab colour edges, adaptive threshold (sketch), gap closing, speck removal with `connectedComponentsWithStats`, dilate for thickness, invert. Also detail/thickness mapping, presets and docs/01. | Forge (reviews), Loom (API and presets) |
| 1 | Forge (`wasm-expert`) | Pinned opencv.js 4.13.0 (SHA-256 checked), classic Web Worker `cv-worker.js`, `CvEngine` (ready/process/cancel/restart, job ids, timeouts, stale-result dropping). Every Mat deleted; heap stays flat. docs/02. | Iris (reviews), Loom (engine API) |
| 1 | Ledger (`indexeddb-expert`) | `public/js/db.js`: versioned DB, originals and pages stored as Blobs with date, name and settings; blocked-upgrade and versionchange handling; `resetAppData()`. docs/03. | Vera (reviews), Loom (DB API) |
| 1 | Wren (`ux-designer-apple-hig`) | Flows, states (loading OpenCV, working, done, error), accessibility, all copy including the How it works and Resources pages. | Sable (reviews), Loom |
| 1 | Sable (`ui-designer-apple-liquid-glass`) | Liquid Glass design tokens, visual spec, original icons, app icon and favicon. | Wren (reviews), Loom |
| 1 | Harbor (`netlify-release-engineer`) | `netlify.toml` (publish `public`, wasm MIME type, immutable vendor cache, CSP with `'unsafe-eval'`), `scripts/serve-local.py`, README. docs/04. | Forge (reviews) |
| 1 | Vera (`qa-test-engineer`) | Two CC0 sample photos, Playwright test scaffold, vendored axe-core. | the gate |
| 2 | Peer reviews | Vera → Ledger: 6 findings (tie ordering, late `unblocked`, …), fixed. Wren ↔ Sable: 18 and 17 findings, fixed by both. Forge → Iris and Harbor: no blockers, 2 small error-handling fixes. Iris → Forge: preview and full-size output didn't match, and sharp photos came out almost blank (found by Vera's ink test). Iris rewrote the pipeline (v4: fixed 800 px analysis size). | owners fix |
| 3 | Loom (`frontend-engineer`) | The app shell: library, upload, drag-drop, webcam, live preview, save, rename, delete with Undo, download, print, Help, **Reset app data**, How it works and Resources pages. | Wren, Sable, Ledger, Forge (reviews) |
| 4 | Peer reviews of the app | Wren: Ctrl/Cmd+Z deleted a page for good; camera unreachable once the library had pages; announcer and error-copy issues. Sable: layering, tokens, header shadow. Ledger: added `deleteOriginals()`; library not reloaded after `unblocked`; blocked reset vs Cancel. Forge: Save after Cancel stored settings never shown. Harbor tightened the CSP against the real app. | Loom fixes everything (`2879b30`) |
| 5 | Vera (`qa-test-engineer`) | All nine UI specs. First gate run **RED** (5 failures): Detail not monotonic → Iris v5 (`6f638d8`); focus lost after blocked reset and toggle contrast → Loom (`0e155c0`). Final gate **GREEN** twice: 240 pass, 0 fail, 3 not run (manual or not forceable) (`71e947b`). | orchestrator |
| 6 | Quill (`meta-agent`) | Skills updated to match what shipped; retrospective; team validator passes. | orchestrator |

## Decisions made by the orchestrator along the way

- **Library features:** no export in v1, and single delete is deferred until the 6 s Undo window ends.
- **Display:** the printed footer stays on, and the dark-mode paper softening is on screen only.
- **Headers:** Referrer-Policy is `no-referrer`, `style-src 'self'` (no inline styles), and blob workers are not allowed.
- **Layout:** Wren's flows win layout conflicts, and the compare toggle stays in the header.
- **Editing behaviour:**
  - Adjust on a saved page saves a new page.
  - Cancel reverts the sliders to the drawing on screen.
  - Reset engine is offered only for a timeout or crash.
- **Blocked reset:** Cancel and Esc are disabled while the delete is queued.

## Evidence

- **Test gate:** `node tests/run-all.mjs` → PASS 240, FAIL 0, NOT RUN 3 (Chromium; real Netlify headers through `scripts/serve-local.py`).
- **Harness:** `bash docs/validation/harness/run-tests.sh` exits 0. All outputs are strictly binary, and ink rises with Detail and Thickness.
- **Wasm heap:** flat at 128 MiB; 0 live Mats after every job (Forge and Iris counters).
- **Not run:** Firefox and Safari, a physical print, and a screen-reader pass.
