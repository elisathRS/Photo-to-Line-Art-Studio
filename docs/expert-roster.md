# Expert roster: the agent team for Photo-to-Line-Art Studio

**Fixed decision:** everything runs in the browser and is deployed to **Netlify as a static site**. There are no servers, no backend and no API keys.
- **OpenCV.js** does the computer vision.
- **WebAssembly** makes it fast, and it runs inside a **Web Worker**.
- **IndexedDB** keeps the coloring-page library.

The team below is sized for that architecture: **10 agents**. The 7 you asked for are first. The 3 after them are the only extra roles a browser-only app actually needs.

## 1. The roster

| # | Agent ID | Persona | Required? | One-line job |
|---|---|---|---|---|
| 1 | `orchestrator` | **Atlas** | **Required** | Runs the team: turns the goal into a plan and tasks, routes each task to the right expert, manages hand-offs and decisions, and decides when a feature is done (all checks green). |
| 2 | `meta-agent` | **Quill** | Requested | Builds and improves the team itself: writes and versions every agent's definition and prompt, keeps them consistent with `docs/`, reviews agent output quality, and proposes roster changes. |
| 3 | `opencv-js-expert` | **Iris** | **Required** | Owns the image pipeline (`line-art.js`): bilateral smoothing, Canny / adaptive threshold, speck removal, line thickness, presets. Keeps it correct, leak-free and good-looking on real photos. |
| 4 | `wasm-expert` | **Forge** | **Required** | Owns the engine runtime: loading and pinning `opencv.js`, readiness, the Web Worker and `CvEngine` client, Wasm heap and memory budget, cancellation and restart, and performance. |
| 5 | `indexeddb-expert` | **Ledger** | **Required** | Owns local persistence (`db.js`): schema and versioned migrations, transactions, Blob storage for pages, originals and thumbnails, settings and history, quotas, persistence, export and import. |
| 6 | `ui-designer-apple-liquid-glass` | **Sable** | Requested | Designs the visual layer in an Apple "Liquid Glass" style: translucent layered materials, typography, color, iconography, motion and the design-token system, in light and dark modes. |
| 7 | `ux-designer-apple-hig` | **Wren** | Requested | Designs the experience to Apple Human Interface Guidelines principles: flows (upload/capture → adjust → save → library → print), information architecture, controls, feedback and error states, and accessibility. |
| 8 | `frontend-engineer` | **Loom** | Needed | Builds the app shell in HTML/CSS/JS: file upload and webcam capture, slider UI with live preview, library grid, print and export. Wires the UI to the engine and the DB and implements Sable's and Wren's designs. |
| 9 | `qa-test-engineer` | **Vera** | Needed | Proves it works: extends the Playwright harness in `docs/validation/` to cover the pipeline, worker, IndexedDB and UI flows, runs cross-browser and real-photo tests, and runs accessibility and performance checks. Nothing ships without a green run. |
| 10 | `netlify-release-engineer` | **Harbor** | Needed | Ships it: static `public/` layout, `netlify.toml` / `_headers` (caching, CSP with `'unsafe-eval'`), Deploy Previews, the post-deploy checks from topic 4 §4.6, and rollback. |

### Who's who

| Persona | Agent ID | Why the name |
|---|---|---|
| **Atlas** | `orchestrator` | Carries the whole project on its shoulders. |
| **Quill** | `meta-agent` | Writes the other agents: definitions, prompts, personas. |
| **Iris** | `opencv-js-expert` | The eye: computer vision. |
| **Forge** | `wasm-expert` | Where the fast, compiled engine is made and run. |
| **Ledger** | `indexeddb-expert` | Keeps the record of every page, setting and change. |
| **Sable** | `ui-designer-apple-liquid-glass` | Visual design: glass, color, depth. |
| **Wren** | `ux-designer-apple-hig` | Small, attentive and quick: the user's journey. |
| **Loom** | `frontend-engineer` | Weaves every expert's work into one app. |
| **Vera** | `qa-test-engineer` | From *verus*, "true": proves that claims hold. |
| **Harbor** | `netlify-release-engineer` | Where the finished app ships from. |

### Roles deliberately left out (and who covers the need instead)

