# Expert roster: the agent team for Photo-to-Line-Art Studio

**Fixed decision:** everything runs in the browser and is deployed to **Netlify as a static site**. There are no servers, no backend and no API keys.
- **OpenCV.js** does the computer vision.
- **WebAssembly** makes it fast, and it runs inside a **Web Worker**.
- **IndexedDB** keeps the coloring-page library.

The team below is sized for that architecture: **10 agents**. The 7 you asked for are first. The 3 after them are the only extra roles a browser-only app actually needs.

## 1. The roster

| # | Agent ID | Persona | Required? | One-line job |
|---|---|---|---|---|
| 1 | `orchestrator` | — | **Required** | Runs the team: turns the goal into a plan and tasks, routes each task to the right expert, manages hand-offs and decisions, and decides when a feature is done (all checks green). |
| 2 | `meta-agent` | — | Requested | Builds and improves the team itself: writes and versions every agent's definition and prompt, keeps them consistent with `docs/`, reviews agent output quality, and proposes roster changes. |
| 3 | `opencv-js-expert` | — | **Required** | Owns the image pipeline (`line-art.js`): bilateral smoothing, Canny / adaptive threshold, speck removal, line thickness, presets. Keeps it correct, leak-free and good-looking on real photos. |
| 4 | `wasm-expert` | — | **Required** | Owns the engine runtime: loading and pinning `opencv.js`, readiness, the Web Worker and `CvEngine` client, Wasm heap and memory budget, cancellation and restart, and performance. |
| 5 | `indexeddb-expert` | — | **Required** | Owns local persistence (`db.js`): schema and versioned migrations, transactions, Blob storage for pages, originals and thumbnails, settings and history, quotas, persistence, export and import. |
| 6 | `ui-designer-apple-liquid-glass` | **Sable** | Requested | Designs the visual layer in an Apple "Liquid Glass" style: translucent layered materials, typography, color, iconography, motion and the design-token system, in light and dark modes. |
| 7 | `ux-designer-apple-hig` | **Wren** | Requested | Designs the experience to Apple Human Interface Guidelines principles: flows (upload/capture → adjust → save → library → print), information architecture, controls, feedback and error states, and accessibility. |
| 8 | `frontend-engineer` | — | Needed | Builds the app shell in HTML/CSS/JS: file upload and webcam capture, slider UI with live preview, library grid, print and export. Wires the UI to the engine and the DB and implements Sable's and Wren's designs. |
| 9 | `qa-test-engineer` | — | Needed | Proves it works: extends the Playwright harness in `docs/validation/` to cover the pipeline, worker, IndexedDB and UI flows, runs cross-browser and real-photo tests, and runs accessibility and performance checks. Nothing ships without a green run. |
| 10 | `netlify-release-engineer` | — | Needed | Ships it: static `public/` layout, `netlify.toml` / `_headers` (caching, CSP with `'unsafe-eval'`), Deploy Previews, the post-deploy checks from topic 4 §4.6, and rollback. |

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

Columns: **Orch** = orchestrator · **Meta** = meta-agent · **CV** = opencv-js-expert · **Wasm** = wasm-expert · **IDB** = indexeddb-expert · **Sable** = ui-designer-apple-liquid-glass · **Wren** = ux-designer-apple-hig · **FE** = frontend-engineer · **QA** = qa-test-engineer · **Rel** = netlify-release-engineer.

### A. Computer vision (OpenCV.js)

| Skill | Orch | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Rel |
|---|---|---|---|---|---|---|---|---|---|---|
| OpenCV.js API: `cvtColor`, `bilateralFilter`, `GaussianBlur`/`medianBlur`, `Canny`, `adaptiveThreshold`, `bitwise_*`, `erode`/`dilate`, `connectedComponentsWithStats` | | | ★ | ✓ | | | | | ✓ | |
| Line-art tuning: parameter ↔ slider mapping, presets, visual quality judgement | | | ★ | | | ✓ | ✓ | | ✓ | |
| `cv.Mat` lifecycle: `delete()` in `finally`, no leaks, safe views of `mat.data` | | | ★ | ✓ | | | | | ✓ | |
| Image I/O off the DOM: `matFromImageData`, `ImageData`, `OffscreenCanvas` (no `imread`/`imshow` in the worker) | | | ★ | ✓ | | | | ✓ | | |
| Image downscaling, EXIF orientation, color spaces (RGBA in the browser) | | | ★ | ✓ | | | | ✓ | | |

### B. WebAssembly runtime and concurrency

