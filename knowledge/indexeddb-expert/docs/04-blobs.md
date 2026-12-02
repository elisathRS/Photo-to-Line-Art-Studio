# Storing images as Blobs

**Sources:**
- MDN *IndexedDB API*: <https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API>
- MDN *IDBObjectStore: put()*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBObjectStore/put>
- MDN *OffscreenCanvas: convertToBlob()*: <https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob>
- MDN *URL: createObjectURL()*: <https://developer.mozilla.org/en-US/docs/Web/API/URL/createObjectURL_static>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- "IndexedDB is a low-level API for client-side storage of significant amounts of structured data, including files/blobs."
- `put()` "creates a structured clone of the value and stores the cloned value". `Blob` and `File` are structured-cloneable, so they can be stored as they are.
- `convertToBlob()` "creates a Blob object representing the image contained in the canvas". With no format, or an unsupported one, "the data will be exported as `image/png`".
- `URL.createObjectURL(blob)` makes a `blob:` URL. "To release an object URL, call `revokeObjectURL()`." Object URLs left unrevoked can leak memory.

## Rules we follow
- Store **Blobs, never data URLs**: base64 adds 33 %.
- Create every Blob (page PNG, ~256 px thumbnail) **before** opening the transaction (`02-transactions.md`).
- The library grid reads only metadata and `thumbBlob`, never the full `pageBlob`.
- Display with `URL.createObjectURL(blob)`, and revoke it when the image leaves the screen.
- 🧪 `../examples/02-atomic-save-blobs-index.html` stores a PNG thumbnail, reads it back as a `Blob` with type `image/png`, and decodes it to 64×64 with `createImageBitmap`.
