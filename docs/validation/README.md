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

### App-level module check (`tests/specs/03-binary-ink.test.mjs`)

🧪 `node tests/run-all.mjs 03`: `opencv.js` + `public/js/line-art.js` in a classic worker, the two synthetic fixtures (`tests/fixtures`, 1600×1200) × 3 presets. Binary: 6/6 pass. Deterministic: 6/6 pass. Size/aspect: 6/6 pass. **Ink 2–25 %: 0/6 pass, ink is 0.34–0.98 %** (too sparse: the cat body outline is missing). Contact sheet: `tests/results/contact-sheet-03.png`; numbers: `tests/results/ink-03.json`. The band is not loosened. Diagnostic (not committed): `maxSide` 512 gave 1.9–2.5 %, `detail` 10 at 800 px only 1.9–2.5 %. Owner: Iris.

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

- Real phone photos (sharp 12 MP+, EXIF rotation, HEIC), the webcam capture path (`getUserMedia`), and Firefox and Safari.
- The 1 GiB heap limit itself. Nothing came close to it.
- IndexedDB code (topic 3) and the Netlify deployment (topic 4). These were reviewed against the official docs, not executed.
- Timing on real user hardware. All timings here come from a headless container and are only relative.
- Whether outlines are closed enough for coloring (no leak test was done).

## Re-running

```bash
docs/validation/harness/run-tests.sh
```

The script downloads `opencv.js` 4.13.0 and checks its SHA-256, downloads the sample photos, extracts the code from the docs, serves it locally, and runs `harness/tools/run.js` and `harness/tools/await.js` in headless Chromium. It needs `curl`, `python3`, Node.js with the `playwright` package and a Chromium that Playwright can launch. Set `OUT=/some/dir` to keep the committed results untouched. The 2026-12-02 run was repeated from a clean extraction and gave identical numbers. If `await.js` reports `ERR_CONNECTION_REFUSED` on the first try (seen once on 2026-12-03, the local server was gone), rerun: the second run passed.
