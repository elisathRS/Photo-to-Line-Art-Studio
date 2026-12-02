# Contours: findContours, drawContours, contourArea, arcLength, approxPolyDP

**Sources:**
- OpenCV 4.13.0 *Contours: Getting Started*: <https://docs.opencv.org/4.13.0/d5/daa/tutorial_js_contours_begin.html> (source `doc/js_tutorials/js_imgproc/js_contours/js_contours_begin/js_contours_begin.markdown`)
- OpenCV 4.13.0 *Contour Features*: <https://docs.opencv.org/4.13.0/dc/dcf/tutorial_js_contour_features.html> (source `.../js_contour_features/js_contour_features.markdown`)

Both were read from <https://github.com/opencv/opencv/tree/4.13.0/doc/js_tutorials>. Retrieved 2026-12-02.

## What the docs say
- A contour is "a curve joining all the continuous points (along the boundary), having same color or intensity".
- "For better accuracy, use binary images. So before finding contours, apply threshold or canny edge detection."
- "Since opencv 3.2 source image is not modified by this function."
- "Finding contours is like finding white object from black background. So remember, object to be found should be white and background should be black."
- `cv.findContours(image, contours, hierarchy, mode, method, offset = new cv.Point(0, 0))`
  - `image`: 8-bit single-channel; non-zero pixels count as 1.
  - `contours`: a `cv.MatVector` of point sets.
  - `hierarchy`: a `cv.Mat` with the topology.
  - `mode`: e.g. `cv.RETR_EXTERNAL`, `cv.RETR_CCOMP`, `cv.RETR_TREE`.
  - `method`: `cv.CHAIN_APPROX_NONE` stores every boundary point; `cv.CHAIN_APPROX_SIMPLE` "removes all redundant points and compresses the contour".
- `cv.drawContours(image, contours, contourIdx, color, thickness = 1, lineType = cv.LINE_8, hierarchy = new cv.Mat(), maxLevel = INT_MAX, offset)`
  - A negative `contourIdx` draws all contours.
  - A negative `thickness` fills the interiors.
- `cv.contourArea(contour, oriented = false)` returns the area. With `oriented = true` the sign gives the direction.
- `cv.arcLength(curve, closed)` returns the perimeter.
- `cv.approxPolyDP(curve, approxCurve, epsilon, closed)` is the Douglas–Peucker simplification. `epsilon` is "the maximum distance between the original curve and its approximation".

## Practical rules
- A common epsilon is 1–2 % of the perimeter: `0.02 * cv.arcLength(c, true)`. A page or document outline then simplifies to 4 points.
- Delete `contours` (MatVector), `hierarchy`, **every `contours.get(i)` Mat**, and `approxCurve`.
- Points are stored as `CV_32SC2`. Read point i as `(mat.data32S[2*i], mat.data32S[2*i+1])`.
- Possible uses here:
  - removing specks (we use `connectedComponentsWithStats` instead, which is tested);
  - finding a photographed page to straighten (`../examples/02-contours-perspective-warp.html` 🧪);
  - filling closed regions (an idea, not yet built).
