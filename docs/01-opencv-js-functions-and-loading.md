# 1. OpenCV.js: functions, the line-art pipeline, and loading

> Sources: OpenCV 4.13.0 JS tutorials (`opencv/opencv@4.13.0:doc/js_tutorials`): *Using OpenCV.js*, *Getting Started with Images*, *Changing Colorspaces*, *Smoothing Images*, *Image Thresholding*, *Canny Edge Detection*, *Morphological Transformations*, *Arithmetic Operations on Images*, *Basic Operations*, `js_assets/utils.js` and the `js_assets/*.html` demos. Implementation details marked *(build)* were read from the source of the official `https://docs.opencv.org/4.13.0/opencv.js` (10,964,323 bytes, SHA-256 `63366510…8aa0`). Items marked **TESTED** were executed in headless Chromium; see [validation/README.md](validation/README.md).

**Legend used in this file:** *(docs)* or quoted = stated in the official OpenCV documentation · *(build)* = read from the opencv.js 4.13.0 source · **TESTED** = executed and checked in a browser · *unverified* = an assumption that was not checked.

## 1.1 What OpenCV.js is

> "OpenCV.js is a JavaScript binding for selected subset of OpenCV functions for the web platform… OpenCV.js leverages Emscripten to compile OpenCV functions into asm.js or WebAssembly targets, and provides a JavaScript APIs for web application to access them." (*Introduction to OpenCV.js*)

All functions live on a global `cv` object. Images are `cv.Mat` objects whose pixel memory lives **inside the WebAssembly heap**, not the JS heap (see [topic 2](02-webassembly-memory-and-workers.md)).

Key image conventions (*Getting Started with Images*):

- "Because canvas only support 8-bit RGBA image with continuous storage, the cv.Mat type is cv.CV_8UC4." Images read in the browser are **RGBA**, not BGR as in native OpenCV.
- Use `COLOR_RGBA2*` / `COLOR_RGB2*` conversion codes, not `BGR`.

## 1.2 Function reference for this app

Signatures are exactly as documented in the 4.13.0 tutorials. `dst` is always an already-created `cv.Mat` (usually `new cv.Mat()`) that the function fills in.

### `cv.imread(imageSource)` → `cv.Mat` (main thread only)
- `imageSource`: "canvas element or id, or img element or id."
- Returns "mat with channels stored in RGBA order" (`CV_8UC4`).
- *(build)* The implementation calls `document.getElementById`, `document.createElement("canvas")` and `instanceof HTMLImageElement`, so it **throws in a Web Worker**. **TESTED:** `ReferenceError: HTMLImageElement is not defined`. In a worker, use `cv.matFromImageData(imageData)` instead. Its implementation is just `new cv.Mat(h, w, cv.CV_8UC4)` + `mat.data.set(imageData.data)`.

### `cv.imshow(canvasSource, mat)` (main thread only)
- `canvasSource`: "canvas element or id."
- Depth scaling: 8-bit unsigned is shown as is; 16U/32S are divided by 256; 32F is multiplied by 255.
- *(build)* Requires `canvas instanceof HTMLCanvasElement`, so it **does not work in a worker or on an `OffscreenCanvas`**. **TESTED:** `ReferenceError: HTMLCanvasElement is not defined`. In a worker, build `new ImageData(new Uint8ClampedArray(rgbaMat.data), cols, rows)` and `putImageData` on an `OffscreenCanvas`. For grayscale, convert with `COLOR_GRAY2RGBA` first. This is exactly what the docs describe imshow doing internally.

### `cv.matFromImageData(imageData)` → `cv.Mat` (`CV_8UC4`)
The documented way to build a Mat from canvas `ImageData`. Use it in the worker.

### `cv.cvtColor(src, dst, code, dstCn = 0)`
- "For RGB → Gray conversion we use the code cv.COLOR_RGBA2GRAY."
- The app uses `cv.COLOR_RGBA2RGB` (required before `bilateralFilter`), `cv.COLOR_RGB2GRAY` and `cv.COLOR_GRAY2RGBA` (for output to canvas).

