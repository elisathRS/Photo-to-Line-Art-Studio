# 4. Deploying on Netlify: serving `opencv.js` and Wasm as a static site

> **Verification status.** `docs.netlify.com` and `answers.netlify.com` were blocked by this research environment's network policy, and Netlify's docs are not published on GitHub. Statements tagged **[verify]** come from prior knowledge of Netlify and should be checked against docs.netlify.com (*Custom headers*, *File-based configuration*, *Caching*, *Redirects and rewrites*, *Create deploys*) before relying on them. Everything about the `opencv.js` file itself and about browser behaviour (MIME rules, caching semantics) is verified: measured on the build, or taken from MDN and the OpenCV docs.

## 4.1 What has to be served

| File | Size | Notes |
|---|---|---|
| `opencv.js` (prebuilt, single-file) | **10,872,779 bytes (~10.9 MB)** *(measured, 4.12 build)* | The Wasm is embedded as base64 inside the JS, so there is **no separate `.wasm` file**. **gzip -9: 3,523,132 bytes (~3.5 MB)**. Brotli is typically somewhat smaller. |
| `opencv.wasm` + `opencv.js` glue | (only with a custom `--disable_single_file` build) | Smaller in total (no base64 overhead) but needs `Content-Type: application/wasm` for `instantiateStreaming` (MDN: wrong MIME → `TypeError`). |
| App files | small | `index.html`, `app.js`, `cv-worker.js`, `line-art.js`, `db.js`, CSS, icons. |

The app is a **pure static site**: no build step is strictly needed, no server functions, and no environment variables. All processing and storage happen in the browser.

**Self-host; don't hot-link.** `docs.opencv.org/4.x/opencv.js` is documentation hosting, not a versioned CDN. `4.x` changes under you, and it adds a third-party origin to the critical path. Commit a pinned copy instead (download once from `https://docs.opencv.org/4.13.0/opencv.js`, or copy `node_modules/@techstark/opencv-js/dist/opencv.js`) to a **versioned path**:

```
public/
  index.html
  app.js  cv-worker.js  line-art.js  db.js  styles.css
  vendor/opencv-4.13.0/opencv.js      ← version in the path = safe to cache forever
  _headers
  _redirects                          (only if needed)
netlify.toml
```

File size and Git: GitHub rejects files over 100 MB and warns above 50 MB, so the 10.9 MB file is fine to commit (no Git LFS needed). Netlify serves files of this size from its CDN. **[verify]** There is no Netlify per-file limit below ~10 MB that this file would hit. If a deploy method complains, use Git-based or CLI deploys rather than drag-and-drop.

## 4.2 Configuration

### `netlify.toml` (repo root)

```toml
[build]
  publish = "public"          # folder that is served
  command = ""                # no build step (or e.g. "npm run build" if bundling later)

# Versioned OpenCV build: never changes at this URL → cache for 1 year
[[headers]]
  for = "/vendor/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

# Unversioned app files: always revalidate so a new deploy is picked up
[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Permissions-Policy = "camera=(self)"        # webcam capture from this origin only

# Only needed for a custom split build that ships a separate .wasm file
[[headers]]
  for = "/*.wasm"
  [headers.values]
    Content-Type = "application/wasm"
```

### Equivalent `_headers` file (in the publish folder)

```
/vendor/*
  Cache-Control: public, max-age=31536000, immutable

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self)

/*.wasm
  Content-Type: application/wasm
```

Syntax (**[verify]** against *Custom headers*): a path pattern on its own line, then indented `Name: value` lines. `*` is a splat. When several rules match, headers from all of them are applied. Pick **one** mechanism (`netlify.toml` or `_headers`) to avoid confusion.

