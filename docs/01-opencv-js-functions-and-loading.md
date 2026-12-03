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

> **Status: TESTED (v5, 2026-12-03; v4 and v3 2026-12-02/03).** The code below **is** `public/js/line-art.js`, verbatim; keep the two identical. It was executed in headless Chromium 158 against the official `https://docs.opencv.org/4.13.0/opencv.js` (SHA-256 `63366510…8aa0`), loaded with `importScripts` in a classic Web Worker exactly as the worker contract says ([decision 0001](decisions/0001-v1-build-ownership-and-worker-contract.md)). The validation harness extracts it from this file (the block containing `function lineArt(`). "Tested" means: it runs without errors, frees every Mat, returns a strictly black-and-white image of the expected size, and responds to the sliders as documented. Whether the drawings look good enough for a coloring book is a visual judgement; see the contact sheet.

```
 photo (RGBA, CV_8UC4)
   │ clampSettings                                                  ← bad input never reaches OpenCV
   │ downscale long edge ≤ maxSide (default 2000; cv.resize, INTER_AREA) ← memory / speed; this is the OUTPUT size
   │ analysis copy: long edge ≤ ANALYSIS_SIDE = 800 (INTER_AREA)    ← v4: lines are found at a fixed scale
   │ cvtColor RGBA2RGB; if any alpha < 255, composite over white    ← transparent PNGs would otherwise turn black
   │ bilateralFilter d=7, σ=90, 1 pass (fixed; v5)                  ← "smooth textures, keep edges"; same for every detail
   │ cvtColor RGB2GRAY
   │ medianBlur 5                                                   ← flatten leftover texture before edge detection
   ├── Canny(lo, hi), thresholds from the median brightness (calcHist) → white outline lines   [style outline|both]
   ├── + Canny on Lab a/b of the median-blurred colour image, thresholds × 0.4 → colour edges   [style outline|both] (v4)
   └── adaptiveThreshold(MEAN_C, THRESH_BINARY_INV, block 9, C)          → white sketch lines    [style sketch|both]
   │ bitwise_or                                       → combined white-on-black line map
   │ morphologyEx MORPH_CLOSE, 3×3 ellipse            ← close 1-px gaps (new in v3)
   │ connectedComponentsWithStats → drop blobs < minArea px            ← remove specks
   │ dilate(ellipse k×k)                              ← LINE THICKNESS (in analysis pixels)
   │ resize to the output size (INTER_LINEAR) + threshold 127  ← v4: back to maxSide size, smooth curves, stays binary
   │ bitwise_not                                      → black lines on white paper
   ▼ CV_8UC1 → GRAY2RGBA → new ImageData (copied out of the Wasm heap) → the worker encodes the PNG
```

### Public API (the contract with the worker and the UI)

`line-art.js` is a classic script with no DOM access. After `importScripts('/vendor/opencv-4.13.0/opencv.js', '/js/line-art.js')` it defines:

| Member | Meaning |
|---|---|
| `LineArt.process(cv, imageData, settings)` | Returns a **new** `ImageData`: black (0) lines on white (255), alpha 255, strictly binary. Size = input downscaled so the long edge ≤ `maxSide` (never upscaled beyond the input). Internally the lines are found at long edge ≤ `ANALYSIS_SIDE` (800) and scaled back up, so **any output ≥ 800 px is the same drawing** (same ink %, ±0). Throws `Error('OpenCV is not ready')`, `Error('Invalid image data')`, or, for a numeric OpenCV exception, an `Error` with `name: 'OpenCVError'`, `kind: 'opencv'` and the readable text from `cv.exceptionFromPtr` (fallback `'OpenCV error <ptr>'`). Every Mat is deleted in `finally`, also on error. The input `imageData` is not modified. |
| `LineArt.clampSettings(settings)` | Always returns a complete `{ detail, thickness, style, preset, maxSide }`. Any field that is missing or invalid comes from the preset if one is given, otherwise from `DEFAULTS`. Numbers are rounded and clamped. The style `'contour'` (the v2 name) is accepted as `'outline'`. |
| `LineArt.PRESETS` | `pet: { detail: 6, thickness: 3, style: 'outline' }`, `portrait: { detail: 5, thickness: 2, style: 'both' }`, `landscape: { detail: 5, thickness: 3, style: 'outline' }` (v4; was 6 / 2). Frozen. |
| `LineArt.ANALYSIS_SIDE` | `800`: the long edge at which lines are found. The engine's preview size should be ≥ this, so the preview equals the saved page. |
| `LineArt.DEFAULTS` | `{ detail: 5, thickness: 2, style: 'outline', preset: null, maxSide: 2000 }` |
| `lineArt(cv, imageData, settings)` | v2 global name, same as `process`. Kept for the docs/02 worker snippet and the validation harness. |

