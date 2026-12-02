---
name: security-headers-csp
description: 'Security headers for the static app: a CSP that works with opencv.js (requires ''unsafe-eval''), X-Content-Type-Options, Referrer-Policy, Permissions-Policy for the camera. Use when adding or changing response headers.'
metadata:
  owner: Harbor (netlify-release-engineer)
  shared-with: Forge, Loom, Vera
---
# Security headers and CSP

Tested fact: opencv.js 4.13.0 needs **`script-src 'self' 'unsafe-eval'`**. With only `'wasm-unsafe-eval'` it throws `EvalError` and never loads.

Suggested starting point (validate on a Deploy Preview before merging):
```
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-eval'; worker-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: mediastream:; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Permissions-Policy: camera=(self), microphone=(), geolocation=()
```
- `blob:` is needed for object-URL thumbnails. Check every directive against the real app in a browser (Vera). The full CSP above is **not yet tested**.
- The photo never leaves the device. `connect-src 'self'` enforces that.