### `cv.bilateralFilter(src, dst, d, sigmaColor, sigmaSpace, borderType = cv.BORDER_DEFAULT)`: smooth texture, keep edges
- `src`: "source **8-bit or floating-point, 1-channel or 3-channel** image." **RGBA (4-channel) is not accepted.** **TESTED:** a `CV_8UC4` input throws, and the same call with `CV_8UC3` succeeds. The official demo first does `cv.cvtColor(src, src, cv.COLOR_RGBA2RGB, 0)`.
- `d`: "diameter of each pixel neighborhood… If it is non-positive, it is computed from sigmaSpace."
- `sigmaColor`: larger means "farther colors within the pixel neighborhood will be mixed together, resulting in larger areas of semi-equal color."
- `sigmaSpace`: larger means "farther pixels will influence each other as long as their colors are close enough."
- Docs guidance: "If they are small (< 10), the filter will not have much effect, whereas if they are large (> 150), they will have a very strong effect, making the image look 'cartoonish'. **Large filters (d > 5) are very slow**, so it is recommended to use d=5 for real-time applications, and perhaps d=9 for offline applications that need heavy noise filtering."
- Why it fits this app: "highly effective in noise removal while keeping edges sharp. But the operation is slower compared to other filters." This is the "smooth background textures while preserving edges" step (fur, grass, skin pores, bark).
- Demo values: `cv.bilateralFilter(src, dst, 9, 75, 75, cv.BORDER_DEFAULT)`.
- `src` and `dst` must be **different Mats**. OpenCV's bilateral filter rejects in-place use *(from the OpenCV C++ API reference, not the JS tutorial; the pipeline never calls it in place, so this was not separately tested)*.

### `cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0, borderType = cv.BORDER_DEFAULT)`
- `ksize` is a `new cv.Size(w, h)`; sizes must be odd.
- "if both sigmas are zeros, they are computed from ksize.width and ksize.height… it is recommended to specify all of ksize, sigmaX, and sigmaY."
- A standard way to denoise grayscale before Canny. The tested pipeline uses `medianBlur(5)` at this step instead, because it flattened fur and grass texture better while keeping edges. `GaussianBlur(5×5)` is a valid, slightly softer alternative.

### `cv.medianBlur(src, dst, ksize)` (used in the pipeline)
- `ksize` "must be odd and greater than 1". "Highly effective against salt-and-pepper noise", which makes it useful to remove isolated specks from the adaptive-threshold output.

### `cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)`
- `image`: "8-bit input image" (pass grayscale). `edges`: "single channels 8-bit image." Edges come out **white (255) on black (0)**.
- Hysteresis: gradients above `threshold2` (maxVal) are sure edges, those below `threshold1` (minVal) are discarded, and those in between are kept only if they connect to sure edges. "It is very important that we have to select minVal and maxVal accordingly."
- `L2gradient = true` uses `sqrt(Gx²+Gy²)` ("more accurate"). The default uses `|Gx|+|Gy|`.
- The tutorial's *Theory* section lists Gaussian noise reduction as stage 1. In practice, blur the image yourself first. The pipeline below uses bilateral filtering plus `medianBlur`.
- Demo values: `cv.Canny(src, dst, 50, 100, 3, false)`.

### `cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)`
- `src`: "source **8-bit single-channel** image."
- `adaptiveMethod`: `cv.ADAPTIVE_THRESH_MEAN_C` or `cv.ADAPTIVE_THRESH_GAUSSIAN_C`.
- `thresholdType`: "must be either cv.THRESH_BINARY or cv.THRESH_BINARY_INV."
- `blockSize`: "size of a pixel neighborhood… 3, 5, 7, and so on" (odd, > 1).
- `C`: "constant subtracted from the mean or weighted mean… Normally, it is positive but may be zero or negative."
- Why it fits: it computes a threshold per region, so it works "for images with varying illumination" (shadows across a face or a pet). It gives a hand-drawn, sketchy line style, while Canny gives thin contour lines.
- Demo: `cv.adaptiveThreshold(src, dst, 200, cv.ADAPTIVE_THRESH_GAUSSIAN_C, cv.THRESH_BINARY, 3, 2)`.

### `cv.bitwise_not(src, dst)` (and `bitwise_or`, `bitwise_and`)
- Inverts each bit, so 0↔255 on a binary image. Used in the official *Arithmetic Operations* demo: `cv.bitwise_not(mask, maskInv)`.
- The app uses it to turn **white-lines-on-black** (Canny/threshold output) into **black-lines-on-white** paper. `cv.bitwise_or(a, b, dst)` merges the Canny and adaptive-threshold line maps.

