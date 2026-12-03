// axe-core 4.14.1 (vendored in tests/vendor), WCAG 2.0/2.1 A+AA rules, on every main screen state. Gate: zero serious/critical violations.
// Also: 320 px layout has no horizontal overflow; reduced-motion and forced-colors are emulated once each as smoke tests.
import fs from 'node:fs';
import path from 'node:path';
import { run, check, skip, appHas, BASE_URL, newPage, axeScan, FIXTURES, chromium, RESULTS_DIR } from '../lib/harness.mjs';
import { TID, ready, loadPhoto, savePage, setSlider, FAKE_CAM_ARGS } from '../lib/ui.mjs';

const summary = [];
async function scan(page, label) {
  await page.waitForTimeout(350);                       // let open/close animations finish
  const all = await axeScan(page);
  const bad = all.filter((x) => ['serious', 'critical'].includes(x.impact));
  summary.push({ state: label, serious_critical: bad.map((x) => ({ id: x.id, impact: x.impact, nodes: x.nodes.map((n) => n.target.join(' ')).slice(0, 3) })), other: all.filter((x) => !bad.includes(x)).map((x) => `${x.id}(${x.impact})`) });
  check(`axe: ${label}: no serious/critical violations`, bad.length === 0, bad.map((x) => `${x.id}[${x.impact}] ${x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(' ; ')}`).join(' | ') || 'none' + (all.length ? ` (other: ${all.map((x) => x.id + ':' + x.impact).join(',')})` : ''));
}
const overflow = (page) => page.evaluate(() => ({ doc: document.documentElement.scrollWidth, body: document.body.scrollWidth, vw: document.documentElement.clientWidth }));
async function noOverflow(page, label) {
  const o = await overflow(page);
  check(`320 px: ${label}: no horizontal overflow`, o.doc <= o.vw && o.body <= o.vw, `scrollWidth doc=${o.doc} body=${o.body} viewport=${o.vw}`);
}

