---
name: security-headers-csp
description: 'Security headers for the static app: a CSP that works with opencv.js (requires ''unsafe-eval''), X-Content-Type-Options, Referrer-Policy, Permissions-Policy for the camera. Use when adding or changing response headers.'
metadata:
  owner: Harbor (netlify-release-engineer)
  shared-with: Forge, Loom, Vera
---
# Security headers and CSP

Tested fact: opencv.js 4.13.0 needs **`script-src 'self' 'unsafe-eval'`**. With only `'wasm-unsafe-eval'` it throws `EvalError` and never loads.

Shipped policy (`netlify.toml`; `worker-src` is `'self'` only, no `blob:`):
```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-eval'; worker-src 'self'; img-src 'self' blob: data:; media-src 'self'; style-src 'self'; connect-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(self), microphone=(), geolocation=()
```
- `blob:` is allowed only in `img-src` (object-URL thumbnails), never in `worker-src` or `script-src`. Test harnesses must therefore load the worker from a same-origin URL and must not use blob workers or inline scripts (an inline axe injection is blocked; load axe from a same-origin file). Check every directive against the real app in a browser (Vera). Whether the webcam `<video>` needs `media-src mediastream:` is ❓; confirm in a browser before changing.
- The photo never leaves the device. `connect-src 'self'` enforces that.
