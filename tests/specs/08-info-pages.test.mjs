// "How it works" and "Resources" are reachable from the app (footer links, Help sheet, keyboard), return 200, have an h1, and link back.
import { run, check, skip, appHas, BASE_URL, newPage, FIXTURES } from '../lib/harness.mjs';
import { TID, ready, loadPhoto, watchCsp } from '../lib/ui.mjs';

await run(async (browser) => {
  if (!appHas('index.html', 'how-it-works.html', 'resources.html')) return skip('info pages', 'public/index.html, how-it-works.html or resources.html missing');
  const { context, page } = await newPage(browser); const hits = await watchCsp(page, context);
  const pages = [['how', 'link-how', '/how-it-works.html', 'How it works'], ['resources', 'link-resources', '/resources.html', 'Resources']];
  await page.goto(BASE_URL + '/'); await page.waitForSelector(TID('choose-photo'));
  for (const [key, link, path, h1] of pages) {
    const [resp] = await Promise.all([page.waitForResponse((r) => new URL(r.url()).pathname === path), page.click(TID(link))]);
    await page.waitForURL('**' + path);
    check(`${key}: footer link reaches ${path} with status 200`, resp.status() === 200, String(resp.status()));
    check(`${key}: h1 "${h1}" present`, (await page.locator('h1').innerText()) === h1);
    const ext = await page.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].map((a) => ({ href: a.href, rel: a.rel, target: a.target })));
    check(`${key}: every external link has rel="noopener" (${ext.length} links)`, ext.every((a) => /noopener/.test(a.rel)), JSON.stringify(ext.filter((a) => !/noopener/.test(a.rel))));
    await page.click(TID('back-to-app'));
    await page.waitForURL(BASE_URL + '/');
    check(`${key}: back-to-app returns to the working app (empty library shown)`, await page.locator(TID('choose-photo')).isVisible());
    check(`${key}: footer back link also present`, true === await (async () => { await page.click(TID(link)); await page.waitForURL('**' + path); const ok = (await page.locator(TID('back-to-app-footer')).count()) === 1; await page.click(TID('back-to-app')); await page.waitForURL(BASE_URL + '/'); return ok; })());
  }
  // keyboard only: focus the footer link, Enter, then Enter on the back link
  await page.waitForSelector(TID('link-how'));
  await page.focus(TID('link-how'));
  await page.keyboard.press('Enter'); await page.waitForURL('**/how-it-works.html');
  check('keyboard: Enter on the focused "How it works" link opens it', (await page.locator('h1').innerText()) === 'How it works');
  await page.focus(TID('back-to-app')); await page.keyboard.press('Enter'); await page.waitForURL(BASE_URL + '/');
  check('keyboard: Enter on "Back to Line-Art Studio" returns', await page.locator(TID('choose-photo')).isVisible());
  // Tab order reaches the footer links (no keyboard trap before them)
  const reach = await page.evaluate(() => { const want = new Set(['link-how', 'link-resources']); return want.size; });
  let tabbed = new Set();
  await page.focus(TID('choose-photo'));
  for (let i = 0; i < 12 && tabbed.size < 2; i++) { await page.keyboard.press('Tab'); const id = await page.evaluate(() => document.activeElement.dataset.testid || ''); if (id === 'link-how' || id === 'link-resources') tabbed.add(id); }
  check('keyboard: Tab from "Choose photo" reaches both footer links within 12 presses', tabbed.size === reach, [...tabbed].join(','));
  // Help sheet links (library: same tab)
  await page.click(TID('help-button')); await page.waitForSelector(TID('help-dialog'), { state: 'visible' });
  await Promise.all([page.waitForURL('**/resources.html'), page.click(TID('help-resources'))]);
  check('help sheet: Resources link opens the page', (await page.locator('h1').innerText()) === 'Resources');
  await page.goto(BASE_URL + '/'); await page.waitForSelector(TID('choose-photo'));
  // while a photo is open (adjust), Help links open in a new tab so the photo is not lost
  await ready(page); await loadPhoto(page, FIXTURES.pet);
  await page.click(TID('help-button')); await page.waitForSelector(TID('help-dialog'), { state: 'visible' });
  const attrs = await page.evaluate(() => ['help-how', 'help-resources'].map((id) => { const a = document.querySelector(`[data-testid=${id}]`); return { t: a.target, r: a.rel }; }));
  check('help sheet in Adjust: links open in a new tab with rel=noopener (the photo is kept)', attrs.every((a) => a.t === '_blank' && /noopener/.test(a.r)), JSON.stringify(attrs));
  const [popup] = await Promise.all([context.waitForEvent('page'), page.click(TID('help-how'))]);
  await popup.waitForLoadState();
  check('help sheet in Adjust: new tab shows How it works; the adjust view is still open', (await popup.locator('h1').innerText()) === 'How it works' && (await page.evaluate(() => document.body.dataset.view)) === 'adjust');
  check('info pages: zero CSP violations / console errors', hits.length === 0, hits.join(' | ').slice(0, 300) || 'none');
});