### `cv.erode(src, dst, kernel, anchor = new cv.Point(-1, -1), iterations = 1, borderType = cv.BORDER_CONSTANT, borderValue = cv.morphologyDefaultBorderValue())`
### `cv.dilate(src, dst, kernel, anchor = new cv.Point(-1, -1), iterations = 1, borderType = cv.BORDER_CONSTANT, borderValue = cv.morphologyDefaultBorderValue())`
- Erosion: "the thickness or size of the foreground object decreases or simply white region decreases." Dilation: "increases the white region." The docs say: "Always try to keep foreground in white."
- So **apply morphology while lines are white on black (before `bitwise_not`)**. `dilate` thickens lines and `erode` thins them. If you apply it after inversion, the roles swap: `erode` thickens black lines.
- `kernel` comes from `cv.Mat.ones(5, 5, cv.CV_8U)` (rectangle) or from:

### `cv.getStructuringElement(shape, ksize, anchor = new cv.Point(-1, -1))`
- `shape`: `cv.MORPH_RECT`, `cv.MORPH_ELLIPSE` or `cv.MORPH_CROSS`. An **ellipse** kernel gives rounder, more natural strokes than a square.
- The kernel is a `cv.Mat` and **must be deleted** as well.

### `cv.morphologyEx(src, dst, op, kernel, …)` (optional cleanup)
- `cv.MORPH_OPEN` (erode then dilate) "is useful in removing noise". `cv.MORPH_CLOSE` (dilate then erode) is "useful in closing small holes", which helps close gaps in outlines so regions are colorable.

### `cv.connectedComponentsWithStats(image, labels, stats, centroids, connectivity, ltype)` (speck removal)
- Not covered by the JS tutorials. It comes from the OpenCV C++ API, and the 4.13.0 opencv.js exports it (**TESTED**: `typeof cv.connectedComponentsWithStats === 'function'`, used in the pipeline). It labels each connected blob of white pixels. `stats.intAt(i, cv.CC_STAT_AREA)` gives blob *i*'s pixel count, so blobs smaller than a threshold can be erased.

### Mat basics (*Basic Operations*)
- Create: `new cv.Mat()`, `new cv.Mat(rows, cols, type)`, `new cv.Mat(rows, cols, type, new cv.Scalar(...))`, `cv.Mat.zeros(...)`, `cv.Mat.ones(...)`, `cv.matFromArray(...)`.
- "**Don't forget to delete cv.Mat when you don't want to use it any more.**" The same applies to `cv.MatVector`, and to Mats obtained from a `MatVector`.
- Also: `mat.rows`, `mat.cols`, `mat.type()`, `mat.channels()`, `mat.data` (a `Uint8Array` view into Wasm memory), `mat.clone()`, `mat.roi(rect)`.
- Other helpers seen in the API: `cv.resize(src, dst, dsize, fx, fy, interpolation)` (use `cv.INTER_AREA` to downscale) and `cv.countNonZero`.

## 1.3 The line-art pipeline

> **Status: TESTED.** The code below was executed in headless Chromium 158 (Playwright 1.63) against the official `https://docs.opencv.org/4.13.0/opencv.js`, inside the Web Worker from topic 2, on public sample photos. Results and how to reproduce them are in [validation/README.md](validation/README.md). "Tested" means: it runs without errors, frees its memory, returns a strictly black-and-white image of the expected size, and responds to the sliders as documented. Whether the drawings look good enough for a coloring book is a visual judgement. The contact sheet in the validation folder lets you judge that yourself.

```
 photo (RGBA, CV_8UC4)
   │ downscale long edge ≤ maxSide (cv.resize, INTER_AREA)         ← memory / speed
   │ cvtColor RGBA2RGB                                              ← bilateral needs 1 or 3 channels (tested: RGBA throws)
   │ bilateralFilter d=7, σ=40..130, 1–2 passes                     ← "smooth textures, keep edges"
   │ cvtColor RGB2GRAY
   │ medianBlur 5                                                   ← flatten leftover texture before edge detection
   ├── Canny(lo, hi) with thresholds from the image median ("auto Canny") → white contour lines
   └── adaptiveThreshold(MEAN_C, THRESH_BINARY_INV, block 9, C)              → white sketch lines
   │ bitwise_or                                       → combined white-on-black line map
   │ connectedComponentsWithStats → drop blobs < minArea px            ← remove specks
   │ dilate(ellipse k×k)                              ← LINE THICKNESS
   │ bitwise_not                                      → black lines on white paper
   ▼ CV_8UC1 → GRAY2RGBA → ImageData → PNG Blob (OffscreenCanvas.convertToBlob in the worker)
```

Reference implementation (`line-art.js`, loaded by the worker):