`settings = { detail: 1–10, thickness: 1–5, style: 'outline' | 'sketch' | 'both', preset: 'pet' | 'portrait' | 'landscape' | null, maxSide?: 256–4000 }`. **Explicit values win over the preset.** For example, `{ preset: 'pet', detail: 8 }` gives detail 8, thickness 3, outline. To use a preset as is, send `{ preset: 'pet' }`, or copy `PRESETS.pet` into the sliders. A preset does not change the pipeline itself; it only supplies values.

```js
// line-art.js — Photo-to-Line-Art Studio pipeline (owner: Iris, opencv-js-expert). Source of truth: docs/01 §1.3.
// Classic script, no DOM: load it with importScripts('/js/line-art.js') after opencv.js. Defines self.LineArt.
//   LineArt.process(cv, imageData, settings) -> new ImageData, black (0) lines on white (255), alpha 255, strictly binary.
//   settings = { detail 1..10, thickness 1..5, style 'outline'|'sketch'|'both', preset 'pet'|'portrait'|'landscape'|null,
//                maxSide (optional, 256..4000, default 2000) }. The output is the input downscaled to long edge <= maxSide.
// v4: lines are FOUND at a fixed analysis size (long edge <= ANALYSIS_SIDE = 800) and then scaled up to the output size,
//     so an 800 px preview and a 2000 px page show the same drawing (same lines, same relative thickness and ink %).
// v5: one fixed bilateral smoothing for every detail level, so ink never falls when Detail rises (see step 1).
// Every cv.Mat / MatVector / kernel is registered with M() and deleted in `finally`. No imread/imshow (they need the DOM).
(function (root) {
  'use strict';

  const STYLES = ['outline', 'sketch', 'both'];
  const DEFAULTS = Object.freeze({ detail: 5, thickness: 2, style: 'outline', preset: null, maxSide: 2000 });
  const ANALYSIS_SIDE = 800;   // every filter size below (bilateral d, median, block, kernels, thickness) is in these pixels
  const CHROMA_K = 0.4;        // colour-edge thresholds = luminance thresholds x this (Lab a/b have a smaller range)

  // Starting values for each subject type. The UI fills its sliders from these; explicit settings override them.
  const PRESETS = Object.freeze({
    pet:       Object.freeze({ detail: 6, thickness: 3, style: 'outline' }),
    portrait:  Object.freeze({ detail: 5, thickness: 2, style: 'both' }),
    landscape: Object.freeze({ detail: 5, thickness: 3, style: 'outline' }),
  });

  const clampInt = (v, lo, hi, dflt) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : dflt;
  };

  // Bad input must never reach OpenCV (an even/negative blockSize makes it assert). Always returns a complete object.
  function clampSettings(settings) {
    const s = settings && typeof settings === 'object' ? settings : {};
    const preset = Object.prototype.hasOwnProperty.call(PRESETS, s.preset) ? s.preset : null;
    const base = preset ? PRESETS[preset] : DEFAULTS;
    let style = s.style === 'contour' ? 'outline' : s.style;      // 'contour' = name used by the v2 docs/harness
    if (!STYLES.includes(style)) style = base.style;
    return {
      detail: clampInt(s.detail, 1, 10, base.detail),
      thickness: clampInt(s.thickness, 1, 5, base.thickness),
      style,
      preset,
      maxSide: clampInt(s.maxSide, 256, 4000, DEFAULTS.maxSide),
    };
  }

  function process(cv, imageData, settings) {
    if (!cv || typeof cv.Mat !== 'function') throw new Error('OpenCV is not ready');
    const w = imageData && imageData.width, h = imageData && imageData.height;
    if (!(w > 0 && h > 0) || !imageData.data || imageData.data.length !== w * h * 4) throw new Error('Invalid image data');
    const s = clampSettings(settings);
    const { detail, thickness } = s;
    const mats = [];
    const M = (m) => (mats.push(m), m);                                      // register for cleanup
    try {
      let src = M(cv.matFromImageData(imageData));                           // CV_8UC4 (RGBA); copies the pixels
      const scale = Math.min(1, s.maxSide / Math.max(src.cols, src.rows));
      if (scale < 1) {
        const small = M(new cv.Mat());
        cv.resize(src, small, new cv.Size(Math.max(1, Math.round(src.cols * scale)), Math.max(1, Math.round(src.rows * scale))), 0, 0, cv.INTER_AREA);
        src = small;
      }
      const outW = src.cols, outH = src.rows;                                // the size of the returned page
      const aScale = Math.min(1, ANALYSIS_SIDE / Math.max(outW, outH));
      if (aScale < 1) {                                                      // analysis copy: resolution-independent lines
        const work = M(new cv.Mat());
        cv.resize(src, work, new cv.Size(Math.max(1, Math.round(outW * aScale)), Math.max(1, Math.round(outH * aScale))), 0, 0, cv.INTER_AREA);
        src = work;
      }
      const rgb = M(new cv.Mat());
      cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);                              // bilateralFilter needs 1 or 3 channels

      // 0. Transparent pixels (PNG cut-outs) are often stored as black: composite over white paper first.
      const rgba = M(new cv.MatVector());
      cv.split(src, rgba);
      const alpha = M(rgba.get(3));
      rgba.delete();                                                         // the 4 planes are not needed any more
      if (cv.minMaxLoc(alpha).minVal < 255) {
        const a3 = M(new cv.Mat()), fg = M(new cv.Mat()), bg = M(new cv.Mat());
        cv.cvtColor(alpha, a3, cv.COLOR_GRAY2RGB);
        cv.multiply(rgb, a3, fg, 1 / 255);                                   // rgb * a
        cv.bitwise_not(a3, bg);                                              // 255 * (1 - a)
        cv.add(fg, bg, rgb);
      }

      // 1. Edge-preserving smoothing (fur, grass, skin texture). v5: FIXED, the same for every detail level. Detail only
      //    lowers thresholds below, and on one fixed input every later stage is monotone in its threshold, so the lines
      //    at detail d+1 contain the lines at d: ink can only rise with detail. (v4 varied sigma and used 2 passes at
      //    detail <= 4; that moved edges, washed out colour edges and gave dips at 3->4 and a 5x cliff at 4->5.)
      const SIGMA = 90;                                                      // = v4 sigma at detail 5
      const a = M(new cv.Mat());
      cv.bilateralFilter(rgb, a, 7, SIGMA, SIGMA, cv.BORDER_DEFAULT);        // bilateral cannot run in place
      const gray = M(new cv.Mat());
      cv.cvtColor(a, gray, cv.COLOR_RGB2GRAY);
      const g = M(new cv.Mat());
      cv.medianBlur(gray, g, 5);                                             // flatten leftover texture, keep edges

      let lines = M(cv.Mat.zeros(g.rows, g.cols, cv.CV_8UC1));             // white lines on black
      if (s.style !== 'sketch') {
        // 2a. Canny with thresholds derived from the median brightness ("auto Canny"); median via calcHist
        const vec = M(new cv.MatVector()); vec.push_back(g);
        const hist = M(new cv.Mat()), noMask = M(new cv.Mat());
        cv.calcHist(vec, [0], noMask, hist, [256], [0, 256], false);
        const H = hist.data32F, half = g.rows * g.cols / 2;
        let acc = 0, med = 0; while (med < 255 && (acc += H[med]) < half) med++;
        const k = 1.5 - 0.1 * detail;                                        // detail 1 -> 1.4 (fewer edges), 10 -> 0.5 (more)
        const lo = Math.max(10, 0.66 * med * k);
        const hi = Math.min(250, Math.max(2 * lo, 1.33 * med * k));
        const edges = M(new cv.Mat());
        cv.Canny(g, edges, lo, hi, 3, true);
        cv.bitwise_or(lines, edges, lines);
        // 2a'. Colour edges: Canny on the Lab a/b planes finds boundaries that have the same brightness on both sides
        //      (an orange cat on a grey wall), which luminance Canny cannot see.
        const cm = M(new cv.Mat()), lab = M(new cv.Mat()), planes = M(new cv.MatVector());
        cv.medianBlur(a, cm, 5);
        cv.cvtColor(cm, lab, cv.COLOR_RGB2Lab);
        cv.split(lab, planes);
        for (let c = 1; c <= 2; c++) {
          const plane = M(planes.get(c)), ce = M(new cv.Mat());
          cv.Canny(plane, ce, lo * CHROMA_K, hi * CHROMA_K, 3, true);
          cv.bitwise_or(lines, ce, lines);
        }
      }
      if (s.style !== 'outline') {
        // 2b. Adaptive threshold: dark strokes relative to their neighbourhood (sketch look)
        const th = M(new cv.Mat());
        // Higher C -> fewer pixels. v5: whole steps 14..5. OpenCV rounds C to an integer for 8-bit input, so v4's
        // 4 + 1.2*(10 - detail) jumped 10 -> 8 at detail 5 -> 6 (a 1.4-1.9x ink step). Detail 1..5 are unchanged.
        const C = 5 + (10 - detail);
        cv.adaptiveThreshold(g, th, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, 9, C);
        cv.bitwise_or(lines, th, lines);
      }

      // 3. Close 1-px gaps so outlines break less and more regions are closed for coloring (MORPH_CLOSE, 3×3 ellipse).
      //    Measured (outline, detail 5, thickness 1): fragments 81→47 (messi5), 149→80 (building); closed regions 6→14, 12→32.
      const closeK = M(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(3, 3)));
      cv.morphologyEx(lines, lines, cv.MORPH_CLOSE, closeK, new cv.Point(-1, -1), 1, cv.BORDER_CONSTANT, cv.morphologyDefaultBorderValue());

      // 4. Remove specks: drop connected components smaller than minArea pixels (scaled by image area and detail)
      const minArea = Math.round((11 - detail) * (lines.rows * lines.cols) / 100000) + 4;
      const labels = M(new cv.Mat()), stats = M(new cv.Mat()), cents = M(new cv.Mat());
      const n = cv.connectedComponentsWithStats(lines, labels, stats, cents, 8, cv.CV_32S);
      const keep = new Uint8Array(n);
      for (let i = 1; i < n; i++) keep[i] = stats.intAt(i, cv.CC_STAT_AREA) >= minArea ? 1 : 0;
      const L = labels.data32S, D = lines.data;                              // live Wasm views: no cv allocation in this loop
      for (let p = 0; p < D.length; p++) D[p] = keep[L[p]] ? 255 : 0;

      // 5. Line thickness: dilate while lines are white
      if (thickness > 1) {
        const kern = M(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(thickness, thickness)));
        cv.dilate(lines, lines, kern, new cv.Point(-1, -1), 1, cv.BORDER_CONSTANT, cv.morphologyDefaultBorderValue());
      }
      // 6. Back to the output size. Linear interpolation + threshold keeps curves smooth; widths scale with the image.
      if (lines.cols !== outW || lines.rows !== outH) {
        const up = M(new cv.Mat());
        cv.resize(lines, up, new cv.Size(outW, outH), 0, 0, cv.INTER_LINEAR);
        cv.threshold(up, up, 127, 255, cv.THRESH_BINARY);
        lines = up;
      }
      cv.bitwise_not(lines, lines);                                          // black lines on white paper
      const out = M(new cv.Mat());
      cv.cvtColor(lines, out, cv.COLOR_GRAY2RGBA);
      // copy OUT of the Wasm heap before the Mats are deleted
      return new ImageData(new Uint8ClampedArray(out.data), out.cols, out.rows);
    } catch (err) {
      // OpenCV throws C++ exceptions as numbers (pointers); turn them into readable Errors for the worker.
      if (typeof err === 'number') {
        let msg = 'OpenCV error ' + err;
        try { if (typeof cv.exceptionFromPtr === 'function') msg = cv.exceptionFromPtr(err).msg || msg; } catch (_) { /* keep fallback */ }
        const e = new Error(msg);
        e.name = 'OpenCVError';
        e.kind = 'opencv';                                                   // cv-worker.js keeps an existing kind
        throw e;
      }
      throw err;
    } finally {
      for (const m of mats) if (!m.isDeleted()) m.delete();
    }
  }

  root.LineArt = Object.freeze({ PRESETS, DEFAULTS, ANALYSIS_SIDE, clampSettings, process });
  // v2 name, still called by the docs/02 worker snippet and the validation harness.
  root.lineArt = function lineArt(cv, imageData, settings) { return process(cv, imageData, settings); };
})(typeof self !== 'undefined' ? self : globalThis);
```

