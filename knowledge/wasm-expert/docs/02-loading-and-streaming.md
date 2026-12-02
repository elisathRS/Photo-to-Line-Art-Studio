# Loading Wasm: instantiateStreaming, compileStreaming, instantiate

**Sources:**
- MDN *Loading and running WebAssembly code*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Loading_and_running>
- MDN *WebAssembly.instantiateStreaming()*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static>
- MDN *WebAssembly.compileStreaming()*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/compileStreaming_static>

All three were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- `instantiateStreaming()` "compiles and instantiates a WebAssembly module directly from a streamed underlying source. This is the most efficient, optimized way to load Wasm code."
- The guide calls the streaming methods "a lot more efficient". `instantiateStreaming` "can take a `fetch()` call as its first argument, and will handle fetching, compiling, and instantiating" in one step:
  ```js
  WebAssembly.instantiateStreaming(fetch("myModule.wasm"), importObject)
    .then((obj) => obj.instance.exports.exported_func());
  ```
- `compileStreaming()` produces only a `WebAssembly.Module`. It is "useful if it is necessary to compile a module before it can be instantiated (otherwise, the `WebAssembly.instantiateStreaming()` function should be used)". Example: compile once, then send the Module to a worker.
- **MIME rule** (both streaming methods): "If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a `TypeError`." See `05-application-wasm-mime.md`.
- The older path is `fetch → arrayBuffer() → WebAssembly.instantiate(bytes, imports)`. It works with any Content-Type, but can't compile while downloading.

## Tested
🧪 `../examples/01-instantiate-streaming-mime.html` shows:
- streaming works with `application/wasm`;
- the same file served as `application/octet-stream` rejects with `TypeError`;
- the `arrayBuffer` fallback works.

## For opencv.js 4.13.0
- The official single-file build doesn't fetch a .wasm at all; it decodes the embedded base64. These rules apply only to a split `--disable_single_file` build (Forge's `opencv-build-variants` skill).