| Skill | Orch | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Rel |
|---|---|---|---|---|---|---|---|---|---|---|
| Loading `opencv.js`, readiness (`onRuntimeInitialized`; never bare `await cv`) | | | ✓ | ★ | | | | ✓ | ✓ | |
| Web Workers: classic worker, `importScripts`, `postMessage`, transferables (`ImageBitmap`) | | | ✓ | ★ | ✓ | | | ✓ | ✓ | |
| Job protocol: ids, timeouts, cancel = `terminate()` + respawn, error reporting (`exceptionFromPtr`) | ✓ | | ✓ | ★ | | | | ✓ | ✓ | |
| Wasm memory: linear heap, 1 GiB cap, budget, heap monitoring (`HEAPU8`) | | | ✓ | ★ | | | | | ✓ | |
| Performance profiling (Performance panel, job timings, debounced previews) | | | ✓ | ★ | | | | ✓ | ✓ | |
| Build variants: single-file vs `--disable_single_file`, SIMD and threads (and when COOP/COEP would be needed) | | | ✓ | ★ | | | | | | ✓ |

### C. Persistence (IndexedDB and storage)

| Skill | Orch | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Rel |
|---|---|---|---|---|---|---|---|---|---|---|
| Schema design, object stores, indexes, versioned migrations (`onupgradeneeded`) | | | | | ★ | | | | ✓ | |
| Transactions: atomic multi-store writes, no non-IDB `await` inside, abort/error handling | | | | | ★ | | | ✓ | ✓ | |
| Blob storage, thumbnails, object URLs (`createObjectURL`/`revokeObjectURL`) | | | | | ★ | | | ✓ | | |
| Multi-tab safety: `onblocked`, `onversionchange` → `close()`, `VersionError` | | | | | ★ | | ✓ | ✓ | ✓ | |
| Storage API: quotas, `estimate()`, `persist()`, eviction (Safari 7-day rule), `QuotaExceededError` | | | | | ★ | | ✓ | | ✓ | |
| Export / import backup of the library (zip of PNGs + JSON) | | | | | ★ | | ✓ | ✓ | ✓ | |

### D. Design (Apple style)

| Skill | Orch | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Rel |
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

| Skill | Orch | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Rel |
|---|---|---|---|---|---|---|---|---|---|---|
| Vanilla HTML/CSS/JS (ES modules for app code), responsive layout | | | | ✓ | ✓ | ✓ | | ★ | ✓ | |
| CSS `backdrop-filter` glass effects with graceful fallback and performance budget | | | | | | ✓ | | ★ | ✓ | |
| Media input: `<input type=file>`, `getUserMedia` webcam, `createImageBitmap` | | | ✓ | ✓ | | | ✓ | ★ | ✓ | |
| Secure-context requirements (HTTPS for camera and `persist()`) | | | | ✓ | ✓ | | | ★ | | ✓ |
| Offline / service worker (optional, later) | ✓ | | | ✓ | ✓ | | | ★ | ✓ | ✓ |

### F. Quality and testing

| Skill | Orch | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Rel |
|---|---|---|---|---|---|---|---|---|---|---|
| Playwright browser tests; extending `docs/validation/harness` (docs-extracted code) | | | ✓ | ✓ | ✓ | | | ✓ | ★ | ✓ |
| Image-output checks: binary output, ink coverage, monotonic sliders, contact sheets | | | ✓ | | | | | | ★ | |
| Cross-browser testing (Chromium, Firefox, WebKit/Safari, iOS) | | | | ✓ | ✓ | | | ✓ | ★ | |
| Accessibility audits (axe, keyboard and screen-reader passes) | | | | | | ✓ | ✓ | ✓ | ★ | |
| Chrome DevTools debugging: Application → IndexedDB / Storage, workers, memory, Network | | | ✓ | ✓ | ✓ | | | ✓ | ★ | ✓ |
| Regression gate: "nothing merges without a green run" | ✓ | | | | | | | | ★ | ✓ |

### G. Deployment (Netlify static hosting)

| Skill | Orch | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Rel |
|---|---|---|---|---|---|---|---|---|---|---|
| `netlify.toml` / `_headers`, publish directory, Git-based deploys and Deploy Previews | | | | | | | | | ✓ | ★ |
| Caching strategy: versioned `/vendor/opencv-X/` immutable; HTML/JS `max-age=0` | | | | ✓ | | | | ✓ | | ★ |
| Security headers: CSP (`'unsafe-eval'` required by opencv.js), `nosniff`, `Permissions-Policy: camera=(self)` | | | | ✓ | | | | ✓ | ✓ | ★ |
| Large-asset risk: 10.96 MB `opencv.js` vs Netlify's ≤ 10 MB forum advice; split-build fallback | | | | ✓ | | | | | | ★ |
| Post-deploy verification (`curl -I`, SHA-256 of `opencv.js`, DevTools Network) and rollback | | | | | | | | | ✓ | ★ |

