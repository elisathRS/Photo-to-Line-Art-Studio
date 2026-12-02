// Cancel a running job: worker terminated + respawned, UI returns to idle, next job works; no stale result shown.
import { run, check, todo, appHas, skip, BASE_URL, newPage, FIXTURES } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html', 'cv-worker.js', 'js/engine.js')) return skip('cancel', 'app files missing in public/');
  const { page } = await newPage(browser);
  await page.goto(BASE_URL + '/');
  todo('cancel during processing', ['start generate on a large image', 'click Cancel immediately', 'busy state ends', 'no result appears afterwards']);
  todo('generate works after cancel', ['engine becomes ready again', 'generate succeeds']);
  todo('rapid slider changes: only the latest result is shown (stale ids dropped)', ['change detail 5 times quickly', 'final preview matches last setting']);
});