```js
// settings: { detail: 1..10, thickness: 1..5, style: 'contour'|'sketch'|'both', maxSide: 2000 }
function lineArt(cv, imageData, s) {
  const detail = Math.min(10, Math.max(1, Math.round(s.detail)));        // clamp: bad input must not reach OpenCV
  const thickness = Math.min(5, Math.max(1, Math.round(s.thickness)));
  const mats = [];
  const M = (m) => (mats.push(m), m);                                      // register for cleanup
  try {
    let src = M(cv.matFromImageData(imageData));                           // CV_8UC4 (RGBA)
    const scale = Math.min(1, s.maxSide / Math.max(src.cols, src.rows));
    if (scale < 1) {
      const small = M(new cv.Mat());
      cv.resize(src, small, new cv.Size(Math.round(src.cols * scale), Math.round(src.rows * scale)), 0, 0, cv.INTER_AREA);
      src = small;
    }
    const rgb = M(new cv.Mat());
    cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);                              // bilateralFilter needs 1 or 3 channels

    // 1. Edge-preserving smoothing: lower detail -> stronger smoothing
    const sigma = 40 + (10 - detail) * 10;                                 // 40..130
    const passes = detail <= 4 ? 2 : 1;
    let a = rgb, b = M(new cv.Mat());
    for (let i = 0; i < passes; i++) {                                     // bilateral cannot run in place
      cv.bilateralFilter(a, b, 7, sigma, sigma, cv.BORDER_DEFAULT);
      [a, b] = [b, a];
    }
    const gray = M(new cv.Mat());
    cv.cvtColor(a, gray, cv.COLOR_RGB2GRAY);
    const g = M(new cv.Mat());
    cv.medianBlur(gray, g, 5);                                             // flatten leftover texture, keep edges

    const lines = M(cv.Mat.zeros(g.rows, g.cols, cv.CV_8UC1));             // white lines on black
    if (s.style !== 'sketch') {
      // 2a. Canny with thresholds derived from the image's median brightness ("auto Canny")
      const hist = new Uint32Array(256), d = g.data;
      for (let i = 0; i < d.length; i++) hist[d[i]]++;
      let acc = 0, med = 0; while (med < 255 && (acc += hist[med]) < d.length / 2) med++;
      const k = 1.5 - 0.1 * detail;                                        // detail 1 -> 1.4 (fewer edges), 10 -> 0.5 (more)
      const lo = Math.max(10, 0.66 * med * k);
      const hi = Math.min(250, Math.max(2 * lo, 1.33 * med * k));
      const edges = M(new cv.Mat());
      cv.Canny(g, edges, lo, hi, 3, true);
      cv.bitwise_or(lines, edges, lines);
    }
    if (s.style !== 'contour') {
      // 2b. Adaptive threshold: dark strokes relative to their neighbourhood (sketch look)
      const th = M(new cv.Mat());
      const C = 4 + (10 - detail) * 1.2;                                   // higher C -> fewer pixels
      cv.adaptiveThreshold(g, th, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, 9, C);
      cv.bitwise_or(lines, th, lines);
    }

    // 3. Remove specks: drop connected components smaller than minArea pixels
    const minArea = Math.round((11 - detail) * (lines.rows * lines.cols) / 100000) + 4;
    const labels = M(new cv.Mat()), stats = M(new cv.Mat()), cents = M(new cv.Mat());
    const n = cv.connectedComponentsWithStats(lines, labels, stats, cents, 8, cv.CV_32S);
    const keep = new Uint8Array(n);
    for (let i = 1; i < n; i++) keep[i] = stats.intAt(i, cv.CC_STAT_AREA) >= minArea ? 1 : 0;
    const L = labels.data32S, D = lines.data;                              // views into Wasm memory: no cv allocations in this loop
    for (let p = 0; p < D.length; p++) D[p] = keep[L[p]] ? 255 : 0;

    // 4. Line thickness: dilate while lines are white
    if (thickness > 1) {
      const kern = M(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(thickness, thickness)));
      cv.dilate(lines, lines, kern, new cv.Point(-1, -1), 1, cv.BORDER_CONSTANT, cv.morphologyDefaultBorderValue());
    }
    cv.bitwise_not(lines, lines);                                          // black lines on white paper
    const rgba = M(new cv.Mat());
    cv.cvtColor(lines, rgba, cv.COLOR_GRAY2RGBA);
    // copy OUT of the Wasm heap before the Mats are deleted
    return new ImageData(new Uint8ClampedArray(rgba.data), rgba.cols, rgba.rows);
  } finally {
    for (const m of mats) if (!m.isDeleted()) m.delete();
  }
}
```

