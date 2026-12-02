# Photo-to-Line-Art Studio

A coloring-page generator. Upload a photo or take one with the webcam, and the app turns it into black-and-white line art you can print. Built as a Computer Vision final exam project.

- **OpenCV.js** (OpenCV compiled to WebAssembly) runs the line-art pipeline in a **Web Worker**, so the page stays responsive.
- Every generated page is kept in an **IndexedDB** library in the browser.
- **Photos never leave the device.** There is no server, no API key and no build step.

Design notes, tested code and decisions live in [`docs/`](docs/README.md). Team roles are described in [`CLAUDE.md`](CLAUDE.md).

## Run locally

The app is plain static files in `public/`. Serve them with the bundled script, which applies the same headers as `netlify.toml`:

```bash
python3 scripts/serve-local.py          # http://127.0.0.1:8888/
python3 scripts/serve-local.py --port 8899
```

Requirements: Python 3.11 or newer (standard library only). Open the app at `http://127.0.0.1:8888/` or `http://localhost:8888/`. Those count as a secure context, so the webcam works. A LAN address such as `http://192.168.x.x` does not, so test the camera on a phone through a Netlify Deploy Preview instead.

`scripts/serve-local.py` emulates only the header and file behaviour (no ETag/304, compression or redirects). See [`docs/04-netlify-deployment.md`](docs/04-netlify-deployment.md) §4.5.

## Deploy to Netlify

The site is a static Netlify site. `netlify.toml` in the repository root sets the publish directory (`public`), no build command, and all security and cache headers. Netlify serves every site over HTTPS.

**Option 1: connect the Git repository (recommended).**
1. In Netlify, choose **Add new site → Import an existing project** and pick this repository.
2. Leave **Build command** empty and set **Publish directory** to `public`. These match `netlify.toml`.
3. Deploy. Each pull request gets a Deploy Preview on its own HTTPS URL, which is the place to test the camera.

**Option 2: Netlify CLI.** Run from the repository root so `netlify.toml` is read:

```bash
npm install -g netlify-cli
netlify login
netlify deploy --dir=public          # draft deploy: test URL
netlify deploy --dir=public --prod   # production
```

**Option 3: drag and drop (demo only).** Dropping the `public/` folder on Netlify Drop does **not** apply `netlify.toml`, because that file sits outside `public/`. The app would then run without its CSP and cache headers. Use Option 1 or 2 instead.

### After each deploy

```bash
curl -sI https://<your-site>.netlify.app/vendor/opencv-4.13.0/opencv.js | grep -iE 'cache-control|content-type'
curl -s  https://<your-site>.netlify.app/vendor/opencv-4.13.0/opencv.js | sha256sum
# the sha256 must be 63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0
```

To roll back, open **Deploys** in the Netlify UI, pick the last good deploy and choose **Publish deploy**. Details are in docs/04 §4.6.

## Project structure

```
netlify.toml              Netlify config: publish dir, headers (CSP, caching). Owner: Harbor
README.md                 this file. Owner: Harbor
public/                   the static site, served as-is
  index.html              app shell (Loom)
  js/line-art.js          pipeline, runs in the worker (Iris)
  cv-worker.js            Web Worker that loads OpenCV.js (Forge)
  js/db.js                IndexedDB library (Ledger)
  vendor/opencv-4.13.0/   pinned OpenCV.js, cached for a year (Forge)
scripts/serve-local.py    local server that applies netlify.toml headers (Harbor)
tests/                    Playwright app tests and fixtures (Vera)
docs/                     design, pipeline, storage, deployment notes (topic owners)
knowledge/                per-agent reference notes
.claude/                  project agents and skills
```

`public/` is still being built in this wave, so the layout above shows the planned files. Check `ls public/` for what exists now.
