---
name: blob-storage-thumbnails
description: Storing images in IndexedDB as Blobs (PNG pages, JPEG originals, small thumbnails) and displaying them with object URLs. Use when saving, listing, or rendering library images.
metadata:
  owner: Ledger (indexeddb-expert)
  shared-with: Loom
---
# Blobs, thumbnails, object URLs

- Store `Blob`s (structured clone), **never data URLs** (+33 % size).
- Per page: `pageBlob` (PNG line art, often a few hundred KB), `thumbBlob` (~256 px WebP/PNG, 10–30 KB) and an optional link to a downscaled JPEG original.
- The library grid reads metadata plus `thumbBlob` only, through a cursor that skips `pageBlob` (docs/03 `listPagesNewestFirst`). Past ~100 pages, consider a separate `thumbs` store.
- Display with `URL.createObjectURL(blob)`, and **revoke** it when the element leaves the DOM.
- Make thumbnails in the worker or with `OffscreenCanvas.convertToBlob` **before** opening the transaction.