Notes for implementers (each one checked in the test run):
- **Bad input is clamped before it reaches OpenCV.** In the first version, `detail: 100` produced an even/negative `blockSize`. OpenCV then threw `(-215:Assertion failed) blockSize % 2 == 1 && blockSize > 1 in function 'adaptiveThreshold'`. The worker reported it and stayed usable, but the slider values should never be able to cause it.
- `new Uint8ClampedArray(rgba.data)` **copies** the bytes. That matters because `rgba.data` is a view into Wasm memory that becomes invalid after `delete()` or after memory growth.
- `labels.data32S` and `lines.data` are also live views into Wasm memory. They are safe in the loop only because no OpenCV allocation happens inside it.
- `isDeleted()` exists on Mats in this build (tested: `false` before and `true` after `delete()`). Calling `delete()` twice throws `BindingError: Mat instance already deleted`, which is why the `finally` block checks first.
- **Memory:** 40 consecutive 12-megapixel jobs (downscaled to 2000 px) in one worker kept the Wasm heap at exactly **128 MiB**, so nothing leaked.
- **Speed** (headless Chromium in this container, so treat these as relative numbers only): 512 px photos took 30–90 ms; 12 MP input → 2000×1500 took ~0.7 s; 12 MP at full 4000×3000 took ~2.4 s.
- For printing, export at the processed resolution and let the print CSS scale it to the page (`@page { size: A4 }` or `Letter`, `img { width: 100% }`).

### Parameter mapping (UI → OpenCV), as implemented above

| UI control | Parameters it drives | Measured effect (test run) |
|---|---|---|
| **Detail level** (1–10) | Canny thresholds = median × (1.5 − 0.1·detail); adaptive `C` = 4 + 1.2·(10 − detail); bilateral σ = 40 + 10·(10 − detail) and 2 passes when detail ≤ 4; speck `minArea` shrinks as detail grows | Ink coverage rises **monotonically** with detail for all 5 test photos × 3 styles. Example (baboon, `both`, thickness 1): 1.8 % → 4.0 % → 12.1 % → 21.3 % → 36.7 % for detail 1/3/5/7/10. |
| **Line thickness** (1–5 px) | `dilate` with an ellipse kernel of thickness × thickness, applied while lines are white | Monotonic. Baboon, detail 5, contour: 3.5 % → 6.9 % → 9.2 % → 13.6 % → 15.7 % ink for thickness 1–5. |
| **Style** | `contour` = Canny only; `sketch` = adaptive threshold only; `both` = OR of the two | Contour gives clean outlines. Sketch adds shading strokes (fur, hair). Both is the darkest. |
| **Max resolution** | `cv.resize` target for the long edge | 2000 px recommended (~0.7 s per job here). The parameters were tuned at ≤ 2000 px. At 4000 px a blurry (upscaled) test image came out almost blank, because Canny finds few edges on soft images and the speck filter grows with area. Sharp high-resolution photos were **not tested**, so keep the processing size fixed at about 2000 px. |

Suggested presets, to be tuned by eye with real user photos: **Pet** = contour, detail 4–5, thickness 3. **Portrait** = both, detail 5, thickness 2. **Landscape / building** = contour or sketch, detail 5–6, thickness 2. **Low-contrast subjects** (the fruit test photo) need detail 7 or higher. At detail 5 their outlines were incomplete.

**Known limits (observed, not fixed):**
- Outlines are not guaranteed to be closed, so a crayon region may "leak". `morphologyEx(MORPH_CLOSE)` before thickening is a possible improvement. It is untested.
- The Pet preset (contour, detail 4) was too sparse on the baboon test photo. Its outlines had gaps, so consider detail 5–6 or `both` for pets.
- Very busy textures at high detail (fur, foliage, crowds) still produce many short strokes.
- The first version of this pipeline (fixed Canny thresholds, `C = 5`, no speck removal) produced blotchy "sketch" output and missed low-contrast edges. Its detail slider was not monotonic: detail 1 gave more ink than detail 3. The version above replaces it.

## 1.4 Getting `opencv.js`

