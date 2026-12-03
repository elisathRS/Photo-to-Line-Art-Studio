// line-art.js — Photo-to-Line-Art Studio pipeline (owner: Iris, opencv-js-expert). Source of truth: docs/01 §1.3.
// Classic script, no DOM: load it with importScripts('/js/line-art.js') after opencv.js. Defines self.LineArt.
//   LineArt.process(cv, imageData, settings) -> new ImageData, black (0) lines on white (255), alpha 255, strictly binary.
//   settings = { detail 1..10, thickness 1..5, style 'outline'|'sketch'|'both', preset 'pet'|'portrait'|'landscape'|null,
//                maxSide (optional, 256..4000, default 2000) }. The output is the input downscaled to long edge <= maxSide.
// v4: lines are FOUND at a fixed analysis size (long edge <= ANALYSIS_SIDE = 800) and then scaled up to the output size,
//     so an 800 px preview and a 2000 px page show the same drawing (same lines, same relative thickness and ink %).
// v5: one fixed bilateral smoothing for every detail level, so ink never falls when Detail rises (see step 1).
// Every cv.Mat / MatVector / kernel is registered with M() and deleted in `finally`. No imread/imshow (they need the DOM).
(function (root) {
  'use strict';

  const STYLES = ['outline', 'sketch', 'both'];
  const DEFAULTS = Object.freeze({ detail: 5, thickness: 2, style: 'outline', preset: null, maxSide: 2000 });
  const ANALYSIS_SIDE = 800;   // every filter size below (bilateral d, median, block, kernels, thickness) is in these pixels
  const CHROMA_K = 0.4;        // colour-edge thresholds = luminance thresholds x this (Lab a/b have a smaller range)

  // Starting values for each subject type. The UI fills its sliders from these; explicit settings override them.
  const PRESETS = Object.freeze({
    pet:       Object.freeze({ detail: 6, thickness: 3, style: 'outline' }),
    portrait:  Object.freeze({ detail: 5, thickness: 2, style: 'both' }),
    landscape: Object.freeze({ detail: 5, thickness: 3, style: 'outline' }),
  });

  const clampInt = (v, lo, hi, dflt) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : dflt;
  };

  // Bad input must never reach OpenCV (an even/negative blockSize makes it assert). Always returns a complete object.
  function clampSettings(settings) {
    const s = settings && typeof settings === 'object' ? settings : {};
    const preset = Object.prototype.hasOwnProperty.call(PRESETS, s.preset) ? s.preset : null;
    const base = preset ? PRESETS[preset] : DEFAULTS;
    let style = s.style === 'contour' ? 'outline' : s.style;      // 'contour' = name used by the v2 docs/harness
    if (!STYLES.includes(style)) style = base.style;
    return {
      detail: clampInt(s.detail, 1, 10, base.detail),
      thickness: clampInt(s.thickness, 1, 5, base.thickness),
      style,
      preset,
      maxSide: clampInt(s.maxSide, 256, 4000, DEFAULTS.maxSide),
    };
  }

  function process(cv, imageData, settings) {
    if (!cv || typeof cv.Mat !== 'function') throw new Error('OpenCV is not ready');
    const w = imageData && imageData.width, h = imageData && imageData.height;
    if (!(w > 0 && h > 0) || !imageData.data || imageData.data.length !== w * h * 4) throw new Error('Invalid image data');
    const s = clampSettings(settings);
    const { detail, thickness } = s;
    const mats = [];
    const M = (m) => (mats.push(m), m);                                      // register for cleanup
    try {
      let src = M(cv.matFromImageData(imageData));                           // CV_8UC4 (RGBA); copies the pixels
      const scale = Math.min(1, s.maxSide / Math.max(src.cols, src.rows));
      if (scale < 1) {
        const small = M(new cv.Mat());
        cv.resize(src, small, new cv.Size(Math.max(1, Math.round(src.cols * scale)), Math.max(1, Math.round(src.rows * scale))), 0, 0, cv.INTER_AREA);
        src = small;
      }
      const outW = src.cols, outH = src.rows;                                // the size of the returned page
      const aScale = Math.min(1, ANALYSIS_SIDE / Math.max(outW, outH));
      if (aScale < 1) {                                                      // analysis copy: resolution-independent lines
        const work = M(new cv.Mat());
        cv.resize(src, work, new cv.Size(Math.max(1, Math.round(outW * aScale)), Math.max(1, Math.round(outH * aScale))), 0, 0, cv.INTER_AREA);
        src = work;
      }
      const rgb = M(new cv.Mat());
      cv.cvtColor(src, rgb, cv.COLOR_RGBA2RGB);                              // bilateralFilter needs 1 or 3 channels

      // 0. Transparent pixels (PNG cut-outs) are often stored as black: composite over white paper first.
      const rgba = M(new cv.MatVector());
      cv.split(src, rgba);
      const alpha = M(rgba.get(3));
      rgba.delete();                                                         // the 4 planes are not needed any more
      if (cv.minMaxLoc(alpha).minVal < 255) {
        const a3 = M(new cv.Mat()), fg = M(new cv.Mat()), bg = M(new cv.Mat());
        cv.cvtColor(alpha, a3, cv.COLOR_GRAY2RGB);
        cv.multiply(rgb, a3, fg, 1 / 255);                                   // rgb * a
        cv.bitwise_not(a3, bg);                                              // 255 * (1 - a)
        cv.add(fg, bg, rgb);
      }

      // 1. Edge-preserving smoothing (fur, grass, skin texture). v5: FIXED, the same for every detail level. Detail only
      //    lowers thresholds below, and on one fixed input every later stage is monotone in its threshold, so the lines
      //    at detail d+1 contain the lines at d: ink can only rise with detail. (v4 varied sigma and used 2 passes at
      //    detail <= 4; that moved edges, washed out colour edges and gave dips at 3->4 and a 5x cliff at 4->5.)
      const SIGMA = 90;                                                      // = v4 sigma at detail 5
      const a = M(new cv.Mat());
      cv.bilateralFilter(rgb, a, 7, SIGMA, SIGMA, cv.BORDER_DEFAULT);        // bilateral cannot run in place
      const gray = M(new cv.Mat());
      cv.cvtColor(a, gray, cv.COLOR_RGB2GRAY);
      const g = M(new cv.Mat());
      cv.medianBlur(gray, g, 5);                                             // flatten leftover texture, keep edges

      let lines = M(cv.Mat.zeros(g.rows, g.cols, cv.CV_8UC1));             // white lines on black
      if (s.style !== 'sketch') {
        // 2a. Canny with thresholds derived from the median brightness ("auto Canny"); median via calcHist
        const vec = M(new cv.MatVector()); vec.push_back(g);
        const hist = M(new cv.Mat()), noMask = M(new cv.Mat());
        cv.calcHist(vec, [0], noMask, hist, [256], [0, 256], false);
        const H = hist.data32F, half = g.rows * g.cols / 2;
        let acc = 0, med = 0; while (med < 255 && (acc += H[med]) < half) med++;
        const k = 1.5 - 0.1 * detail;                                        // detail 1 -> 1.4 (fewer edges), 10 -> 0.5 (more)
        const lo = Math.max(10, 0.66 * med * k);
        const hi = Math.min(250, Math.max(2 * lo, 1.33 * med * k));
        const edges = M(new cv.Mat());
        cv.Canny(g, edges, lo, hi, 3, true);
        cv.bitwise_or(lines, edges, lines);
        // 2a'. Colour edges: Canny on the Lab a/b planes finds boundaries that have the same brightness on both sides
        //      (an orange cat on a grey wall), which luminance Canny cannot see.
        const cm = M(new cv.Mat()), lab = M(new cv.Mat()), planes = M(new cv.MatVector());
        cv.medianBlur(a, cm, 5);
        cv.cvtColor(cm, lab, cv.COLOR_RGB2Lab);
        cv.split(lab, planes);
        for (let c = 1; c <= 2; c++) {
          const plane = M(planes.get(c)), ce = M(new cv.Mat());
          cv.Canny(plane, ce, lo * CHROMA_K, hi * CHROMA_K, 3, true);
          cv.bitwise_or(lines, ce, lines);
        }
      }
      if (s.style !== 'outline') {
        // 2b. Adaptive threshold: dark strokes relative to their neighbourhood (sketch look)
        const th = M(new cv.Mat());
        // Higher C -> fewer pixels. v5: whole steps 14..5. OpenCV rounds C to an integer for 8-bit input, so v4's
        // 4 + 1.2*(10 - detail) jumped 10 -> 8 at detail 5 -> 6 (a 1.4-1.9x ink step). Detail 1..5 are unchanged.
        const C = 5 + (10 - detail);
        cv.adaptiveThreshold(g, th, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY_INV, 9, C);
        cv.bitwise_or(lines, th, lines);
      }

      // 3. Close 1-px gaps so outlines break less and more regions are closed for coloring (MORPH_CLOSE, 3×3 ellipse).
      //    Measured (outline, detail 5, thickness 1): fragments 81→47 (messi5), 149→80 (building); closed regions 6→14, 12→32.
      const closeK = M(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(3, 3)));
      cv.morphologyEx(lines, lines, cv.MORPH_CLOSE, closeK, new cv.Point(-1, -1), 1, cv.BORDER_CONSTANT, cv.morphologyDefaultBorderValue());

      // 4. Remove specks: drop connected components smaller than minArea pixels (scaled by image area and detail)
      const minArea = Math.round((11 - detail) * (lines.rows * lines.cols) / 100000) + 4;
      const labels = M(new cv.Mat()), stats = M(new cv.Mat()), cents = M(new cv.Mat());
      const n = cv.connectedComponentsWithStats(lines, labels, stats, cents, 8, cv.CV_32S);
      const keep = new Uint8Array(n);
      for (let i = 1; i < n; i++) keep[i] = stats.intAt(i, cv.CC_STAT_AREA) >= minArea ? 1 : 0;
      const L = labels.data32S, D = lines.data;                              // live Wasm views: no cv allocation in this loop
      for (let p = 0; p < D.length; p++) D[p] = keep[L[p]] ? 255 : 0;

      // 5. Line thickness: dilate while lines are white
      if (thickness > 1) {
        const kern = M(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(thickness, thickness)));
        cv.dilate(lines, lines, kern, new cv.Point(-1, -1), 1, cv.BORDER_CONSTANT, cv.morphologyDefaultBorderValue());
      }
      // 6. Back to the output size. Linear interpolation + threshold keeps curves smooth; widths scale with the image.
      if (lines.cols !== outW || lines.rows !== outH) {
        const up = M(new cv.Mat());
        cv.resize(lines, up, new cv.Size(outW, outH), 0, 0, cv.INTER_LINEAR);
        cv.threshold(up, up, 127, 255, cv.THRESH_BINARY);
        lines = up;
      }
      cv.bitwise_not(lines, lines);                                          // black lines on white paper
      const out = M(new cv.Mat());
      cv.cvtColor(lines, out, cv.COLOR_GRAY2RGBA);
      // copy OUT of the Wasm heap before the Mats are deleted
      return new ImageData(new Uint8ClampedArray(out.data), out.cols, out.rows);
    } catch (err) {
      // OpenCV throws C++ exceptions as numbers (pointers); turn them into readable Errors for the worker.
      if (typeof err === 'number') {
        let msg = 'OpenCV error ' + err;
        try { if (typeof cv.exceptionFromPtr === 'function') msg = cv.exceptionFromPtr(err).msg || msg; } catch (_) { /* keep fallback */ }
        const e = new Error(msg);
        e.name = 'OpenCVError';
        e.kind = 'opencv';                                                   // cv-worker.js keeps an existing kind
        throw e;
      }
      throw err;
    } finally {
      for (const m of mats) if (!m.isDeleted()) m.delete();
    }
  }

  root.LineArt = Object.freeze({ PRESETS, DEFAULTS, ANALYSIS_SIDE, clampSettings, process });
  // v2 name, still called by the docs/02 worker snippet and the validation harness.
  root.lineArt = function lineArt(cv, imageData, settings) { return process(cv, imageData, settings); };
})(typeof self !== 'undefined' ? self : globalThis);
