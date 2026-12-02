// Test-only wrapper: loads the doc worker unchanged, then adds probe messages.
const t0 = performance.now();
importScripts('/cv-worker.js');
const afterImport = { ms: performance.now() - t0, isPromise: self.cv instanceof Promise, hasMat: !!(self.cv && self.cv.Mat), hasThen: typeof (self.cv && self.cv.then) === 'function', hasOnRuntimeInitialized: !!(self.cv && self.cv.onRuntimeInitialized) };
const docOnMessage = self.onmessage;
function tryIt(fn) { try { return { ok: true, value: fn() }; } catch (e) { return { ok: false, type: typeof e, ctor: e && e.constructor && e.constructor.name, message: String(e && e.message || e).slice(0, 200) }; } }
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'stats') { await cvReady; postMessage({ type: 'stats', id: m.id, heap: self.cv.HEAPU8.length }); return; }
  if (m.type === 'probe') {
    await cvReady;
    const cv = self.cv;
    const r = { afterImport, readyMs: performance.now() - t0, build: cv.getBuildInformation().split('\n').slice(0, 3).join(' | '),
      hasExceptionFromPtr: typeof cv.exceptionFromPtr, hasMatFromImageData: typeof cv.matFromImageData };
    r.imreadInWorker = tryIt(() => { const m = cv.imread(new OffscreenCanvas(4, 4)); m.delete(); return 'no throw'; });
    r.imshowInWorker = tryIt(() => { const m = new cv.Mat(4, 4, cv.CV_8UC4); try { cv.imshow(new OffscreenCanvas(4, 4), m); } finally { m.delete(); } return 'no throw'; });
    r.bilateralRGBA = tryIt(() => { const a = new cv.Mat(20, 20, cv.CV_8UC4), b = new cv.Mat(); try { cv.bilateralFilter(a, b, 5, 50, 50); } finally { a.delete(); b.delete(); } return 'no throw'; });
    r.bilateralRGB = tryIt(() => { const a = new cv.Mat(20, 20, cv.CV_8UC3), b = new cv.Mat(); try { cv.bilateralFilter(a, b, 5, 50, 50); return [b.cols, b.rows, b.type() === cv.CV_8UC3]; } finally { a.delete(); b.delete(); } });
    r.adaptiveEvenBlock = tryIt(() => { const a = new cv.Mat(20, 20, cv.CV_8UC1), b = new cv.Mat(); try { cv.adaptiveThreshold(a, b, 255, cv.ADAPTIVE_THRESH_MEAN_C, cv.THRESH_BINARY, 4, 2); } finally { a.delete(); b.delete(); } return 'no throw'; });
    r.isDeleted = tryIt(() => { const a = new cv.Mat(); const before = a.isDeleted(); a.delete(); return [before, a.isDeleted()]; });
    r.doubleDelete = tryIt(() => { const a = new cv.Mat(); a.delete(); a.delete(); return 'no throw'; });
    postMessage({ type: 'probe', id: m.id, r });
    return;
  }
  return docOnMessage(e);
};
