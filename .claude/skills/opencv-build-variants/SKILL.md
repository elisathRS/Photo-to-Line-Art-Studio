---
name: opencv-build-variants
description: 'Choosing an opencv.js build: prebuilt single-file vs custom --disable_single_file, SIMD and threads builds, and their hosting consequences (MIME, COOP/COEP, file size). Use when upgrading OpenCV or if Netlify rejects the 11 MB file.'
metadata:
  owner: Forge (wasm-expert)
  shared-with: Iris, Harbor
---
# OpenCV.js build variants

- **Current**: the official prebuilt 4.13.0 single file. It's single-threaded with no SharedArrayBuffer, and needs no special headers.
- **Split** (`build_js.py --disable_single_file`): small JS glue plus `opencv.wasm`. It's smaller in total, and it's the fallback if Netlify won't take an 11 MB file (staff advise ≤ 10 MB per file). It needs `Content-Type: application/wasm` on the `.wasm`.
- **Smaller**: whitelist only the modules the pipeline uses. It needs an Emscripten build (`emcmake python platforms/js/build_js.py`).
- **SIMD** (`--simd`): supported in Chrome 91+, Firefox 89+, Safari 16.4+. It needs a benchmark before adoption.
- **Threads** (`--threads`): needs SharedArrayBuffer, which needs COOP `same-origin` + COEP `require-corp` headers. That breaks cross-origin resources. Avoid unless profiling proves it worthwhile.
- Any new build must pass `docs/validation/harness/run-tests.sh` (update the SHA-256 there).
