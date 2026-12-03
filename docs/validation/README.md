# Validation: pipeline and worker code, tested in a browser

This folder records how the code in [01-opencv-js-functions-and-loading.md](../01-opencv-js-functions-and-loading.md) (`lineArt`) and [02-webassembly-memory-and-workers.md](../02-webassembly-memory-and-workers.md) (worker + `CvEngine`) was executed, and what the results were.

## What was tested, exactly

- **Code under test:** extracted **verbatim** from the markdown files by `harness/tools/extract.py` (the code blocks containing `function lineArt(`, `// cv-worker.js` and `class CvEngine`). Nothing was hand-copied, so the docs and the tested code cannot drift apart.
- **OpenCV.js:** the official `https://docs.opencv.org/4.13.0/opencv.js`, 10,964,323 bytes, SHA-256 `63366510248adf3a7eddf3e793dd825404efb7df3749f4d6f8557c7fa4ca8aa0`.
- **Browser:** headless Chromium 158.0.8127.36 driven by Playwright 1.63.0, Linux x86-64 container. Pages were served by a local static server (`python3 -m http.server`).
- **Inputs:** five public sample photos from the OpenCV repository (`samples/data` at tag 4.13.0):

  | File | Size | Stands in for |
  |---|---|---|
  | `baboon.jpg` | 512×512 | pet / animal fur |
  | `messi5.jpg` | 548×342 | person / portrait |
  | `home.jpg` | 512×384 | building against sky |
  | `building.jpg` | 868×600 | architecture with trees |
  | `fruits.jpg` | 512×480 | low-contrast still life |

  Plus a synthetic **4000×3000 (12 MP)** JPEG made by upscaling `baboon.jpg` in the browser, to exercise the downscale and memory paths.
- **Date:** 2026-12-02 (first run); re-run 2026-12-03 with `line-art.js` v3 (see below).

## Results (final code as in the docs)

All numbers are from [results/report.json](results/report.json). Visual output is in [results/contact-sheet.png](results/contact-sheet.png).

| Check | Result |
|---|---|
| Main thread: `utils.js`-style loader, then `cv.imread(<img>)` and `cv.imshow` | ✅ Ready in ~0.44 s. `imread` returned `CV_8UC4` 512×512 with 4 channels. `imshow` sized the canvas to 512×512. |
| Classic worker: `importScripts(opencv.js)` + ready check from topic 2 | ✅ Ready in ~0.45 s. After `importScripts`: `cv instanceof Promise` = false, `cv.Mat` undefined, `cv.then` present, so the `onRuntimeInitialized` branch is the one that runs. |
| 15 jobs (5 photos × 3 presets) through `CvEngine.process` | ✅ All completed. Output size equals input size (all ≤ 2000 px). **Every output pixel is exactly 0 or 255** (0 grey values, 0 non-grey pixels). 29–170 ms per job. |
| Detail slider (baboon, `both`, thickness 1; detail 1/3/5/7/10) | ✅ Ink coverage 1.8 % → 4.0 % → 12.1 % → 21.3 % → 36.7 %, monotonic. In the tuning run, all 5 photos × 3 styles were monotonic too. |
| Thickness slider (baboon, contour, detail 5; thickness 1–5) | ✅ Ink 3.5 % → 6.9 % → 9.2 % → 13.6 % → 15.7 %, monotonic. |
| 12 MP input, `maxSide` 2000 | ✅ Output 2000×1500, 0.67 s, 5.7 % ink. |
| 12 MP input, `maxSide` 4000 | ⚠️ Ran fine (4000×3000 in 2.35 s), but the result was almost blank (0.14 % ink). The test image is an upscaled 512 px photo, which is very blurry at 4000 px, and the speck filter scales with image area. **This is not evidence about sharp 12 MP photos, which were not tested.** Use ~2000 px as the processing size. |
| Memory: 40 consecutive 12 MP → 2000 px jobs in one worker | ✅ 🧪 Re-run 2026-12-03 with pipeline v3: `cv.HEAPU8.length` is 128 MiB before the first job, grows **once to 256 MiB during the first 12 MP job**, then stays at 256 MiB for the other 39 jobs (41 samples, only two distinct values). Flat after the first job, so no leak. (The 2026-12-02 run with the v2 pipeline showed 128 MiB flat.) Plan for a 256 MiB heap, not 128 MiB. |
| Invalid settings (`detail: 100`) | ✅ Final code clamps the values, so the job succeeds. Before clamping, OpenCV threw an assertion; the worker reported it as a readable message via `cv.exceptionFromPtr` and the next job succeeded. |
| Timeout (5 ms) → `terminate()` → respawn → next job | ✅ Rejected with `Processing timed out`. A new worker was ready and the next job succeeded in ~0.64 s. |
| `cv.imread` / `cv.imshow` inside a worker | ✅ Confirmed they fail: `ReferenceError: HTMLImageElement is not defined` and `ReferenceError: HTMLCanvasElement is not defined`. |
| `bilateralFilter` on RGBA vs RGB | ✅ Confirmed: `CV_8UC4` throws (an OpenCV exception, received as a numeric pointer); `CV_8UC3` works. |
| `Mat.isDeleted()` / double `delete()` | ✅ `isDeleted` gives false then true. A second `delete()` throws `BindingError: Mat instance already deleted`. |
| `await cv` after initialization (main thread) | ⚠️ Confirmed hazard: **the page froze** (infinite microtask loop; Playwright could not evaluate anything for 5 s). The docs warn against it. |

