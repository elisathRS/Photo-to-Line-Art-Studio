# WebAssembly concepts: Module, Instance, Memory, Table

**Sources:**
- webassembly.org home page: <https://webassembly.org/> (source <https://github.com/WebAssembly/website/blob/main/index.md>)
- MDN *WebAssembly concepts*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts>
- MDN *WebAssembly.Module*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Module>

MDN pages were read from <https://github.com/mdn/content> (`files/en-us/webassembly/...`). Retrieved 2026-12-02.

## What the docs say
- webassembly.org: "WebAssembly (abbreviated *Wasm*) is a binary instruction format for a stack-based virtual machine. Wasm is designed as a portable compilation target for programming languages." It is "memory-safe, sandboxed", and its stack machine is "encoded in a size- and load-time-efficient binary format". The site sends developers to MDN for reference documentation.
- MDN concepts, the four key objects:
  - **Module**: "a WebAssembly binary that has been compiled by the browser into executable machine code. A Module is stateless and thus, like a `Blob`, can be explicitly shared between windows and workers (via `postMessage()`)."
  - **Memory**: "A growable buffer that contains the linear array of bytes read and written by WebAssembly's low-level memory access instructions."
  - **Table**: "A growable array of references (e.g., to functions)".
  - **Instance**: "A Module paired with all the state it uses at runtime including Memories, Tables, and imported values."
- MDN Module: "contains stateless WebAssembly code that has already been compiled by the browser — this can be efficiently shared with Workers, and instantiated multiple times." Note: "The `WebAssembly.Module` object is unrelated to the `Module` object used in Emscripten."
- MDN concepts on Emscripten: besides the Wasm module, it "can also generate the necessary JavaScript 'glue' code for loading and running the module".

## What this means for opencv.js
- `opencv.js` is Emscripten output. Our global `cv` is the **Emscripten Module object** (glue plus exports), not a `WebAssembly.Module`. Its Wasm binary is embedded as base64 inside the .js file (📏 docs/02).
- Exports are called synchronously from JS (`cv.Canny(...)`). Long calls block their thread, which is why all OpenCV work runs in a worker.
- 🧪 `../examples/03-worker-module-transfer.html` compiles a Module once, posts it to a worker, and instantiates it there.
