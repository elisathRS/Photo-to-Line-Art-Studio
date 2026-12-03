// UI-level helpers shared by specs 01-09 (data-testid hooks from public/index.html).
import { BASE_URL, FIXTURES, inkStats } from './harness.mjs';

export const TID = (id) => `[data-testid="${id}"]`;
export const READY = '[data-testid="engine-status"][data-state="ready"]';

/** Wait for the engine. The chip hides after ready, so wait for 'attached' (html[data-engine] mirrors the state). */
export const ready = (page, timeout = 45000) => page.waitForSelector(READY, { state: 'attached', timeout });

/** Read a string from public/js/copy.js through the page, so tests never hard-code wording. */
export const copy = (page, key, vars) => page.evaluate(async ([k, v]) => (await import('/js/copy.js')).t(k, v), [key, vars]);

/** Wait until the preview stops changing (full result shown, nothing queued). Returns the final preview src. */
export async function settle(page, timeout = 60000) {
  const t0 = Date.now(); let last = null, stable = 0;
  while (Date.now() - t0 < timeout) {
    await page.waitForTimeout(350);
    const s = await page.evaluate(() => {
      const i = document.querySelector('#preview-img');
      const ok = !document.querySelector('#btn-save').disabled && document.querySelector('#updating').hidden && document.querySelector('#work').hidden && !i.hidden;
      return ok ? i.src : null;
    });
    if (s && s === last) { if (++stable >= 2) return s; } else { stable = 0; last = s; }
  }
  throw new Error('preview did not settle in ' + timeout + ' ms');
}

/** Choose a photo through the hidden file input and wait for the full result. */
export async function loadPhoto(page, file = FIXTURES.pet) {
  await page.setInputFiles(TID('file-input'), file);
  await page.waitForSelector(TID('preview-image') + ':not([hidden])', { timeout: 60000 });
  return settle(page);
}

/** Set a range slider through the UI (input + change events), then wait until it settles. */
export async function setSlider(page, testid, value) {
  await page.locator(TID(testid)).fill(String(value));
  return settle(page);
}
export async function openMore(page) {
  // from 900 px the extras are always shown and the disclosure button is display:none
  const b = page.locator(TID('more-options'));
  if ((await b.isVisible()) && (await b.getAttribute('aria-expanded')) !== 'true') await b.click();
}
export async function setRadio(page, testid) { await openMore(page); await page.locator(TID(testid)).check({ force: true }); return settle(page); }

/** Ink stats of the image currently shown in the preview. */
export const previewStats = (page) => page.evaluate(() => document.querySelector('#preview-img').src).then((s) => inkStats(page, s));

/** Save the current preview through the dialog. */
export async function savePage(page, name) {
  await page.click(TID('save'));
  await page.waitForSelector(TID('save-dialog'), { state: 'visible' });
  if (name != null) await page.fill(TID('save-name'), name);
  await page.click(TID('save-confirm'));
  await page.waitForSelector(TID('library-card'), { timeout: 30000 });
}

/** Full-image pixel hash of an <img> selector (decoded pixels, not file bytes). */
export const imgHash = (page, sel) => page.evaluate(async (s) => {
  const img = document.querySelector(s); await img.decode();
  const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight); const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data; let h = 0x811c9dc5;
  for (let i = 0; i < d.length; i += 4) { h ^= d[i]; h = Math.imul(h, 0x01000193) >>> 0; }
  return `${c.width}x${c.height}:${h.toString(16)}`;
}, sel);

/** Workers fire `securitypolicyviolation` on self; this listener turns it into a console.error that Playwright's worker 'console' event sees. */
export const WORKER_CSP_SNIPPET = "self.addEventListener('securitypolicyviolation',function(e){console.error('CSPV '+e.violatedDirective+' '+e.blockedURI)});\n";

/**
 * CSP / console watcher for the page and its workers. Returns an array that collects every CSP violation, console error and page error.
 * Page: CDP Log.entryAdded + console. Workers: cv-worker.js is served with WORKER_CSP_SNIPPET prepended (a listener only; same URL, same CSP),
 * and the worker's console is read through Playwright's worker 'console' event (the Log domain of a worker is not reachable from a page session).
 */
export async function watchCsp(page, context) {
  const hits = [];
  const isCsp = (t) => /content security policy|refused to|violates the following|CSPV/i.test(t || '');
  const cdp = await context.newCDPSession(page);
  await cdp.send('Log.enable');
  cdp.on('Log.entryAdded', (e) => { const x = e.entry; if (isCsp(x.text)) hits.push('page CSP: ' + x.text.slice(0, 200)); else if (x.level === 'error') hits.push('page log error: ' + x.text.slice(0, 160) + ' ' + (x.url || '')); });
  await page.addInitScript(() => { document.addEventListener('securitypolicyviolation', (e) => console.error('CSPV ' + e.violatedDirective + ' ' + e.blockedURI)); });
  await page.route('**/cv-worker.js', async (route) => { const res = await route.fetch(); await route.fulfill({ response: res, body: WORKER_CSP_SNIPPET + await res.text() }); });
  page.on('worker', (w) => w.on('console', (m) => { if (m.type() === 'error' || isCsp(m.text())) hits.push('worker CSP/console: ' + m.text().slice(0, 200)); }));
  page.on('pageerror', (e) => hits.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') hits.push('console.error: ' + m.text().slice(0, 160)); });
  return hits;
}

/** Context option: a routed line-art.js test double whose process() busy-waits `delayMs` (CPU throttling does not slow a worker). */
export async function slowPipeline(context, delayMs) {
  await context.route('**/js/line-art.js', async (route) => {
    const res = await route.fetch(); const body = await res.text();
    await route.fulfill({ response: res, body: body + `\n;(function(){var L=self.LineArt,p=L.process;var W=Object.assign({},L,{process:function(){var e=performance.now()+${delayMs};while(performance.now()<e);return p.apply(L,arguments);}});Object.defineProperty(self,'LineArt',{value:W,writable:true,configurable:true});})();` });
  });
}

export const FAKE_CAM_ARGS = ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
export { BASE_URL };
