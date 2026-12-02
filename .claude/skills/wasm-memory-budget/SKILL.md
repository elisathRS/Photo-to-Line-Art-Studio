---
name: wasm-memory-budget
description: 'WebAssembly memory for OpenCV.js: linear heap, 1 GiB cap, sizing Mats, monitoring HEAPU8, and recovery. Use when handling large images, investigating slowdowns or crashes, or reviewing allocation-heavy code.'
metadata:
  owner: Forge (wasm-expert)
  shared-with: Iris, Vera
---
# Wasm memory budget

Reference: docs/02 §2.2.
- The heap is one linear `WebAssembly.Memory`. It grows in 64 KiB pages and is capped at **1 GiB** in 4.13.0. Growth **detaches** old `mat.data` views.
- Measured: 128 MiB at start-up, and flat over 40 jobs of 12 MP → 2000 px.
- Sizes: RGBA = w·h·4 bytes. 4000×3000 = 48 MB, 2000×1500 = 12 MB. The pipeline holds ~10–12 Mats at a time.
- Monitor in dev builds: log `cv.HEAPU8.length` after each job. It must not rise.
- Recovery: restart the worker after any OpenCV error you can't explain. Optionally restart every N jobs as well.
- Unverified: the exact behaviour at the 1 GiB cap. Treat it as fatal and restart.
