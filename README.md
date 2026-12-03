# Photo-to-Line-Art Studio

A coloring-page generator. Upload a photo or take one with your webcam, and the app turns it into a black-and-white line drawing that you can print or download as a PNG. Every page is kept in a library in your browser.

**Live app: https://phototolineartstudio.netlify.app/**

Built as a Computer Vision final-exam project. Source: https://github.com/elisathrs/photo-to-line-art-studio

- The line art is made by **OpenCV.js** (OpenCV compiled to WebAssembly), which runs in a **Web Worker** so the page stays responsive.
- Pages are stored in **IndexedDB**, in your browser.
- **Photos never leave the device.** There is no server, no API key and no build step.

## Features

- Choose a photo with the file picker, drag one onto the page, or take one with the camera.
- Presets for pet, portrait and landscape photos.
- Three styles: outline, sketch, or both.
- Adjustable line thickness, and a compare view against the original photo.
- Orientation (auto, portrait or landscape) and paper size (A4 or Letter).
- Library: save pages, reopen them, rename, delete, and adjust a saved page.
- Print a page, or download it as a PNG.
- Storage: see how much space the library uses, delete the original photos, or reset the app data.
- Info pages: [How it works](public/how-it-works.html) and [Resources](public/resources.html) (served at `/how-it-works.html` and `/resources.html`).

## Privacy

- Your photo is processed on your device, in the page and in the worker. It is stored in your browser's IndexedDB. It is not uploaded.
- The Content-Security-Policy sets `connect-src 'self' data:`, so the page may connect only to its own origin. No code in `public/` makes a network request with a photo (a grep for `fetch`, `XMLHttpRequest`, `WebSocket` and `sendBeacon` finds none).
- The camera is allowed for this site only (`Permissions-Policy: camera=(self)`). The microphone and location are disabled.
- The info pages link to other sites, which open only when you click a link.

## Run locally

Requirements: Python 3.11 or newer. The local server uses only the standard library.

```bash
python3 scripts/serve-local.py              # http://127.0.0.1:8888/
python3 scripts/serve-local.py --port 8899  # another port
```

The script serves `public/` and applies the same header rules as `netlify.toml` (CSP, cache and security headers). It does not emulate ETag/304 responses, compression or Netlify's CDN. See [docs/04](docs/04-netlify-deployment.md) §4.5.

Open `http://127.0.0.1:8888/` or `http://localhost:8888/`. Both count as a secure context, so the camera works. A LAN address such as `http://192.168.x.x` does not, so test the camera on a phone through a Netlify Deploy Preview instead.

**Plain static server (fallback).** Any static file server works. This one does not send the Netlify headers, so the app runs without its CSP and cache rules. Use it only for a quick look:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory public
```

**Tests.** The tests use the pre-installed Playwright and Chromium. They never run `playwright install`.

```bash
node tests/run-all.mjs                                  # all app specs in Chromium
node tests/run-all.mjs 09                               # one spec, matched by filter
APP_URL=http://127.0.0.1:8773 node tests/run-all.mjs    # against a running server (for example the one above)
```

The runner prints a PASS / FAIL / SKIP table and writes `tests/results/report.json`. A SKIP means the check did not run. It is not a pass. The pipeline and worker harness is separate: `bash docs/validation/harness/run-tests.sh`.

## Project structure

```
netlify.toml              Netlify config: publish dir, security and cache headers (Harbor)
README.md                 this file (Harbor)
CLAUDE.md                 team guide and fixed architecture
public/                   the static site, served as-is (no build step)
  index.html              app shell (Loom)
  how-it-works.html       info page
  resources.html          info page: links to the sources used
  manifest.webmanifest    web app manifest
  cv-worker.js            Web Worker that loads OpenCV.js and runs the pipeline (Forge)
  js/
    app.js                wires the UI to the engine and the library (Loom)
    engine.js             CvEngine: worker lifecycle and jobs (Forge)
    line-art.js           the line-art pipeline, loaded in the worker (Iris)
    db.js                 IndexedDB library (Ledger)
    copy.js, imaging.js, ui.js   copy, image helpers and UI helpers
  css/
    tokens.css            design tokens (Sable)
    styles.css            app styles (Loom)
  icons/                  app icons, favicon, maskable icon, UI icon sprite, LICENSES.md
  vendor/opencv-4.13.0/
    opencv.js             pinned OpenCV.js 4.13.0, cached for a year (Forge)
scripts/
  serve-local.py          local server with the netlify.toml headers (Harbor)
