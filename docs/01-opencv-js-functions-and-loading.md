# 1. OpenCV.js: functions, the line-art pipeline, and loading

> Sources: OpenCV 4.13.0 JS tutorials (`opencv/opencv@4.13.0:doc/js_tutorials`): *Using OpenCV.js*, *Getting Started with Images*, *Changing Colorspaces*, *Smoothing Images*, *Image Thresholding*, *Canny Edge Detection*, *Morphological Transformations*, *Arithmetic Operations on Images*, *Basic Operations*, `js_assets/utils.js` and the `js_assets/*.html` demos. Implementation details marked *(build)* were read from the `opencv.js` 4.12 build (`@techstark/opencv-js@4.12.0-release.1`).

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
- *(build)* The implementation calls `document.getElementById`, `document.createElement("canvas")` and `instanceof HTMLImageElement`, so it **throws in a Web Worker**. In a worker, use `cv.matFromImageData(imageData)` instead. Its implementation is just `new cv.Mat(h, w, cv.CV_8UC4)` + `mat.data.set(imageData.data)`.

### `cv.imshow(canvasSource, mat)` (main thread only)
- `canvasSource`: "canvas element or id."
- Depth scaling: 8-bit unsigned is shown as is; 16U/32S are divided by 256; 32F is multiplied by 255.
- *(build)* Requires `canvas instanceof HTMLCanvasElement`, so it **does not work in a worker or on an `OffscreenCanvas`**. In a worker, build `new ImageData(new Uint8ClampedArray(rgbaMat.data), cols, rows)` and `putImageData` on an `OffscreenCanvas`. For grayscale, convert with `COLOR_GRAY2RGBA` first. This is exactly what the docs describe imshow doing internally.

### `cv.matFromImageData(imageData)` → `cv.Mat` (`CV_8UC4`)
The documented way to build a Mat from canvas `ImageData`. Use it in the worker.

### `cv.cvtColor(src, dst, code, dstCn = 0)`
- "For RGB → Gray conversion we use the code cv.COLOR_RGBA2GRAY."
- The app uses `cv.COLOR_RGBA2RGB` (required before `bilateralFilter`), `cv.COLOR_RGB2GRAY` and `cv.COLOR_GRAY2RGBA` (for output to canvas).

### `cv.bilateralFilter(src, dst, d, sigmaColor, sigmaSpace, borderType = cv.BORDER_DEFAULT)`: smooth texture, keep edges
- `src`: "source **8-bit or floating-point, 1-channel or 3-channel** image." **RGBA (4-channel) is not accepted.** The official demo first does `cv.cvtColor(src, src, cv.COLOR_RGBA2RGB, 0)`.
- `d`: "diameter of each pixel neighborhood… If it is non-positive, it is computed from sigmaSpace."
- `sigmaColor`: larger means "farther colors within the pixel neighborhood will be mixed together, resulting in larger areas of semi-equal color."
- `sigmaSpace`: larger means "farther pixels will influence each other as long as their colors are close enough."
- Docs guidance: "If they are small (< 10), the filter will not have much effect, whereas if they are large (> 150), they will have a very strong effect, making the image look 'cartoonish'. **Large filters (d > 5) are very slow**, so it is recommended to use d=5 for real-time applications, and perhaps d=9 for offline applications that need heavy noise filtering."
- Why it fits this app: "highly effective in noise removal while keeping edges sharp. But the operation is slower compared to other filters." This is the "smooth background textures while preserving edges" step (fur, grass, skin pores, bark).
- Demo values: `cv.bilateralFilter(src, dst, 9, 75, 75, cv.BORDER_DEFAULT)`.
- `src` and `dst` must be **different Mats** (bilateral filtering cannot run in place).

### `cv.GaussianBlur(src, dst, ksize, sigmaX, sigmaY = 0, borderType = cv.BORDER_DEFAULT)`
- `ksize` is a `new cv.Size(w, h)`; sizes must be odd.
- "if both sigmas are zeros, they are computed from ksize.width and ksize.height… it is recommended to specify all of ksize, sigmaX, and sigmaY."
- Used for light denoising of the grayscale image before Canny and thresholding.

### `cv.medianBlur(src, dst, ksize)` (optional cleanup)
- `ksize` "must be odd and greater than 1". "Highly effective against salt-and-pepper noise", which makes it useful to remove isolated specks from the adaptive-threshold output.

