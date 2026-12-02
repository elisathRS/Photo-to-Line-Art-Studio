# Decoding and handing off images: createImageBitmap, OffscreenCanvas.convertToBlob, object URLs

**Sources:**
- MDN *Window: createImageBitmap()*: <https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap>
- MDN *OffscreenCanvas: convertToBlob()*: <https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob>
- MDN *URL: createObjectURL()*: <https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- `createImageBitmap(image, options)`: `imageOrientation` is `from-image` ("Image oriented according to EXIF orientation metadata, if present (**default**)"), `flipY`, or `none`.
- `convertToBlob()` "creates a `Blob` object representing the image contained in the canvas". With no format, or an unsupported one, it exports `image/png`. "Browsers are required to support `image/png`; many will support additional formats including `image/jpeg` and `image/webp`."
- `URL.createObjectURL(obj)` "creates a string containing a blob URL". "To release an object URL, call `revokeObjectURL()`." Unreleased URLs can leak memory.

## How we apply it
- Decode with `createImageBitmap(file, { imageOrientation: 'from-image' })`. It is the default, but we write it explicitly so readers see that EXIF rotation is handled. Then **transfer** the bitmap to the worker; the worker owns it.
- If the main thread draws a bitmap itself (thumbnails, preview), call `bitmap.close()` when finished.
- Revoke every object URL when its image is replaced or removed. 🧪 `../examples/01-file-to-preview.pw.mjs` checks that the previous URL is revoked when a new photo is chosen.
- Real phone photos with EXIF rotation are ❓ not yet tested (an open item for Vera).
