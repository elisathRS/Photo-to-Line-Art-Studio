// Shared helper for browser examples. Each example page calls check() for every
// assertion and finish() at the end. The runner (run-examples.mjs) reads
// window.EXAMPLE_RESULT. Opening a page by hand shows the same results on screen.
(function () {
  const checks = [];
  function log(text, ok) {
    const pre = document.getElementById('log') || (document.body || document.documentElement).appendChild(Object.assign(document.createElement('pre'), { id: 'log' }));
    pre.textContent += (ok === undefined ? '' : ok ? 'PASS ' : 'FAIL ') + text + '\n';
  }
  self.check = function (name, pass, detail) {
    checks.push({ name, pass: !!pass, detail: detail === undefined ? '' : String(detail) });
    log(name + (detail === undefined ? '' : ' — ' + detail), !!pass);
  };
  self.finish = function (error) {
    if (error) checks.push({ name: 'no uncaught error', pass: false, detail: String(error && (error.stack || error)) });
    self.EXAMPLE_RESULT = { pass: checks.length > 0 && checks.every(c => c.pass), checks };
    log(self.EXAMPLE_RESULT.pass ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED');
  };
  // Tested readiness check for opencv.js 4.13.0 (see docs/01 §1.5). Never `await cv`.
  // It resolves to { cv }, NOT to cv: the 4.13.0 Module object is a "thenable" whose then()
  // resolves with itself, so resolve(cv) or `await cv` loops forever and freezes the page
  // (reproduced while writing these examples).
  self.whenOpenCvReady = function (timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('opencv.js not ready after ' + timeoutMs + ' ms')), timeoutMs);
      const done = () => { clearTimeout(t); resolve({ cv: self.cv }); };
      if (!self.cv) { clearTimeout(t); reject(new Error('opencv.js script did not define cv')); }
      else if (self.cv.Mat) done();
      else if (self.cv instanceof Promise) self.cv.then(c => { self.cv = c; done(); }); // real Promise builds only
      else self.cv.onRuntimeInitialized = done;
    });
  };
})();
