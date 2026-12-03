# 2. WebAssembly, `cv.Mat` memory, and Web Workers

> Sources: webassembly.org (home page and `features.json`); MDN *WebAssembly*, *WebAssembly concepts*, `WebAssembly.instantiateStreaming()`, `WebAssembly.Memory`, *Using Web Workers*, `Worker.terminate()`, `OffscreenCanvas`, `Window.crossOriginIsolated`, `SharedArrayBuffer`; OpenCV.js *Introduction*, *Using OpenCV.js*, *Basic Operations*, *Build OpenCV.js*. Items marked *(build)* were read from the official `https://docs.opencv.org/4.13.0/opencv.js`. Items marked **TESTED** were executed in headless Chromium 158; see [validation/README.md](validation/README.md).

## 2.1 What WebAssembly is and why it makes OpenCV.js fast

- webassembly.org: "WebAssembly (abbreviated *Wasm*) is a **binary instruction format for a stack-based virtual machine**. Wasm is designed as a portable compilation target for programming languages." It is "encoded in a size- and load-time-efficient binary format" and "aims to execute at native speed by taking advantage of common hardware capabilities."
- Safety: Wasm "describes a memory-safe, sandboxed execution environment… When embedded in the web, WebAssembly will enforce the same-origin and permissions security policies of the browser."
- MDN: "a low-level assembly-like language that brings near-native performance to the web. It serves as a compilation target for languages like C/C++." It is "designed to complement and run alongside JavaScript."
- MDN Concepts:
  - **Module**: "a WebAssembly binary that has been compiled by the browser into executable machine code… stateless… can be explicitly shared between windows and workers."
  - **Memory**: "A growable buffer that contains the linear array of bytes read and written by WebAssembly's low-level memory access instructions."
  - **Instance**: "A Module paired with all the state it uses at runtime including Memories, Tables, and imported values."
  - "Given a WebAssembly instance, JavaScript code can synchronously call its exports, which are exposed as normal JavaScript functions."
- Emscripten (MDN): "more than a compiler — it is a full toolchain… it can also generate the necessary JavaScript 'glue' code for loading and running the module."

**Why this matters for OpenCV.js.** OpenCV's C++ image kernels (bilateral filter, Canny, morphology) are compiled ahead of time with Emscripten/LLVM into Wasm. They run as statically typed machine code over a flat byte array (linear memory), with no JS object allocation, no dynamic type checks and no garbage-collection pauses inside the hot loops. JavaScript only calls the exported functions through Embind glue. The JS ↔ Wasm call overhead is paid **once per OpenCV call, not once per pixel**, so a whole-image `bilateralFilter` is a single call that loops over millions of pixels in native-like code. Rule of thumb for agents: **never write per-pixel loops in JS when an OpenCV function exists.**

### SIMD and threads

webassembly.org feature table (`features.json`):

| Feature | Chrome | Firefox | Safari |
|---|---|---|---|
| Fixed-width SIMD (phase 5) | 91 | 89 | 16.4 |
| Threads (phase 4) | 74 | 79 | 14.1 (iOS 14.5) |
| Bulk memory (phase 5) | 75 | 79 | 15 |

- The OpenCV docs (*Build OpenCV.js*) still describe `--simd` and `--threads` as optional builds. They note that threads "only works in browser" and that the default thread count is the number of logical cores. The prebuilt docs file is the plain Wasm build.
- *(build)* The 4.13.0 prebuilt `opencv.js` contains **no `SharedArrayBuffer` use** (0 occurrences in the file) and allocates a normal (non-shared) `WebAssembly.Memory`. It is **single-threaded**.
- Threaded Wasm needs `SharedArrayBuffer`, which requires a **cross-origin isolated** page (`Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: require-corp`; see MDN `crossOriginIsolated`). **This app does not need these headers** with the default build. Keep it that way unless a threaded build is adopted, because COEP also breaks loading cross-origin images that lack CORS/CORP.

### Loading Wasm and MIME types
- MDN `WebAssembly.instantiateStreaming()`: "If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a `TypeError`." This matters only if you deploy a **separate `.wasm` file** (`--disable_single_file` builds). Emscripten glue falls back to `ArrayBuffer` instantiation in some builds, but don't rely on it (see [topic 4](04-netlify-deployment.md)).
- *(build)* The prebuilt `opencv.js` embeds the Wasm binary as a `data:application/octet-stream;base64,…` string inside the JS file (10,964,323 bytes total for 4.13.0). There is no separate `.wasm` request, so no Wasm MIME issue arises.

