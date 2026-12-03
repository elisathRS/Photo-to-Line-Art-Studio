# 5. Why the app can hang, and how a user fixes it in Chrome DevTools

> Failure causes marked 🧪 were reproduced in headless Chromium (see [validation/](validation/README.md)). The DevTools steps come from the official Chrome documentation and were not clicked through in a real browser UI.
>
> Sources: Chrome DevTools *View and change IndexedDB data* (developer.chrome.com, read from the `GoogleChrome/developer.chrome.com` source); MDN *Using IndexedDB* (version changes in other tabs, browser shutdown), `blocked` / `versionchange` events, *Storage quotas and eviction criteria*, `WebAssembly.Memory`, *Using Web Workers*, `Worker.terminate()`; OpenCV.js *Using OpenCV.js* / *Basic Operations* (memory). *(build)* = read from the official opencv.js 4.13.0 file.

## 5.1 Failure modes

| # | Symptom the user sees | Root cause | Prevention in code |
|---|---|---|---|
| A | "Loading engine…" forever | `opencv.js` failed to download (404, a forced SPA redirect served HTML, offline); a **Content-Security-Policy without `'unsafe-eval'`** (🧪 tested: `EvalError`, and `cv` never loads, even with `'wasm-unsafe-eval'`); the readiness callback was missed (e.g. `onRuntimeInitialized` attached after init); or a bare **`await cv`** (🧪 tested on 4.13.0: it freezes the whole page in an infinite microtask loop) | Use the tested ready check from topic 1/2 (check `cv.Mat` first, never `await cv` unless `cv instanceof Promise`). Allow `'unsafe-eval'` if a CSP is used (topic 4). Add a 30 s load timeout with an error message and a **Retry** button. Listen to `worker.onerror` (an `importScripts` failure throws `NETWORK_ERROR`). |
| B | Page frozen, can't scroll or click; Chrome shows "Page unresponsive" | OpenCV is running **on the main thread** (a large `bilateralFilter` with d=9 takes seconds on a 12 MP image) | Do all OpenCV work in the worker (topic 2). Downscale first. Never call `cv.*` from UI handlers. |
| C | Spinner never ends after "Generate", but the UI still responds | **Stuck worker**: an exception was swallowed and no reply was posted, an OpenCV C++ exception (a numeric pointer) was not converted, the worker died from OOM, or a message `id` mismatch | Always `postMessage` an `error` reply in `catch`, and convert numeric OpenCV exceptions with `cv.exceptionFromPtr(err).msg` (🧪 exists in 4.13.0 and gives readable messages). Use a per-job timeout → `worker.terminate()` + respawn. Offer a **Cancel / Reset engine** button. Handle the worker `error` / `messageerror` events. |
| D | Works a few times, then fails or gets slower; Task Manager shows tab memory climbing | **Wasm heap leak**: `cv.Mat`s not deleted. Wasm memory is not GC'd and grows in 64 KiB pages up to the build's **1 GiB maximum** *(build)* | `try/finally` delete of every Mat (topic 1). Downscale. Respawn the worker after N jobs or on error, which frees the whole heap. |
| E | "Aw, Snap! Out of memory" tab crash | Several full-resolution Mats plus leaks plus big decoded images on the main thread | Same as D. Use `createImageBitmap` + transfer instead of copying ImageData. `bitmap.close()`. Revoke object URLs. |
| F | Library never loads; first save hangs; no error | **Blocked IndexedDB upgrade**: a newer deploy calls `open(name, 2)` while an **old tab** holds version 1 open and does not close on `versionchange`. MDN: "an `onblocked` event is fired until they are closed or reloaded… If you don't do this then the upgrade won't happen until the user closes the tab." | `db.onversionchange = () => db.close()` plus a "reload" banner. `req.onblocked` shows "Close other tabs of Line-Art Studio". A timeout around `openDb()`. |
| G | "Couldn't open library" after an update rollback | **`VersionError`**: the code asks for a lower version than is on disk (an old cached JS against a newer DB) | Handle `VersionError` with a "Reload to update" message. Never decrease `DB_VERSION`. |
| H | Save fails: "storage full" | **`QuotaExceededError`** (transaction aborts) | Catch it. Show `navigator.storage.estimate()`. Offer to delete originals or old pages. |
| I | Library suddenly empty | Eviction of best-effort data (storage pressure, or Safari's 7-day rule), Incognito session ended, or the user cleared site data | Call `navigator.storage.persist()` after the first save. Provide export/backup. Warn in Incognito. |
| J | A transaction "randomly" fails with `TransactionInactiveError` | A non-IDB `await` inside a transaction let it auto-commit | Prepare data first, then open the transaction (topic 3). |
| K | Corrupted or half-saved page | Writes split across transactions, or the tab closed mid-write | One transaction per logical save. Never write in `unload`. Use the `beforeunload` warning while a save is pending (MDN). |

## 5.2 What the app should do on its own

1. **Health indicators:** engine status (loading / ready / busy / error), DB status (open / blocked / error), and storage usage.
2. **Self-recovery buttons in a "Troubleshoot" menu:**
   - *Reset engine*: `worker.terminate()` and respawn (fixes A, C, D).
   - *Reconnect library*: close and reopen the DB.
   - *Export library* (backup before any destructive step).
   - *Delete all data*: `indexedDB.deleteDatabase('line-art-studio')` after a confirm. Its request can also fire `onblocked` if another tab is open.
3. **Error messages that name the fix.** Example: "Another tab of Line-Art Studio is using an older version of your library. Close it and this page will continue."
4. **Instrumentation:** log job duration, image size and (in dev) heap size after each job, so leaks show up as a rising line.

## 5.3 User guide: fixing it in Chrome DevTools

Open DevTools with **F12**, **Ctrl+Shift+I** (Windows/Linux) or **Cmd+Option+I** (macOS), then open the **Application** tab. Steps below follow the official Chrome DevTools *View and change IndexedDB data* page.

### Inspect the library (IndexedDB)
1. **Application** → in the left sidebar, expand **Storage → IndexedDB**.
2. Expand **`line-art-studio - https://<your-site>`**. The DevTools doc explains that the label is the database name followed by the origin that can access it.
3. **Click the database** "to see its origin and version number". Compare it with the version the app expects (useful for failure modes F and G).
4. **Click an object store** (`pages`, `originals`, `settings`, `history`) "to see its key-value pairs". It also shows **Total entries** and, for `history` (autoIncrement), **Key generator value**, which is "the next available key".
5. Click a cell in the **Value** column to expand it. Blobs show as Blob entries rather than images.
6. Click an **index** (e.g. `createdAt`) to sort the store by that index.
7. **Important:** "IndexedDB data does not update in real-time." Click **Refresh** (or **Refresh database** on the database view) after the app saves something.
8. Known limitation from the doc: "Third-party databases are not visible" (e.g. inside iframes). This app is first-party, so this doesn't apply.

### Delete specific data
- **One entry:** select the row (it highlights blue), then press **Delete** or click **Delete Selected**.
- **Everything in one store:** view the store → **Clear object store**.
- **The whole database:** view the database → **Delete database**. The app recreates an empty library at the current version on next load. If another tab of the app is open, close it first, or the delete waits (`blocked`).
- Keys and values are **not editable** in the panel. To edit, run JavaScript in the **Console** or a **Snippet** (the doc recommends Snippets), e.g.:
  ```js
  const r = indexedDB.open('line-art-studio');
  r.onsuccess = () => {
    const tx = r.result.transaction('settings', 'readwrite');
    tx.objectStore('settings').delete('defaults');   // reset saved slider defaults
    tx.oncomplete = () => console.log('settings reset');
  };
  ```

### Clear everything ("Clear site data")
DevTools doc, *Delete all IndexedDB storage*: open the **Clear storage** pane, make sure the **IndexedDB** checkbox is enabled, then click **Clear site data**. In current Chrome versions this pane is labelled **Application → Storage**. It also shows the origin's **usage vs. quota**, which is handy for failure mode H. Clearing site data with all boxes checked also removes caches, cookies, local storage and any service worker. **This permanently deletes the user's coloring pages**, so export first.

### Unstick a hung worker or engine
- **Application → Frames → (top) → Workers** (or the **Sources** panel → **Threads** sidebar) lists `cv-worker.js`. Selecting it in **Sources** lets you **pause** it to see where it is stuck, which is usually inside a long OpenCV call or waiting for a message that never came.
- **Console:** use the context drop-down (top-left, "top") to switch to the worker and evaluate `cv.getBuildInformation ? 'ready' : 'not ready'`.
- The simplest user fix: **reload the page**, which terminates the worker and frees its Wasm heap. If the page itself is frozen (failure mode B), close the tab from **Chrome Task Manager** (Shift+Esc on Windows/Linux, or *More tools → Task manager*). It also shows the tab's and the worker's memory, which is how to spot failure modes D and E.

### Blocked database upgrade (failure mode F), step by step
1. Close **every other tab and window** with the app open, then reload. This is the documented cause: other open connections must close before an upgrade can proceed.
2. If it is still stuck: DevTools → **Application → IndexedDB → line-art-studio** and check the **version**.
3. As a last resort, **Delete database** (after exporting, if the app still allows it) or **Clear site data**, then reload.

### Network / loading problems (failure mode A)
- **Network** panel → reload → find `opencv.js`. Status must be `200` with `content-type: application/javascript` (not `text/html`). A `.wasm` request (split builds only) must be `application/wasm`.
- With **Disable cache** checked, the full download is ~3.5 MB compressed, so slow networks need patience. Check **Console** for `Failed to load` or `Unexpected token '<'` (an HTML fallback was served in place of the script).
- **Application → Service workers** (if a service worker is added later): **Unregister** / **Update on reload** to escape a stale cached app version that triggers `VersionError`.

## 5.4 Quick triage table for the support/README page

| User says | First thing to try | Then |
|---|---|---|
| "Stuck on loading engine" | Reload; check internet | DevTools Network: is `opencv.js` 200 and JavaScript? |
| "Generate never finishes" | Click **Reset engine** or reload | Use a smaller photo; report the browser and photo size |
| "Library won't load" | Close other tabs of the app, then reload | DevTools → Application → IndexedDB: check the version, then Delete database |
| "My pages disappeared" | Was it Incognito, or was site data cleared? | Import a backup; enable persistent storage |
| "Storage full" | Delete old pages or originals in the app | DevTools → Application → Storage: check usage, then Clear site data as a last resort |

## 5.5 Which failure modes the regression gate executes

🧪 `node tests/run-all.mjs` (2026-12-03, Chromium, real headers via `scripts/serve-local.py`). See [validation/README.md](validation/README.md) for the results.

| Mode | Test |
|---|---|
| A (engine never loads, CSP) | spec 01: engine ready under the real CSP, opencv.js 200 as JavaScript, zero CSP violations in page and worker. The watcher is proven with deliberate violations. |
| C (stuck job) | spec 07: a 3 s job is cancelled, the engine respawns, the next job works, no stale result appears. |
| F (blocked upgrade) | spec 05: module events, and the UI: status banner, then an alert banner after 10 s, no endless skeleton, recovery when the old tab closes. |
| G (`VersionError`) | spec 05: disk v99 and a versionchange from another tab both show the Reload banner and never downgrade. |
| H (quota) | spec 04: `QuotaExceededError` becomes `StorageFullError`, nothing written. |
| J, K (transactions) | spec 04: a failed save rolls back originals, pages and history together. |
| Reset blocked by another tab | spec 06: queued reset, Cancel disabled, Esc ignored, finishes when the tab closes. **Finding:** focus is lost to `<body>` after "Try again" appears. |
| D, E (memory), I (eviction) | Not covered by the app gate. D is covered by the harness heap sample; E and I need real devices. |
