// engine.js — CvEngine, the only way the UI talks to OpenCV (owner: Forge, wasm-expert). Docs: docs/02 §2.4.
// ES module. One long-lived classic worker (/cv-worker.js). The UI never calls cv.* itself.
//
//   import { CvEngine } from './engine.js';
//   const engine = new CvEngine();                       // starts loading at once (~11 MB, ~0.5 s after download)
//   engine.addEventListener('status', (e) => render(e.detail.state));   // 'loading' | 'ready' | 'busy' | 'error'
//   await engine.ready();                                // rejects after 30 s ('TimeoutError') or on load failure
//   const { blob, width, height, ms } = await engine.process(fileOrBitmap, settings, { preview: true });
//   engine.cancel();                                     // terminate + respawn; pending jobs reject with 'cancelled'
//
// Errors (all are EngineError; switch on .name, then .kind):
//   name 'StaleResultError'  a newer process() call superseded this one. Ignore it silently.
//   name 'AbortError'        message 'cancelled': cancel()/restart()/timeout of another job. Ignore it silently.
//   name 'TimeoutError'      message 'Processing timed out' (kind 'timeout') or 'OpenCV load timeout' (kind 'load-timeout').
//   name 'EngineError'       kind 'decode' (file can't be opened) | 'input' | 'opencv' | 'pipeline' | 'fatal' | 'crash' | 'load'.

export const ENGINE_DEFAULTS = Object.freeze({
  workerUrl: '/cv-worker.js',
  loadTimeoutMs: 30000,          // "Loading engine…" → error + Retry after this
  jobTimeoutMs: 30000,           // per job, counted from when the job is sent to the ready worker
  maxSide: 2000,                 // full-quality processing size (long edge, px); hard cap 2000
  previewMaxSide: 800,           // { preview: true } size, for live slider feedback. Keep it >= LineArt.ANALYSIS_SIDE
                                 // (800, line-art.js v4): v4 finds lines at that size and scales them up, so a smaller
                                 // preview is analysed at a different size and stops matching the saved page (docs/02 §2.4).
  recycleHeapBytes: 512 * 1024 * 1024,   // restart when idle if the Wasm heap grew past this (it never shrinks)
});

const HARD_MAX_SIDE = 2000;
const MIN_SIDE = 16;

export class EngineError extends Error {
  constructor(message, { name = 'EngineError', kind = null, cause } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = name;
    this.kind = kind;
  }
}

const cancelledError = (reason) => new EngineError('cancelled', { name: 'AbortError', kind: reason });
const staleError = () => new EngineError('superseded by a newer job', { name: 'StaleResultError', kind: 'stale' });

let seq = 0;
const newId = () => (globalThis.crypto && typeof crypto.randomUUID === 'function'
  ? crypto.randomUUID() : `job-${Date.now().toString(36)}-${++seq}`);

const isBitmap = (x) => typeof ImageBitmap !== 'undefined' && x instanceof ImageBitmap;
const isImageData = (x) => typeof ImageData !== 'undefined' && x instanceof ImageData;
const isBlob = (x) => typeof Blob !== 'undefined' && x instanceof Blob;

export class CvEngine extends EventTarget {
  constructor(options = {}) {
    super();
    this.options = { ...ENGINE_DEFAULTS, ...options };
    this._onStatus = typeof options.onStatus === 'function' ? options.onStatus : null;
    this._worker = null;
    this._gen = 0;
    this._load = null;            // { gen, promise, resolve, reject, isReady, failed, error, watchdog }
    this._jobs = new Map();       // id → job (in submission order)
    this._stats = new Map();      // id → resolve, for stats()
    this._keys = new WeakMap();   // Blob → sourceKey (lets the worker reuse the decoded image)
    this._recycle = null;         // reason to restart once idle
    this._state = 'loading';
    this._heapBytes = 0;
    this._disposed = false;
    this._spawn('start');
  }

  // ---------- public API ----------