## 2.2 Why every `cv.Mat` must be deleted

From OpenCV.js *Using OpenCV.js*:

> "You have to call delete method of cv.Mat to free memory allocated in Emscripten's heap. Please refer to Memory management of Emscripten for details."

*Basic Operations*: "Don't forget to delete cv.Mat when you don't want to use it any more." The same note covers `cv.MatVector` and "the Mat you get from MatVector".

Why:
1. A `cv.Mat` JS object is a **small handle**. The pixel buffer is allocated by C++ (`malloc`/`new`) inside the Wasm **linear memory**, which is one big `ArrayBuffer`.
2. The JS garbage collector can see the handle but not the C++ allocation. Collecting the handle **does not free** the pixels. Only `mat.delete()` runs the C++ destructor.
3. MDN `WebAssembly.Memory`: it is "a resizable `ArrayBuffer`… that holds raw bytes"; `grow()` adds 64 KiB pages and "**detaches the previous `buffer`**". Any `mat.data` `Uint8Array` view you kept becomes invalid after the heap grows. Copy data out (`new Uint8ClampedArray(mat.data)`) before doing more OpenCV work.
4. *(build)* The 4.13.0 build creates `new WebAssembly.Memory({ initial: INITIAL_TOTAL_MEMORY/64KiB, maximum: 1073741824/64KiB })`. The heap grows on demand and **cannot exceed 1 GiB**. **TESTED:** `cv.HEAPU8.length` was **128 MiB** right after start-up in Chromium. *Unverified:* what happens at the 1 GiB limit. The expected behaviour is that allocation fails and OpenCV throws, and that the module may be unusable until the worker is restarted. Restarting the worker is the safe recovery either way.

Memory budget for this app (8-bit images):

| Image | RGBA Mat | RGB Mat | Gray Mat |
|---|---|---|---|
| 12 MP phone photo (4000×3000) | 48 MB | 36 MB | 12 MB |
| Downscaled to 2000×1500 | 12 MB | 9 MB | 3 MB |

The pipeline in topic 1 holds about 10–12 Mats at once (estimate; some are single-channel). That is a few hundred MB at full 12 MP, versus well under 100 MB at 2000 px. **TESTED:** 40 consecutive jobs on a 4000×3000 input downscaled to 2000×1500 kept the heap at a flat 128 MiB, so it never needed to grow. **Re-run 2026-12-03** with the revised docs/01 pipeline (which receives the full 12 MP image and resizes inside the heap): the heap grew **once** to 256 MiB on the first job, then stayed flat for all 40, a one-time peak and not a leak. The production worker (§2.4) downscales **before** the pipeline and stayed at a flat 128 MiB over 40 × 12 MP jobs. If you leak just the RGBA + RGB Mats on every slider change, a 12 MP photo exhausts the 1 GiB heap in about 12 regenerations. Hence:

- **Downscale first** (default long edge 2000 px; offer 3000 px "print quality").
- **Track and delete in `finally`** (the `M()` registry pattern in topic 1). Delete kernels (`getStructuringElement`, `cv.Mat.ones`) too.
- Don't create Mats in a loop without deleting them. Reuse `dst` Mats across slider changes, or simply allocate and free per run.
- `cv.Size`, `cv.Point` and `cv.Scalar` are plain JS value objects and need no delete. `Mat`, `MatVector` and other C++ class instances do.
- In debug builds, log the heap size after each run to catch leaks: `cv.HEAPU8.length` (exported by 4.13.0, **TESTED**). It should stay flat after warm-up, as it did in the test.

## 2.3 Run the heavy work in a Web Worker

MDN *Using Web Workers*:
- "Web Workers are a simple means for web content to run scripts in background threads. The worker thread can perform tasks **without interfering with the user interface**."
- "You can't directly manipulate the DOM from inside a worker… But you can use a large number of items available under `window`, including… data storage mechanisms like **IndexedDB**."
- "Data is sent between workers and the main thread via a system of messages — both sides send their messages using the `postMessage()` method… The data is copied rather than shared." It can also be "**transferred** (moved)."
- `importScripts()` "lets them import scripts… This is done synchronously." It throws `NETWORK_ERROR` if the script can't be loaded.
- "If you need to immediately terminate a running worker from the main thread, you can do so by calling the worker's `terminate` method." A runtime error in the worker fires the worker's `error` event (an `ErrorEvent`).

MDN `OffscreenCanvas`: "Rendering operations can also be run inside a worker context, allowing you to run some tasks in a separate thread and avoid heavy work on the main thread."