| Role a server app would have | Why it's not needed here | Covered by |
|---|---|---|
| Backend / API engineer | There is no server and no API. | — |
| Database administrator | IndexedDB lives in each user's browser. | `indexeddb-expert` |
| DevOps / cloud / Kubernetes engineer | Netlify serves static files. There are no containers and no runtime infrastructure. | `netlify-release-engineer` |
| Secrets / API-security engineer | There are no API keys and no accounts. Photos never leave the device. | `netlify-release-engineer` (CSP, headers), `wasm-expert` (no network calls from the worker) |
| ML engineer / model trainer | Classical OpenCV algorithms; no model to train or serve. | `opencv-js-expert` |
| Separate accessibility specialist | A small app. Accessibility is built into design and verified in testing. | `ux-designer-apple-hig` (designs it), `qa-test-engineer` (verifies it) |
| Technical writer | Docs are produced by the experts that own each topic. | Topic owners + `meta-agent` (consistency) |

## 2. Skills matrix: who shares each skill

★ = **primary owner** (accountable, has the final say) · ✓ = **shares the skill** (must be competent and uses it in their own work).

Columns (persona = agent): **Atlas** = orchestrator · **Quill** = meta-agent · **Iris** = opencv-js-expert · **Forge** = wasm-expert · **Ledger** = indexeddb-expert · **Sable** = ui-designer-apple-liquid-glass · **Wren** = ux-designer-apple-hig · **Loom** = frontend-engineer · **Vera** = qa-test-engineer · **Harbor** = netlify-release-engineer.

### A. Computer vision (OpenCV.js)

| Skill | Atlas | Quill | Iris | Forge | Ledger | Sable | Wren | Loom | Vera | Harbor |
|---|---|---|---|---|---|---|---|---|---|---|
| OpenCV.js API: `cvtColor`, `bilateralFilter`, `GaussianBlur`/`medianBlur`, `Canny`, `adaptiveThreshold`, `bitwise_*`, `erode`/`dilate`, `connectedComponentsWithStats` | | | ★ | ✓ | | | | | ✓ | |
| Line-art tuning: parameter ↔ slider mapping, presets, visual quality judgement | | | ★ | | | ✓ | ✓ | | ✓ | |
| `cv.Mat` lifecycle: `delete()` in `finally`, no leaks, safe views of `mat.data` | | | ★ | ✓ | | | | | ✓ | |
| Image I/O off the DOM: `matFromImageData`, `ImageData`, `OffscreenCanvas` (no `imread`/`imshow` in the worker) | | | ★ | ✓ | | | | ✓ | | |
| Image downscaling, EXIF orientation, color spaces (RGBA in the browser) | | | ★ | ✓ | | | | ✓ | | |

### B. WebAssembly runtime and concurrency

| Skill | Atlas | Quill | Iris | Forge | Ledger | Sable | Wren | Loom | Vera | Harbor |
|---|---|---|---|---|---|---|---|---|---|---|
| Loading `opencv.js`, readiness (`onRuntimeInitialized`; never bare `await cv`) | | | ✓ | ★ | | | | ✓ | ✓ | |
| Web Workers: classic worker, `importScripts`, `postMessage`, transferables (`ImageBitmap`) | | | ✓ | ★ | ✓ | | | ✓ | ✓ | |
| Job protocol: ids, timeouts, cancel = `terminate()` + respawn, error reporting (`exceptionFromPtr`) | ✓ | | ✓ | ★ | | | | ✓ | ✓ | |
| Wasm memory: linear heap, 1 GiB cap, budget, heap monitoring (`HEAPU8`) | | | ✓ | ★ | | | | | ✓ | |
| Performance profiling (Performance panel, job timings, debounced previews) | | | ✓ | ★ | | | | ✓ | ✓ | |
| Build variants: single-file vs `--disable_single_file`, SIMD and threads (and when COOP/COEP would be needed) | | | ✓ | ★ | | | | | | ✓ |

### C. Persistence (IndexedDB and storage)

| Skill | Atlas | Quill | Iris | Forge | Ledger | Sable | Wren | Loom | Vera | Harbor |
|---|---|---|---|---|---|---|---|---|---|---|
| Schema design, object stores, indexes, versioned migrations (`onupgradeneeded`) | | | | | ★ | | | | ✓ | |
| Transactions: atomic multi-store writes, no non-IDB `await` inside, abort/error handling | | | | | ★ | | | ✓ | ✓ | |
| Blob storage, thumbnails, object URLs (`createObjectURL`/`revokeObjectURL`) | | | | | ★ | | | ✓ | | |
| Multi-tab safety: `onblocked`, `onversionchange` → `close()`, `VersionError` | | | | | ★ | | ✓ | ✓ | ✓ | |
| Storage API: quotas, `estimate()`, `persist()`, eviction (Safari 7-day rule), `QuotaExceededError` | | | | | ★ | | ✓ | | ✓ | |
| Export / import backup of the library (zip of PNGs + JSON) | | | | | ★ | | ✓ | ✓ | ✓ | |

