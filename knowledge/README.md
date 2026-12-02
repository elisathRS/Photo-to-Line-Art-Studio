# Agent knowledge

Every agent in [`.claude/agents/`](../.claude/agents/) has its own folder here:

```
knowledge/<agent-id>/
  docs/       notes taken from the official documentation, each with its source link
  examples/   two or three small worked examples of what good looks like
```

Each agent file has a **Before you answer** section. It tells the agent to read every file in its folder first and prefer that over memory.

## Evidence marks
These are the same marks CLAUDE.md uses:

| Mark | Meaning |
|---|---|
| ✅ | from the docs |
| 📏 | measured |
| 🧪 | executed |
| 💬 | from the forum |
| ❓ | unverified |

Quotes in `docs/` are copied from the cited page. Paraphrases say so.

## Run the examples
```bash
bash knowledge/_tools/fetch-deps.sh
```
```bash
node knowledge/_tools/run-examples.mjs
```
- **`fetch-deps.sh`** puts the pinned opencv.js 4.13.0 (SHA-256 checked) and axe-core 4.14.1 into `knowledge/.cache/`. That folder is git-ignored.
- **`run-examples.mjs`** serves the folder on localhost, with `.wasm` served as `application/wasm`.
  - It finds every runnable example:
    - `*.html`, opened in Chromium;
    - `*.pw.mjs` and `*.test.mjs`, run with Node and Playwright;
    - `*.test.py`, run with Python.
  - It writes [`_tools/report.json`](_tools/report.json).
  - Add an agent id as a filter to run one folder only, e.g. `node knowledge/_tools/run-examples.mjs wasm-expert`.

## Contents and results
Last full run: 2026-12-02, Chromium 158, Node 22. **24/24 runnable examples pass, 201/201 checks** 🧪.

| Agent | Docs notes (sources) | Examples (runnable: checks passed) |
|---|---|---|
| `opencv-js-expert` (Iris) | 6 notes from docs.opencv.org 4.13.0: loading opencv.js, cv.Mat and delete(), Canny, contours, perspective warp, adaptive threshold | Canny edges 5/5 · contours + perspective warp 6/6 · adaptive threshold under uneven light 4/4 |
| `wasm-expert` (Forge) | 5 notes from webassembly.org and MDN: modules and instances, streaming instantiation, memory, Web Workers and transfer, the `application/wasm` MIME type | instantiateStreaming + MIME 7/7 · memory.grow detach 8/8 · module to worker + transfer 6/6 |
| `indexeddb-expert` (Ledger) | 7 notes from MDN and the Chrome DevTools IndexedDB page: open and versions, transactions, stores and indexes, Blobs, onblocked and versionchange, quotas, DevTools | open/upgrade/migrate 8/8 · atomic save with Blobs + index 7/7 · blocked upgrade 6/6 |
| `ui-designer-apple-liquid-glass` (Sable) | 6 notes from Apple HIG and MDN: materials, color and dark mode, typography, icons, motion and layout, backdrop-filter and user preferences | glass toolbar + fallbacks 8/8 · contrast over glass 15/15 · original icon set 21/21 |
| `ux-designer-apple-hig` (Wren) | 5 notes from Apple HIG: accessibility, writing, alerts and feedback, loading and onboarding, sliders, buttons, sheets and printing | save + library flow (document) · copy lint 11/11 · accessible detail slider 11/11 |
| `frontend-engineer` (Loom) | 5 notes from MDN: ES modules, file input, camera and secure contexts, ImageBitmap, Blobs and object URLs, print CSS (@page), motion and transparency preferences | file → preview 8/8 · latest result wins 4/4 · print page (A4 PDF) 5/5 |
| `qa-test-engineer` (Vera) | 5 notes from Playwright, axe-core and Chrome DevTools, plus our harness | IndexedDB persists across reload 5/5 · ink coverage 8/8 · axe scan bad vs good 6/6 |
| `netlify-release-engineer` (Harbor) | 5 notes from docs.netlify.com and MDN: netlify.toml, custom headers, caching, security headers, Deploy Previews, shadowing and rollback | netlify.toml rules 12/12 · post-deploy verification + CSP in Chromium 4/4 |
| `orchestrator` (Atlas) | 4 notes from the Claude Code docs: subagents and context, parallel, chain and background, the Agent() allowlist and nesting, CLAUDE.md memory | feature plan checked against CLAUDE.md ownership 7/7 · hand-off routing (document) · decision record (document) |
| `meta-agent` (Quill) | 4 notes from the Claude Code docs: subagent file format, skills format, preloading and the 32 limit, retrospectives | sample agent · sample skill · validator for the real `.claude/` team, models and personalities 19/19 |

## What isn't proven here
- **A real Netlify deploy.** Harbor's example emulates Netlify's header rules on a local server and checks the CSP in Chromium. Production behaviour must be checked with `netlify-release-engineer/examples/02-verify-deploy.sh` on a Deploy Preview.
- **Real cameras, real printers, real quota exhaustion, and Safari/Firefox.** Only Chromium runs here.
- **The SF Symbols licence text.** It isn't on any page we could fetch, so it's marked ❓. The conservative rule stays: no Apple symbols or icons.
- **The documents themselves.** The design and process examples (flows, hand-off, decision record) aren't runnable. Their machine-checkable parts are: the plan by `01-check-plan.test.py`, the copy by `02-copy-lint.test.mjs`, and the agent and skill samples by `03-validate-team.test.py`.

## Findings while building this
1. **`docs/03-indexeddb-storage.md` bug.** Its transaction helper rejects with `tx.error` inside `onerror`. That value is still `null` at that moment, so callers get `reject(null)`. Fix: reject with `e.target.error`. 🧪 `indexeddb-expert/examples/02-atomic-save-blobs-index.html`. Owner: Ledger.
2. **CSP needs `data:` in `connect-src`.** The single-file opencv.js `fetch()`es its Wasm from a `data:` URL. 🧪 `netlify-release-engineer/examples/02-verify-deploy.pw.mjs`. This matches docs/04, which already recommends `connect-src 'self' data:`.
3. **MDN vs reality on CSP.** MDN says `'wasm-unsafe-eval'` covers WebAssembly, but opencv.js 4.13.0 still needs `'unsafe-eval'` (tested in docs/04).
4. **Never resolve a Promise with `cv`.** `cv` is a thenable, so `resolve(cv)` hangs. Resolve `{ cv }` instead. 🧪 `_tools/example-kit.js` and all OpenCV examples.
5. **`createImageBitmap` orientation.** `imageOrientation` defaults to `from-image`, so EXIF rotation is applied without extra code (MDN).
