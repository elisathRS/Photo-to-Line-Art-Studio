// cv-worker.js — Photo-to-Line-Art Studio OpenCV worker (owner: Forge, wasm-expert). Docs: docs/02 §2.4.
// CLASSIC worker: new Worker('/cv-worker.js'). Not {type:'module'}: opencv.js is UMD and needs importScripts().
//
// Protocol (main → worker):
//   {type:'process', id, source, sourceKey?, settings, maxSide}
//       source: ImageBitmap (transferred) | Blob (decoded here) | ImageData (copied)
//       sourceKey: optional string. Same key = same Blob, so the decoded ≤2000 px image is reused (slider re-runs).
//   {type:'skip', id}     drop a queued job that has not started (stale). A running job can't be interrupted.
//   {type:'stats', id}    reply {type:'stats', id, heapBytes, cachedSource} after the jobs queued before it.
// Protocol (worker → main):
//   {type:'ready', ms, heapBytes}                       runtime initialized, pipeline loaded
//   {type:'load-error', message}                        opencv.js or line-art.js failed to load; this worker is useless
//   {type:'done', id, blob, width, height, ms, heapBytes, sourceWidth, sourceHeight}
//   {type:'error', id, kind, message}                   kind: 'decode' | 'input' | 'opencv' | 'pipeline' | 'fatal'
//   {type:'skipped', id}
//   {type:'fatal', message}                             Emscripten abort(); the Wasm module is dead, restart the worker
// Every 'process' gets exactly one reply: done | error | skipped.
'use strict';

const OPENCV_URL = '/vendor/opencv-4.13.0/opencv.js';
const PIPELINE_URL = '/js/line-art.js';
const MAX_SIDE = 2000;          // processing size, tuned and tested (docs/01, docs/02 §2.2)
const MIN_SIDE = 16;
const PREDECODE_SIDE = 4096;    // huge photos are first shrunk by the browser, to stay under canvas-area limits
const T0 = performance.now();

function errorText(err) {
  if (typeof err === 'number') {                         // OpenCV C++ exceptions arrive as numeric pointers
    try {
      const cv = self.cv;
      if (cv && typeof cv.exceptionFromPtr === 'function') return cv.exceptionFromPtr(err).msg;
    } catch (_) { /* fall through */ }
    return 'OpenCV error ' + err;
  }
  return String((err && err.message) || err);
}

// ---- 1. Load opencv.js, then the pipeline (synchronous, in order) ----
let loadError = null;
try { importScripts(OPENCV_URL); } catch (err) { loadError = 'opencv.js failed to load: ' + errorText(err); }
if (!loadError && !self.cv) loadError = 'opencv.js did not define cv';
if (!loadError) { try { importScripts(PIPELINE_URL); } catch (err) { loadError = 'line-art.js failed to load: ' + errorText(err); } }
if (!loadError && !(self.LineArt && typeof self.LineArt.process === 'function')) loadError = 'line-art.js did not define LineArt.process';

// ---- 2. Readiness: tested branch order (docs/01 §1.5). NEVER `await cv` and never resolve(cv):
// in 4.13.0 cv.then() resolves with cv itself, so adopting it as a thenable loops forever and freezes the thread.
const cvReady = new Promise((resolve) => {
  if (loadError) return;                                 // never resolves; jobs are answered with the load error
  const done = () => resolve();                          // resolve with undefined, NOT with cv
  if (self.cv.Mat) done();
  else if (self.cv instanceof Promise) self.cv.then((c) => { self.cv = c; done(); });
  else self.cv.onRuntimeInitialized = done;
});

if (loadError) {
  postMessage({ type: 'load-error', message: loadError });
} else {
  // abort() (e.g. a failed allocation at the 1 GiB heap cap) leaves the module unusable. Tell the engine to restart.
  try { self.cv.onAbort = (what) => postMessage({ type: 'fatal', message: 'OpenCV aborted: ' + String(what) }); } catch (_) { /* ignore */ }
  cvReady.then(() => postMessage({ type: 'ready', ms: performance.now() - T0, heapBytes: self.cv.HEAPU8.length }));
}

// ---- 3. Image helpers (no DOM: no imread/imshow) ----
// An OpenCV failure can reach us as a raw number (C++ exception pointer), as line-art.js v4's
// {name:'OpenCVError', kind:'opencv'}, or as a plain Error carrying OpenCV's own text, e.g.
// "OpenCV(4.13.0) …: error: (-215:Assertion failed) … in function '…'". Label all three 'opencv'.
const OPENCV_TEXT = /^OpenCV\(\d|error: \(-\d+:|^OpenCV error -?\d+$/;
function isOpenCvError(err) {
  if (typeof err === 'number') return true;
  if (!err || typeof err !== 'object') return false;
  return err.kind === 'opencv' || err.name === 'OpenCVError' || OPENCV_TEXT.test(String(err.message || ''));
}

function tagged(err, kind) {
  const e = err instanceof Error ? err : new Error(errorText(err));
  if (!e.kind) e.kind = kind;
  if (typeof err === 'number') e.message = errorText(err);
  return e;
}

function fitSize(w, h, side) {
  const s = Math.min(1, side / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)), scaled: s < 1 };
}

