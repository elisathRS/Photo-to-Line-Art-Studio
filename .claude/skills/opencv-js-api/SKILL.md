---
name: opencv-js-api
description: 'OpenCV.js API reference for this app: exact signatures and input rules of cvtColor, bilateralFilter, GaussianBlur, medianBlur, Canny, adaptiveThreshold, bitwise ops, erode/dilate, getStructuringElement and connectedComponentsWithStats. Use when writing or reviewing any cv.* call.'
metadata:
  owner: Iris (opencv-js-expert)
  shared-with: Forge, Vera
---
# OpenCV.js API (4.13.0)

Full reference: `docs/01-opencv-js-functions-and-loading.md` §1.2. Pinned build: `/vendor/opencv-4.13.0/opencv.js`.

Rules that cause real bugs:
- Browser images are **RGBA** (`CV_8UC4`), not BGR. Use `COLOR_RGBA2RGB`, `COLOR_RGB2GRAY`, `COLOR_GRAY2RGBA`.
- `dst` is always a Mat you created first (`new cv.Mat()`).
- `bilateralFilter(src, dst, d, sigmaColor, sigmaSpace, borderType)`: src must be 8-bit **1 or 3 channels** (RGBA throws, tested). `src !== dst`. `d > 5` is slow.
- `GaussianBlur(src, dst, new cv.Size(k,k), sigmaX, sigmaY, border)`: k odd.
- `medianBlur(src, dst, k)`: k odd and > 1.
- `Canny(gray8u, edges, t1, t2, apertureSize=3, L2gradient)`: output is white edges on black.
- `adaptiveThreshold(gray8u, dst, 255, ADAPTIVE_THRESH_MEAN_C|GAUSSIAN_C, THRESH_BINARY|THRESH_BINARY_INV, blockSize, C)`: blockSize must be odd and > 1, or OpenCV asserts (tested).
- `erode`/`dilate(src, dst, kernel, anchor=new cv.Point(-1,-1), iterations, BORDER_CONSTANT, cv.morphologyDefaultBorderValue())`: run them while the foreground is **white**.
- `getStructuringElement(cv.MORPH_ELLIPSE|RECT|CROSS, new cv.Size(k,k))` returns a Mat, which you must delete.
- `connectedComponentsWithStats(bin, labels, stats, centroids, 8, cv.CV_32S)` returns the label count. Area is `stats.intAt(i, cv.CC_STAT_AREA)`.
- OpenCV errors are thrown as **numbers**. Convert them with `cv.exceptionFromPtr(err).msg`.

Never write per-pixel JS loops when an OpenCV function exists. The one exception is the documented label-mask loop.