A `bilateralFilter` with d=9 on a multi-megapixel image can take **hundreds of milliseconds to several seconds**. On the main thread that freezes scrolling, slider dragging and the webcam preview. In a worker, the UI stays responsive and can show a spinner and a Cancel button.

> **v1 production code lives in `public/`** (see §2.4). The two code blocks in this section are the **reference snippets** that `docs/validation/harness/run-tests.sh` extracts and executes; they are kept unchanged so the harness stays a stable baseline. The production worker and `CvEngine` follow the same rules (readiness branch order, timeout ordering, terminate-and-respawn) and add stale-result dropping, a preview size, status events and typed errors.

### Architecture

```
Main thread (UI)                                    Worker (cv-worker.js, classic)
────────────────                                    ──────────────────────────────
<input type=file> / getUserMedia frame              importScripts('/vendor/opencv-4.13.0/opencv.js')
  │ createImageBitmap(blob, {resizeWidth…})          wait for runtime → postMessage({type:'ready'})
  │ postMessage({type:'process', id, bitmap,
  │              settings}, [bitmap])  ──transfer──▶ OffscreenCanvas(w,h).getContext('2d')
  │                                                   drawImage(bitmap); bitmap.close()
  │                                                   getImageData → cv.matFromImageData
  │                                                   lineArt(...)  (topic 1)
  │                                                   OffscreenCanvas.putImageData(result)
  │                                                   convertToBlob({type:'image/png'})
  │   ◀──── postMessage({type:'done', id, blob, w, h, ms})
  │ URL.createObjectURL(blob) → <img> preview
  │ save Blob + settings to IndexedDB (topic 3)
```

Worker skeleton:

```js
// cv-worker.js (classic worker: new Worker('/cv-worker.js'))
importScripts('/vendor/opencv-4.13.0/opencv.js', '/js/line-art.js'); // line-art.js defines lineArt(cv, imageData, s)

let cvReady = new Promise((res) => {
  if (self.cv && self.cv.Mat) res();
  else if (self.cv instanceof Promise) self.cv.then((c) => { self.cv = c; res(); });
  else self.cv.onRuntimeInitialized = res;
});
cvReady.then(() => postMessage({ type: 'ready' }));

self.onmessage = async ({ data: msg }) => {
  if (msg.type !== 'process') return;
  await cvReady;
  const t0 = performance.now();
  try {
    const { bitmap, settings } = msg;
    const c = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const input = ctx.getImageData(0, 0, c.width, c.height);
    const out = lineArt(self.cv, input, settings);       // returns ImageData, Mats already deleted
    const oc = new OffscreenCanvas(out.width, out.height);
    oc.getContext('2d').putImageData(out, 0, 0);
    const blob = await oc.convertToBlob({ type: 'image/png' });
    postMessage({ type: 'done', id: msg.id, blob, width: out.width, height: out.height, ms: performance.now() - t0 });
  } catch (err) {
    const message = typeof err === 'number' && self.cv.exceptionFromPtr
      ? self.cv.exceptionFromPtr(err).msg     // OpenCV C++ exceptions arrive as numeric pointers
      : String(err && err.message || err);
    postMessage({ type: 'error', id: msg.id, message });
  }
};
```

**TESTED:** this worker code was run as written (extracted from this file by the test harness) with `/js/line-art.js` from topic 1. OpenCV C++ exceptions arrive as numbers in this build. `cv.exceptionFromPtr` exists in 4.13.0 and turned them into readable messages, for example `OpenCV(4.13.0) …thresh.cpp:1909: error: (-215:Assertion failed) blockSize % 2 == 1 && blockSize > 1 in function 'adaptiveThreshold'`. After that error the same worker processed the next job normally.

Main-thread client with timeout, cancellation and restart:

```js
class CvEngine {
  constructor() { this.spawn(); }
  spawn() {
    this.worker = new Worker('/cv-worker.js');
    this.ready = new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('OpenCV load timeout')), 30000);
      this.worker.addEventListener('message', (e) => { if (e.data.type === 'ready') { clearTimeout(t); res(); } });
      this.worker.addEventListener('error', (e) => { clearTimeout(t); rej(e); });
    });
    this.pending = new Map();
    this.worker.addEventListener('message', ({ data }) => {
      const p = this.pending.get(data.id); if (!p) return;
      this.pending.delete(data.id); clearTimeout(p.timer);
      data.type === 'done' ? p.resolve(data) : p.reject(new Error(data.message));
    });
  }
  async process(file, settings, timeoutMs = 60000) {
    await this.ready;
    const bitmap = await createImageBitmap(file);   // decodes off the main thread
    const id = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);                     // take this job out first, so restart() doesn't reject it as 'cancelled'
        reject(new Error('Processing timed out'));
        this.restart();
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.worker.postMessage({ type: 'process', id, bitmap, settings }, [bitmap]);   // transfer, no copy
    });
  }
  restart() {                // "Cancel" or "Reset engine": also frees the whole Wasm heap
    this.worker.terminate();
    for (const p of this.pending.values()) { clearTimeout(p.timer); p.reject(new Error('cancelled')); }
    this.spawn();
  }
}
```

