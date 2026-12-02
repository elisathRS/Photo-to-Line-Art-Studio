---
name: offscreen-image-io
description: 'Moving pixels in and out of OpenCV without the DOM: createImageBitmap, OffscreenCanvas, ImageData, cv.matFromImageData, convertToBlob. Use for any image I/O inside the Web Worker.'
metadata:
  owner: Iris (opencv-js-expert)
  shared-with: Forge, Loom
---
# Image I/O without the DOM

`cv.imread` and `cv.imshow` touch `document`, `HTMLImageElement` and `HTMLCanvasElement`, so they **throw in a worker** (tested). They're fine on the main thread for debug previews only.

In:
```js
const bmp = await createImageBitmap(blob);            // main thread, then transfer to the worker
const c = new OffscreenCanvas(bmp.width, bmp.height);
const ctx = c.getContext('2d', { willReadFrequently: true });
ctx.drawImage(bmp, 0, 0); bmp.close();
const mat = cv.matFromImageData(ctx.getImageData(0, 0, c.width, c.height)); // CV_8UC4
```
Out:
```js
cv.cvtColor(gray, rgba, cv.COLOR_GRAY2RGBA);
const img = new ImageData(new Uint8ClampedArray(rgba.data), rgba.cols, rgba.rows); // copies
const oc = new OffscreenCanvas(img.width, img.height); oc.getContext('2d').putImageData(img, 0, 0);
const png = await oc.convertToBlob({ type: 'image/png' });
```
Post the Blob back. It's cheap: a handle, not a copy.
