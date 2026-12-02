# WebAssembly.Memory: pages, maximum, grow, detachment

**Sources:**
- MDN *WebAssembly.Memory() constructor*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory/Memory>
- MDN *WebAssembly.Memory.prototype.grow()*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory/grow>

Both were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- The constructor makes a Memory "whose `buffer` property is a resizable `ArrayBuffer` or `SharedArrayBuffer` that holds the raw bytes of memory".
- Descriptor options:
  - `initial`: in WebAssembly pages.
  - `maximum`: in pages, optional. "Unshared WebAssembly memories don't need to set a maximum, but shared memories do."
  - `shared`: defaults to `false`.
- "A WebAssembly page has a constant size of 65,536 bytes, i.e., 64KiB."
- With 32-bit addressing, `initial` can't exceed 65,536 pages: "2^16 pages is equivalent to 4GiB … the maximum range that a Wasm module can address with 32-bit addressing."
- `grow(delta)` adds `delta` pages and returns "the previous size of the memory, in units of WebAssembly pages".
- **Detachment:** "Every call to `grow` will detach any references to the old `buffer`, even for `grow(0)`! Detachment means that the `ArrayBuffer`'s `byteLength` becomes zero, and it no longer has bytes accessible to JavaScript."

## Measured on opencv.js 4.13.0 (📏 / 🧪, docs/02)
- One linear heap. The maximum is **1 GiB**; `cv.HEAPU8.length` is 128 MiB at start and stays flat over 40 jobs when every Mat is deleted.
- Not shared (no SharedArrayBuffer), so no COOP/COEP headers are needed.

## Rules that follow
- `mat.data`, `mat.data32S`, `cv.HEAPU8` and similar are views into this buffer. **Copy them out right away** (`new Uint8ClampedArray(mat.data)`). Any later OpenCV call may grow the heap and empty the view.
- Memory is only reclaimed by `mat.delete()` (it goes back to OpenCV's allocator; the heap never shrinks) or by terminating the worker, which frees the whole heap.
- 🧪 `../examples/02-memory-grow-detach.html` shows:
  - 64 KiB pages;
  - `grow()` returning the old page count;
  - old buffer and views at length 0, even after `grow(0)`;
  - data preserved in the new buffer;
  - `RangeError` past `maximum`.