  /** 'loading' | 'ready' | 'busy' | 'error' */
  get state() { return this._state; }
  /** Last Wasm heap size the worker reported (bytes). Must stay flat across jobs. */
  get heapBytes() { return this._heapBytes; }

  /** Resolves when the engine can take jobs. Follows restarts. Rejects on load failure or after timeoutMs. */
  ready(timeoutMs = this.options.loadTimeoutMs) {
    if (this._disposed) return Promise.reject(new EngineError('The engine was disposed', { kind: 'disposed' }));
    const load = this._load;
    if (load.isReady) return Promise.resolve();
    if (load.failed) return Promise.reject(load.error);
    return new Promise((resolve, reject) => {
      const t = Number.isFinite(timeoutMs) && timeoutMs > 0
        ? setTimeout(() => reject(new EngineError('OpenCV load timeout', { name: 'TimeoutError', kind: 'load-timeout' })), timeoutMs)
        : 0;
      load.promise.then(() => { clearTimeout(t); resolve(); }, (err) => { clearTimeout(t); reject(err); });
    });
  }

  /**
   * Turn a photo into line art.
   * @param {Blob|File|ImageBitmap|ImageData} source  ImageBitmaps are TRANSFERRED (unusable afterwards);
   *        Blobs are cheap to send and their decode is cached in the worker, so pass the same File for re-runs.
   * @param {object} settings  passed to LineArt.process (detail, thickness, style, preset)
   * @param {{preview?:boolean, maxSide?:number, timeoutMs?:number, supersede?:boolean}|number} [opts]
   *        supersede (default true): this job makes every older pending supersede-job stale.
   * @returns {Promise<{blob:Blob, width:number, height:number, ms:number, heapBytes:number,
   *                    sourceWidth:number, sourceHeight:number, preview:boolean}>}
   */
  process(source, settings = {}, opts = {}) {
    if (typeof opts === 'number') opts = { timeoutMs: opts };
    const preview = !!(opts && opts.preview);
    const supersede = !(opts && opts.supersede === false);
    const timeoutMs = Number.isFinite(opts && opts.timeoutMs) ? opts.timeoutMs : this.options.jobTimeoutMs;
    const wanted = Number(opts && opts.maxSide) || (preview ? this.options.previewMaxSide : this.options.maxSide);
    const maxSide = Math.min(HARD_MAX_SIDE, Math.max(MIN_SIDE, Math.round(wanted)));

    if (this._disposed) return Promise.reject(new EngineError('The engine was disposed', { kind: 'disposed' }));
    if (!isBlob(source) && !isBitmap(source) && !isImageData(source)) {
      return Promise.reject(new EngineError('Expected a Blob, File, ImageBitmap or ImageData', { kind: 'input' }));
    }

    const id = newId();
    return new Promise((resolve, reject) => {
      const job = { id, resolve, reject, timer: 0, posted: false, supersede, preview, source };
      if (supersede) {
        for (const other of this._jobs.values()) if (other.supersede) this._settle(other, staleError());
      }
      this._jobs.set(id, job);
      this.ready(this.options.loadTimeoutMs).then(
        () => { if (this._jobs.get(id) === job) this._post(job, settings, maxSide, timeoutMs); },
        (err) => { if (this._jobs.get(id) === job) this._settle(job, err); },
      );
    });
  }

  /** Stop everything now: terminate the worker (frees the whole Wasm heap), reject pending jobs, respawn. */
  cancel() { this._respawn('cancel'); }

  /** Same as cancel(), for "Reset engine" / "Retry" after a load error. Then `await engine.ready()`. */
  restart() { this._respawn('restart'); }

