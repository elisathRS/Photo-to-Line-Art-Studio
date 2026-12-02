---
name: cross-browser-testing
description: Running the app and tests across Chromium, Firefox and WebKit (Safari), plus real iOS/Android checks; known differences for OffscreenCanvas, backdrop-filter, storage and camera. Use before releases or when a bug is browser-specific.
metadata:
  owner: Vera (qa-test-engineer)
  shared-with: Forge, Ledger, Loom
---
# Cross-browser testing

- Automated: Playwright projects for `chromium`, `firefox`, `webkit`. In this container **only Chromium is pre-installed**; the others need a CI or local machine. Record which were actually run, and never claim untested browsers pass.
- Watch-list:
  - `OffscreenCanvas` and `convertToBlob` in workers (Safari 16.4+);
  - `backdrop-filter` (Firefox support came late; Safari needs `-webkit-`);
  - `createImageBitmap` `imageOrientation`;
  - Safari storage eviction (7-day rule) and lower private-mode quotas;
  - camera permissions on iOS (HTTPS only, `playsinline` on `<video>`).
- Manual matrix on real devices: iPhone Safari, Android Chrome, desktop Safari, Firefox and Chrome.
- Report as a table: browser × feature → pass / fail / not run.
