# cv.Mat, cv.MatVector and delete()

**Source:** OpenCV 4.13.0 tutorial *Basic Operations on Images*: <https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html>
(source: <https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_core/js_basic_ops/js_basic_ops.markdown>). Retrieved 2026-12-02.

## What the docs say
- Constructors: `new cv.Mat()`, `new cv.Mat(size, type)`, `new cv.Mat(rows, cols, type)`, `new cv.Mat(rows, cols, type, new cv.Scalar())`.
- Static functions: `cv.Mat.zeros(rows, cols, type)`, `cv.Mat.ones(...)`, `cv.Mat.eye(...)`.
- Factory functions: `cv.matFromArray(rows, cols, type, array)` (e.g. `cv.matFromArray(2, 2, cv.CV_8UC1, [1, 2, 3, 4])`), and `cv.matFromImageData(imgData)` from a canvas `getImageData()` result.
- The tutorial notes, verbatim:
  - "Don't forget to delete cv.Mat when you don't want to use it any more."
  - "Don't forget to delete cv.Mat, cv.MatVector and cnt(the Mat you get from MatVector) when you don't want to use them any more."
- A MatVector holds Mats: `matVec.push_back(mat)` and `matVec.get(0)`. **A Mat returned by `get()` is a separate object that must also be deleted.**

## Why delete() is mandatory
- A Mat's pixels live in the WebAssembly linear memory, not in the JavaScript heap. The JS garbage collector cannot free them; only `delete()` does. Forge's notes have the memory model (`knowledge/wasm-expert/docs/03-memory.md`).

## Pattern we use (tested)
```js
const mats = []; const M = (m) => (mats.push(m), m);
try {
  const src = M(cv.matFromImageData(imageData));
  const contours = M(new cv.MatVector());
  const c = M(contours.get(0));          // register Mats taken out of a MatVector too
  // ...
} finally {
  for (const m of mats) if (!m.isDeleted()) m.delete();   // a second delete() throws
}
```
🧪 All three examples use this pattern and assert that `cv.HEAPU8.length` stays the same over 20–30 repeated runs.

## Types you will meet
- `CV_8UC4`: RGBA from a canvas.
- `CV_8UC1`: grey or binary.
- `CV_32FC2`: point lists for `getPerspectiveTransform`.
- `CV_32SC2`: contour points, read via `mat.data32S`.
- `CV_64F`: transform matrices.
