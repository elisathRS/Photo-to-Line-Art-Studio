// Engine loads under the REAL CSP (netlify.toml headers via scripts/serve-local.py): zero CSP violations in page and worker,
// html[data-engine] / engine-status reach 'ready', opencv.js is served 200 as JavaScript, the page stays responsive while loading.
import { run, check, skip, appHas, BASE_URL, newPage } from '../lib/harness.mjs';
import { TID, ready, watchCsp, WORKER_CSP_SNIPPET } from '../lib/ui.mjs';

await run(async (browser) => {
  if (!appHas('index.html', 'cv-worker.js', 'js/engine.js')) return skip('engine loads', 'app files missing in public/');
  const { context, page, errors } = await newPage(browser);
  const hits = await watchCsp(page, context);
  const responses = {};
  page.on('response', (r) => { const u = new URL(r.url()); responses[u.pathname] = { status: r.status(), type: r.headers()['content-type'] || '', csp: r.headers()['content-security-policy'] || '' }; });
  const t0 = Date.now();
  await page.goto(BASE_URL + '/');
  // responsive while the engine loads: Help opens right away (the worker does the heavy lifting)
  const stateAtClick = await page.evaluate(() => document.documentElement.dataset.engine);
  await page.click(TID('help-button'));
  await page.waitForSelector(TID('help-dialog'), { state: 'visible', timeout: 5000 });
  check('page responds to a click while the engine loads', true, `html[data-engine] was '${stateAtClick}' at click`);
  await page.click(TID('help-done'));
  await ready(page);
  const ms = Date.now() - t0;
  check('engine reaches data-state=ready (<= 30 s)', ms < 30000, ms + ' ms');
  check('html[data-engine] mirrors ready', (await page.evaluate(() => document.documentElement.dataset.engine)) === 'ready');
  const cv = responses['/vendor/opencv-4.13.0/opencv.js'];
  check('opencv.js 4.13.0 served 200 with a JavaScript MIME', cv && cv.status === 200 && /javascript/.test(cv.type), JSON.stringify(cv && { status: cv.status, type: cv.type }));
  const doc = responses['/'];
  const csp = doc ? doc.csp : '';
  check("document carries the real CSP (script-src 'self' 'unsafe-eval'; connect-src has no remote host)", /script-src 'self' 'unsafe-eval'/.test(csp) && /connect-src 'self' data:/.test(csp), csp.slice(0, 120));
  check('cv-worker.js served 200 as a classic script', responses['/cv-worker.js'] && responses['/cv-worker.js'].status === 200);
  // positive control: the watcher really sees a CSP violation (page and worker), so "zero" below is meaningful
  const before = hits.length;
  await page.evaluate(() => fetch('https://example.invalid/x').catch(() => {}));
  await page.waitForTimeout(500);
  check('control: watcher sees a deliberate PAGE CSP violation (connect-src)', hits.length > before && hits.slice(before).some((h) => /CSP|violates/.test(h)), hits.slice(before).join(' | ').slice(0, 160));
  const afterPage = hits.length;
  await page.route(BASE_URL + '/__test/violate-worker.js', (r) => r.fulfill({ headers: { 'content-type': 'text/javascript', 'content-security-policy': csp }, body: WORKER_CSP_SNIPPET + "fetch('https://example.invalid/w').catch(()=>{}); postMessage('ok');" }));
  await page.evaluate(() => new Promise((res) => { const w = new Worker('/__test/violate-worker.js'); w.onmessage = () => res(); setTimeout(res, 3000); }));
  await page.waitForTimeout(500);
  check('control: watcher sees a deliberate WORKER CSP violation', hits.slice(afterPage).some((h) => /^worker CSP/.test(h) && /connect-src/.test(h)), hits.slice(afterPage).join(' | ').slice(0, 160));
  const real = hits.slice(0, before);
  check('zero CSP violations / console errors / page errors in page and worker during load', real.length === 0, real.join(' | ').slice(0, 300) || 'none');
});
