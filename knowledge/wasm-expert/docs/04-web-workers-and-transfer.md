# Web Workers, importScripts, transferable objects, terminate

**Sources:**
- MDN *Using Web Workers*: <https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers>
- MDN *Transferable objects*: <https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects>
- MDN *Worker: terminate()*: <https://developer.mozilla.org/en-US/docs/Web/API/Worker/terminate>
- MDN *Worker: postMessage()*: <https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- Messages: "both sides send their messages using the `postMessage()` method, and respond to messages via the `onmessage` event handler".
- "Data passed between the main page and workers is *copied*, not shared (except for certain objects that can be explicitly shared)."
- `importScripts()`:
  - "Worker threads have access to a global function, `importScripts()`, which lets them import scripts."
  - "If the script can't be loaded, `NETWORK_ERROR` is thrown, and subsequent code will not be executed."
  - Scripts run "in the order in which you pass the filenames … This is done synchronously".
- Transferables:
  - They "own resources that can be *transferred* from one context to another, ensuring that the resources are only available in one context at a time. Following a transfer, the original object is no longer usable".
  - For an `ArrayBuffer`, the memory "is *literally* moved between contexts in a fast and efficient zero-copy operation".
  - The object must be in the message **and** in the transfer list: `worker.postMessage(msg, [buffer])`.
- `terminate()` "immediately terminates the Worker. This does not offer the worker an opportunity to finish its operations; it is stopped at once."

## How we apply it (docs/02, tested)
- One long-lived **classic** worker (`new Worker('/cv-worker.js')`), because opencv.js is loaded with `importScripts`.
- Transfer `ImageBitmap`s and `ArrayBuffer`s in; post the PNG `Blob` back.
- Every job has an id. The worker **always** replies, even from `catch`.
- Timeout or cancel → `terminate()` and respawn. That also frees the whole Wasm heap.
- 🧪 `../examples/03-worker-module-transfer.html`:
  - Module shared with a classic worker;
  - 1 MiB buffer transferred (sender's `byteLength` becomes 0);
  - result buffer transferred back;
  - ids matched;
  - `terminate()`.
