---
name: mat-memory-lifecycle
description: 'cv.Mat memory rules: every Mat, MatVector and kernel must be deleted; the try/finally registry pattern; safe use of mat.data views. Use whenever code allocates OpenCV objects.'
metadata:
  owner: Iris (opencv-js-expert)
  shared-with: Forge, Vera
---
# cv.Mat lifecycle

Why: pixel memory lives in the Wasm heap and is **not garbage-collected**. Only `mat.delete()` frees it (docs/02 §2.2).

Pattern (required in every function that allocates):
```js
const mats = []; const M = (m) => (mats.push(m), m);
try { const a = M(new cv.Mat()); /* ... */ return result; }
finally { for (const m of mats) if (!m.isDeleted()) m.delete(); }
```
- Register Mats, MatVectors and kernels (`getStructuringElement`, `cv.Mat.ones`). `cv.Size`, `cv.Point` and `cv.Scalar` are plain JS and don't need it.
- A second `delete()` throws `BindingError` (tested), so check `isDeleted()` first.
- `mat.data`, `data32S` etc. are **live views** into Wasm memory. Copy them out (`new Uint8ClampedArray(mat.data)`) before deleting or allocating again, because heap growth detaches the buffer.
- When you reassign a variable (`src = small`), register both Mats.
- Leak check: `cv.HEAPU8.length` must stay flat across repeated runs (tested: 128 MiB over 40 jobs).
