# The application/wasm MIME type (and the CSP keywords for Wasm)

**Sources:**
- MDN *WebAssembly.instantiateStreaming()*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/instantiateStreaming_static>
- MDN *WebAssembly.compileStreaming()*: <https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/compileStreaming_static>
- MDN *CSP: script-src*: <https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- Streaming compilation requires the response to be served "with an `application/wasm` MIME type by the server". "If the response has an incorrect MIME type (instead of `application/wasm`), the promise rejects with a `TypeError`."
- CSP:
  - "The `'wasm-unsafe-eval'` source expression controls WebAssembly execution. If a page has a CSP header and `'wasm-unsafe-eval'` isn't specified in the `script-src` directive, WebAssembly is blocked from loading and executing on the page."
  - `'unsafe-eval'` "permits both compilation (and instantiation) of WebAssembly and, for example, the use of the `eval` operation".
  - "If the `'unsafe-eval'` source keyword is used, then this overrides any occurrence of `'wasm-unsafe-eval'`."

## Docs vs. what we measured
- By MDN, `'wasm-unsafe-eval'` alone should be enough for plain Wasm. **opencv.js 4.13.0 needs `'unsafe-eval'`**: with only `'wasm-unsafe-eval'` it throws `EvalError` and `cv` never loads (🧪 docs/validation). The Emscripten glue uses string evaluation as well as Wasm. Tell Harbor whenever headers change.
- Netlify: whether it serves `.wasm` as `application/wasm` by default is ❓ **unverified** (docs/04). Our single-file build doesn't need it. If we ever ship a split build, set the header explicitly and check it with `curl -I`.
- 🧪 `../examples/01-instantiate-streaming-mime.html` reproduces the `TypeError` on a wrong MIME type, using the local test server's `/__wrong-mime/` route.