### `cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)`
- `image`: "8-bit input image" (pass grayscale). `edges`: "single channels 8-bit image." Edges come out **white (255) on black (0)**.
- Hysteresis: gradients above `threshold2` (maxVal) are sure edges, those below `threshold1` (minVal) are discarded, and those in between are kept only if they connect to sure edges. "It is very important that we have to select minVal and maxVal accordingly."
- `L2gradient = true` uses `sqrt(Gx²+Gy²)` ("more accurate"). The default uses `|Gx|+|Gy|`.
- The tutorial's *Theory* section lists Gaussian noise reduction as stage 1. In practice, blur the image yourself first (`GaussianBlur`), which is also what the pipeline below does.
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

### Mat basics (*Basic Operations*)
- Create: `new cv.Mat()`, `new cv.Mat(rows, cols, type)`, `new cv.Mat(rows, cols, type, new cv.Scalar(...))`, `cv.Mat.zeros(...)`, `cv.Mat.ones(...)`, `cv.matFromArray(...)`.
- "**Don't forget to delete cv.Mat when you don't want to use it any more.**" The same applies to `cv.MatVector`, and to Mats obtained from a `MatVector`.
- Also: `mat.rows`, `mat.cols`, `mat.type()`, `mat.channels()`, `mat.data` (a `Uint8Array` view into Wasm memory), `mat.clone()`, `mat.roi(rect)`.
- Other helpers seen in the API: `cv.resize(src, dst, dsize, fx, fy, interpolation)` (use `cv.INTER_AREA` to downscale) and `cv.countNonZero`.

## 1.3 The line-art pipeline

```
 photo (RGBA, CV_8UC4)
   │ downscale long edge ≤ maxSide (cv.resize, INTER_AREA)         ← memory / speed
   │ cvtColor RGBA2RGB                                              ← bilateral needs 1 or 3 ch
   │ bilateralFilter × N passes (d=5..9, σ=50..150)                 ← "smooth textures, keep edges"
   │ cvtColor RGB2GRAY
   │ GaussianBlur 3×3 / 5×5                                         ← denoise before edges
   ├── Canny(t1, t2)                    → white contour lines
   └── adaptiveThreshold(…, THRESH_BINARY_INV, blockSize, C)        → white sketch lines (optional)
   │ bitwise_or(canny, adaptive)        → combined white-on-black line map
   │ (optional) medianBlur / morphologyEx OPEN    ← remove specks
   │ (optional) morphologyEx CLOSE                ← close outline gaps for coloring
   │ dilate(kernel ellipse k×k, iterations)       ← LINE THICKNESS
   │ bitwise_not                                  → black lines on white paper
   ▼ CV_8UC1 → GRAY2RGBA → ImageData → PNG Blob
```

Reference implementation for the worker. It is reviewed against the documented signatures but not executed here (see README):

```js
// settings: { detail: 1..10, thickness: 1..5, style: 'contour'|'sketch'|'both', maxSide: 2000 }
function lineArt(cv, imageData, s) {
  const mats = [];
  const M = (m) => (mats.push(m), m);          // register for cleanup
  try {
    let src = M(cv.matFromImageData(imageData));               // CV_8UC4
    const scale = Math.min(1, s.maxSide / Math.max(src.cols, src.rows));
    if (scale < 1) {
      const small = M(new cv.Mat());
      cv.resize(src, small, new cv.Size(Math.round(src.cols * scale), Math.round(src.rows * scale)), 0, 0, cv.INTER_AREA);
      src = small;
    }
    const rgb = M(new cv.Mat());
    cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);

    // Smoothing strength is the inverse of detail: low detail → stronger smoothing, more passes
    const sigma = 30 + (10 - s.detail) * 12;          // 30..138
    const passes = s.detail <= 3 ? 2 : 1;
    let a = rgb, b = M(new cv.Mat());
    for (let i = 0; i < passes; i++) {               // bilateral cannot run in place
      cv.bilateralFilter(a, b, 7, sigma, sigma, cv.BORDER_DEFAULT);
      [a, b] = [b, a];
    }
    const gray = M(new cv.Mat());
    cv.cvtColor(a, gray, cv.COLOR_RGB2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0, 0, cv.BORDER_DEFAULT);

    const lines = M(cv.Mat.zeros(gray.rows, gray.cols, cv.CV_8UC1));
    if (s.style !== 'sketch') {
      const edges = M(new cv.Mat());
      const hi = 220 - s.detail * 17;                // detail 1 → 203, detail 10 → 50
      cv.Canny(gray, edges, hi / 2.5, hi, 3, true);  // ~1:2.5 low:high ratio
      cv.bitwise_or(lines, edges, lines);
    }
    if (s.style !== 'contour') {
      const th = M(new cv.Mat());
      const block = 2 * Math.round(4 + (10 - s.detail)) + 1;   // odd: 9..27
      cv.adaptiveThreshold(gray, th, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, block, 7);
      const clean = M(new cv.Mat());
      cv.medianBlur(th, clean, 3);                   // drop salt-and-pepper specks
      cv.bitwise_or(lines, clean, lines);
    }
    if (s.thickness > 1) {
      const k = M(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(s.thickness, s.thickness)));
      cv.dilate(lines, lines, k, new cv.Point(-1, -1), 1, cv.BORDER_CONSTANT, cv.morphologyDefaultBorderValue());
    }
    cv.bitwise_not(lines, lines);                    // black on white
    const rgba = M(new cv.Mat());
    cv.cvtColor(lines, rgba, cv.COLOR_GRAY2RGBA);
    // copy OUT of the Wasm heap before the Mats are deleted
    return new ImageData(new Uint8ClampedArray(rgba.data), rgba.cols, rgba.rows);
  } finally {
    for (const m of mats) if (!m.isDeleted()) m.delete();
  }
}
```

