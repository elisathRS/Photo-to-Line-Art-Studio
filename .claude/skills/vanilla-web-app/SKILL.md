---
name: vanilla-web-app
description: Building the app shell with vanilla HTML, CSS and ES-module JavaScript (no framework, no build step), responsive layout and the public/ file structure. Use when writing or reviewing app code.
metadata:
  owner: Loom (frontend-engineer)
  shared-with: Forge, Ledger, Sable, Vera
---
# Vanilla web app

Layout (`public/` is Netlify's publish directory):
```
public/index.html          Loom
public/js/app.js           Loom  (UI wiring, ES module)
public/js/engine.js        Forge (CvEngine client)
public/js/line-art.js      Iris  (pipeline, loaded by the worker)
public/js/db.js            Ledger
public/cv-worker.js        Forge (classic worker)
public/css/tokens.css      Sable
public/css/styles.css      Loom
public/vendor/opencv-4.13.0/opencv.js   Forge (pinned, never edited)
```
- App code uses `<script type="module">`. The worker is **classic** (see `web-worker-messaging`). `line-art.js` must therefore work as both a classic script (via `importScripts`) and be testable. Expose it as `self.lineArt`, or use a UMD-style guard.
- No framework and no bundler. Netlify serves files as they are.
- Responsive: a single-column phone layout (canvas on top, controls in a bottom sheet) and a two-pane layout ≥ 900 px. Use container-relative units; no horizontal scroll.
- Each module exports a small API. The UI never calls `cv.*` or IndexedDB directly; it goes through `engine.js` and `db.js`.
