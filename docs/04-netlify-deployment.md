# 4. Deploying on Netlify: serving `opencv.js` and Wasm as a static site

> **Verification status (2026-12-02).** Every Netlify statement below was checked against the current official Netlify documentation, read from the Markdown versions Netlify publishes (append `.md` to any docs.netlify.com URL). Each statement carries one of these tags:
>
> - **✅ Netlify docs**: stated in the linked official page (quoted where it matters).
> - **🧪 Tested**: executed in Chromium in this project (see [validation/](validation/README.md)).
> - **📏 Measured**: measured on the official `opencv.js` 4.13.0 file.
> - **💬 Forum only**: not in the official docs; taken from Netlify's support forum (answers.netlify.com). Weaker evidence.
> - **❓ Unverified**: could not be confirmed from any official source. Treat it as an assumption and check it after the first deploy (§4.6).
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
| `opencv.js` glue + `opencv.wasm` | only with a custom `--disable_single_file` build | Smaller in total (no base64 overhead). The `.wasm` must be served as `application/wasm` for `WebAssembly.instantiateStreaming` (MDN: wrong MIME → `TypeError`). |
| App files | small | `index.html`, `app.js`, `cv-worker.js`, `js/line-art.js`, `db.js`, CSS, icons. |

The app is a **pure static site**: no server functions and no environment variables. All processing and storage happen in the browser.

**Self-host; don't hot-link.** `docs.opencv.org/4.x/opencv.js` is documentation hosting, not a versioned CDN. `4.x` moves to new releases, and it adds a third-party origin to the critical path. Commit a pinned copy at a **versioned path**:

```
public/
  index.html
  app.js  cv-worker.js  db.js  styles.css
  js/line-art.js
  vendor/opencv-4.13.0/opencv.js      ← version in the path = safe to cache "forever"
  _headers
netlify.toml
```

### File size: the one real risk

