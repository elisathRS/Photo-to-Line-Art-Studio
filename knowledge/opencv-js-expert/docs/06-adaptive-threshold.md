# Thresholding: threshold and adaptiveThreshold

**Source:** OpenCV 4.13.0 tutorial *Image Thresholding*: <https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html>
(source: <https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_thresholding/js_thresholding.markdown>). Retrieved 2026-12-02.

## What the docs say
- Simple: `cv.threshold(src, dst, thresh, maxval, type)` applies **one global value** to the whole image. Types include `THRESH_BINARY` and `THRESH_BINARY_INV`; `+ cv.THRESH_OTSU` picks the value automatically.
- Adaptive: "a global value as threshold value … may not be good in all the conditions where image has different lighting conditions in different areas. In that case, we go for adaptive thresholding. In this, the algorithm calculate the threshold for a small regions of the image."
- `cv.adaptiveThreshold(src, dst, maxValue, adaptiveMethod, thresholdType, blockSize, C)`
  - `src`: "source 8-bit single-channel image".
  - `thresholdType`: "must be either cv.THRESH_BINARY or cv.THRESH_BINARY_INV".
  - `blockSize`: "size of a pixel neighborhood that is used to calculate a threshold value for the pixel: 3, 5, 7, and so on".
  - `C`: "constant subtracted from the mean or weighted mean … Normally, it is positive but may be zero or negative as well."
  - `adaptiveMethod`: `cv.ADAPTIVE_THRESH_MEAN_C` or `cv.ADAPTIVE_THRESH_GAUSSIAN_C`.

## Practical rules
- `blockSize` must be **odd and > 1**. An even value makes OpenCV throw a *number* (an exception pointer). Convert it with `cv.exceptionFromPtr(err).msg` to get a readable assertion. 🧪 Example 03 checks this.
- Use `THRESH_BINARY_INV` to get **lines = white**. That's the convention for `dilate`, which controls line thickness. Invert at the very end for black-on-white paper.
- A larger `C` gives fewer, cleaner lines. The tested pipeline maps the detail slider to `C = 4 + 1.2·(10 − detail)` with block 9 (docs/01 §1.3).
- 🧪 `../examples/03-adaptive-threshold-uneven-light.html` shows one global threshold failing on a lighting gradient, while the adaptive one finds ≥ 95 % of the line pixels with < 2 % false positives.