### Headers this app should NOT set by default
- `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy`: these are only needed for `SharedArrayBuffer` / threaded Wasm (MDN `crossOriginIsolated`). The prebuilt `opencv.js` is single-threaded *(measured: no SharedArrayBuffer)*. Adding COEP would block any cross-origin image or script that lacks CORP/CORS headers. If a `--threads` build is adopted later, add:
  ```
  /*
    Cross-Origin-Opener-Policy: same-origin
    Cross-Origin-Embedder-Policy: require-corp
  ```
  then check `self.crossOriginIsolated === true` at runtime.
- A strict CSP is fine, but Emscripten glue compiles Wasm at runtime. Include `'wasm-unsafe-eval'` in `script-src` if you add a CSP: `Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' blob: data:; worker-src 'self'; media-src 'self' blob:`. **Test it**: some older Emscripten builds also need `'unsafe-eval'`.

### Redirects
This is a single page with no client-side routes, so **no redirect is required**. If the app later uses client-side routes, the SPA fallback is `_redirects`: `/*  /index.html  200`. **[verify]** Netlify does not apply a rule when a file exists at the path (shadowing) unless the rule is forced with `!`. A forced catch-all would serve `index.html` in place of `opencv.js` and break loading with `Unexpected token '<'` in the worker.

## 4.3 Caching and compression

- **[verify] Netlify default:** HTML and assets are served with `Cache-Control: public, max-age=0, must-revalidate` plus an `ETag`. The browser revalidates on every load (a cheap `304`), and Netlify's CDN cache is invalidated automatically on each new (atomic) deploy. So unversioned files are always fresh after a deploy, and **never give unversioned files a long `max-age`**, or users get stale JS.
- **Versioned vendor path + `immutable`:** a returning user doesn't even revalidate the ~3.5 MB (compressed) engine. Bump the folder name (`opencv-4.13.0` → `opencv-4.14.0`) and update `importScripts` when upgrading.
- **[verify] Compression:** Netlify compresses text assets (gzip/Brotli) on the fly according to `Accept-Encoding`. Confirm `content-encoding: br` or `gzip` on `opencv.js` after deploy. **Do not** pre-gzip the file into the publish folder under the same name.
- **[verify] MIME types:** Netlify sets `Content-Type` by extension (`.js` → `application/javascript`, `.wasm` → `application/wasm`). The explicit `.wasm` rule above makes it deterministic.
- Optional: register a Service Worker to pre-cache `opencv.js` and the app shell for **offline use**. That is useful for a printing/coloring tool and also avoids re-downloads. Not required for v1.

## 4.4 Deploy methods

1. **Git-based continuous deployment (recommended):** connect the GitHub repo in Netlify (*Add new site → Import an existing project*), set publish directory `public`, and leave the build command empty. Every push to `main` deploys, and pull requests get **Deploy Previews**.
2. **Netlify CLI:**
   ```bash
   npm i -g netlify-cli
   ```
   ```bash
   netlify deploy --dir=public            # draft URL
   ```
   ```bash
   netlify deploy --dir=public --prod     # production
   ```
3. **Drag and drop** the `public` folder onto the Deploys page (manual, fine for a demo).

The site must be served over **HTTPS** (Netlify does this by default), because `getUserMedia` (webcam) requires a secure context, and so do `navigator.storage.persist()` and some storage features.

## 4.5 Post-deploy verification

```bash
curl -sI https://<site>.netlify.app/vendor/opencv-4.13.0/opencv.js -H 'Accept-Encoding: br, gzip'
```

Expect `200`, `content-type: application/javascript`, `cache-control: public, max-age=31536000, immutable`, and `content-encoding: br` (or `gzip`).

```bash
curl -sI https://<site>.netlify.app/
```

Expect `cache-control` with `max-age=0, must-revalidate`.

In Chrome DevTools → **Network**: reload twice. On the second load `opencv.js` should come from the memory or disk cache. **Size** should show the compressed transfer (~3.5 MB or less) against the ~10.9 MB resource. In the worker, the "ready" message should arrive within a few seconds on broadband.