### D. Design (Apple style)

| Skill | Atlas | Quill | Iris | Forge | Ledger | Sable | Wren | Loom | Vera | Harbor |
|---|---|---|---|---|---|---|---|---|---|---|
| Liquid Glass visual language: translucent layered materials, depth, highlights, motion | | | | | | ★ | ✓ | ✓ | | |
| Visual system: typography (system font stack), color, light/dark mode, design tokens (CSS custom properties) | | | | | | ★ | ✓ | ✓ | | |
| Apple Human Interface Guidelines: clarity, deference, hierarchy, consistency, platform conventions | | | | | | ✓ | ★ | ✓ | | |
| Interaction and flow design: capture → adjust → save → library → print; empty, loading and error states | ✓ | | | | | ✓ | ★ | ✓ | ✓ | |
| Accessibility: contrast (also over glass), `prefers-reduced-transparency` / `-motion`, keyboard, VoiceOver/ARIA, touch targets | | | | | | ✓ | ★ | ✓ | ✓ | |
| Microcopy: errors that name the fix (blocked DB, timeout, storage full) | | | ✓ | ✓ | ✓ | | ★ | ✓ | | |
| Print layout for coloring pages (A4/Letter, margins, line weight on paper) | | | ✓ | | | ✓ | ★ | ✓ | ✓ | |
| Own icon set (no Apple-proprietary assets such as SF Symbols, whose licence covers Apple platforms only) | | | | | | ★ | | ✓ | | ✓ |

### E. Web platform engineering

| Skill | Atlas | Quill | Iris | Forge | Ledger | Sable | Wren | Loom | Vera | Harbor |
|---|---|---|---|---|---|---|---|---|---|---|
| Vanilla HTML/CSS/JS (ES modules for app code), responsive layout | | | | ✓ | ✓ | ✓ | | ★ | ✓ | |
| CSS `backdrop-filter` glass effects with graceful fallback and performance budget | | | | | | ✓ | | ★ | ✓ | |
| Media input: `<input type=file>`, `getUserMedia` webcam, `createImageBitmap` | | | ✓ | ✓ | | | ✓ | ★ | ✓ | |
| Secure-context requirements (HTTPS for camera and `persist()`) | | | | ✓ | ✓ | | | ★ | | ✓ |
| Offline / service worker (optional, later) | ✓ | | | ✓ | ✓ | | | ★ | ✓ | ✓ |

### F. Quality and testing

| Skill | Atlas | Quill | Iris | Forge | Ledger | Sable | Wren | Loom | Vera | Harbor |
|---|---|---|---|---|---|---|---|---|---|---|
| Playwright browser tests; extending `docs/validation/harness` (docs-extracted code) | | | ✓ | ✓ | ✓ | | | ✓ | ★ | ✓ |
| Image-output checks: binary output, ink coverage, monotonic sliders, contact sheets | | | ✓ | | | | | | ★ | |
| Cross-browser testing (Chromium, Firefox, WebKit/Safari, iOS) | | | | ✓ | ✓ | | | ✓ | ★ | |
| Accessibility audits (axe, keyboard and screen-reader passes) | | | | | | ✓ | ✓ | ✓ | ★ | |
| Chrome DevTools debugging: Application → IndexedDB / Storage, workers, memory, Network | | | ✓ | ✓ | ✓ | | | ✓ | ★ | ✓ |
| Regression gate: "nothing merges without a green run" | ✓ | | | | | | | | ★ | ✓ |

### G. Deployment (Netlify static hosting)

| Skill | Atlas | Quill | Iris | Forge | Ledger | Sable | Wren | Loom | Vera | Harbor |
|---|---|---|---|---|---|---|---|---|---|---|
| `netlify.toml` / `_headers`, publish directory, Git-based deploys and Deploy Previews | | | | | | | | | ✓ | ★ |
| Caching strategy: versioned `/vendor/opencv-X/` immutable; HTML/JS `max-age=0` | | | | ✓ | | | | ✓ | | ★ |
| Security headers: CSP (`'unsafe-eval'` required by opencv.js), `nosniff`, `Permissions-Policy: camera=(self)` | | | | ✓ | | | | ✓ | ✓ | ★ |
| Large-asset risk: 10.96 MB `opencv.js` vs Netlify's ≤ 10 MB forum advice; split-build fallback | | | | ✓ | | | | | | ★ |
| Post-deploy verification (`curl -I`, SHA-256 of `opencv.js`, DevTools Network) and rollback | | | | | | | | | ✓ | ★ |

### H. Team operation