Notes for implementers (each one checked in a test run):
- **Bad input is clamped before it reaches OpenCV.** In the first version, `detail: 100` produced an even/negative `blockSize`. OpenCV then threw `(-215:Assertion failed) blockSize % 2 == 1 && blockSize > 1 in function 'adaptiveThreshold'`. Garbage such as `{ detail: 'lots', thickness: null, style: 42, preset: '__proto__' }` now gives the defaults (**TESTED**).
- `new Uint8ClampedArray(out.data)` **copies** the bytes. That matters because `out.data` is a view into Wasm memory that becomes invalid after `delete()` or after memory growth.
- `labels.data32S`, `lines.data` and `hist.data32F` are also live views into Wasm memory. They are safe in their loops only because no OpenCV allocation happens inside them.
- `isDeleted()` exists on Mats in this build (tested: `false` before and `true` after `delete()`). Calling `delete()` twice throws `BindingError: Mat instance already deleted`, which is why the `finally` block checks first.
- **v5 changes from v4** (2026-12-03, Vera's gate: ink fell when Detail rose). (1) The bilateral filter is **fixed** at σ 90, 1 pass, for every detail level. In v4, σ = 40 + 10·(10 − detail) with 2 passes at detail ≤ 4 moved the edges at every step and washed out the colour edge of the cat. The UI sweep (sample-pet, outline, thickness 3) went 0.37 0.38 0.49 **0.38 → 2.06** … 2.48 %: a dip at 3→4 and a ×5.4 cliff at 4→5. pet/both dipped 0.73 → 0.65 and landscape/outline 1.93 → 1.87. Why this guarantees monotonicity: on one fixed smoothed image, lower Canny thresholds give a superset of edges, a lower `C` gives a superset of sketch pixels, and OR, `MORPH_CLOSE` and `dilate` are increasing operators. A lower `minArea` keeps a superset, because a kept component can only grow. Linear upscale + threshold is monotone. So the lines at detail d+1 contain those at d, for any photo, as long as every threshold is non-increasing in detail (keep it that way). (2) Adaptive `C` = 5 + (10 − detail). For 8-bit input OpenCV uses an integer `C` (❓ cause inferred from the measured step, not read in the source), so v4's 4 + 1.2·(10 − detail) went 10 → 8 at detail 5→6, a ×1.4–1.9 sketch step. Detail 1–5 are unchanged, so the portrait preset is unchanged. **Measured (🧪 Chromium 158):** 63/63 sweeps non-decreasing, max neighbour step ×1.41. Presets: only pet (detail 6) moved, by −0.2 to −1.1 pp; the real photos stay at 5.8–20.9 % and the fixtures at 2.04–2.75 %. Preview (800) / full (1600) ink ratio 1.000 over 120 settings. Live Mat/MatVector handles: 0 after 108 jobs (2556 created; 3 styles × maxSide 2000/800/300 × 4 details × 3 inputs, incl. alpha) and 0 after 4 injected errors. Heap flat at 128 MiB (harness). Detail ≤ 4 jobs are also faster (one bilateral pass instead of two).
- **v4 changes from v3** (2026-12-03, measured below): (1) fixed analysis size 800 px, then upscale to the output size; (2) colour edges from Canny on Lab a/b; (3) landscape preset outline 5 / 3; (4) OpenCV errors carry `name 'OpenCVError'`, `kind 'opencv'`, with a fallback message if `exceptionFromPtr` fails; (5) the alpha `MatVector` is deleted right after use. **Why:** at 1600×1200 the v3 presets gave only 0.34–0.98 % ink on the test fixtures (the cat's body, legs and tail were lost) while the 800 px preview gave 0.88–2.33 %, i.e. the preview was 1.7–4.3× darker than the saved page. Two causes: every filter size (bilateral d 7, median 5, block 9, kernels, thickness) is in pixels, so the drawing changed with resolution and soft edges fell below the Canny thresholds at high resolution; and an orange cat on a grey wall has almost the same luminance on both sides, so grey-only Canny cannot see the body outline.
- **v4 measured (🧪 real `public/cv-worker.js` + `engine.js`, Chromium 158, 2026-12-03):** fixtures 1600×1200, presets pet / portrait / landscape: sample-pet 0.46 / 0.46 / 0.34 → **2.12 / 2.04 / 2.06 %**, sample-landscape 0.72 / 0.98 / 0.55 → **2.15 / 2.75 / 2.15 %**; preview (800) / full ink ratio over 60 settings per fixture: v3 1.68–4.32 → **v4 1.00 for every setting**. `tests/` spec 03: 24/24 pass. Live Mat/MatVector handles after every job (3 styles × maxSide 2000/800/300, alpha input, injected OpenCV error): **0** (254 created). Heap flat 128 MiB over 40 × 12 MP jobs (harness). Full 1600 px jobs: 330–540 ms → 160–180 ms. Detail and thickness sweeps stay monotonic (tables below). The fixtures are simple cartoons, so 2.0–2.8 % is a complete outline with no noise; the clouds (very soft edges) and the whiskers (white on a light face, < 1 px at 800) are still not drawn.
- **Detail 10 on texture (baboon, `both`) gives 48 % ink** (v4, thickness 1; v5: 36.8 % at thickness 1 in the harness sweep, 50.7 % at thickness 3). Decision (Iris, v4): **not capped** in the pipeline. A cap would break "ink rises with detail", and it is an explicit user choice; every preset stays at 5.8–20.9 % on the real photos. The UI may hint "Very dark page: try less detail" above ~35 % (proposal for Wren).
- **v3 changes from v2** (each measured, see below): the `LineArt` API and presets; `MORPH_CLOSE` before speck removal; compositing transparent pixels over white; the median from `cv.calcHist` instead of a per-pixel JS loop; readable errors.
- **Memory (TESTED, v3):** a Proxy over `cv` counted every Mat/MatVector the pipeline created against every `delete()`. The result was **0 live handles after every job**, including a job that failed mid-pipeline on an injected OpenCV exception. `cv.HEAPU8.length` stayed flat over 30 repeated 12 MP → 2000 px jobs and 30 repeated 512 px jobs. Note: the first 12 MP input grows the heap from 128 MiB to 256 MiB, which then stays flat (Forge's budget, docs/02 §2.2). (v2: 40 × 12 MP jobs at 128 MiB through the docs/02 worker.)
- **Speed** (headless Chromium in this container, so treat these as relative numbers only): 512–868 px photos took 34–98 ms per job; a synthetic 4000×3000 input → 2000×1500 took 0.65 s; the same with `maxSide: 800` took 0.16 s (useful for slider previews).
- **Determinism (TESTED):** the same input and settings give byte-identical output.
- **Edge cases (TESTED):** 1×1 and 3×2 images, all-white and all-black images (0 % ink), and a transparent cut-out (2.6 % ink: only the shape's outline, with no black background) all succeed. An `ImageData` whose data length is wrong throws `Invalid image data`.
- For printing, export at the processed resolution and let the print CSS scale it to the page (`@page { size: A4 }` or `Letter`, `img { width: 100% }`). Since v4 thickness is in **analysis pixels** (long edge 800): at 2000 px on A4 (~190 mm), thickness 1 ≈ 2.5 px ≈ 0.24 mm, thickness 3 ≈ 0.7 mm (❓ not checked on a real printer). The preview at 800 px and the saved page at 2000 px have the same relative line weight.

### Parameter mapping (UI → OpenCV), as implemented above

| UI control | Parameters it drives | Measured effect (v3 test run) |
|---|---|---|
| **Detail level** (1–10) | **v5:** Canny thresholds = median × (1.5 − 0.1·detail); adaptive `C` = 5 + (10 − detail) (whole steps 14…5); speck `minArea` = (11 − detail)·area/100000 + 4. Bilateral is **fixed** (σ = 90, 1 pass) and does not depend on detail. (v4: `C` = 4 + 1.2·(10 − detail); σ = 40 + 10·(10 − detail), 2 passes when detail ≤ 4.) | **v5** (🧪 detail 1–10, 7 images × 3 styles × thickness 1/3/5 = 63 sweeps at 800 px): non-decreasing in **63 of 63**, largest step between neighbouring levels ×1.41 (v4: 3 dips and steps up to ×5.35). Thickness 3: sample-pet outline 1.30 → 1.52 → 1.59 → 1.79 → 2.06 → 2.12 → 2.15 → 2.26 → 2.33 → 2.55 %; baboon `both` 9.9 → 12.1 → 15.2 → 18.6 → 22.0 → 26.6 → 31.6 → 37.4 → 43.7 → 50.7 %. Lower detail now removes texture only through the thresholds and `minArea`, so detail 1 is less sparse than in v4 (baboon outline t3 4.7 % vs 2.0 %); a judgement call for the contact sheet. **v4** (thickness 1, detail 1–10, 7 images × 3 styles through the real worker): monotonic in **18 of 21** sweeps. The 3 dips are all at detail 3→4 on the synthetic fixtures (−0.02 to −0.05 pp, outline/both), the same 2-pass-smoothing effect as in v3. Baboon `both`: 2.3 → 3.3 → 4.6 → 6.9 → 14.3 → 20.2 → 25.7 → 31.7 → 39.0 → 48.1 %. Known gap: at detail ≤ 4 the cat's body outline on sample-pet disappears again (0.16–0.21 % outline), because two bilateral passes with σ ≥ 100 wash out the colour edge. *(Fixed in v5: 1.30–1.79 % at detail 1–4.)* **v3:** Ink rises monotonically with detail in **41 of 42** sweeps (7 images × 3 styles, plus the thickness sweeps). Example (baboon, `both`, thickness 1): 1.9 → 2.9 → 4.2 → 6.3 → 13.3 → 18.9 → 23.7 → 29.1 → 35.3 → 42.0 % for detail 1–10. The exception is synthetic fur in outline mode, which is flat at 0.46–0.48 % with a 0.01 pp dip at detail 2→4: the thresholds sit at their floor and only the 2-pass smoothing shifts the outline. On a clean graphic (synthetic shapes, outline) detail ≥ 6 adds nothing (0.592 % flat), because there are no more edges to find. |
| **Line thickness** (1–5) | `dilate` with an ellipse kernel of thickness × thickness **in analysis pixels** (long edge ≤ 800), applied while lines are white, then scaled with the image | v4: baboon, detail 5, outline 5.6 → 9.5 → 12.1 → 17.6 → 20.1 %; sample-pet detail 6 outline t1/3/5: 0.86 / 2.12 / 3.69 % at both 800 and 1600 px. v3: Monotonic in all 21 sweeps. Baboon, detail 5, outline: 4.4 → 7.7 → 10.0 → 14.7 → 16.9 %. |
| **Style** | `outline` = Canny only; `sketch` = adaptive threshold only; `both` = OR of the two | Outline gives clean contours. Sketch adds shading strokes (fur, hair). Both is the darkest. |
| **Max resolution** (`maxSide`, not a UI slider) | `cv.resize` target for the long edge (the output size), default 2000 | Since v4 it changes only the output size, not the drawing: the 12 MP upscaled baboon gives 13.67 % at 2000 and 13.71 % at 4000 (v2: almost blank at 4000). |

**Presets (v5 = v4 except the pet column, which is detail 6 and so uses the fixed σ 90 instead of 80; measured ink at preset values; the target band is 3–20 % on photos, 2–25 % in Vera's spec 03; v4 pet / v3 in brackets):**

| Image | pet (outline 6 / 3) | portrait (both 5 / 2) | landscape (outline 5 / 3; v3 6 / 2) |
|---|---|---|---|
| baboon (fur) | 15.5 % (16.6 / 13.8) | 19.0 % (17.5) | 12.1 % (10.8) |
| messi5 (person) | 14.0 % (14.4 / 10.5) | 14.3 % (11.9) | 12.6 % (8.1) |
| home (building, sky) | 12.4 % (12.6 / 10.8) | 14.5 % (13.3) | 11.2 % (8.4) |
| building (trees) | 14.0 % (14.4 / 13.5) | 20.9 % (20.0) | 13.2 % (9.9) |
| fruits (low contrast) | 8.2 % (8.5 / 4.8) | 6.8 % (5.0) | 5.8 % (3.6) |

| sample-pet.jpg 1600×1200 (synthetic) | 2.12 % (2.12 / 0.46) | 2.04 % (0.46) | 2.06 % (0.34) |
| sample-landscape.jpg 1600×1200 (synthetic) | 2.16 % (2.15 / 0.72) | 2.75 % (0.98) | 2.15 % (0.55) |

The harness photos are ≤ 868 px, so for them v4 differs from v3 only by the colour edges and the landscape preset. Building/portrait (20.9 %) is just above the 3–20 % band. Pet moved from v2's suggested detail 4 to **6**, because detail 4 was too sparse with gappy outlines on the baboon. The preset values are a **judgement call**. They need a contact-sheet review by Sable/Wren on real pet, portrait and landscape photos, which these tests did not have.

**`MORPH_CLOSE` (v3), before → after** (outline, detail 5, thickness 1; fragments = ink components, regions = closed paper areas ≥ 0.1 % of the image):

| Image | ink % | fragments | closed regions |
|---|---|---|---|
| messi5 | 3.31 → 3.75 | 81 → 47 | 6 → 14 |
| home | 3.76 → 4.29 | 77 → 35 | 6 → 14 |
| building | 4.40 → 4.90 | 149 → 80 | 12 → 32 |
| baboon | 3.49 → 4.41 | 182 → 159 | 2 → 4 |
| fruits | 1.28 → 1.43 | 52 → 56 | 1 → 1 |

At the preset thicknesses (2–3) the effect is smaller, because the dilation already bridges many gaps. It costs about 0–8 ms per job.

**Known limits (observed, not fixed):**
- Outlines are still not guaranteed to be closed. A crayon region can "leak", especially on low-contrast subjects (fruits: 1 closed region).
- Low-contrast subjects (fruits) stay sparse at the presets (3.6–5.0 % ink, broken outlines). Detail 7 or higher helps.
- Very busy textures at high detail (fur, foliage, crowds) still produce many short strokes, most of all in `both`/`sketch` (the baboon portrait preset looks peppered).
- The auto-Canny thresholds come from the median **brightness**, not the gradient, so bright, clean images reach the threshold floor early and the detail slider saturates.
- The first version of this pipeline (fixed Canny thresholds, `C = 5`, no speck removal) produced blotchy "sketch" output, and its detail slider was not monotonic. v2 replaced it, and v3 keeps the v2 mapping.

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
  const done = () => resolve({ cv: self.cv });               // never resolve(cv): cv is a thenable (hangs)
  if (self.cv && self.cv.Mat) done();                       // already initialized
  else if (self.cv instanceof Promise) self.cv.then((c) => { self.cv = c; done(); });
  else self.cv.onRuntimeInitialized = done;
});
ready.then(() => postMessage({ type: 'ready', build: self.cv.getBuildInformation().split('\n')[1] }));
```

**Never write a bare `await cv` with this build. TESTED:** on the official 4.13.0 file, `await cv` after initialization **froze the page**. `Module.then` calls back with the Module, which is itself a thenable, so the promise machinery loops forever and the page cannot even run `page.evaluate`. The official pattern `cv = (cv instanceof Promise) ? await cv : cv;` is safe, because the `instanceof Promise` check is `false` here, so it never awaits. Use the explicit `onRuntimeInitialized` branch.

Show a visible "Loading engine…" state: a 10.96 MB file, 3.54 MB with gzip -9 *(measured)*, plus Wasm compile time. Disable the Generate button until the worker posts `ready`, and add a load timeout (for example 30 s) with a retry button.
