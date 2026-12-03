// Cancel a running job through the UI. Jobs are slowed with a routed line-art.js test double that busy-waits (CPU throttling does not slow a worker).
// Cancel: work-indicator ends, engine restarts, the sliders revert to the settings of the drawing still shown, focus returns to the slider,
// no stale result appears later, the next job works. Rapid slider changes: only the latest result is shown.
import { run, check, skip, appHas, BASE_URL, newPage, FIXTURES } from '../lib/harness.mjs';
import { TID, ready, loadPhoto, settle, slowPipeline, imgHash, copy, watchCsp } from '../lib/ui.mjs';

await run(async (browser) => {
  if (!appHas('index.html', 'cv-worker.js', 'js/engine.js')) return skip('cancel', 'app files missing in public/');
  // ---- cancel with 3 s jobs
  {
    const { context, page } = await newPage(browser); const hits = await watchCsp(page, context);
    await slowPipeline(context, 3000);
    await page.goto(BASE_URL + '/'); await ready(page);
    await loadPhoto(page, FIXTURES.pet);
    const v0 = await page.locator(TID('detail-slider')).inputValue();
    const src0 = await page.locator(TID('preview-image')).getAttribute('src');
    const hash0 = await imgHash(page, '#preview-img');
    await page.locator(TID('detail-slider')).focus();
    await page.keyboard.press('ArrowRight');                         // detail 6 -> 7: input + change start a (slow) render
    check('slider moved (value differs from the shown result)', (await page.locator(TID('detail-slider')).inputValue()) !== v0);
    await page.waitForSelector(TID('work-indicator') + ':not([hidden])', { timeout: 10000 });
    check('work-indicator with Cancel is shown for a slow job', await page.locator(TID('cancel')).isVisible());
    const t0 = Date.now();
    await page.click(TID('cancel'));
    const after = await page.evaluate(() => ({ detail: document.querySelector('#detail').value, focus: document.activeElement.id, work: !document.querySelector('#work').hidden, saveEnabled: !document.querySelector('#btn-save').disabled, src: document.querySelector('#preview-img').getAttribute('src'), toasts: [...document.querySelectorAll('[data-testid=toast]')].map((t) => t.textContent) }));
    check('cancel: busy state ends at once (work-indicator hidden)', after.work === false);
    check('cancel: Detail slider reverts to the shown result', after.detail === v0, `${v0} -> ${after.detail}`);
    check('cancel: focus returns to the slider', after.focus === 'detail', after.focus);
    check('cancel: toast "Cancelled" (work.cancelled from copy.js)', after.toasts.join(' ').includes(await copy(page, 'work.cancelled')), after.toasts.join(' | '));
    check('cancel: preview still the previous drawing, Save enabled again', after.src === src0 && after.saveEnabled);
    await ready(page); 
    check('cancel: engine is ready again (html[data-engine]=ready)', (await page.evaluate(() => document.documentElement.dataset.engine)) === 'ready', (Date.now() - t0) + ' ms');
    await page.waitForTimeout(4500);                                 // the cancelled job would have finished by now
    check('cancel: no stale result shown afterwards (preview pixels unchanged after 4.5 s)', (await imgHash(page, '#preview-img')) === hash0 && (await page.locator(TID('detail-slider')).inputValue()) === v0);
    check('cancel: no error box / banner', await page.locator(TID('preview-error')).isHidden() && (await page.locator(TID('banner-region')).innerText()).trim() === '');
    await page.keyboard.press('ArrowRight');                         // next job works (slow: 3 s + 3 s preview)
    await settle(page, 90000);
    const hash1 = await imgHash(page, '#preview-img');
    check('generate works after cancel (new result for detail 7)', hash1 !== hash0 && (await page.locator(TID('detail-slider')).inputValue()) === String(Number(v0) + 1));
    check('cancel flow: zero CSP violations / console errors', hits.length === 0, hits.join(' | ').slice(0, 300) || 'none');
    await context.close();
  }
  // ---- rapid changes: five quick settings, only the last one wins; equals a fresh render at that setting
  {
    const a = await newPage(browser); await a.page.goto(BASE_URL + '/'); await ready(a.page);
    await loadPhoto(a.page, FIXTURES.pet);
    const sl = a.page.locator(TID('detail-slider'));
    for (const v of [2, 9, 4, 8, 3]) await sl.fill(String(v));
    await settle(a.page);
    const burst = await imgHash(a.page, '#preview-img');
    check('rapid slider changes: slider shows the last value (3)', (await sl.inputValue()) === '3');
    const b = await newPage(browser); await b.page.goto(BASE_URL + '/'); await ready(b.page);
    await loadPhoto(b.page, FIXTURES.pet); await b.page.locator(TID('detail-slider')).fill('3'); await settle(b.page);
    const fresh = await imgHash(b.page, '#preview-img');
    check('rapid slider changes: final preview is pixel-identical to a clean render at detail 3 (stale results dropped)', burst === fresh, `${burst} vs ${fresh}`);
    await a.context.close(); await b.context.close();
  }
});