  /** Dev/test: heap size after all jobs queued so far. */
  stats(timeoutMs = 5000) {
    if (!this._worker) return Promise.reject(new EngineError('No worker', { kind: 'disposed' }));
    const id = newId();
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this._stats.delete(id); reject(new EngineError('stats timed out', { name: 'TimeoutError' })); }, timeoutMs);
      this._stats.set(id, (d) => { clearTimeout(t); resolve({ heapBytes: d.heapBytes, cachedSource: d.cachedSource }); });
      this._worker.postMessage({ type: 'stats', id });
    });
  }

  /** Terminate for good (page teardown, tests). */
  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this._kill(cancelledError('disposed'));
  }

  // ---------- internals ----------

  _spawn(reason) {
    const gen = ++this._gen;
    const prev = this._load;
    const load = { gen, isReady: false, failed: false, error: null, watchdog: 0 };
    load.promise = new Promise((res, rej) => { load.resolve = res; load.reject = rej; });
    load.promise.catch(() => {});                       // observed through ready(); no unhandled rejections
    this._load = load;
    // ready() callers still waiting on the previous worker follow this one instead of hanging.
    if (prev && !prev.isReady && !prev.failed) prev.resolve(load.promise);
    this._setState('loading', { reason });

    let worker;
    try {
      worker = new Worker(this.options.workerUrl);    // classic worker
    } catch (err) {
      this._loadFailed(gen, new EngineError('Could not start the engine worker: ' + err.message, { kind: 'load', cause: err }));
      return;
    }
    this._worker = worker;
    worker.onmessage = (e) => { if (gen === this._gen) this._onMessage(e.data); };
    worker.onerror = (e) => { if (gen === this._gen) this._onWorkerError(e.message || 'Worker error'); };
    worker.onmessageerror = () => { if (gen === this._gen) this._onWorkerError('A worker message could not be read'); };
    load.watchdog = setTimeout(() => {
      if (gen !== this._gen || load.isReady || load.failed) return;
      // Keep the worker: a slow network may still finish. ready() callers get their own TimeoutError.
      this._setState('error', { reason: 'load-timeout',
        error: new EngineError('OpenCV load timeout', { name: 'TimeoutError', kind: 'load-timeout' }) });
    }, this.options.loadTimeoutMs);
  }

  _loadFailed(gen, error) {
    const load = this._load;
    if (gen !== this._gen || load.isReady || load.failed) return;
    clearTimeout(load.watchdog);
    load.failed = true;
    load.error = error;
    load.reject(error);
    if (this._worker) { this._worker.terminate(); this._worker = null; }
    this._setState('error', { reason: 'load-error', error });
  }

  _kill(error) {
    if (this._worker) { this._worker.terminate(); this._worker = null; }
    clearTimeout(this._load && this._load.watchdog);
    this._gen++;                                       // late messages from the old worker are ignored
    for (const job of [...this._jobs.values()]) this._settle(job, error, undefined, { quiet: true });
    this._stats.clear();
    this._recycle = null;
  }

  _respawn(reason) {
    if (this._disposed) return;
    this._kill(cancelledError(reason));
    this._spawn(reason);
  }

  _post(job, settings, maxSide, timeoutMs) {
    const msg = { type: 'process', id: job.id, source: job.source, settings, maxSide };
    const transfer = [];
    if (isBitmap(job.source)) transfer.push(job.source);
    else if (isBlob(job.source)) {
      let key = this._keys.get(job.source);
      if (!key) { key = newId(); this._keys.set(job.source, key); }
      msg.sourceKey = key;
    }
    try {
      this._worker.postMessage(msg, transfer);        // ImageBitmap: transferred, zero copy
    } catch (err) {                                     // e.g. DataCloneError: detached bitmap, function in settings
      this._settle(job, new EngineError('Could not send the image to the engine: ' + err.message, { kind: 'input', cause: err }));
      return;
    }
    job.posted = true;
    job.source = null;
    job.timer = setTimeout(() => this._onTimeout(job), timeoutMs);
    this._refreshState();
  }

  _onTimeout(job) {
    if (this._jobs.get(job.id) !== job) return;
    // Tested order (docs/02 §2.3): remove THIS job first, reject it with the timeout, then restart.
    this._jobs.delete(job.id);
    job.reject(new EngineError('Processing timed out', { name: 'TimeoutError', kind: 'timeout' }));
    this._respawn('timeout');
  }

  _settle(job, error, value, { quiet = false } = {}) {
    if (this._jobs.get(job.id) !== job) return;
    this._jobs.delete(job.id);
    clearTimeout(job.timer);
    if (job.source && isBitmap(job.source)) { try { job.source.close(); } catch (_) { /* ignore */ } }
    job.source = null;
    if (error && job.posted && error.name === 'StaleResultError' && this._worker) {
      this._worker.postMessage({ type: 'skip', id: job.id });   // skip it in the worker if it hasn't started
    }
    if (error) job.reject(error); else job.resolve(value);
    if (quiet) return;
    if (this._jobs.size === 0 && this._recycle) {
      const reason = this._recycle;
      this._recycle = null;
      this._respawn(reason);
      return;
    }
    this._refreshState();
  }

  _scheduleRecycle(reason) {
    if (this._jobs.size === 0) this._respawn(reason);
    else this._recycle = reason;
  }

  _onMessage(d) {
    if (!d || typeof d !== 'object') return;
    switch (d.type) {
      case 'ready': {
        const load = this._load;
        if (load.isReady || load.failed) return;
        clearTimeout(load.watchdog);
        load.isReady = true;
        this._heapBytes = d.heapBytes || 0;
        load.resolve();
        this._refreshState();
        return;
      }
      case 'load-error':
        this._loadFailed(this._gen, new EngineError(d.message || 'The engine failed to load', { kind: 'load' }));
        return;
      case 'done': {
        if (typeof d.heapBytes === 'number') this._heapBytes = d.heapBytes;
        const job = this._jobs.get(d.id);
        const tooBig = this._heapBytes > this.options.recycleHeapBytes;
        if (tooBig) this._recycle = this._recycle || 'heap';
        if (!job) { if (tooBig && this._jobs.size === 0) this._scheduleRecycle('heap'); return; }
        this._settle(job, null, { blob: d.blob, width: d.width, height: d.height, ms: d.ms, heapBytes: d.heapBytes,
          sourceWidth: d.sourceWidth, sourceHeight: d.sourceHeight, preview: job.preview });
        return;
      }
      case 'error': {
        const job = this._jobs.get(d.id);
        // Decode/input problems are the file's fault. Anything else: restart once idle (fresh heap).
        if (d.kind !== 'decode' && d.kind !== 'input') this._recycle = this._recycle || 'error';
        if (job) this._settle(job, new EngineError(d.message || 'Processing failed', { kind: d.kind || 'pipeline' }));
        else if (this._recycle && this._jobs.size === 0) this._scheduleRecycle(this._recycle);
        return;
      }
      case 'fatal':
        this._onWorkerError(d.message || 'OpenCV aborted');
        return;
      case 'stats': {
        const cb = this._stats.get(d.id);
        if (cb) { this._stats.delete(d.id); cb(d); }
        return;
      }
      default:   // 'skipped' and unknown messages: nothing to do
    }
  }

  _onWorkerError(message) {
    const load = this._load;
    if (!load.isReady) {
      this._loadFailed(this._gen, new EngineError('The engine failed to load: ' + message, { kind: 'load' }));
      return;
    }
    const error = new EngineError('The engine stopped: ' + message, { kind: 'crash' });
    this._setState('error', { reason: 'crash', error });
    this._kill(error);                                 // rejects every pending job with the crash error
    this._spawn('crash');
  }

  _refreshState() {
    const load = this._load;
    if (!load || !load.isReady) return;                // 'loading' / 'error' are set by the load path
    let busy = false;
    for (const job of this._jobs.values()) if (job.posted) { busy = true; break; }
    this._setState(busy ? 'busy' : 'ready');
  }

  _setState(state, extra = {}) {
    const previous = this._state;
    if (previous === state && !extra.reason) return;
    this._state = state;
    const detail = { state, previous, reason: extra.reason || null, error: extra.error || null, heapBytes: this._heapBytes };
    this.dispatchEvent(new CustomEvent('status', { detail }));
    if (this._onStatus) {
      try { this._onStatus(detail); } catch (err) { (globalThis.reportError || console.error)(err); }
    }
  }
}