await run(async (browser) => {
  if (!appHas('index.html')) return skip('axe scan', 'public/index.html missing');
  // ---------- main flow at 1280 px
  {
    const { page } = await newPage(browser, { viewport: { width: 1280, height: 900 } });
    await page.goto(BASE_URL + '/'); await ready(page); await page.waitForSelector(TID('choose-photo'));
    await scan(page, 'empty library');
    await loadPhoto(page, FIXTURES.pet);
    await scan(page, 'adjust (photo loaded, preview shown)');
    await page.click(TID('compare-toggle')); await scan(page, 'adjust, compare = original'); await page.click(TID('compare-toggle'));
    await page.click(TID('save')); await page.waitForSelector(TID('save-dialog'), { state: 'visible' });
    await scan(page, 'save dialog');
    await page.fill(TID('save-name'), 'Axe cat'); await page.click(TID('save-confirm')); await page.waitForSelector(TID('library-card'));
    await page.waitForTimeout(500);
    await scan(page, 'library with a page (+ toast)');
    await page.click(TID('card-menu-button')); await page.waitForSelector('[role=menu]:not([hidden])');
    await scan(page, 'library, card menu open'); await page.keyboard.press('Escape');
    await page.click(TID('card-open')); await page.waitForSelector(TID('page-image') + ':not([hidden])');
    await scan(page, 'page view');
    await page.click(TID('page-more')); await page.waitForSelector('#page-more-menu:not([hidden])');
    await scan(page, 'page view, More menu open'); await page.keyboard.press('Escape');
    await page.click(TID('print')); await page.waitForSelector(TID('print-dialog'), { state: 'visible' });
    await scan(page, 'print dialog'); await page.click(TID('print-cancel'));
    await page.click(TID('help-button')); await page.waitForSelector(TID('help-dialog'), { state: 'visible' });
    await scan(page, 'help sheet');
    await page.click(TID('reset-app-data')); await page.waitForSelector(TID('alert-dialog'), { state: 'visible' });
    await scan(page, 'reset alert dialog'); await page.click(TID('alert-cancel'));
    await page.waitForFunction(() => !document.querySelector('#dlg-alert').open);
    // error state: a file that is not an image
    await page.goto(BASE_URL + '/'); await page.waitForSelector(TID('library-card'));
    await page.setInputFiles(TID('file-input'), { name: 'not-a-photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('this is not an image') });
    await page.waitForSelector('[role=alert]:not([hidden]):not(:empty)', { timeout: 15000 });
    const errText = await page.locator('[role=alert]:not([hidden]):not(:empty)').first().innerText();
    check('error state: a non-image file shows an alert message (not a blank screen)', errText.trim().length > 0, errText.slice(0, 100));
    await scan(page, 'error state (bad file)');
    // info pages
    for (const p of ['/how-it-works.html', '/resources.html']) { await page.goto(BASE_URL + p); await scan(page, p); }
    await page.context().close();
  }
  // ---------- phone width: adjust with More options expanded
  {
    const { context, page } = await newPage(browser, { viewport: { width: 390, height: 844 }, hasTouch: true });
    await page.goto(BASE_URL + '/'); await ready(page);
    await loadPhoto(page, FIXTURES.landscape);
    await page.click(TID('more-options')); await scan(page, 'adjust at 390 px, More options expanded');
    await context.close();
  }
  // ---------- camera (Chromium fake device)
  {
    const cb = await chromium.launch({ args: FAKE_CAM_ARGS });
    try {
      const context = await cb.newContext({ permissions: ['camera'] }); const page = await context.newPage();
      await page.goto(BASE_URL + '/'); await ready(page);
      await page.click(TID('use-camera')); await page.waitForSelector(TID('shutter'), { state: 'visible', timeout: 15000 });
      await scan(page, 'camera live view');
      await page.click(TID('shutter')); await page.waitForSelector(TID('use-photo'), { state: 'visible' });
      await scan(page, 'camera, photo taken (Retake / Use this photo)');
      await context.close();
    } finally { await cb.close(); }
  }
  // ---------- camera denied: error state with the Choose photo fallback
  {
    const { context, page } = await newPage(browser);
    await page.goto(BASE_URL + '/'); await ready(page);
    await page.click(TID('use-camera')); await page.waitForSelector('[data-testid=camera-error]:not([hidden])', { timeout: 15000 });
    await scan(page, 'camera error (no camera / permission denied)');
    await context.close();
  }
  // ---------- banner state: the library was updated by a newer version (versionchange)
  {
    const { context, page: a } = await newPage(browser);
    await a.goto(BASE_URL + '/'); await a.waitForSelector(TID('library-loading'), { state: 'hidden' });
    const b = await context.newPage(); await b.goto(BASE_URL + '/how-it-works.html');
    await b.evaluate(() => new Promise((res) => { const q = indexedDB.open('line-art-studio', 2); q.onupgradeneeded = () => q.result.createObjectStore('x'); q.onsuccess = () => { q.result.close(); res(); }; }));
    await a.waitForSelector(TID('banner-db'), { timeout: 8000 });
    await scan(a, 'banner state (library updated elsewhere: Reload)');
    await context.close();
  }
  // ---------- emulation: dark + reduced motion + forced colors: axe + visible keyboard focus
  {
    const { context, page } = await newPage(browser, { viewport: { width: 1280, height: 900 } });
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce', forcedColors: 'active' });
    await page.goto(BASE_URL + '/'); await ready(page); await page.waitForSelector(TID('choose-photo'));
    const mq = await page.evaluate(() => ({ dark: matchMedia('(prefers-color-scheme: dark)').matches, rm: matchMedia('(prefers-reduced-motion: reduce)').matches, fc: matchMedia('(forced-colors: active)').matches }));
    check('emulation applied: dark + reduced motion + forced colors', mq.dark && mq.rm && mq.fc, JSON.stringify(mq));
    await scan(page, 'empty, dark + reduced-motion + forced-colors');
    await page.focus(TID('choose-photo')); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
    const f = await page.evaluate(() => { const e = document.activeElement; const s = getComputedStyle(e); return { id: e.dataset.testid, outline: `${s.outlineStyle} ${s.outlineWidth}`, shadow: s.boxShadow, focusVisible: e.matches(':focus-visible') }; });
    check('forced colors: keyboard focus ring is visible (outline or shadow) on the focused control', f.focusVisible && ((f.outline.split(' ')[0] !== 'none' && f.outline.split(' ')[1] !== '0px') || f.shadow !== 'none'), JSON.stringify(f));
    await loadPhoto(page, FIXTURES.pet);
    await scan(page, 'adjust, dark + reduced-motion + forced-colors');
    await context.close();
  }
  // ---------- 320 px: no horizontal overflow in each main state
  {
    const { context, page } = await newPage(browser, { viewport: { width: 320, height: 640 }, hasTouch: true });
    await page.goto(BASE_URL + '/'); await ready(page); await page.waitForSelector(TID('choose-photo'));
    await noOverflow(page, 'empty library');
    await loadPhoto(page, FIXTURES.pet);
    await noOverflow(page, 'adjust'); await page.click(TID('more-options')); await noOverflow(page, 'adjust, More options expanded');
    await savePage(page, 'A rather long page name to test that card titles truncate instead of overflowing the screen');
    await noOverflow(page, 'library with a long-named page');
    await page.click(TID('card-open')); await page.waitForSelector(TID('page-image') + ':not([hidden])'); await noOverflow(page, 'page view');
    await page.click(TID('print')); await page.waitForSelector(TID('print-dialog'), { state: 'visible' }); await noOverflow(page, 'print dialog'); await page.click(TID('print-cancel'));
    await page.click(TID('help-button')); await page.waitForSelector(TID('help-dialog'), { state: 'visible' }); await noOverflow(page, 'help sheet'); await page.click(TID('help-done'));
    for (const p of ['/how-it-works.html', '/resources.html']) { await page.goto(BASE_URL + p); await noOverflow(page, p); }
    await context.close();
  }
  // ---------- reduced motion + forced colors smoke (each once, on its own): the app still works end to end
  {
    const { context, page } = await newPage(browser, { viewport: { width: 1280, height: 900 } });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(BASE_URL + '/'); await ready(page);
    await loadPhoto(page, FIXTURES.pet);
    const m = await page.evaluate(() => ({ rm: matchMedia('(prefers-reduced-motion: reduce)').matches, fast: getComputedStyle(document.documentElement).getPropertyValue('--motion-base').trim() }));
    check('reduced motion smoke: media matches, --motion-base is 0ms, photo -> preview works', m.rm && m.fast === '0ms', JSON.stringify(m));
    await savePage(page, 'RM'); check('reduced motion smoke: save works', (await page.locator(TID('library-card')).count()) === 1);
    await context.close();
  }
  {
    const { context, page } = await newPage(browser, { viewport: { width: 1280, height: 900 } });
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(BASE_URL + '/'); await ready(page);
    await loadPhoto(page, FIXTURES.pet);
    const fc = await page.evaluate(() => ({ on: matchMedia('(forced-colors: active)').matches, saveVisible: !!document.querySelector('#btn-save').offsetParent, sliderBorder: getComputedStyle(document.querySelector('#detail')).borderTopStyle }));
    check('forced colors smoke: media matches, photo -> preview works, Save button visible', fc.on && fc.saveVisible, JSON.stringify(fc));
    await page.click(TID('help-button')); await page.waitForSelector(TID('help-dialog'), { state: 'visible' });
    const dlg = await page.evaluate(() => { const d = document.querySelector('#dlg-help'); const s = getComputedStyle(d); return { border: s.borderTopStyle + ' ' + s.borderTopWidth, outline: s.outlineStyle }; });
    check('forced colors smoke: dialog has a visible border (not distinguishable only by shadow)', dlg.border.split(' ')[0] !== 'none' && dlg.border.split(' ')[1] !== '0px', JSON.stringify(dlg));
    await context.close();
  }
  skip('keyboard-only full flow (Tab/arrows/Enter/Esc: choose -> adjust -> save -> open -> print)', 'not automated in this run (the OS file chooser cannot be driven by keyboard in Playwright); keyboard checks done: spec 08 (links), 06 (reset dialog focus), 07 (slider arrows + Cancel focus). Manual pass still required');
  skip('screen reader pass (VoiceOver / NVDA)', 'manual, not run');
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, 'axe-09.json'), JSON.stringify(summary, null, 1));
});
