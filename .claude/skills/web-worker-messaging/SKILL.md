---
name: web-worker-messaging
description: 'Web Worker fundamentals for this app: classic worker setup, postMessage, transferables (ImageBitmap), error events, and what is available inside workers. Use when creating or changing worker communication.'
metadata:
  owner: Forge (wasm-expert)
  shared-with: Iris, Ledger, Loom, Vera
---
# Web Worker messaging

Reference: docs/02 §2.3.
- `new Worker('/cv-worker.js')`: **classic**, not `{type:'module'}`, because opencv.js is UMD and needs `importScripts`.
- One long-lived worker. Never spawn one per image, because the engine takes ~0.5 s to start.
- Transfer instead of copying: `postMessage(msg, [bitmap])` for `ImageBitmap`/`ArrayBuffer`. Posting a Blob is cheap.
- Workers have no DOM, but they do have `OffscreenCanvas`, `createImageBitmap`, `fetch` and IndexedDB.
- Listen to `error` and `messageerror` on the worker. An `importScripts` failure throws `NETWORK_ERROR`.
- Message shapes: `{type:'process', id, bitmap, settings}` → `{type:'done', id, blob, width, height, ms}` | `{type:'error', id, message}`; plus `{type:'ready'}`.
