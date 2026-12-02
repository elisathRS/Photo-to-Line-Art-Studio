# Perspective warp: getPerspectiveTransform + warpPerspective

**Source:** OpenCV 4.13.0 tutorial *Geometric Transformations of Images*: <https://docs.opencv.org/4.13.0/dd/d52/tutorial_js_geometric_transformations.html>
(sources: `doc/js_tutorials/js_imgproc/js_geometric_transformations/js_geometric_transformations.markdown` and the demo `doc/js_tutorials/js_assets/js_geometric_transformations_warpPerspective.html`, both at tag 4.13.0). Retrieved 2026-12-02.

## What the docs say
- "For perspective transformation, you need a 3x3 transformation matrix. Straight lines will remain straight even after the transformation. To find this transformation matrix, you need 4 points on the input image and corresponding points on the output image. Among these 4 points, 3 of them should not be collinear."
- `cv.getPerspectiveTransform(src, dst)`: the coordinates of the quadrangle vertices in the source and destination images.
- `cv.warpPerspective(src, dst, M, dsize, flags = cv.INTER_LINEAR, borderMode = cv.BORDER_CONSTANT, borderValue = new cv.Scalar())`
  - `M`: 3×3 `CV_64FC1`.
  - `flags`: `INTER_LINEAR` or `INTER_NEAREST`, optionally with `WARP_INVERSE_MAP`.
  - `borderMode`: `BORDER_CONSTANT` or `BORDER_REPLICATE`.
- The official demo builds the point lists with `cv.matFromArray(4, 1, cv.CV_32FC2, [x0, y0, x1, y1, x2, y2, x3, y3])`, then deletes `src`, `dst`, `M`, `srcTri` and `dstTri`.
- Same tutorial, scaling: prefer `cv.INTER_AREA` for shrinking, and `cv.INTER_CUBIC` (slow) or `cv.INTER_LINEAR` for zooming. `cv.resize(src, dst, dsize, fx = 0, fy = 0, interpolation = cv.INTER_LINEAR)`. This is why our pipeline downsizes with `INTER_AREA`.

## Practical rules
- **Order the corners consistently** (TL, TR, BR, BL) in both lists, or the image comes out mirrored or twisted. Robust ordering: TL has the smallest x+y, BR the largest x+y, TR the smallest y−x, BL the largest y−x.
- `dsize` is `new cv.Size(width, height)`, width first.
- `getPerspectiveTransform` returns a new Mat. Delete it.
- 🧪 `../examples/02-contours-perspective-warp.html` finds a tilted "page" with contours, warps it to 200×280, and checks that the printed square lands in the centre.
