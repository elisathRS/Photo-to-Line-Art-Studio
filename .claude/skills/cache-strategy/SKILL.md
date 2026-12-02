---
name: cache-strategy
description: 'HTTP caching for the deployed app: versioned immutable /vendor/opencv-X/ paths, revalidated HTML/JS, Netlify''s default cache headers, and cache-busting on upgrade. Use when changing headers, file paths, or upgrading opencv.js.'
metadata:
  owner: Harbor (netlify-release-engineer)
  shared-with: Forge, Loom
---
# Cache strategy

- Netlify default (verified): `Cache-Control: public, max-age=0, must-revalidate` for browsers, while the CDN caches until the next deploy.
- `/vendor/opencv-4.13.0/*`: `Cache-Control: public, max-age=31536000, immutable`. It's safe only because **the path includes the version**. Upgrading means a new folder, never overwriting.
- App HTML, JS and CSS: keep the default (revalidate on each load, cheap with ETags/304; ETag behaviour itself is ❓ unverified).
- `sw.js` (if it's ever added): `no-cache`.
- After deploy, check with `curl -I https://<site>/vendor/opencv-4.13.0/opencv.js` (Harbor's `post-deploy-verification`).
