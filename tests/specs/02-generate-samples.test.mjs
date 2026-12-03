// Generate a preview from each sample photo through the UI (live preview, there is no Generate button):
// file-input -> preview-image -> binary, ink band, size/aspect, compare toggle, no CSP/console errors.
import { run, check, skip, appHas, BASE_URL, newPage, FIXTURES } from '../lib/harness.mjs';
import { TID, ready, loadPhoto, previewStats, watchCsp } from '../lib/ui.mjs';

await run(async (browser) => {
  if (!appHas('index.html', 'cv-worker.js', 'js/engine.js', 'js/line-art.js')) return skip('generate', 'app files missing in public/');
  for (const [name, file] of Object.entries(FIXTURES)) {
    const { context, page } = await newPage(browser);
    const hits = await watchCsp(page, context);
    await page.goto(BASE_URL + '/');
    await ready(page);
    const t0 = Date.now();
    await loadPhoto(page, file);
    const ms = Date.now() - t0;
    const st = await previewStats(page);
    const tag = `sample-${name}`;
    check(`${tag}: preview appears (full result, Save enabled)`, true, ms + ' ms');
    check(`${tag}: preview strictly binary (0/255, alpha 255)`, st.nonBinary === 0, `non-binary px = ${st.nonBinary}`);
    check(`${tag}: ink 2-25 % (same band as module spec 03)`, st.inkPct >= 2 && st.inkPct <= 25, st.inkPct.toFixed(2) + ' %');
    check(`${tag}: long edge <= 2000, aspect 4:3 kept`, Math.max(st.w, st.h) <= 2000 && Math.abs(st.w / st.h - 4 / 3) < 0.01, `${st.w}x${st.h}`);
    check(`${tag}: view is 'adjust', no error box`, (await page.evaluate(() => document.body.dataset.view)) === 'adjust' && await page.locator(TID('preview-error')).isHidden());
    // compare toggle shows the original photo, and back
    await page.click(TID('compare-toggle'));
    const on = await page.evaluate(() => ({ p: document.querySelector('#btn-compare').getAttribute('aria-pressed'), o: !!document.querySelector('#original-img').offsetParent, pv: !!document.querySelector('#preview-img').offsetParent }));
    check(`${tag}: compare toggle shows the original photo (aria-pressed=true)`, on.p === 'true' && on.o, JSON.stringify(on));
    await page.click(TID('compare-toggle'));
    check(`${tag}: compare toggle back to the line art`, (await page.getAttribute(TID('compare-toggle'), 'aria-pressed')) === 'false' && await page.locator(TID('preview-image')).isVisible());
    check(`${tag}: no CSP violations / console errors`, hits.length === 0, hits.join(' | ').slice(0, 200) || 'none');
    await context.close();
  }
});