### Re-run 2026-12-03: pipeline v3 and app presets

🧪 `bash docs/validation/harness/run-tests.sh`, Chromium 158.0.8127.36. Evidence: [results/report.json](results/report.json), [results/run.log](results/run.log), `results/*.png`. The extracted `site/js/line-art.js` is byte-identical to `public/js/line-art.js` (`cmp`). `test.html` now passes the **app presets** (`{preset:'pet'|'portrait'|'landscape'}`), not hand-written values.

| Check | Result |
|---|---|
| 15 jobs (5 photos × 3 app presets) | ✅ All completed, output size = input size, **0 non-binary pixels**, 35–96 ms per job. |
| Ink per photo (pet / portrait / landscape, %) | baboon 13.8 / 17.5 / 10.8, messi5 10.5 / 11.9 / 8.1, home 10.8 / 13.3 / 8.4, building 13.5 / 20.0 / 9.9, fruits 4.8 / 5.0 / 3.6. All in 3.6–20.0 %. The v2 pet preset gave 1.4 % on fruits. |
| Detail sweep (baboon, both, thickness 1; detail 1/3/5/7/10) | ✅ monotonic: 1.9 → 4.2 → 13.3 → 23.7 → **42.0 %**. Detail 10 exceeds the 40 % upper limit of `image-output-verification` (extreme slider end, not a preset). |
| Thickness sweep (baboon, outline, detail 5; 1–5) | ✅ monotonic: 4.4 → 7.7 → 10.0 → 14.7 → 16.9 %. |
| 12 MP, `maxSide` 2000 / 4000 | ✅ 2000×1500 in 0.66 s, 6.1 % ink / 4000×3000 in 2.3 s, **0.19 % ink** (same blur caveat as above). |
| `detail: 100` | ✅ clamped, job succeeds. |
| Timeout 5 ms → restart → next job | ✅ `Processing timed out`; next job ok in 0.58 s. |
| Heap | ✅ 128 MiB → 256 MiB once (first 12 MP job), then flat for 40 jobs. |
| `await cv` hazard | ✅ confirmed again: page frozen. |
| Known harness quirk | The harness worker (docs/02) still calls the legacy global `lineArt()` alias, and `extract.py` selects the docs/01 block by the text `function lineArt(`. Both work only while the alias stays. |

The committed `results/contact-sheet.png` predates v3 and was not regenerated by `run-tests.sh` (it only writes the per-photo PNGs).

### App-level gate: `node tests/run-all.mjs` (Wave 5, 2026-12-03)

