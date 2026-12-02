# Loading opencv.js and knowing when it is ready

**Source:** OpenCV 4.13.0 tutorial *Using OpenCV.js*: <https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html>
(text read from its source file `doc/js_tutorials/js_setup/js_usage/js_usage.markdown` at tag 4.13.0, <https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_setup/js_usage/js_usage.markdown>, because docs.opencv.org blocks scripted fetches). Retrieved 2026-12-02.

## What the docs say
- Get `opencv.js` from `opencv-{VERSION}-docs.zip` in a GitHub release, or download the prebuilt script from the online docs at `https://docs.opencv.org/{VERSION}/opencv.js`.
- Include it with a script tag: `<script src="opencv.js" type="text/javascript"></script>`.
- "You may want to load `opencv.js` asynchronously by `async` attribute in `<script>` tag. To be notified when `opencv.js` is ready, you can register a callback to `onload` attribute":
  `<script async src="opencv.js" onload="onOpenCvReady();" type="text/javascript"></script>`
- "Once `opencv.js` is ready, you can access OpenCV objects and functions through `cv` object."
- "Because image loading is asynchronous, you need to put `cv.Mat` creation inside the `onload` callback."

## What the docs leave out (and what we tested)
- The script's `onload` fires when the **file** has run. The Wasm runtime may still be starting. Wait for `cv.onRuntimeInitialized` (or check that `cv.Mat` exists) before calling OpenCV. 🧪 docs/01 §1.5.
- **Never `await cv` and never `resolve(cv)`.** In 4.13.0 the `cv` Module object has a `then()` that resolves with itself, so the promise machinery loops forever and the page freezes. 🧪 Reproduced twice: in docs/validation, and again while writing `../examples/01-canny-edges.html` (the first version of the shared helper did `resolve(self.cv)` and hung). The safe helper resolves to `{ cv }`; see `knowledge/_tools/example-kit.js`.
- In a Web Worker, load it with `importScripts('/vendor/opencv-4.13.0/opencv.js')` in a **classic** worker. The ready check is the same. That code belongs to Forge, the wasm-expert.

## Ready-check pattern (copy this)
```js
function whenOpenCvReady() {
  return new Promise((resolve) => {
    const done = () => resolve({ cv: self.cv });      // wrap it: cv is a thenable
    if (self.cv && self.cv.Mat) done();
    else if (self.cv instanceof Promise) self.cv.then(c => { self.cv = c; done(); });
    else self.cv.onRuntimeInitialized = done;
  });
}
whenOpenCvReady().then(({ cv }) => { /* use cv */ });
```
