---
name: media-capture-input
description: 'Getting images into the app: file input and drag-and-drop, webcam capture with getUserMedia, decoding with createImageBitmap, permission and error handling. Use when building or testing photo input.'
metadata:
  owner: Loom (frontend-engineer)
  shared-with: Iris, Forge, Wren, Vera
---
# Media input

- **File:** `<input type="file" accept="image/*">` plus drag-and-drop on the canvas. On mobile, `capture="environment"` opens the camera directly.
- **Webcam:** `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 } } })` into a `<video>`. The shutter draws the frame with `createImageBitmap(video)`.
  - Stop every track when leaving (`stream.getTracks().forEach(t => t.stop())`).
  - It needs a **secure context** (HTTPS or localhost).
- **Decode:** `createImageBitmap(file, { imageOrientation: 'from-image' })`, then transfer the bitmap to the worker.
- **Errors:**
  - `NotAllowedError` (permission denied) and `NotFoundError` (no camera) offer the upload fallback.
  - A decode failure shows the microcopy from `error-microcopy`.
- The photo never leaves the device. There are no uploads to any server.