// Downscale with OpenCV INTER_AREA (what the pipeline was tuned on). Every Mat is deleted in finally.
function resizeImageData(img, side) {
  const t = fitSize(img.width, img.height, side);
  if (!t.scaled) return img;
  const cv = self.cv;
  const mats = [];
  const M = (m) => (mats.push(m), m);
  try {
    const src = M(cv.matFromImageData(img));
    const dst = M(new cv.Mat());
    cv.resize(src, dst, new cv.Size(t.w, t.h), 0, 0, cv.INTER_AREA);
    return new ImageData(new Uint8ClampedArray(dst.data), dst.cols, dst.rows);   // copy out before delete
  } catch (err) {
    throw tagged(err, 'opencv');
  } finally {
    for (const m of mats) if (!m.isDeleted()) m.delete();
  }
}

async function bitmapToImageData(bmp, side) {
  let b = bmp;
  try {
    if (!(b.width > 0 && b.height > 0)) throw tagged(new Error('The image is empty'), 'input');
    if (Math.max(b.width, b.height) > PREDECODE_SIDE) {   // e.g. 48 MP: let the browser shrink it first
      const t = fitSize(b.width, b.height, PREDECODE_SIDE);
      try { b = await createImageBitmap(bmp, { resizeWidth: t.w, resizeHeight: t.h, resizeQuality: 'high' }); }
      catch (_) { b = bmp; }                              // option unsupported: draw at full size instead
    }
    const c = new OffscreenCanvas(b.width, b.height);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw tagged(new Error('Could not create a 2D canvas for this image size'), 'input');
    ctx.drawImage(b, 0, 0);
    const img = ctx.getImageData(0, 0, c.width, c.height);
    return resizeImageData(img, side);
  } finally {
    if (b !== bmp) b.close();
    bmp.close();
  }
}

let cache = null;   // { key, imageData } — last decoded Blob at ≤ MAX_SIDE (≤ 12 MB), for slider re-runs

async function getInput(msg, side) {
  const { source, sourceKey } = msg;
  if (sourceKey && cache && cache.key === sourceKey) return resizeImageData(cache.imageData, side);
  if (typeof ImageData !== 'undefined' && source instanceof ImageData) return resizeImageData(source, side);
  if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) return bitmapToImageData(source, side);
  if (source instanceof Blob) {
    let bmp;
    try { bmp = await createImageBitmap(source, { imageOrientation: 'from-image' }); }
    catch (err) { throw tagged(err, 'decode'); }
    if (!sourceKey) return bitmapToImageData(bmp, side);
    const full = await bitmapToImageData(bmp, MAX_SIDE);
    cache = { key: sourceKey, imageData: full };
    return resizeImageData(full, side);
  }
  throw tagged(new Error('Unsupported image source'), 'input');
}

async function encodePng(img) {
  const oc = new OffscreenCanvas(img.width, img.height);
  oc.getContext('2d').putImageData(img, 0, 0);
  return oc.convertToBlob({ type: 'image/png' });
}

// ---- 4. Jobs run one at a time, after the runtime is ready ----
let queue = cvReady;
const queued = new Set();
const skipped = new Set();

async function runJob(msg) {
  const { id } = msg;
  queued.delete(id);
  if (skipped.delete(id)) {
    if (typeof ImageBitmap !== 'undefined' && msg.source instanceof ImageBitmap) msg.source.close();
    postMessage({ type: 'skipped', id });
    return;
  }
  const t = performance.now();
  try {
    const side = Math.min(MAX_SIDE, Math.max(MIN_SIDE, Math.round(Number(msg.maxSide) || MAX_SIDE)));
    const input = await getInput(msg, side);
    const settings = Object.assign({}, msg.settings, { maxSide: side });   // pipeline must not resize again
    let out;
    try { out = self.LineArt.process(self.cv, input, settings); }
    catch (err) { throw tagged(err, isOpenCvError(err) ? 'opencv' : 'pipeline'); }
    if (!(out instanceof ImageData)) throw tagged(new Error('LineArt.process did not return ImageData'), 'pipeline');
    const blob = await encodePng(out);
    postMessage({ type: 'done', id, blob, width: out.width, height: out.height, ms: performance.now() - t,
      heapBytes: self.cv.HEAPU8.length, sourceWidth: input.width, sourceHeight: input.height });
  } catch (err) {
    if (err && err.kind === 'decode') cache = null;
    postMessage({ type: 'error', id, kind: (err && err.kind) || 'pipeline', message: errorText(err) });
  }
}

self.onmessage = ({ data: msg }) => {
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'process') {
    if (loadError) { postMessage({ type: 'error', id: msg.id, kind: 'fatal', message: loadError }); return; }
    queued.add(msg.id);
    queue = queue.then(() => runJob(msg));               // runJob never rejects
  } else if (msg.type === 'skip') {
    if (queued.has(msg.id)) skipped.add(msg.id);
  } else if (msg.type === 'stats') {
    queue = queue.then(() => postMessage({ type: 'stats', id: msg.id, heapBytes: self.cv.HEAPU8.length,
      cachedSource: cache ? [cache.imageData.width, cache.imageData.height] : null }));
  }
};
