# 4. Deploying on Netlify: serving `opencv.js` and Wasm as a static site

> **Status (2026-12-03).** `netlify.toml` and `scripts/serve-local.py` are checked locally against the real app in Chromium (§4.5). The CSP was tightened after review (no `blob:` where the app does not need it). **No Netlify site is connected in this environment, and no deploy has run.** Every Netlify-side ❓ below stays open until the first Deploy Preview is checked with the commands in §4.6. Results are recorded there, not assumed.
>
> **Verification status.** Every Netlify statement was checked against the official Netlify documentation, read from the Markdown versions Netlify publishes (append `.md` to any docs.netlify.com URL). Each statement carries one of these tags:
>
> - **✅ Netlify docs**: stated in the linked official page.
> - **🧪 Tested**: executed in this project (command and result noted; see [validation/](validation/README.md) for browser runs).
> - **📏 Measured**: measured on the official `opencv.js` 4.13.0 file.
> - **💬 Forum only**: not in the official docs; taken from Netlify's support forum (answers.netlify.com). Weaker evidence.
> - **❓ Unverified**: not confirmed from any official source or by a run. Check it after the first deploy (§4.6).
>
> Official pages used:
> - [Custom headers](https://docs.netlify.com/manage/routing/headers/)
> - [Caching overview](https://docs.netlify.com/build/caching/caching-overview/)
> - [File-based configuration](https://docs.netlify.com/build/configure-builds/file-based-configuration/)
> - [Redirects overview](https://docs.netlify.com/manage/routing/redirects/overview/), [Rewrites and proxies](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/), [Redirect options](https://docs.netlify.com/manage/routing/redirects/redirect-options/)
> - [JavaScript SPAs](https://docs.netlify.com/build/configure-builds/javascript-spas/)
> - [Create deploys](https://docs.netlify.com/deploy/create-deploys/), [Deploy overview](https://docs.netlify.com/deploy/deploy-overview/)
> - [Get started with the CLI](https://docs.netlify.com/api-and-cli-guides/cli-guides/get-started-with-cli/), [Get started with the API](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/)
> - [HTTPS (SSL)](https://docs.netlify.com/manage/domains/secure-domains-with-https/https-ssl/)

## 4.1 What has to be served

| File | Size | Notes |
|---|---|---|
| `opencv.js` 4.13.0 (official prebuilt, single-file) | **10,964,323 bytes (10.96 MB / 10.46 MiB)** 📏 | The Wasm is embedded as base64 inside the JS (one `data:application/octet-stream;base64,` blob 📏), so there is **no separate `.wasm` file**. Compressed with **gzip -9: 3,543,358 bytes** 📏. |
| `opencv.js` glue + `opencv.wasm` | only with a custom `--disable_single_file` build | Smaller in total (no base64 overhead). The `.wasm` must be served as `application/wasm` for `WebAssembly.instantiateStreaming` (MDN: wrong MIME → `TypeError`). `netlify.toml` sets this (§4.2). |
| App files | small | `index.html`, `js/app.js`, `cv-worker.js`, `js/line-art.js`, `js/db.js`, CSS, icons. |

The app is a **pure static site**: no server functions and no environment variables. All processing and storage happen in the browser.

**Self-host; don't hot-link.** `docs.opencv.org/4.x/opencv.js` is documentation hosting, not a versioned CDN. Commit a pinned copy at a **versioned path**:

```
netlify.toml                              ← the only header config (no public/_headers)
public/
  index.html  how-it-works.html  resources.html
  js/app.js  js/line-art.js  js/db.js
  cv-worker.js
  css/
  icons/
  vendor/opencv-4.13.0/opencv.js          ← version in the path = safe to cache "forever"
```

### File size: the one real risk

- **✅ Netlify docs:** no per-file size limit is documented for static files in [Create deploys](https://docs.netlify.com/deploy/create-deploys/), [Deploy overview](https://docs.netlify.com/deploy/deploy-overview/) or the [API guide](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/). The documented limits are:
  - "a limit of **54,000 files per directory**" (Deploy overview).
  - "a limit of **25,000 files per zip extraction**" for ZIP deploys through the API.
  - API deploys "up to **3 times per minute and up to 100 times per day**".
  - The API guide also says: "when uploading large files, sometimes the request will time out. It is safe to retry these uploads a few times."
- **💬 Forum only:** a Netlify staff member (May 2025, [answers.netlify.com/t/145182](https://answers.netlify.com/t/what-is-the-maximum-allowed-object-size/145182)) wrote: "Regarding individual files, the **recommended size for uploading to deploys is no more than 10MB**." The official `opencv.js` 4.13.0 is **10.96 MB, slightly over that recommendation**. That is a recommendation, not a documented hard limit.
- **❓ Unverified:** whether a 10.96 MB file deploys reliably by every method. **Plan:**
  1. Deploy via Git (recommended below) and check the file is served in full (§4.6: `content-length` and a SHA-256 of the download).
  2. If uploads fail or time out, use the fallback: a custom build with `--disable_single_file` (topic 1 §1.4). That splits the file into a small JS glue file plus a `.wasm` binary, which is roughly 3/4 of the base64 size. That should land under 10 MB. The `.wasm` MIME rule is already in `netlify.toml`.
  3. Ask Atlas to route the split-build request to Forge. Harbor does not build Wasm.
- Git side (GitHub's own documented limits, not Netlify's): GitHub blocks files over 100 MB and warns above 50 MB, so committing 11 MB is fine without Git LFS.

## 4.2 Configuration

The file is [`netlify.toml`](../netlify.toml) at the repository root. Syntax from [File-based configuration](https://docs.netlify.com/build/configure-builds/file-based-configuration/) (✅: `[build]` with `publish` and `command`) and [Custom headers](https://docs.netlify.com/manage/routing/headers/) (✅: "We use TOML's array of tables… `for`: the path or URL where the headers will be added. `values`: a map of values to add to the response headers").

```toml
[build]
  publish = "public"          # no command: files are deployed as committed
```

One `[[headers]]` table per rule. The rules, in file order:

| # | `for` | Sets | Why |
|---|---|---|---|
| 1 | `/*` | `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` | Security on every response (§4.7) |
| 2 | `/vendor/opencv-4.13.0/*` | `Cache-Control: public, max-age=31536000, immutable` | Versioned engine: cached a year (§4.3) |
| 3 | `/*.wasm` | `Content-Type: application/wasm` | Split build only; set explicitly (§4.2 below) |
| 4 | `/`, `/*.html`, `/js/*`, `/css/*`, `/cv-worker.js` | `Cache-Control: public, max-age=0, must-revalidate` | App code revalidates on each load (§4.3) |
| 5 | `/icons/*` | `Cache-Control: public, max-age=86400` | Icons change rarely: one day, no `immutable` |

**Rule overlap.** No two rules set the same header on the same path. Checked 🧪 with a script over ten sample paths (0 conflicts across 9 rules). ❓ **Unverified:** how Netlify merges two matching `[[headers]]` rules that set the same header. The [Custom headers](https://docs.netlify.com/manage/routing/headers/) page is reported as silent on this in the knowledge notes (`knowledge/netlify-release-engineer/docs/02-custom-headers.md`); not re-read in this run. Because no overlap exists, this does not affect the current config. Keep it that way. If you add an overlapping rule, verify the merged response with `curl -sI` on a Deploy Preview before merging.

**Wildcards.** `*` matches any characters. The docs say it works "at any place inside of a path segment" ✅. Whether `/*.html` also matches nested paths such as `/a/b.html` is ❓ unverified. The app only has top-level pages, so it doesn't matter yet.

**Headers that must not be set.** `Content-Encoding`, `Content-Length` and similar are set by Netlify ✅ and are not in this file.

**Wasm MIME type.** `/*.wasm` sets `Content-Type: application/wasm`. Netlify's default for `.wasm` is ❓ unverified, so it is set explicitly. This only matters for the split build; the single-file build has no `.wasm` file. Local check 🧪 (§4.5): `application/wasm` on `opencv.wasm`.

**No redirects.** This is a single page with no client-side routes, so no redirect rule is needed. Never add the SPA catch-all `/* /index.html 200`. It would hide missing vendor files behind HTML with status 200 (docs/05 A). If client-side routes are ever added, use `_redirects` with a plain `200` (not the forced `200!`), which only applies when no file matches ✅ ([Rewrites and proxies](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/): "By default, you can't shadow a URL that actually exists within the site").

### Content-Security-Policy

Set on `/*`:

```
default-src 'self'; script-src 'self' 'unsafe-eval'; worker-src 'self'; img-src 'self' blob: data:;
media-src 'self'; style-src 'self'; connect-src 'self' data:; object-src 'none';
base-uri 'self'; frame-ancestors 'none'
```

| Directive | Value | Why |
|---|---|---|
| `script-src` | `'self' 'unsafe-eval'` | 🧪 opencv.js 4.13.0 needs `'unsafe-eval'`. Its Emscripten/Embind glue compiles generated JS at runtime. Tested in Chromium 158, `<meta>` CSP: `'self'` → `EvalError`, the engine never loads; `'self' 'unsafe-eval'` → loads and runs. |
| `script-src` (no `'wasm-unsafe-eval'`) | — | 🧪 `'self' 'wasm-unsafe-eval'` alone also fails with `EvalError`. `'unsafe-eval'` already allows Wasm compilation, so the extra token adds nothing. Not added. |
| `worker-src` | `'self'` | 🧪 The only Worker is `new Worker('/cv-worker.js')` (`public/js/engine.js`), a same-origin classic worker. No worker is created from an object URL, so `blob:` was removed (2026-12-03). The local browser run created the worker with no CSP violation. A test-only blob worker in `spec 03` is blocked by this change (§4.5). |
| `img-src` | `'self' blob: data:` | `blob:` is needed: `URL.createObjectURL` feeds `<img>` `src` for thumbnails, the preview, the saved page and print (`public/js/app.js`). 🧪 The browser run shows no violation with it. ⚠️ `data:` is kept, but no `data:` image URL exists in `public/` (grep, 2026-12-03). It may be dropped; not tested. |
| `media-src` | `'self'` | 🧪 The camera uses `srcObject` (a MediaStream), not a URL, and no `<video>` or `<audio>` has a `blob:` source. The camera flow (fake device, 1920 px frames) ran with no violation, so `blob:` and `mediastream:` were both removed. |
| `style-src` | `'self'` | Per spec: **no** `'unsafe-inline'`. 🧪 `public/` has no `style="…"` attributes (grep, 2026-12-03), and the browser run shows no style violation. Styles set from JS (`el.style.x = …`) are not blocked. |
| `connect-src` | `'self' data:` | 🧪 `data:` is needed by the single-file build, which fetches its embedded Wasm from a data URL. Measured with `connect-src 'self'` (no `data:`): the worker logged 3 `connect-src` violations for the `data:application/octet-stream;base64,…` URL, and the flow still passed through the fallback (`data-state=ready`, save, camera, download). The app makes no `fetch()` or XHR to `blob:` URLs, so `blob:` was removed. Nothing else is allowed, so **photos cannot leave the device**. |
| `object-src` | `'none'` | No plugins. |
| `base-uri` | `'self'` | Blocks `<base>` injection. |
| `frame-ancestors` | `'none'` | Nobody may frame the app (clickjacking). |

🧪 **Full policy, local run (2026-12-03).** The policy above was served by `scripts/serve-local.py` and the real app was run in Chromium: upload, preview, save, reopen, reload, camera (fake device), shutter, use photo, and download PNG, with CSP violations collected from the page and its worker. Result: **0 violations**. Evidence in §4.5.

❓ **Still unverified on Netlify:** the same policy on a Deploy Preview (Vera's gate, regression-gate step 2). The local server is a stand-in for the headers, not Netlify.

Resolved from the earlier open question: `blob:` in `connect-src` was not needed (no `fetch()` of object URLs in the app), so it was removed. Checked with the knowledge-folder TOML check `01-netlify-toml.test.py` against this `netlify.toml`: 12 of 12 PASS (was 11 of 12 with `blob:`) 🧪.

### Other headers

| Header | Value | Note |
|---|---|---|
| `X-Content-Type-Options` | `nosniff` | ✅ MDN: script and style responses with the wrong MIME type are blocked. A mis-served `opencv.js` (e.g. an HTML error page) becomes a clear load error. |
| `Referrer-Policy` | `no-referrer` | The app makes no cross-origin requests, so no referrer is needed. This is the value in the skill and the knowledge notes. It replaces an earlier draft of this doc that used `strict-origin-when-cross-origin`. |
| `Permissions-Policy` | `camera=(self), microphone=(), geolocation=()` | ✅ MDN: `self` allows the feature for this origin only. The webcam works on our origin; mic and location are disabled. |

### Headers this app should NOT set

- `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy`: only for `SharedArrayBuffer` / threaded Wasm (MDN `crossOriginIsolated`). The prebuilt `opencv.js` 4.13.0 has no `SharedArrayBuffer` 📏 and ran single-threaded in the tests 🧪. COEP would also block cross-origin resources. Add them only if a `--threads` build is adopted.

## 4.3 Caching and compression

**✅ Netlify docs** ([Caching overview](https://docs.netlify.com/build/caching/caching-overview/)):
- Defaults when you set nothing, for static assets:
  ```
  Netlify-CDN-Cache-Control: public, s-maxage=31536000, must-revalidate
  Cache-Control: public, max-age=0, must-revalidate
  ```
- "Static asset responses on Netlify are cached on Netlify's global edge nodes and **automatically invalidated whenever a deploy changes the content**… unless there is a new deploy or manual purge, we treat static asset responses as fresh for up to one year **and ignore any attempts to set cache control headers with a shorter `max-age`**." That sentence is about **Netlify's CDN**. What the browser does is still governed by the `Cache-Control` sent to it.
- "all new deploys invalidate the cache for the given deploy context by default" (atomic deploys).

What this means for the app (rules 2, 4 and 5 in §4.2):
- **Unversioned files** (`index.html`, `js/*`, `css/*`, `cv-worker.js`) send `max-age=0, must-revalidate`. The browser checks for a new version on every load, and a new deploy is picked up immediately. **Do not give them a long `max-age`.**
- **The versioned `/vendor/opencv-4.13.0/opencv.js`** gets `public, max-age=31536000, immutable`, so a returning visitor does not re-download the large engine. Bump the folder name when upgrading OpenCV (and update `importScripts`). Never overwrite a file inside a versioned folder.
- **Icons** get one day (`max-age=86400`), no `immutable`.
- ❓ Unverified: that revalidation of unchanged files is answered with `304 Not Modified` through ETags. Netlify's caching doc does not mention ETags. Check it in DevTools (§4.6). The local server does not send ETags (§4.5).
- ✅ The [JavaScript SPAs](https://docs.netlify.com/build/configure-builds/javascript-spas/) page warns that with hashed filenames and atomic deploys, "filename changes may break asset references". An old open tab could request an old vendor path after an upgrade. Keep the previous `vendor/opencv-X` folder for one release, or reload the app on `versionchange` (topic 3).

**Compression:**
- ❓ **Not in the official docs.** Netlify's docs do not describe automatic gzip/Brotli for static files.
- 💬 Forum only: Netlify staff, 2020 ([t/15539](https://answers.netlify.com/t/can-i-disable-brotli-compression/15539)): "there is no way to disable brotli support for an individual site". A forum answer from 2022 ([t/51062](https://answers.netlify.com/t/serving-brotli-compressed-files/51062)): "We automatically brotli or gzip request most suitable asset types for you if the browser requests it; no additional config required or possible."
- ✅ Consistent with the docs: `Content-Encoding` is on the list of headers you **cannot** set yourself, so compression is the platform's job. Do **not** commit pre-compressed `.br`/`.gz` copies under the original name.
- Expected transfer size if compression is applied: about 3.5 MB (gzip -9 size measured 📏). Confirm `content-encoding` after the first deploy (§4.6).

## 4.4 Deploy methods (✅ [Create deploys](https://docs.netlify.com/deploy/create-deploys/))

| Method | Docs summary | Use for this project |
|---|---|---|
| **Deploy with Git** | Continuous deployment: "Netlify automatically builds your site every time you push a change to your connected Git repository." | **Recommended.** Connect the repository, leave the build command empty, publish directory `public`. Pull requests get Deploy Previews. Headers come from `netlify.toml`. |
| **Netlify CLI** | "deploy directly to your production site from the command line with `netlify deploy --prod`" (install: `npm install -g netlify-cli`) | Manual deploys. Run from the repository root so `netlify.toml` is read: ❓ unverified (not run here). |
| **Drag and drop** | "Drop a project folder to Netlify Drop for instant deployment, no account required" | **Do not use for the full app.** Dropping `public/` leaves `netlify.toml` behind, so no CSP or cache headers apply. ❓ Not tested. Use only for a quick look. |
| **API** | "Create deploys programmatically using a file digest or ZIP file" | Not needed. |

```bash
npm install -g netlify-cli
netlify deploy --dir=public --prod
```

❓ The `--dir` flag is standard Netlify CLI usage but was not re-checked against the CLI reference in this pass. `netlify deploy --help` confirms it locally.

**HTTPS:** ✅ [HTTPS (SSL)](https://docs.netlify.com/manage/domains/secure-domains-with-https/https-ssl/): "Netlify offers free HTTPS on all sites, including automatic certificate creation and renewal." The app needs HTTPS: `getUserMedia` (webcam) and `navigator.storage.persist()` require a secure context.

## 4.5 Local run: `scripts/serve-local.py` (🧪 executed)

Owner: Harbor. Path claimed for the team's local server, since it is not one of the files named in the ownership table.

```bash
python3 scripts/serve-local.py            # serves publish dir from netlify.toml on 127.0.0.1:8888
python3 scripts/serve-local.py --port 8899
curl -I http://127.0.0.1:8888/vendor/opencv-4.13.0/opencv.js
```

It reads `netlify.toml` (`tomllib`, standard library only) and applies every matching `[[headers]]` rule in file order, using Netlify's default `Cache-Control` when no rule sets one. A missing file returns 404 (no SPA fallback). `..` paths are refused.

**What it emulates:** header rules, file order, the default `Cache-Control`, 404s, directory index files.
**What it does not emulate (❓ Netlify behaviour):** ETag/304, compression, redirects, Deploy Previews, and the CDN cache. Local results prove the config is read and applied; they do not prove Netlify's behaviour.

**Test run (🧪, Wave 1).** Run against a stand-in site tree (the real `public/` and the real `opencv.js` are not in the repo yet), with `scripts/serve-local.py --root <stub> --port 8899`. Output saved at `/tmp/claude-0/-home-user-Photo-to-Line-Art-Studio/bb142743-6c7a-5c62-b325-2c2b073d2dfd/scratchpad/results/curl-I-local.txt`. Key lines:

| Request (`curl -I`) | Status | `Cache-Control` | `Content-Type` |
|---|---|---|---|
| `/`, `/how-it-works.html` | 200 | `public, max-age=0, must-revalidate` | `text/html; charset=utf-8` |
| `/js/line-art.js`, `/cv-worker.js` | 200 | `public, max-age=0, must-revalidate` | `application/javascript` |
| `/css/styles.css` | 200 | `public, max-age=0, must-revalidate` | `text/css; charset=utf-8` |
| `/icons/icon.svg` | 200 | `public, max-age=86400` | `image/svg+xml` |
| `/vendor/opencv-4.13.0/opencv.js` | 200 | `public, max-age=31536000, immutable` | `application/javascript` |
| `/vendor/opencv-4.13.0/opencv.wasm` | 200 | `public, max-age=31536000, immutable` | `application/wasm` |
| `/vendor/opencv-4.12.0/opencv.js` (missing folder) | 404 | `public, max-age=0, must-revalidate` | `text/plain` |
| `/nope.js` | 404 | — | `text/plain` |

Every response, including the 404s, carries `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and `Permissions-Policy: camera=(self), microphone=(), geolocation=()`. A path traversal attempt (`/../../netlify.toml`) returned 404 🧪. The stub `opencv.js` served byte-identical to the file on disk (SHA-256 matched). That checks the server, not the engine.

**Real engine, local (🧪).** `python3 -I scripts/serve-local.py --port 8897`, then `curl -sI` and `curl -s | sha256sum` on the real `public/vendor/opencv-4.13.0/opencv.js` (present in the tree at this time, 10,964,323 bytes). Result: `200`, `cache-control: public, max-age=31536000, immutable`, `content-type: application/javascript`, full CSP present, SHA-256 `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0` (matches). `/` returned 404 because `public/index.html` does not exist yet (Loom).

**Real app, local (🧪, 2026-12-03).** `python3 scripts/serve-local.py --port 8773`, then a Playwright script in Chromium with `--use-fake-ui-for-media-stream` and `--use-fake-device-for-media-stream`, on `tests/fixtures/sample-pet.jpg`. Two browser contexts: (A) upload → preview → save → open from the toast → download PNG → reload (page still in library); (B) a fresh context with an empty library, because "Use camera" is shown only on the empty library view → camera → shutter → use photo → preview → save → open → download PNG. All 15 steps PASS (7 in context A, 8 in context B). Downloads: 55,931 bytes (`sample-pet.png`) and 47,607 bytes (camera).

- **CSP violations, page and worker: 0** (raw CDP `Log.entryAdded`, `source: security`). Playwright's `console` event does not forward CSP messages from a dedicated worker (its worker sessions take only `Runtime.consoleAPICalled` and exceptions), so a Playwright-only capture would have missed them. Use CDP for this check.
- **Negative control, `connect-src 'self'` without `data:`** (scratch copy of the config, served on port 8774): the worker logged 3 `connect-src` violations for the embedded Wasm, and every step still passed through the fallback path.
- **Headers, `curl -sI`** on 11 paths (scratch output `…/scratchpad/harbor/curl-I-8773.txt`): HTML, JS, CSS, icons, manifest and `opencv.js` each return 200 with the full header set; the two 404s return plain text with the full header set. `opencv.js`: `Content-Length: 10964323`, `Cache-Control: public, max-age=31536000, immutable`, SHA-256 `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0` (match).
- **App test suite against the headers server (`APP_URL=http://127.0.0.1:8773 node tests/run-all.mjs`, 2026-12-03): PASS 40, FAIL 2, NOT RUN 14.** Both FAILs are test-harness CSP conflicts, not app failures, and both are Vera's files:
  - `03-binary-ink`: the spec creates its worker from a `blob:` URL (`new Worker(URL.createObjectURL(…))`). The app's CSP now correctly blocks it (`worker-src 'self'`). Checked: the same spec passes on a scratch server whose `worker-src` is `'self' blob:` (8 of 8 checks PASS). The app itself uses only the same-origin `/cv-worker.js`.
  - `09-a11y-axe`: `page.addScriptTag` injects axe as an inline script, which `script-src 'self' 'unsafe-eval'` blocks. This CSP was already in place before this change.
  - Fix for Vera, not applied here: run these two module-level specs in a context with `bypassCSP: true`, or serve axe and the worker as same-origin files. Keep the app-level specs on the real CSP.
  - Skipped (NOT RUN): the skeleton specs (01, 02, 07, 08 and parts of 04, 05, 06) that Vera has not written yet.
- Evidence files (scratchpad): `…/scratchpad/harbor/e2e-final-csp-cdp.json`, `…/scratchpad/harbor/e2e-no-data-connect-cdp.json`, `…/scratchpad/harbor/knowledge-toml-check.txt`.

The knowledge-folder check `01-netlify-toml.test.py`, run against this `netlify.toml` (from a scratch copy), now gives **12 of 12 PASS** (🧪, `…/scratchpad/harbor/knowledge-toml-check.txt`). It gave 11 of 12 before the `blob:` removal. The check is kept, not edited.

Not run here: the `serve-local.py` ETag and compression gaps still apply, and the Netlify side is untested (§4.6).

## 4.6 Post-deploy verification (turns the ❓ items into facts)

Not yet run against Netlify: no site is connected. Record the real responses here after the first Deploy Preview.

```bash
curl -sI -H 'Accept-Encoding: br, gzip' https://<site>.netlify.app/vendor/opencv-4.13.0/opencv.js
```

Expect `200`, a JavaScript `content-type`, `cache-control: public, max-age=31536000, immutable`, and a `content-encoding` of `br` or `gzip` (❓ compression, §4.3).

```bash
curl -s https://<site>.netlify.app/vendor/opencv-4.13.0/opencv.js | sha256sum
```

Expect `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0`, which proves the full 10.96 MB file deployed intact.

```bash
curl -sI https://<site>.netlify.app/
```

Expect `cache-control: public, max-age=0, must-revalidate`, the full CSP and `x-content-type-options: nosniff`. Look for an `etag` header (❓ §4.3).

```bash
curl -sI https://<site>.netlify.app/vendor/opencv-4.13.0/nope.js   # expect 404, not HTML with 200
```

In Chrome DevTools → **Network**: reload twice. On the second load `opencv.js` should come from the disk or memory cache with no request. `index.html` should revalidate (`304` if ETags are used).

Then run the Playwright smoke test against the Deploy Preview URL (engine ready, generate works, a saved page survives reload). Results go in §4.5-style evidence here, not in chat.

**Rollback:** Netlify UI → **Deploys** → last good deploy → **Publish deploy**. Lock auto-publishing while investigating ✅ ([Manage deploys](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/)). Record the event here.

## 4.7 Summary: verified vs. unverified

| Statement | Status |
|---|---|
| `[[headers]]` with `for`/`values` in `netlify.toml`; `[build] publish` with no command | ✅ Netlify docs |
| `Content-Type` and `Cache-Control` can be set; `Content-Encoding` cannot | ✅ Netlify docs |
| Default `Cache-Control: public, max-age=0, must-revalidate` and CDN `s-maxage=31536000`; cache invalidated on every deploy | ✅ Netlify docs |
| No SPA catch-all redirect; a forced `200!` would hide missing files | ✅ Netlify docs (shadowing) |
| 54,000 files per directory; 25,000 files per ZIP; API deploy rate limits | ✅ Netlify docs |
| Free automatic HTTPS | ✅ Netlify docs |
| `netlify.toml` parses; publish = `public`; no build command; headers as in §4.2 | 🧪 knowledge TOML check (12/12 PASS, 2026-12-03) |
| Headers and status codes from `scripts/serve-local.py` match §4.2 | 🧪 `curl -I` against the local server, output at scratchpad `results/curl-I-local.txt` |
| No two header rules set the same header on the same path | 🧪 script over 10 sample paths, 0 conflicts |
| opencv.js 4.13.0 = 10,964,323 bytes, single file, no SharedArrayBuffer, gzip -9 = 3,543,358 bytes | 📏 Measured |
| CSP needs `'unsafe-eval'`; `'wasm-unsafe-eval'` alone fails | 🧪 Tested (Chromium, `script-src` only) |
| The full CSP in §4.2 loads the app with no violations, local server | 🧪 Chromium, upload→save→camera→download, 0 page or worker violations (CDP, 2026-12-03) |
| The full CSP in §4.2 on Netlify | ❓ Not tested (Vera's gate on a Deploy Preview) |
| `data:` in `connect-src` is required (embedded Wasm) | 🧪 Without it: 3 worker violations, flow still passes via fallback |
| Overlapping `[[headers]]` rules merge in a defined order | ❓ Unverified (the config has no overlap) |
| No COOP/COEP needed | 📏 + 🧪 |
| Recommended ≤ 10 MB per file (opencv.js is 10.96 MB) | 💬 Forum only (Netlify staff, 2025) |
| Automatic Brotli/gzip for JS | 💬 Forum only; consistent with docs (Content-Encoding is platform-controlled) |
| Netlify's default `Content-Type` for `.wasm` | ❓ Unverified (set explicitly in `netlify.toml`) |
| ETag / `304` revalidation | ❓ Unverified |
| Netlify applies these headers on a live deploy | ❓ Unverified until the first Deploy Preview (§4.6) |
| Drag and drop of `public/` applies no headers | ❓ Unverified (reasoned from file location; not run) |
| An 11 MB file deploys reliably by every method | ❓ Unverified (check after first deploy; fallback is the split build) |
