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

## Decisions in one place

These are the decisions the research points to. Each topic file gives the reasons.

1. **Self-host a pinned build of `opencv.js`** at a versioned path such as `/vendor/opencv-4.12.0/opencv.js`. Don't hot-link `docs.opencv.org`. Cache it as `immutable` for a year. It is a ~10.9 MB single file with the Wasm embedded as base64, and Netlify serves it as ~3.5 MB gzip (or smaller with Brotli).
2. **Run all OpenCV work in one long-lived classic Web Worker** that loads `opencv.js` with `importScripts()`. The UMD wrapper sets `self.cv` in workers. Don't use a module worker, because `importScripts` is not available there.
3. **Inside the worker, do not use `cv.imread` / `cv.imshow`.** They touch `document`, `HTMLImageElement` and `HTMLCanvasElement`, which don't exist in workers. Use `createImageBitmap` → `OffscreenCanvas` → `getImageData` → `cv.matFromImageData`. On the way out, use `ImageData` → `OffscreenCanvas.convertToBlob('image/png')`. `imread`/`imshow` are still fine on the main thread for quick previews.
4. **Downscale before processing** (long edge ≤ 2000 px by default). A 12 MP photo is 48 MB per RGBA Mat, and the Wasm heap of the official build is capped at **1 GiB**.
5. **Wrap every pipeline run in `try { … } finally { mat.delete() … }`.** Wasm memory is not garbage collected.
6. **Pipeline:** `RGBA→RGB` → `bilateralFilter` (texture smoothing, edges kept) → `RGB→GRAY` → `GaussianBlur` → `Canny` and/or `adaptiveThreshold(…THRESH_BINARY_INV)` → `bitwise_or` → `dilate` (thicker lines) or `erode` → `bitwise_not` (black lines on white paper).
7. **IndexedDB database `line-art-studio`, version 1**, with stores `pages`, `originals`, `settings` and `history`. Store images as **Blobs**, not data URLs. Handle `onblocked` and `onversionchange` (`db.close()`), catch `QuotaExceededError`, and call `navigator.storage.persist()` once the user saves a first page.
8. **Single-threaded build.** No `SharedArrayBuffer`, so no COOP/COEP headers are needed. Concurrency comes from the worker, not from Wasm threads.
9. **Every long operation gets a timeout and a "Reset engine" path** (`worker.terminate()` + respawn), and the UI documents the DevTools recovery steps.

## Sources and how they were read

This environment's network policy blocked direct access to `docs.opencv.org`, `developer.mozilla.org`, `webassembly.org`, `developer.chrome.com` and `docs.netlify.com`. The same official content was read from the public GitHub source repositories those sites are built from:

| Site | Source read |
|------|-------------|
| docs.opencv.org/4.13.0 JS tutorials (root, *Using OpenCV.js*, *Getting Started with Images*, *Smoothing Images*, *Morphological Transformations*, *Canny*, *Thresholding*, *Changing Colorspaces*, *Arithmetic Operations*, *Basic Operations*, *Build OpenCV.js*) | `github.com/opencv/opencv` at tag **4.13.0**, `doc/js_tutorials/**` (markdown plus the `js_assets/*.html` demo code and `utils.js`) |
| developer.mozilla.org (IndexedDB API, *Using IndexedDB*, Basic Terminology, `blocked`/`versionchange` events, `IDBDatabase.transaction`, Storage quotas and eviction, `StorageManager.estimate/persist`, WebAssembly, Concepts, `instantiateStreaming`, `WebAssembly.Memory`, *Using Web Workers*, `OffscreenCanvas`, `crossOriginIsolated`, `SharedArrayBuffer`) | `github.com/mdn/content` (`files/en-us/**/index.md`) |
| developer.chrome.com/docs/devtools/storage/indexeddb | `github.com/GoogleChrome/developer.chrome.com`, `site/en/docs/devtools/storage/indexeddb/index.md` |
| webassembly.org (home page and features table) | `github.com/WebAssembly/website` (`index.md`, `features.json`) |
| docs.netlify.com | **Not reachable, and not published on GitHub.** Netlify facts in topic 4 come from prior knowledge and are marked **[verify]**. |

Empirical checks were run on the `@techstark/opencv-js@4.12.0-release.1` npm build, a repackaging of the official `opencv.js` (the 4.13.0 file itself is only on docs.opencv.org, which was blocked). These checks measured file size, gzip size, the UMD/worker wrapper, Wasm memory limits, and the `imread`/`imshow`/`matFromImageData` implementations. The example pipeline code was **not executed**: running downloaded third-party code was not permitted in this environment. Treat the code as reviewed against the documented signatures, not as tested.