tests/                    Playwright app tests, fixtures and results (Vera)
docs/                     research notes, decisions and validation (topic owners)
knowledge/                per-agent reference notes
.claude/                  project agents and skills
```

Owners are the agents in [CLAUDE.md](CLAUDE.md). Files with no owner there have no owner mark.

## Deploy to Netlify

`netlify.toml` sets the publish directory to `public`, has no build command, and sets all security and cache headers. Netlify serves every site over HTTPS, which the camera needs.

**Option 1: connect the Git repository (recommended).**
1. In Netlify, choose **Add new site**, then **Import an existing project**, and pick this repository.
2. Leave **Build command** empty and set **Publish directory** to `public`. These match `netlify.toml`.
3. Deploy. Each pull request gets a Deploy Preview on its own HTTPS URL. Test the camera there.

**Option 2: Netlify CLI.** Run it from the repository root so `netlify.toml` is read:

```bash
npm install -g netlify-cli
netlify login
netlify deploy --dir=public          # draft deploy with a test URL
netlify deploy --dir=public --prod   # production
```

Whether the CLI applies the `netlify.toml` headers to a `--dir` deploy is not yet confirmed (❓ [docs/04](docs/04-netlify-deployment.md) §4.4). Check it with the commands below after the first deploy.

**Option 3: drag and drop (not for this app).** Dropping the `public/` folder on Netlify Drop does not include `netlify.toml`, which sits outside `public/`. The site would then run without its CSP and cache headers. This is unverified (❓ not run). Do not use drag and drop for the full app. Headers would apply to drag and drop only if a `public/_headers` file were added. This project keeps its headers in `netlify.toml` alone, so that file does not exist.

### After each deploy

Replace `<site>` with your site name, or use a Deploy Preview URL:

```bash
curl -sI https://<site>.netlify.app/ | grep -iE 'cache-control|content-security|x-content-type'
curl -sI https://<site>.netlify.app/vendor/opencv-4.13.0/opencv.js | grep -iE 'cache-control|content-type|content-length'
curl -s  https://<site>.netlify.app/vendor/opencv-4.13.0/opencv.js | sha256sum
# the SHA-256 must be 63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0
curl -sI https://<site>.netlify.app/vendor/opencv-4.13.0/nope.js | head -1
# expect HTTP 404, not 200
```

Expected: `cache-control: public, max-age=31536000, immutable` on `opencv.js`; `cache-control: public, max-age=0, must-revalidate` on `/`; `content-length: 10964323` on `opencv.js` if Netlify sends the file uncompressed (❓ not yet checked on Netlify, and compression would change this value). The 404 check proves a missing file is not served as an HTML page.

**Rollback.** In the Netlify UI, open **Deploys**, pick the last good deploy and choose **Publish deploy**. Lock automatic publishing while you investigate. Details are in [docs/04](docs/04-netlify-deployment.md) §4.6.

## How it was built (who did what)

The app was built by the agent team in [`.claude/agents/`](.claude/agents/), led by the orchestrator (Atlas). Each part was peer-reviewed by another expert before it was accepted.

| Agent | Part of the app |
|---|---|
| Iris (`opencv-js-expert`) | OpenCV.js line-art pipeline |
| Forge (`wasm-expert`) | opencv.js loading, Web Worker, `CvEngine`, Mat cleanup |
| Ledger (`indexeddb-expert`) | IndexedDB library and Reset app data |
| Wren (`ux-designer-apple-hig`) | Flows, states, accessibility, copy |
| Sable (`ui-designer-apple-liquid-glass`) | Visual design and icons |
| Loom (`frontend-engineer`) | The app shell |
| Vera (`qa-test-engineer`) | Browser tests and the regression gate |
| Harbor (`netlify-release-engineer`) | Netlify headers and deploy |
| Quill (`meta-agent`) | Team skills and the retrospective |

The orchestrator's full summary, with every wave, hand-off, peer review, decision and commit, is in **[docs/build-summary.md](docs/build-summary.md)**.

## Documentation

- [docs/README.md](docs/README.md): index of the research notes, decisions and validation.
- [docs/04-netlify-deployment.md](docs/04-netlify-deployment.md): headers, CSP, caching and deploy, with the evidence marks.
- [How it works](public/how-it-works.html) and [Resources](public/resources.html): the app's own info pages.
- [CLAUDE.md](CLAUDE.md): the team guide and the fixed architecture.

## Status

The app has been run in Chromium on the local server (2026-12-03): upload, save, reopen, camera, and download, with no CSP violations on the page or in the worker. No Netlify site is connected yet, so the Netlify deploy and the post-deploy checks have not been run.
