// Engine loads: worker starts, opencv.js (4.13.0) becomes ready, Generate is enabled; no console errors; main thread stays responsive.
import { run, check, todo, appHas, skip, BASE_URL, newPage } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html', 'cv-worker.js', 'js/engine.js')) return skip('engine loads', 'app files missing in public/');
  const { page, errors } = await newPage(browser);
  await page.goto(BASE_URL + '/');
  // TODO(Wave 5): adjust selectors to Loom's UI (data-testid or role names).
  todo('engine becomes ready', ['wait for "ready" state (<= 30 s)', 'assert Generate enabled', 'assert opencv.js response 200 + JS MIME', 'assert no console/page errors', 'page responds to a click during load']);
});
