# Photo-to-Line-Art Studio: research docs

Background research for the **Coloring Page Generator (Photo-to-Line-Art Studio)**: a computer vision app that runs entirely in the browser with **OpenCV.js** (OpenCV compiled to WebAssembly), keeps its data in **IndexedDB**, and is deployed as a **static site on Netlify**.

The user uploads a photo of a pet, a portrait or a landscape, or takes one with the webcam. The app smooths background texture while keeping edges, turns the photo into crisp black-and-white line art (with adjustable **line thickness** and **detail level**), and saves every coloring page to a library that is still there after a page refresh.

These docs are the shared context for the team of agents that will build the app. Each file covers one topic and can be read on its own.

## Index

| # | File | What it answers |
|---|------|-----------------|
| 1 | [01-opencv-js-functions-and-loading.md](01-opencv-js-functions-and-loading.md) | Which OpenCV.js functions the pipeline uses (`imread`, `cvtColor`, `bilateralFilter`, `GaussianBlur`, `Canny`, `adaptiveThreshold`, `bitwise_not`, `erode`, `dilate`, `imshow`), their exact signatures and input rules, the full line-art pipeline, how the UI sliders map to parameters, and how to load `opencv.js` and detect when it is ready. |
| 2 | [02-webassembly-memory-and-workers.md](02-webassembly-memory-and-workers.md) | Why WebAssembly makes OpenCV.js fast, why every `cv.Mat` must be `delete()`d, and how to run the pipeline in a Web Worker so the page never freezes. |
| 3 | [03-indexeddb-storage.md](03-indexeddb-storage.md) | The IndexedDB schema for originals, coloring pages (Blobs), settings and history. Covers versions and upgrades, transactions, quotas, persistence and error handling. |
| 4 | [04-netlify-deployment.md](04-netlify-deployment.md) | How to serve `opencv.js` and its Wasm from Netlify: file size, MIME types, compression, `_headers` / `netlify.toml`, caching, and deploy methods. |
| 5 | [05-troubleshooting-hangs-devtools.md](05-troubleshooting-hangs-devtools.md) | Why an app like this can hang (stuck worker, blocked DB upgrade, Wasm memory) and how a user fixes it in Chrome DevTools (Application panel → IndexedDB / Storage → Clear site data). |
| V | [validation/README.md](validation/README.md) | **How the pipeline and worker code were executed in Chromium**, the results, the bugs found and fixed, what was *not* tested, and a script to re-run everything. |

## How to read the evidence

Each file marks how its claims were established:

| Mark | Meaning |
|---|---|
| quoted / *(docs)* / ✅ | Stated in the official documentation that is linked or named in the file |
| *(build)* / 📏 | Read from, or measured on, the official `opencv.js` 4.13.0 file (10,964,323 bytes, SHA-256 `63366510…8aa0`) |
| **TESTED** / 🧪 | Executed in headless Chromium 158 and checked; see [validation/](validation/README.md) |
| 💬 | From Netlify's support forum, not its docs (weaker evidence) |
| ❓ / *unverified* | An assumption that could not be confirmed. Check it before relying on it. |

**What has been executed:** the OpenCV.js line-art pipeline (topic 1), the Web Worker and `CvEngine` client (topic 2), loading and readiness on the main thread and in a worker, and the CSP variants (topic 4). **What has not been executed:** the IndexedDB code (topic 3), an actual Netlify deploy (topic 4), and the DevTools procedures (topic 5). These are reviewed against official docs only.

## Decisions in one place

These are the decisions the research points to. Each topic file gives the reasons.