Notes for implementers:
- `new Uint8ClampedArray(rgba.data)` **copies** the bytes. That matters because `rgba.data` is a view into Wasm memory that becomes invalid after `delete()` or after memory growth.
- `isDeleted()` is an Embind method on bound objects. A simple `try { m.delete() } catch {}` also works.
- Starting presets to tune by eye: **Pet** (fur texture): detail 4, 2 bilateral passes, contour style, thickness 3. **Portrait**: detail 5, contour+sketch, thickness 2. **Landscape**: detail 6–7, sketch, thickness 2.
- For printing, export at the processed resolution and let the print CSS scale it to the page (`@page { size: A4 / Letter }`, `img { width: 100% }`).

### Parameter mapping (UI → OpenCV)

| UI control | Primary parameter(s) | Effect |
|---|---|---|
| **Detail level** (1–10) | Canny `threshold1/threshold2` (lower = more edges); adaptive `blockSize` (smaller = finer) and `C`; bilateral `sigmaColor/sigmaSpace` and passes (stronger = fewer texture lines) | More detail gives more interior lines. Less detail gives clean outlines only. |
| **Line thickness** (1–5 px) | `dilate` kernel size (ellipse k×k) or `iterations`, applied while lines are white | Thicker strokes for small children and big crayons. |
| Style (optional) | Canny only / adaptive only / both | Clean contours versus a sketchy pencil look. |
| Cleanup (optional) | `medianBlur` ksize, `morphologyEx` OPEN/CLOSE | Removes specks and closes gaps so regions can be colored. |
| Max resolution | `cv.resize` target | Trades speed and memory against sharpness. |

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

*(build)* The 4.12 build is a UMD wrapper. In a **worker** (`typeof importScripts === 'function'`) it sets `root.cv = factory()`, so `importScripts('/vendor/opencv-4.12.0/opencv.js')` works in a classic worker. The returned `Module` has a `then` method that calls back from `onRuntimeInitialized`. Worker-side ready check:

```js
// worker.js (classic worker, NOT {type:'module'})
importScripts('/vendor/opencv-4.12.0/opencv.js');
const ready = new Promise((resolve) => {
  const done = () => resolve(self.cv);
  if (self.cv && self.cv.Mat) done();                       // already initialized
  else if (self.cv instanceof Promise) self.cv.then((c) => { self.cv = c; done(); });
  else self.cv.onRuntimeInitialized = done;
});
ready.then(() => postMessage({ type: 'ready', build: self.cv.getBuildInformation().split('\n')[1] }));
```

Do **not** write `await cv` on a thenable Module whose `then` resolves with itself. Some Emscripten MODULARIZE builds then loop forever. Prefer the explicit `onRuntimeInitialized` branch, and only `await` when `cv instanceof Promise`.

Show a visible "Loading engine…" state (~3.5 MB compressed download plus Wasm compile). Disable the Generate button until the worker posts `ready`, and add a load timeout (for example 30 s) with a retry button.
