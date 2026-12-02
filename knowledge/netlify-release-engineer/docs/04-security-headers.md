# Security headers: CSP, nosniff, Permissions-Policy

**Sources**
- Netlify, *Content Security Policy*: https://docs.netlify.com/manage/security/content-security-policy/
- MDN, *Content-Security-Policy*: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy
- MDN, *CSP: script-src*: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/script-src
- MDN, *X-Content-Type-Options*: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Content-Type-Options
- MDN, *Permissions-Policy*: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy

## CSP ✅
- Netlify: set the CSP as a custom header. `Content-Security-Policy-Report-Only` "acts as a dry-run of a CSP". Use it to test a stricter policy on production traffic without blocking anything.
- MDN, script-src: without `'unsafe-eval'`, methods that "create code from strings" are blocked. `'wasm-unsafe-eval'` "controls WebAssembly execution". It's "more specific than `'unsafe-eval'`", and `'unsafe-eval'` overrides it.

## What we measured (differs from what MDN would suggest) 🧪
- MDN implies `'wasm-unsafe-eval'` is enough for plain Wasm. **opencv.js 4.13.0 still needs `'unsafe-eval'`**: tested in `docs/04-netlify-deployment.md` and the validation harness.
- The single-file build **`fetch()`es its embedded Wasm from a `data:` URL**. With `connect-src 'self'`, Chromium reports "Refused to connect because it violates the document's Content Security Policy".
  - Rerun on 2026-12-02 with `../examples/02-verify-deploy.pw.mjs`: before `data:` was added, that check FAILED.
  - With `connect-src 'self' data:` the check passes with no CSP errors.
  - docs/04 records that loading still succeeded through a fallback even with the violation. Don't rely on the fallback: include `data:`.

## nosniff ✅
- MDN: for `script` and `style` destinations "the browser blocks the response if the MIME type doesn't match an expected type".
- This turns a mis-served `/vendor/…/opencv.js` (e.g. an HTML 404 page) into a clear load error instead of a parse error.

## Permissions-Policy ✅
- MDN: `self` means "the feature will be allowed in this document, and in all nested browsing contexts (`<iframe>`s) in the same origin only". `()` disables the feature entirely.
- Ours: `camera=(self), microphone=(), geolocation=()`. The webcam works on our origin only, and we never use the mic or location.

## Our full CSP
```
default-src 'self'; script-src 'self' 'unsafe-eval'; worker-src 'self'; img-src 'self' blob: data:;
media-src 'self' blob: mediastream:; style-src 'self' 'unsafe-inline'; connect-src 'self' data:;
object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```
- `connect-src` stays limited to `'self' data:`. This is how the browser enforces "photos never leave the device".
- ❓ `style-src 'unsafe-inline'` is kept for inline style attributes. Drop it if Loom confirms none are used.
