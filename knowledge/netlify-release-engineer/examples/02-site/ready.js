// External file (not inline) because the CSP has no 'unsafe-inline' for scripts.
(function () {
  const done = () => { window.engineReady = !!(self.cv && self.cv.Mat); };
  if (self.cv && self.cv.Mat) done(); else if (self.cv) self.cv.onRuntimeInitialized = done;
})();