🧪 Run through `scripts/serve-local.py`, so the real `netlify.toml` headers and CSP are in force. Chromium 158 only; Firefox and WebKit **not run**. Result of the full run: **PASS 240, FAIL 0, NOT RUN 3**, run twice in a row with identical counts (`tests/results/report.json`; nothing was skipped or loosened). The 3 NOT RUN: `db.onclose` cannot be forced, keyboard-only full flow and screen reader are manual.

| Spec | What it executes | Result |
|---|---|---|
| 01 engine | Real CSP, `html[data-engine]` -> ready, opencv.js 200 + JS MIME, page clickable while loading, zero CSP violations in page and worker (with two positive controls, so "zero" is meaningful) | 9 PASS |
| 02 generate | Both samples: file input -> live preview -> binary, ink 2-25 % (2.1 %), 1600x1200 kept, compare toggle | 16 PASS |
| 03 binary + ink | Module level (worker + `line-art.js`, 6 PASS x 4 checks) plus UI: app PRESETS == `LineArt.PRESETS`, 2 samples x 3 presets binary + ink, monotonic sweeps through the sliders | 46 PASS (v5: ink non-decreasing in Detail) |
| 04 save/reload/library | `db.js` schema, transactions, quota, rollback (module); UI: save, toast, reload, open, print (stub `window.print`, `html.is-printing`, `page.pdf()` = one A4 landscape / Letter portrait page), download, Adjust restores settings, rename, delete + Undo, camera with fake device | 48 PASS |
| 05 blocked upgrade | Module events plus UI banners: versionchange, disk v99, blocked (status, then alert after 10 s, skeleton gone by 15 s, recovers on release) | 20 PASS, 1 NOT RUN (`db.onclose` cannot be forced); final wait 45 s (was 15 s, timed out once under load) |
| 06 reset | Module plus UI: Cancel keeps data, confirm wipes, blocked path (role=alert, both copy strings, Cancel disabled, Esc ignored, finishes when the tab closes) | 33 PASS, now also: Try again while queued starts no second delete, focus stays on #alert-confirm, Cancel stays disabled, Esc ignored |
| 07 cancel | 3 s routed busy-wait jobs: Cancel ends busy, sliders revert, focus back, no stale result, next job works; 5 quick changes == a clean render | 14 PASS |
| 08 info pages | Footer + Help links, 200, h1, back links, `rel=noopener` (33 external links), keyboard | 17 PASS |
| 09 a11y | axe 4.14.1 on 20 states (empty, adjust, compare, dialogs, menus, page view, camera, errors, banner, 390 px, dark + reduced-motion + forced-colors), 320 px overflow on 9 states, reduced-motion and forced-colors smoke | 37 PASS, 2 NOT RUN (keyboard-only full flow, screen reader: manual) |

Earlier findings, all fixed and re-run green: (1) Iris, ink not monotonic in Detail, fixed by line-art v5 (fixed bilateral sigma); (2) Loom, focus lost to `<body>` after a blocked reset, fixed (focus goes to Try again); (3) Loom, pressed Compare toggle unreadable on hover (axe color-contrast), fixed. Fix 2b (Try again while a reset is queued only re-announces the status) is now covered by a new check in spec 06 (🧪 0 `deleteDatabase` calls after the click).

Contact sheets (human judgement, not tests): `tests/results/contact-sheet-03.png`, and `results/contact-sheet-detail.png` (Detail 1, 3, 5, 7, 10, outline, thickness 2; made by `tests/tools/contact-sheet-detail.mjs`). 🧪 Ink % at Detail 1/3/5/7/10: sample-pet 0.99 / 1.21 / 1.57 / 1.66 / 2.00, sample-landscape 1.62 / 1.62 / 1.63 / 1.73 / 2.06, baboon 3.6 / 5.64 / 9.49 / 15.32 / 30.78: non-decreasing on all three. My reading of the sheet: the two synthetic samples stay very sparse (1-2 % ink, under the 3 % colouring band; only the lines of the drawn shapes, no texture), while baboon runs from clean to very busy at Detail 10 (30.8 %, near the 40 % ceiling). Judgement for Iris and Sable, not a gate result.

