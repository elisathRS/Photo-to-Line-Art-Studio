---
name: large-asset-delivery
description: 'Delivering the 10.96 MB opencv.js through Netlify: the ≤10 MB per-file forum advice, automatic compression, first-load UX, and the split .js + .wasm fallback. Use when the vendor file changes or a deploy has trouble with it.'
metadata:
  owner: Harbor (netlify-release-engineer)
  shared-with: Forge
---
# Large-asset delivery

- `opencv.js` 4.13.0 is 10,964,323 bytes, or ~3.54 MB with gzip -9 (measured). Netlify staff advise ≤ 10 MB per file (💬 forum only), and Netlify compresses automatically (💬 forum only).
- First deploy: verify that it uploads and serves (`curl -I`, then download it and compare the SHA-256 `63366510…8aa0`).
- If it fails or is slow: switch to a split build (see `opencv-build-variants`). `opencv.wasm` must be served as `application/wasm`. Netlify's `.wasm` MIME type is ❓ unverified, so set it explicitly in headers.
- UX: show download progress or "Loading engine…" and start the worker early (on page load, not on the first Generate).
- Never hot-link docs.opencv.org.