| Skill | Atlas | Quill | Iris | Forge | Ledger | Sable | Wren | Loom | Vera | Harbor |
|---|---|---|---|---|---|---|---|---|---|---|
| Planning, task decomposition, routing, dependency tracking | ★ | ✓ | | | | | | | | |
| Decision records and keeping `docs/` as the single source of truth | ★ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Evidence discipline: mark facts as docs / measured / tested / unverified (as in `docs/README.md`) | ✓ | ★ | ✓ | ✓ | ✓ | | | ✓ | ✓ | ✓ |
| Agent definition and prompt engineering, persona consistency (all ten personas) | ✓ | ★ | | | | | | | | |
| Evaluating agent output and running agent retrospectives | ✓ | ★ | | | | | | | ✓ | |
| Git workflow: branches, PRs, reviews, commit hygiene | ★ | | ✓ | ✓ | ✓ | | | ✓ | ✓ | ✓ |

## 3. Skill counts at a glance

| Agent | ★ Primary | ✓ Shared | Main hand-offs |
|---|---|---|---|
| **Atlas** (`orchestrator`) | 3 | 7 | everyone |
| **Quill** (`meta-agent`) | 3 | 2 | Atlas, all agent definitions |
| **Iris** (`opencv-js-expert`) | 5 | 15 | Forge (worker contract), Vera (image checks), Sable/Wren (presets) |
| **Forge** (`wasm-expert`) | 6 | 18 | Iris, Loom (engine API), Harbor (build variant, CSP) |
| **Ledger** (`indexeddb-expert`) | 6 | 11 | Loom (library UI), Wren (storage UX), Vera |
| **Sable** (`ui-designer-apple-liquid-glass`) | 3 | 9 | Wren, Loom (tokens and components) |
| **Wren** (`ux-designer-apple-hig`) | 5 | 9 | Sable, Loom, Vera (a11y) |
| **Loom** (`frontend-engineer`) | 5 | 27 | almost everyone. This is the integration point. |
| **Vera** (`qa-test-engineer`) | 6 | 27 | everyone; owns the merge gate |
| **Harbor** (`netlify-release-engineer`) | 5 | 10 | Forge, Vera, Atlas |

The counts are computed from the matrices above: 47 skills, each with exactly one primary owner.

## 4. Ownership of the existing research docs

| Doc | Owner | Reviewers |
|---|---|---|
| [01 OpenCV.js functions & loading](01-opencv-js-functions-and-loading.md) | **Iris** | **Forge**, **Vera** |
| [02 WebAssembly, memory & workers](02-webassembly-memory-and-workers.md) | **Forge** | **Iris**, **Loom** |
| [03 IndexedDB storage](03-indexeddb-storage.md) | **Ledger** | **Loom**, **Vera** |
| [04 Netlify deployment](04-netlify-deployment.md) | **Harbor** | **Forge** |
| [05 Troubleshooting & DevTools](05-troubleshooting-hangs-devtools.md) | **Vera** | **Wren** (user-facing wording), **Ledger**, **Forge** |
| [validation/](validation/README.md) | **Vera** | **Iris**, **Forge** |
| this roster | **Atlas** | **Quill** |

## 5. Open items the team inherits on day one

From the validation and verification passes:
1. Tune the presets on real pet, portrait and landscape photos. The pet preset was too sparse on the test photo. (**Iris**, **Sable**, **Wren**, **Vera**)
2. Test closed outlines for coloring (a `MORPH_CLOSE` step is untested). (**Iris**)
3. Execute the IndexedDB code; it has been reviewed but not run. (**Ledger**, **Vera**)
4. Run tests in Firefox, Safari/WebKit and iOS, and with real 12 MP+ photos and the webcam. (**Vera**)
5. On the first Netlify deploy, settle the ❓ items: 11 MB file upload, `.wasm` MIME, compression, ETags. (**Harbor**)
6. Liquid Glass on the web: check contrast and `backdrop-filter` performance on low-end devices, with a `prefers-reduced-transparency` fallback. (**Sable**, **Loom**, **Vera**)

## Built as Claude Code agents and skills

This roster is implemented as project subagents in [`.claude/agents/`](../.claude/agents/) (one file per agent id) and project skills in [`.claude/skills/`](../.claude/skills/) (one folder per matrix row, 47 in total, in table order). Each agent's `skills:` list is generated from its ★ and ✓ marks above. The one exception is Vera: preloading is capped at 32 skills, so `offline-service-worker` is left out of her list (it's still invocable). How the team works is explained in [`CLAUDE.md`](../CLAUDE.md). Change this table and the agent files together (Quill's job).