- From the docs: "download the prebuilt script from the online documentations at `https://docs.opencv.org/{VERSION_NUMBER}/opencv.js`… Use `4.x` if you want the latest build", or take it from `opencv-{VERSION}-docs.zip` in each GitHub release.
- npm alternative: `@techstark/opencv-js` (official build repackaged with TypeScript types; latest `5.0.0-release.1`, previous `4.12.0-release.1`).
- You can build it yourself with Emscripten: `emcmake python ./opencv/platforms/js/build_js.py build_js`. The build script "builds WebAssembly version by default". `--disable_single_file` writes the Wasm to a separate `.wasm` file "which will reduce total size". `--threads` and `--simd` produce optimized variants, and `--build_loader` produces a `loader.js` that picks a variant using wasm-feature-detect.
- **Recommendation:** use the prebuilt **single-file** build pinned to one version and self-hosted. A custom build is optional later work (a smaller module whitelist, `--disable_single_file`, `--simd`).

## 1.5 Loading and knowing when it is ready

From *Using OpenCV.js*:

```html
<!-- asynchronous load with onload callback -->
<script async src="opencv.js" onload="onOpenCvReady();" type="text/javascript"></script>
```

> "Once `opencv.js` is ready, you can access OpenCV objects and functions through `cv` object. The promise-typed `cv` object should be unwrap with `await` operator."

```js
var Module = {
  // https://emscripten.org/docs/api_reference/module.html#Module.onRuntimeInitialized
  onRuntimeInitialized() { document.getElementById('status').innerHTML = 'OpenCV.js is ready.'; }
};
...
imgElement.onload = async function() {
  cv = (cv instanceof Promise) ? await cv : cv;
  let mat = cv.imread(imgElement);
  cv.imshow('canvasOutput', mat);
  mat.delete();
};
```

`script.onload` fires when the **script has executed**, which is not necessarily when the **Wasm runtime is initialized** (compilation is asynchronous). Different builds expose readiness differently: a Promise, a thenable `Module`, or `onRuntimeInitialized`. The official helper `js_assets/utils.js → loadOpenCv()` handles all three, and you should copy its logic:

```js
script.addEventListener('load', async () => {
  if (cv.getBuildInformation) {              // already initialized
    onloadCallback();
  } else if (cv instanceof Promise) {        // promise-typed build
    cv = await cv; onloadCallback();
  } else {                                   // classic Emscripten Module
    cv['onRuntimeInitialized'] = () => onloadCallback();
  }
});
script.addEventListener('error', () => printError('Failed to load ' + OPENCV_URL));
```

*(build)* The 4.13.0 file is a UMD wrapper. In a **worker** (`typeof importScripts === 'function'`) it sets `root.cv = factory()`, so `importScripts('/vendor/opencv-4.13.0/opencv.js')` works in a classic worker. The returned `Module` has a `then` method that calls back from `onRuntimeInitialized`.

**TESTED (4.13.0, Chromium):** right after `importScripts` returns, `cv instanceof Promise` is `false`, `cv.Mat` is not yet defined, and `cv.then` exists. So the `onRuntimeInitialized` branch below is the one that runs. The worker was ready about 0.5 s after it started (local server, no network). On the main thread, the `utils.js`-style loader was ready after about 0.5 s, and `cv.imread(<img>)` returned a `CV_8UC4` Mat that `cv.imshow` drew to a canvas. Worker-side ready check:

```js
// worker.js (classic worker, NOT {type:'module'})
importScripts('/vendor/opencv-4.13.0/opencv.js');
const ready = new Promise((resolve) => {
  const done = () => resolve(self.cv);
  if (self.cv && self.cv.Mat) done();                       // already initialized
  else if (self.cv instanceof Promise) self.cv.then((c) => { self.cv = c; done(); });
  else self.cv.onRuntimeInitialized = done;
});
ready.then(() => postMessage({ type: 'ready', build: self.cv.getBuildInformation().split('\n')[1] }));
```

**Never write a bare `await cv` with this build. TESTED:** on the official 4.13.0 file, `await cv` after initialization **froze the page**. `Module.then` calls back with the Module, which is itself a thenable, so the promise machinery loops forever and the page cannot even run `page.evaluate`. The official pattern `cv = (cv instanceof Promise) ? await cv : cv;` is safe, because the `instanceof Promise` check is `false` here, so it never awaits. Use the explicit `onRuntimeInitialized` branch.

Show a visible "Loading engine…" state: a 10.96 MB file, 3.54 MB with gzip -9 *(measured)*, plus Wasm compile time. Disable the Generate button until the worker posts `ready`, and add a load timeout (for example 30 s) with a retry button.