**TESTED:** ready after about 0.5 s. 75 jobs completed across 5 photos, 3 presets, two sweeps and a 12 MP input. Error rejection works, as does the timeout → `terminate()` → respawn path: the next job succeeded about 0.5 s later. **Bug found and fixed by the test:** in the first version the timeout called `restart()` first, and that rejected the timed-out job with `'cancelled'` instead of `'Processing timed out'`. The code above is the fixed version and was re-tested.

Design rules:
- **One long-lived worker.** Loading and compiling ~11 MB of JS/Wasm is the expensive part, so don't spawn a worker per image.
- **Use a classic worker**, not `{ type: 'module' }`, because module workers have no `importScripts` and `opencv.js` is UMD, not an ES module.
- **Transfer, don't copy:** `ImageBitmap` and `ArrayBuffer` go in the transfer list. A `Blob` is cheap to post (it is a handle).
- **Debounce slider changes** (~250 ms) and drop stale results (compare `id` with the latest request). Consider a fast low-res preview (long edge 800 px) while dragging, then full resolution on release.
- **Cancellation = `terminate()` + respawn.** A running Wasm call cannot be interrupted any other way. Respawning also wipes any leaked heap.
- **Webcam:** `getUserMedia` → `<video>` → `createImageBitmap(video)` on "Capture", then process the still. Don't run bilateral on every video frame.
- `createImageBitmap(file, { imageOrientation: 'from-image' })` respects EXIF rotation for phone photos (default in current browsers).
- The worker can also write to IndexedDB directly (MDN lists IndexedDB as available in workers). Keeping DB access on the main thread in one module (topic 3) is simpler to reason about, and the posted Blob is cheap.

## 2.4 v1 production engine: `public/cv-worker.js` + `public/js/engine.js`

Owner: Forge (`wasm-expert`). Contract with the pipeline: [decision 0001](decisions/0001-v1-build-ownership-and-worker-contract.md) (`self.LineArt.process(cv, imageData, settings) → ImageData`).

### Files
- `public/vendor/opencv-4.13.0/opencv.js`: the official file, 10,964,323 bytes, SHA-256 `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0` (the same value `run-tests.sh` checks). **Never edited.** An upgrade means a new versioned folder, a new SHA-256 in the harness and a header check by Harbor.
- `public/cv-worker.js`: a classic worker. It runs `importScripts('/vendor/opencv-4.13.0/opencv.js')`, then `importScripts('/js/line-art.js')`, then uses the tested readiness branch order. The ready promise resolves with `undefined`, **never with `cv`**: `cv` has a `then()` that resolves to itself, so `resolve(cv)` loops forever, just like `await cv`.
- `public/js/engine.js`: an ES module exporting `CvEngine`, `EngineError` and `ENGINE_DEFAULTS`.

### Worker pipeline (per job, one job at a time)
1. Input: a `Blob`/`File` (decoded in the worker with `createImageBitmap(blob, {imageOrientation:'from-image'})`), a **transferred** `ImageBitmap`, or an `ImageData` (copied).
2. Photos larger than 4096 px on the long edge are first shrunk by the browser (`createImageBitmap` `resizeQuality:'high'`). This keeps under canvas-area limits (Safari ❓ untested).
3. `OffscreenCanvas` → `getImageData`, then `cv.resize(..., INTER_AREA)` to long edge ≤ `maxSide` (2000 full, 800 preview, hard cap 2000). Every Mat is deleted in `finally`.
4. Blobs carry a `sourceKey`. The worker keeps **one** decoded ≤ 2000 px copy (≤ 12 MB), so slider re-runs and previews skip the decode.
5. `LineArt.process(cv, imageData, {...settings, maxSide})` → `ImageData` → `OffscreenCanvas.convertToBlob({type:'image/png'})`. Since `line-art.js` v4, the pipeline **finds lines at a fixed long edge of `LineArt.ANALYSIS_SIDE` = 800 px** and scales the line map up to the output size, so job cost is almost independent of `maxSide` above 800.
6. There is no `imread`/`imshow`. Every `process` message gets exactly one reply: `done`, `error` or `skipped`.