1. **Self-host a pinned build of `opencv.js`** at a versioned path such as `/vendor/opencv-4.13.0/opencv.js`. Don't hot-link `docs.opencv.org`. Cache it as `immutable` for a year. It is a 10.96 MB single file with the Wasm embedded as base64, 3.54 MB with gzip -9. Netlify compresses it automatically according to its support forum; its docs don't say so (💬). It is just above the ≤ 10 MB per-file size that Netlify staff recommend on the forum (💬), so check the first deploy (topic 4 §4.6). The fallback is a split `.js` + `.wasm` build.
2. **Run all OpenCV work in one long-lived classic Web Worker** that loads `opencv.js` with `importScripts()`. The UMD wrapper sets `self.cv` in workers. Don't use a module worker, because `importScripts` is not available there.
3. **Inside the worker, do not use `cv.imread` / `cv.imshow`.** They touch `document`, `HTMLImageElement` and `HTMLCanvasElement`, which don't exist in workers. Use `createImageBitmap` → `OffscreenCanvas` → `getImageData` → `cv.matFromImageData`. On the way out, use `ImageData` → `OffscreenCanvas.convertToBlob('image/png')`. `imread`/`imshow` are still fine on the main thread for quick previews.
4. **Downscale before processing** (long edge ≤ 2000 px by default). A 12 MP photo is 48 MB per RGBA Mat, and the Wasm heap of the official build is capped at **1 GiB**.
5. **Wrap every pipeline run in `try { … } finally { mat.delete() … }`.** Wasm memory is not garbage collected.
6. **Pipeline (tested):** `RGBA→RGB` → `bilateralFilter` (texture smoothing, edges kept) → `RGB→GRAY` → `medianBlur` → auto-threshold `Canny` and/or `adaptiveThreshold(…THRESH_BINARY_INV)` → `bitwise_or` → speck removal (`connectedComponentsWithStats`) → `dilate` (thickness) → `bitwise_not` (black lines on white paper). Settings are clamped before they reach OpenCV.
7. **IndexedDB database `line-art-studio`, version 1**, with stores `pages`, `originals`, `settings` and `history`. Store images as **Blobs**, not data URLs. Handle `onblocked` and `onversionchange` (`db.close()`), catch `QuotaExceededError`, and call `navigator.storage.persist()` once the user saves a first page.
8. **Single-threaded build.** No `SharedArrayBuffer`, so no COOP/COEP headers are needed. Concurrency comes from the worker, not from Wasm threads. **If a CSP is added, it must allow `'unsafe-eval'`** (tested: `'wasm-unsafe-eval'` alone fails).
9. **Never `await cv` directly.** On the 4.13.0 build it freezes the page (tested). Use the `onRuntimeInitialized` ready check.
10. **Every long operation gets a timeout and a "Reset engine" path** (`worker.terminate()` + respawn), and the UI documents the DevTools recovery steps.
11. **v1 build ownership and the `LineArt` pipeline/worker contract:** see [decisions/0001](decisions/0001-v1-build-ownership-and-worker-contract.md).

## Sources and how they were read

Most official documentation sites were blocked by this environment's network policy during the first research pass. Their content was read from the public GitHub source repositories the sites are built from. In the verification pass (2026-12-02), access to `docs.netlify.com`, `answers.netlify.com` and `docs.opencv.org` was enabled. Netlify claims were then checked against the live docs, and the official `opencv.js` 4.13.0 was downloaded for testing.

| Site | Source read |
|------|-------------|
| docs.opencv.org/4.13.0 JS tutorials (root, *Using OpenCV.js*, *Getting Started with Images*, *Smoothing Images*, *Morphological Transformations*, *Canny*, *Thresholding*, *Changing Colorspaces*, *Arithmetic Operations*, *Basic Operations*, *Build OpenCV.js*) | `github.com/opencv/opencv` at tag **4.13.0**, `doc/js_tutorials/**` (markdown plus the `js_assets/*.html` demo code and `utils.js`) |
| developer.mozilla.org (IndexedDB API, *Using IndexedDB*, Basic Terminology, `blocked`/`versionchange` events, `IDBDatabase.transaction`, Storage quotas and eviction, `StorageManager.estimate/persist`, WebAssembly, Concepts, `instantiateStreaming`, `WebAssembly.Memory`, *Using Web Workers*, `OffscreenCanvas`, `crossOriginIsolated`, `SharedArrayBuffer`) | `github.com/mdn/content` (`files/en-us/**/index.md`) |
| developer.chrome.com/docs/devtools/storage/indexeddb | `github.com/GoogleChrome/developer.chrome.com`, `site/en/docs/devtools/storage/indexeddb/index.md` |
| webassembly.org (home page and features table) | `github.com/WebAssembly/website` (`index.md`, `features.json`) |
| docs.netlify.com | **Live site**, Markdown versions of each page (append `.md` to the URL). Every page used is linked at the top of topic 4. Two items come only from answers.netlify.com and are marked 💬. |
| docs.opencv.org/4.13.0/opencv.js | **Live download**, used for all *(build)* facts and all tests. 10,964,323 bytes, SHA-256 `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0`. |

Earlier drafts measured the `@techstark/opencv-js@4.12.0-release.1` npm build. All build facts are now re-checked on the official 4.13.0 file, with the same findings: single file, embedded Wasm, 1 GiB heap cap, no `SharedArrayBuffer`, DOM-only `imread`/`imshow`. The pipeline and worker code **were executed** in headless Chromium 158 via Playwright, using public sample photos. The method, results, bugs found and the list of untested areas are in [validation/README.md](validation/README.md).