### Bugs and weaknesses the tests found, and what changed

1. **`CvEngine` timeout reported `'cancelled'` instead of `'Processing timed out'`.** `restart()` rejected the in-flight job before the timer did. Fixed in topic 2 (remove the job from `pending` first), then re-tested.
2. **The first pipeline version gave poor drawings.** The "sketch" style was blotchy, low-contrast edges were missed (fixed Canny thresholds), and the detail slider was **not monotonic** (detail 1 gave 26.3 % ink, more than detail 3 at 25.6 %). It was replaced by the version now in topic 1. That version uses auto-Canny thresholds from the median, `medianBlur`, a stricter adaptive `C`, and speck removal with `connectedComponentsWithStats`.
3. **Settings could crash OpenCV** (even/negative `blockSize`). Inputs are now clamped.

### Visual quality: a judgement, not a test

See [results/contact-sheet.png](results/contact-sheet.png): input, then the three presets. In my judgement:
- **Good:** the buildings and the sports photo. Outlines are clear and mostly closed.
- **Too sparse:** the *pet* preset (contour, detail 4) on the baboon and the fruit. Contour mode at detail 4 leaves gaps.
- **Busy:** *both* and *sketch* on fur, which produce many short strokes.

These are tuning issues, not crashes. The sliders cover the range from sparse to busy, but the presets should be tuned on real user photos (pets, faces, landscapes), which this test did not have.

## Not tested

- Real phone photos (sharp 12 MP+, EXIF rotation, HEIC), a real webcam (only Chromium's fake device was used), a physical print, and Firefox and Safari (**not run**; only Chromium is installed).
- The 1 GiB heap limit itself. Nothing came close to it.
- The Netlify deployment (topic 4): only the local header emulation (`scripts/serve-local.py`) was executed. The IndexedDB code (topic 3) **is** executed now (specs 04, 05, 06).
- A keyboard-only run of the whole flow and a screen-reader pass (manual).
- Timing on real user hardware. All timings here come from a headless container and are only relative.
- Whether outlines are closed enough for coloring (no leak test was done).

## Re-running

```bash
docs/validation/harness/run-tests.sh
```

The script downloads `opencv.js` 4.13.0 and checks its SHA-256, downloads the sample photos, extracts the code from the docs, serves it locally, and runs `harness/tools/run.js` and `harness/tools/await.js` in headless Chromium. It needs `curl`, `python3`, Node.js with the `playwright` package and a Chromium that Playwright can launch. Set `OUT=/some/dir` to keep the committed results untouched. The 2026-12-02 run was repeated from a clean extraction and gave identical numbers.

🧪 Harness re-run 2026-12-03 (final gate, run twice, exit 0 both times; numbers read from the second run; the Detail sweep differs from the one below: 6.2 / 9.7 / 14.3 / 21.1 / 36.8 %, 15/15 runs strictly binary, ink 5.8-20.9 %, timeout -> `Processing timed out`, heap flat at 128 MiB over 41 samples). Earlier re-run for the Wave 5 gate (`bash docs/validation/harness/run-tests.sh`, exit 0). The harness has no pass/fail assertions of its own, so these are my reads of `results/report.json`: 15/15 runs strictly binary, ink 5.8-20.9 %; Detail sweep (5 points) 2.3 / 4.6 / 14.3 / 25.7 / 48.1 % and Thickness sweep 5.6 / 9.5 / 12.1 / 17.6 / 20.1 % both rise; timeout -> `Processing timed out`, next job ok after a restart (585 ms); `await cv` probe froze the page as documented. Not reconciled: this run shows the heap flat at 128 MiB over 41 samples, while the 256 MiB step noted above came from the earlier pipeline-v3 run, and the harness 12 MP job took 0.31 s (earlier 0.66 s). The harness tests the code extracted from docs/01, not `public/js/line-art.js`, which is why the monotonic failure above does not show here. If `await.js` reports `ERR_CONNECTION_REFUSED` on the first try (seen once on 2026-12-03, the local server was gone), rerun: the second run passed.
