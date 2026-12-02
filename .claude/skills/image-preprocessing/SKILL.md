---
name: image-preprocessing
description: 'Preparing photos before line-art: downscaling to the processing size, EXIF orientation, and color-space conventions in the browser. Use when handling uploads, webcam frames, or very large photos.'
metadata:
  owner: Iris (opencv-js-expert)
  shared-with: Forge, Loom
---
# Image preprocessing

- **Processing size:** long edge ≤ 2000 px (`cv.resize(..., cv.INTER_AREA)`). It's tuned and tested at this size. A 12 MP RGBA Mat is 48 MB, and the heap cap is 1 GiB.
  - At 4000 px a blurry test image came out almost blank. Sharp high-res photos are untested, so keep the size fixed.
- **Orientation:** `createImageBitmap(blob, { imageOrientation: 'from-image' })` applies EXIF rotation from phone photos. Verify on real iPhone/Android files (an open item).
- **Formats:** browsers decode JPEG/PNG/WebP. HEIC support varies, so show a clear message when decoding fails.
- **Color:** everything is RGBA until `COLOR_RGBA2RGB` (needed for bilateral) and then gray.
- Store originals downscaled (≤ 3000 px JPEG) to save quota. See the `blob-storage-thumbnails` skill.
