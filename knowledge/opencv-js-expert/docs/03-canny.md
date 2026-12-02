# Canny edge detection

**Source:** OpenCV 4.13.0 tutorial *Canny Edge Detection*: <https://docs.opencv.org/4.13.0/d7/de1/tutorial_js_canny.html>
(source: <https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_imgproc/js_canny/js_canny.markdown>). Retrieved 2026-12-02.

## Signature (from the docs)
`cv.Canny(image, edges, threshold1, threshold2, apertureSize = 3, L2gradient = false)`
- `image`: 8-bit input image.
- `edges`: output edge map. "Single channels 8-bit image, which has the same size as image."
- `threshold1` / `threshold2`: the two thresholds for the hysteresis procedure.
- `apertureSize`: Sobel aperture size.
- `L2gradient`: use the more accurate L2 norm for the gradient magnitude.

## How it works (the four stages in the tutorial)
1. **Noise reduction** with a 5×5 Gaussian filter, "since edge detection is susceptible to noise".
2. **Intensity gradient** with Sobel in x and y. The gradient direction is rounded to vertical, horizontal or one of two diagonals.
3. **Non-maximum suppression**: keep only local maxima along the gradient. The result is "a binary image with thin edges".
4. **Hysteresis thresholding**:
   - Gradients above `maxVal` are sure edges; those below `minVal` are discarded.
   - Values in between are kept only if they are connected to a sure edge.
   - "It is very important that we have to select minVal and maxVal accordingly." This stage also removes small noise pixels "on the assumption that edges are long lines".

## For our line-art pipeline
- The output is **white edges on black**. Coloring pages need black on white, so finish with `cv.bitwise_not`.
- Fixed thresholds don't suit every photo. The tested pipeline derives them from the image's median brightness (docs/01 §1.3).
- Blur before Canny. Our pipeline uses bilateral + median rather than Gaussian, to keep the outlines sharp.
- 🧪 `../examples/01-canny-edges.html` checks that a rectangle's border becomes an edge (255), that its flat interior stays 0, and that the heap does not grow.
