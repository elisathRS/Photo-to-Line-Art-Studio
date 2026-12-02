---
name: opencv-loading-readiness
description: Loading the pinned opencv.js and detecting when the Wasm runtime is ready, on the main thread and in a classic worker. Use when touching script loading, start-up, or 'Loading engine…' states.
metadata:
  owner: Forge (wasm-expert)
  shared-with: Iris, Loom, Vera
---
# Loading opencv.js and readiness

Reference: docs/01 §1.5 (tested on 4.13.0).
- Serve `/vendor/opencv-4.13.0/opencv.js`. It's 10.96 MB as a single file with the Wasm embedded, and the SHA-256 starts `63366510…8aa0`.
- In the worker: `importScripts(...)` in a **classic** worker. The UMD wrapper sets `self.cv`.
- Ready check (tested branch order):
```js
if (self.cv && self.cv.Mat) done();
else if (self.cv instanceof Promise) self.cv.then(c => { self.cv = c; done(); });
else self.cv.onRuntimeInitialized = done;
```
- **Never write a bare `await cv`.** In 4.13.0, `Module.then` resolves with itself, which **freezes the page** (tested).
- If you use a CSP, it needs `script-src 'unsafe-eval'`. `'wasm-unsafe-eval'` alone fails (tested).
- The UI shows "Loading engine…", disables Generate until `ready`, and has a 30 s timeout with Retry.