### Message protocol
| Direction | Message |
|---|---|
| main → worker | `{type:'process', id, source, sourceKey?, settings, maxSide}` (an ImageBitmap goes in the transfer list) |
| main → worker | `{type:'skip', id}`: drop a queued, not-yet-started (stale) job |
| main → worker | `{type:'stats', id}` |
| worker → main | `{type:'ready', ms, heapBytes}` |
| worker → main | `{type:'load-error', message}`: opencv.js or line-art.js failed to load |
| worker → main | `{type:'done', id, blob, width, height, ms, heapBytes, sourceWidth, sourceHeight}` |
| worker → main | `{type:'error', id, kind, message}`, with `kind` ∈ `decode`, `input`, `opencv`, `pipeline`, `fatal` (how `opencv` is decided: see "Error kinds" below) |
| worker → main | `{type:'skipped', id}` / `{type:'stats', id, heapBytes, cachedSource}` |
| worker → main | `{type:'fatal', message}`: Emscripten `abort()` via `cv.onAbort` (❓ not triggered in tests) |

### `CvEngine` API (for Loom)
```js
import { CvEngine, EngineError } from './engine.js';
const engine = new CvEngine({ onStatus }); // optional: workerUrl, loadTimeoutMs 30000, jobTimeoutMs 30000,
                                           // maxSide 2000, previewMaxSide 800, recycleHeapBytes 512 MiB
engine.addEventListener('status', (e) => e.detail); // { state, previous, reason, error, heapBytes }
engine.state;                     // 'loading' | 'ready' | 'busy' | 'error'
engine.heapBytes;                 // last reported cv.HEAPU8.length
await engine.ready(timeoutMs);    // follows restarts; rejects on load failure or after timeoutMs
const { blob, width, height, ms } = await engine.process(source, settings, { preview, maxSide, timeoutMs, supersede });
engine.cancel();                  // terminate + respawn; pending jobs reject AbortError 'cancelled'
engine.restart();                 // same, for "Reset engine" / "Retry"; then await engine.ready()
engine.dispose();                 // terminate for good
```
- **Start early.** Construct the engine on page load, not on the first Generate.
- **Sources:** `ImageBitmap`s are **transferred**, so they are unusable afterwards. Pass the original `File`/`Blob` for repeated runs: posting it is cheap, and its decode is cached in the worker.
- **Stale dropping:** `supersede` defaults to `true`. A new job makes every older pending supersede-job reject at once with `StaleResultError`, and the worker skips those jobs if they haven't started. A job that is already running finishes, but its result is ignored. Use `supersede:false` for jobs that must all complete (batch, save). Debouncing (~250 ms) is the UI's job.
- **Timeouts:** `jobTimeoutMs` counts from when the job is posted to a **ready** worker, so the time spent downloading opencv.js does not count. On timeout the engine removes the job first, rejects it with `TimeoutError 'Processing timed out'`, then restarts (the tested order from §2.3).
- **Recycling:** after any `error` except `decode`/`input`, or when the heap passes `recycleHeapBytes`, the engine restarts the worker as soon as it is idle (status `loading` with reason `error`/`heap`). A worker `error`/`messageerror` event after ready counts as a crash: pending jobs reject with kind `crash`, and the engine respawns.
- **Preview must match the page (dependency on `line-art.js`):** keep `previewMaxSide` (default 800) **≥ `LineArt.ANALYSIS_SIDE`** (800 in v4). At or above that size the preview and the saved 2000 px page are analysed at the same 800 px, so they show the same lines. Below it, the preview is analysed at a smaller size and stops matching the page. If Iris changes `ANALYSIS_SIDE`, Forge must raise `previewMaxSide` with it (comment at `engine.js` `ENGINE_DEFAULTS.previewMaxSide`).
- **Error kinds:** the worker labels a pipeline failure `opencv` if it is a raw numeric OpenCV exception, has `kind:'opencv'` or `name:'OpenCVError'` (what `line-art.js` v4 throws), or its message carries OpenCV's own text (`OpenCV(4.x) …: error: (-215:…)`). Anything else from the pipeline is `pipeline`. Since v4, `kind:'opencv'` normally comes **from the pipeline itself**; the worker's text check is the fallback, so the label stays right whatever `line-art.js` does. Errors in the worker's own `cv.resize` are always `opencv`.
- **Load watchdog:** after `loadTimeoutMs` the state becomes `error` (reason `load-timeout`), but the worker is kept, so a slow download can still finish and switch to `ready`.