- **✅ Netlify docs:** no per-file size limit is documented for static files in [Create deploys](https://docs.netlify.com/deploy/create-deploys/), [Deploy overview](https://docs.netlify.com/deploy/deploy-overview/) or the [API guide](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/). The documented limits are:
  - "a limit of **54,000 files per directory**" (Deploy overview).
  - "a limit of **25,000 files per zip extraction**" for ZIP deploys through the API.
  - API deploys "up to **3 times per minute and up to 100 times per day**".
  - The API guide also says: "when uploading large files, sometimes the request will time out. It is safe to retry these uploads a few times."
- **💬 Forum only:** a Netlify staff member (May 2025, [answers.netlify.com/t/145182](https://answers.netlify.com/t/what-is-the-maximum-allowed-object-size/145182)) wrote: "Regarding individual files, the **recommended size for uploading to deploys is no more than 10MB**." The official `opencv.js` 4.13.0 is **10.96 MB, slightly over that recommendation**. That is a recommendation, not a documented hard limit.
- **❓ Unverified:** whether a 10.96 MB file deploys reliably by every method. **Plan:**
  1. Deploy via Git (recommended below) and check the file is served in full (§4.6: `content-length` or a SHA-256 of the download).
  2. If uploads fail or time out, use the fallback: a custom build with `--disable_single_file` (topic 1 §1.4). That splits the file into a small JS glue file plus a `.wasm` binary, which is roughly 3/4 of the base64 size, because base64 is 4/3 the binary size. That should land under 10 MB, and needs the `.wasm` MIME header in §4.2.
- Git side (GitHub's own documented limits, not Netlify's): GitHub blocks files over 100 MB and warns above 50 MB, so committing 11 MB is fine without Git LFS.

## 4.2 Configuration

### `netlify.toml` (repository root)

Syntax from [File-based configuration](https://docs.netlify.com/build/configure-builds/file-based-configuration/) (✅: `[build]` with `publish` and `command`) and [Custom headers](https://docs.netlify.com/manage/routing/headers/) (✅: "We use TOML's array of tables… `for`: the path or URL where the headers will be added. `values`: a map of values to add to the response headers").

```toml
[build]
  publish = "public"        # folder that is served; no build command is needed for plain static files

# Versioned OpenCV build: the content at this URL never changes, so browsers may cache it for a year
[[headers]]
  for = "/vendor/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "strict-origin-when-cross-origin"
    Permissions-Policy = "camera=(self)"     # webcam capture from this origin only
```

### Equivalent `_headers` file (in the publish folder)

✅ Netlify docs: "Save a plain text file called `_headers` to the publish directory… you can specify one or several URL paths with their additional headers indented below them. Any line beginning with `#` will be ignored as a comment. Header field names are case insensitive."

```
/vendor/*
  Cache-Control: public, max-age=31536000, immutable

/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self)
```

Facts about header rules (✅ [Custom headers](https://docs.netlify.com/manage/routing/headers/) unless marked otherwise):
- Wildcards: "Wildcards (`*`) can be used at any place inside of a path segment to match any character." Netlify's own example applies `/*` "for all pages on your site", so `/vendor/*` covers everything under `/vendor/`.
- Headers are global: "the headers are global for all builds and cannot be scoped for specific branches or deploy contexts" (there is a documented workaround using per-context build commands).
- **You cannot set `Content-Encoding`, `Content-Length`, `Accept-Ranges`, `Age`, `Date`, `Server`, `Transfer-Encoding`** and a few others: "Custom headers for these are typically ignored because Netlify's web servers need to set these headers." `Content-Type` and `Cache-Control` are **not** on that list, so they can be set.
- Custom headers "apply only to files Netlify serves from our own backing store", not to proxied or function responses. That is irrelevant here, because everything is static.
- ❓ Unverified: how Netlify merges **two rules that both match** the same path and set the **same** header. The docs explain multi-value headers *within* a rule but not precedence between rules. The configuration above avoids the question: `/vendor/*` sets only `Cache-Control`, and `/*` never does.
- Use **one** mechanism (`netlify.toml` *or* `_headers`) to keep it simple. ❓ The docs describe both, but not their precedence when both set the same header.

### Only for a split build (`--disable_single_file`)

```
/vendor/opencv-4.13.0/opencv.wasm
  Content-Type: application/wasm
```

❓ Unverified: Netlify's default `Content-Type` for `.wasm`. It is not stated in the official docs. Setting it explicitly is allowed (see above) and removes the question. In a forum thread (💬 [t/69428](https://answers.netlify.com/t/netlify-corrupting-served-data-files-by-compressing-already-compressed-files/69428)), a staff member reported that an unusual extension (`.js.br`) was served as `application/octet-stream` until a Content-Type header was set, which supports setting it explicitly.

### Content-Security-Policy (🧪 tested; corrects an earlier version of this doc)

If you add a CSP, opencv.js 4.13.0 **requires `'unsafe-eval'`**. Its Emscripten/Embind glue code compiles generated JavaScript at runtime. Tested in Chromium 158 with a `<meta http-equiv="Content-Security-Policy">`:

| `script-src` | Result |
|---|---|
| `'self'` | ❌ `EvalError: Evaluating a string as JavaScript violates the following Content Security Policy directive…` and `cv` never loads |
| `'self' 'wasm-unsafe-eval'` | ❌ same `EvalError`, so `'wasm-unsafe-eval'` is **not** enough |
| `'self' 'unsafe-eval'` | ✅ loads and runs. A `connect-src` violation for a `data:` URL was still reported, but loading succeeded. |

If you need a CSP header on Netlify, start from:
```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-eval'; connect-src 'self' data:; img-src 'self' blob: data:; worker-src 'self'; media-src 'self' blob:
```
❓ The full header above was not deployed or tested as a whole. Only the `script-src` variants in the table were tested. Netlify's [CSP page](https://docs.netlify.com/manage/security/content-security-policy/) covers nonce-based CSP and does not mention Wasm.

### Headers this app should NOT set
- `Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy` are only needed for `SharedArrayBuffer` / threaded Wasm (MDN `crossOriginIsolated`). The prebuilt `opencv.js` 4.13.0 has no `SharedArrayBuffer` 📏 and ran single-threaded in the tests 🧪. COEP would also block cross-origin resources that lack CORP/CORS. Add them only if a `--threads` build is adopted:
  ```
  /*
    Cross-Origin-Opener-Policy: same-origin
    Cross-Origin-Embedder-Policy: require-corp
  ```

### Redirects
This is a single page, so **no redirect rule is needed**. If client-side routes are added later:
- ✅ [Rewrites and proxies](https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/): the SPA rule is `/*  /index.html  200` in `_redirects`.
- ✅ Shadowing: "By default, you can't shadow a URL that actually exists within the site… The path `/partials/chat.html` would still render the contents of that file, if that file actually exists." So the SPA rule does **not** replace `opencv.js`. **Never use the forced form** (`/*  /index.html  200!`): "This will rewrite everything… even if a file matches the URL." That would serve HTML in place of `opencv.js`, and the worker would fail with `Unexpected token '<'`.

## 4.3 Caching and compression

**✅ Netlify docs** ([Caching overview](https://docs.netlify.com/build/caching/caching-overview/)):
- Defaults when you set nothing, for static assets:
  ```
  Netlify-CDN-Cache-Control: public, s-maxage=31536000, must-revalidate
  Cache-Control: public, max-age=0, must-revalidate
  ```
- "Static asset responses on Netlify are cached on Netlify's global edge nodes and **automatically invalidated whenever a deploy changes the content**… unless there is a new deploy or manual purge, we treat static asset responses as fresh for up to one year **and ignore any attempts to set cache control headers with a shorter `max-age`**." That sentence is about **Netlify's CDN**. What the browser does is still governed by the `Cache-Control` sent to it.
- "all new deploys invalidate the cache for the given deploy context by default" (atomic deploys).
- Precedence: `Netlify-CDN-Cache-Control` > `CDN-Cache-Control` > `Cache-Control` for Netlify's own cache. "Netlify always passes `CDN-Cache-Control` and `Cache-Control` downstream."

What this means for the app:
- **Unversioned files** (`index.html`, `app.js`, `cv-worker.js`…) keep the default `max-age=0, must-revalidate`. The browser checks for a new version on every load, and a new deploy is picked up immediately. **Don't give them a long `max-age`.**
- **The versioned `/vendor/opencv-4.13.0/opencv.js`** gets `public, max-age=31536000, immutable`, so a returning visitor does not re-download the large engine. Bump the folder name when upgrading OpenCV (and update `importScripts`).
- ❓ Unverified: that revalidation of unchanged files is answered with `304 Not Modified` through ETags. Netlify's caching doc does not mention ETags. Check it in DevTools (§4.6).
- ✅ The [JavaScript SPAs](https://docs.netlify.com/build/configure-builds/javascript-spas/) page warns that with hashed filenames and atomic deploys, "filename changes may break asset references… `Uncaught SyntaxError: Unexpected token`". Here, an old open tab could request an old vendor path after an upgrade. Keep the previous `vendor/opencv-X` folder for one release, or reload the app on `versionchange` (topic 3).

**Compression:**
- ❓ **Not in the official docs.** Netlify's docs do not describe automatic gzip/Brotli for static files.
- 💬 Forum only: Netlify staff, 2020 ([t/15539](https://answers.netlify.com/t/can-i-disable-brotli-compression/15539)): "there is no way to disable brotli support for an individual site". A forum answer from 2022 ([t/51062](https://answers.netlify.com/t/serving-brotli-compressed-files/51062)): "We automatically brotli or gzip request most suitable asset types for you if the browser requests it; no additional config required or possible."
- ✅ Consistent with the docs: `Content-Encoding` is on the list of headers you **cannot** set yourself, so compression is the platform's job. Do **not** commit pre-compressed `.br`/`.gz` copies under the original name.
- Expected transfer size if compression is applied: about 3.5 MB (gzip -9 size measured 📏). Confirm `content-encoding` after the first deploy (§4.6).

## 4.4 Deploy methods (✅ [Create deploys](https://docs.netlify.com/deploy/create-deploys/))

| Method | Docs summary | Use for this project |
|---|---|---|
| **Deploy with Git** | Continuous deployment: "Netlify automatically builds your site every time you push a change to your connected Git repository." | **Recommended.** Connect `elisathRS/Photo-to-Line-Art-Studio` and set publish directory `public`. Pull requests get Deploy Previews. |
| **Netlify CLI** | "deploy directly to your production site from the command line with `netlify deploy --prod`" (install: `npm install -g netlify-cli`) | Manual deploys and testing. |
| **Drag and drop** | "Drop a project folder to Netlify Drop for instant deployment, no account required" | Quick demo only. |
| **API** | "Create deploys programmatically using a file digest or ZIP file" | Not needed. |

```bash
npm install -g netlify-cli
```

```bash
netlify deploy --dir=public --prod
```

❓ The `--dir` flag is standard Netlify CLI usage but was not re-checked against the CLI reference in this pass. `netlify deploy --help` confirms it locally.

**HTTPS:** ✅ [HTTPS (SSL)](https://docs.netlify.com/manage/domains/secure-domains-with-https/https-ssl/): "Netlify offers free HTTPS on all sites, including automatic certificate creation and renewal." The app needs HTTPS: `getUserMedia` (webcam) and `navigator.storage.persist()` require a secure context.

## 4.5 Summary: verified vs. unverified

| Statement | Status |
|---|---|
| `_headers` file syntax; `[[headers]]` with `for`/`values` in `netlify.toml` | ✅ Netlify docs |
| `Content-Type` and `Cache-Control` can be set; `Content-Encoding` cannot | ✅ Netlify docs |
| Default `Cache-Control: public, max-age=0, must-revalidate` and CDN `s-maxage=31536000`; cache invalidated on every deploy | ✅ Netlify docs |
| SPA rewrite `/* /index.html 200`; shadowing; forced `!` overrides files | ✅ Netlify docs |
| 54,000 files per directory; 25,000 files per ZIP; API deploy rate limits | ✅ Netlify docs |
| Free automatic HTTPS | ✅ Netlify docs |
| opencv.js 4.13.0 = 10,964,323 bytes, single file, no SharedArrayBuffer, gzip -9 = 3,543,358 bytes | 📏 Measured |
| CSP needs `'unsafe-eval'`; `'wasm-unsafe-eval'` alone fails | 🧪 Tested (Chromium) |
| No COOP/COEP needed | 📏 + 🧪 |
| Recommended ≤ 10 MB per file (opencv.js is 10.96 MB) | 💬 Forum only (Netlify staff, 2025) |
| Automatic Brotli/gzip for JS | 💬 Forum only; consistent with docs (Content-Encoding is platform-controlled) |
| Default MIME type for `.wasm` | ❓ Unverified (set it explicitly if you split the build) |
| ETag / `304` revalidation | ❓ Unverified |
| Precedence when two header rules set the same header, or `_headers` vs `netlify.toml` | ❓ Unverified (avoided by design) |
| An 11 MB file deploys reliably by every method | ❓ Unverified (check after first deploy; fallback is the split build) |

## 4.6 Post-deploy verification (turns the ❓ items into facts)

```bash
curl -sI -H 'Accept-Encoding: br, gzip' https://<site>.netlify.app/vendor/opencv-4.13.0/opencv.js
```

Expect `200`, a JavaScript `content-type`, `cache-control: public, max-age=31536000, immutable`, and a `content-encoding` of `br` or `gzip`.

```bash
curl -s https://<site>.netlify.app/vendor/opencv-4.13.0/opencv.js | sha256sum
```

Expect `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0`, which proves the full 10.96 MB file deployed intact.

```bash
curl -sI https://<site>.netlify.app/
```

Expect `cache-control: public,max-age=0,must-revalidate` (Netlify's default) and look for an `etag` header.

In Chrome DevTools → **Network**: reload twice. On the second load `opencv.js` should come from the disk or memory cache with no request. `index.html` should revalidate (`304` if ETags are used).