### H. Team operation

| Skill | Orch | Meta | CV | Wasm | IDB | Sable | Wren | FE | QA | Rel |
|---|---|---|---|---|---|---|---|---|---|---|
| Planning, task decomposition, routing, dependency tracking | ★ | ✓ | | | | | | | | |
| Decision records and keeping `docs/` as the single source of truth | ★ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Evidence discipline: mark facts as docs / measured / tested / unverified (as in `docs/README.md`) | ✓ | ★ | ✓ | ✓ | ✓ | | | ✓ | ✓ | ✓ |
| Agent definition and prompt engineering, persona consistency (Sable, Wren) | ✓ | ★ | | | | | | | | |
| Evaluating agent output and running agent retrospectives | ✓ | ★ | | | | | | | ✓ | |
| Git workflow: branches, PRs, reviews, commit hygiene | ★ | | ✓ | ✓ | ✓ | | | ✓ | ✓ | ✓ |

## 3. Skill counts at a glance

| Agent | ★ Primary | ✓ Shared | Main hand-offs |
|---|---|---|---|
| `orchestrator` | 3 | 7 | everyone |
| `meta-agent` | 3 | 2 | orchestrator, all agent definitions |
| `opencv-js-expert` | 5 | 15 | wasm-expert (worker contract), qa (image checks), Sable/Wren (presets) |
| `wasm-expert` | 6 | 18 | opencv-js-expert, frontend (engine API), release (build variant, CSP) |
| `indexeddb-expert` | 6 | 11 | frontend (library UI), Wren (storage UX), qa |
| `ui-designer-apple-liquid-glass` (Sable) | 3 | 9 | Wren, frontend (tokens and components) |
| `ux-designer-apple-hig` (Wren) | 5 | 9 | Sable, frontend, qa (a11y) |
| `frontend-engineer` | 5 | 27 | almost everyone. This is the integration point. |
| `qa-test-engineer` | 6 | 27 | everyone; owns the merge gate |
| `netlify-release-engineer` | 5 | 10 | wasm-expert, qa, orchestrator |

The counts are computed from the matrices above: 47 skills, each with exactly one primary owner.

## 4. Ownership of the existing research docs

| Doc | Owner | Reviewers |
|---|---|---|
| [01 OpenCV.js functions & loading](01-opencv-js-functions-and-loading.md) | `opencv-js-expert` | `wasm-expert`, `qa-test-engineer` |
| [02 WebAssembly, memory & workers](02-webassembly-memory-and-workers.md) | `wasm-expert` | `opencv-js-expert`, `frontend-engineer` |
| [03 IndexedDB storage](03-indexeddb-storage.md) | `indexeddb-expert` | `frontend-engineer`, `qa-test-engineer` |
| [04 Netlify deployment](04-netlify-deployment.md) | `netlify-release-engineer` | `wasm-expert` |
| [05 Troubleshooting & DevTools](05-troubleshooting-hangs-devtools.md) | `qa-test-engineer` | `ux-designer-apple-hig` (user-facing wording), `indexeddb-expert`, `wasm-expert` |
| [validation/](validation/README.md) | `qa-test-engineer` | `opencv-js-expert`, `wasm-expert` |
| this roster | `orchestrator` | `meta-agent` |

## 5. Open items the team inherits on day one

From the validation and verification passes:
1. Tune the presets on real pet, portrait and landscape photos. The pet preset was too sparse on the test photo. (`opencv-js-expert`, Sable, Wren, `qa-test-engineer`)
2. Test closed outlines for coloring (a `MORPH_CLOSE` step is untested). (`opencv-js-expert`)
3. Execute the IndexedDB code; it has been reviewed but not run. (`indexeddb-expert`, `qa-test-engineer`)
4. Run tests in Firefox, Safari/WebKit and iOS, and with real 12 MP+ photos and the webcam. (`qa-test-engineer`)
5. On the first Netlify deploy, settle the ❓ items: 11 MB file upload, `.wasm` MIME, compression, ETags. (`netlify-release-engineer`)
6. Liquid Glass on the web: check contrast and `backdrop-filter` performance on low-end devices, with a `prefers-reduced-transparency` fallback. (Sable, `frontend-engineer`, `qa-test-engineer`)