Status `reason` values: `start`, `cancel`, `restart`, `timeout`, `error`, `heap`, `crash` (with `loading`); `load-error`, `load-timeout`, `crash` (with `error`); `null` for `ready`/`busy`.

Errors (all `instanceof EngineError`; switch on `.name`, then `.kind`):

| `name` | `message` / `kind` | UI action (copy owned by Wren) |
|---|---|---|
| `StaleResultError` | kind `stale` | ignore silently |
| `AbortError` | `'cancelled'`, kind = reason (`cancel`, `restart`, `timeout`, `disposed`…) | ignore silently |
| `TimeoutError` | `'Processing timed out'`, kind `timeout` | case C: "taking too long" + Reset engine |
| `TimeoutError` | `'OpenCV load timeout'`, kind `load-timeout` | case A: "didn't load" + Retry (`restart()`) |
| `EngineError` | kind `load` | case A + Retry |
| `EngineError` | kind `decode` | "This file type can't be opened here…" |
| `EngineError` | kind `input`, `opencv`, `pipeline`, `crash`, `fatal` | generic failure + Try again; engine already recycles |

### Tested (🧪, 2026-12-02, headless Chromium via pre-installed Playwright, served from `public/` by a static server)
Stub pipeline (a scratch `line-art.js` with the same contract plus test hooks), **28/28 pass**:
- ready in 418 ms;
- 512 px job in 43 ms;
- 12 MP Blob → 2000×1500 in 263 ms; preview 800×600 in 62 ms (cached decode);
- `ImageBitmap` transferred (caller's `width` becomes 0); `ImageData` input works;
- main-thread worst timer gap: 10 ms during a 12 MP job, 15 ms while the worker spun for 2 s;
- `cancel()` rejected within 4 ms, and the new worker was ready 543 ms later;
- timeout → `'Processing timed out'` → restart → next job OK;
- 6 rapid jobs → 5 `StaleResultError` + 1 result, with the pipeline running only once;
- OpenCV assertion → kind `opencv` with the readable message → recycle → next job OK;
- decode failure → kind `decode` with no restart;
- uncloneable settings → kind `input`; crash → kind `crash` → respawn;
- `line-art.js` 404 → kind `load`; never-ready worker → `TimeoutError` at 800 ms;
- **40 × 12 MP jobs (20 cached Blob, 20 transferred bitmaps): heap a flat 128 MiB, live `cv.Mat` count 0 after every job (206 created / 206 deleted).**

Real `public/js/line-art.js` **v4** (Iris, SHA-256 `4696eb3fff48e5f1bd60369c14871f70cad58f0034e380fea708deeea97f9e62`, `ANALYSIS_SIDE` 800), 🧪 2026-12-03, **14/14 pass** (the original 10 plus 4 new):
- the original 10: ready in 420 ms; 15 jobs (5 photos × 3 presets) complete and strictly 0/255; 12 MP Blob → 2000×1500 in **392 ms** (v1 pipeline: 719 ms); preview 800×600 in 167 ms (cached decode); `ImageBitmap` transfer and `ImageData` input; main-thread worst timer gap 13 ms; heap a flat **128 MiB over 20 × 12 MP jobs**;
- new: 1600×1200 full job, 5 warm runs 153–168 ms, **median 163 ms** (Iris measured about 170 ms);
- new: a real OpenCV assertion (`adaptiveThreshold` with an even blockSize, injected by a scratch wrapper around the real `cv-worker.js`) thrown as a number inside v4 → `EngineError` kind `opencv` with the readable `OpenCV(4.13.0) … (-215:Assertion failed) blockSize % 2 == 1 …` message;
- new: the same failure rethrown as a plain `Error` with only OpenCV's text → kind `opencv` from the worker's text check. **Negative control:** with the old `typeof err === 'number'` rule this check fails (kind `pipeline`, 13/14);
- new: after both faults the engine recycles and the next real job succeeds.

Timings are headless Chromium in this container and are relative only. The first 512 px job (267 ms) includes warm-up.

Not tested: Firefox, Safari, real devices, a real `abort()`, the behaviour at the 1 GiB cap (❓). The production code is **not** extracted by `run-tests.sh`; it needs its own app test in `tests/` (Vera).
