// Reset app data: MODULE LEVEL (db.resetAppData). Export prompt / confirm / Cancel steps stay pending for Loom's UI.
import { run, check, skip, appHas, BASE_URL, newPage } from '../lib/harness.mjs';
import { TID, ready, loadPhoto, savePage, copy, watchCsp } from '../lib/ui.mjs';
import { dbPage, MK_PNG } from '../lib/dbpage.mjs';

await run(async (browser) => {
  // 1. alone: wipes everything, DB gone, app usable again without reload
  {
    const ctx = await browser.newContext(); const { page } = await dbPage(ctx);
    await page.evaluate(async () => { await db.savePage({ page: new Blob(['p']), thumbnail: new Blob(['t']), original: new Blob(['o']) }); await db.setSetting('ui', { a: 1 }); });
    const r = await page.evaluate(async () => { const r = await db.resetAppData(); return { r, n: (await db.listPages()).length, s: await db.getSetting('ui', 'gone') }; });
    check('reset removes all pages and settings; library is a fresh empty v1 DB', r.r.status === 'deleted' && r.n === 0 && r.s === 'gone', JSON.stringify(r));
    const again = await page.evaluate(async () => { await db.savePage({ page: new Blob(['p']), thumbnail: new Blob(['t']) }); return (await db.listPages()).length; });
    check('app usable after reset without reload (save works again)', again === 1, again);
    await page.evaluate(() => db.resetAppData());
    const names = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
    check('indexedDB.databases() has no line-art-studio after reset', !names.includes('line-art-studio'), names);
    await ctx.close();
  }
  // 2. another cooperative tab (same module) open
  {
    const ctx = await browser.newContext(); const a = (await dbPage(ctx)).page; const b = (await dbPage(ctx)).page;
    await a.evaluate(async () => { await db.savePage({ page: new Blob(['p']), thumbnail: new Blob(['t']) }); });
    await b.evaluate(async () => { window.ev = []; db.onDbEvent((e) => ev.push(e.type)); await db.openDB(); });
    const r = await a.evaluate(async () => { const r = await db.resetAppData(); return { r, n: (await db.listPages()).length }; });
    check('reset with another module tab open -> deleted, empty library', r.r.status === 'deleted' && r.n === 0, JSON.stringify(r));
    check('other tab told "versionchange" (it can show the reload banner)', (await b.evaluate(() => ev)).includes('versionchange'));
    await ctx.close();
  }
  // 3. non-cooperative blocker: {status:'blocked'} + event, then completes when it closes
  {
    const ctx = await browser.newContext(); const a = (await dbPage(ctx)).page; const b = (await dbPage(ctx, { noImport: true })).page;
    await a.evaluate(async () => { await db.openDB(); await db.setSetting('x', 1); });
    await b.evaluate(() => new Promise((r) => { const q = indexedDB.open('line-art-studio'); q.onsuccess = () => { window.raw = q.result; r(); }; }));
    const t0 = Date.now();
    const rr = await a.evaluate(async () => { window.ev = []; db.onDbEvent((e) => ev.push(e.type + ':' + (e.operation || ''))); return { r: await db.resetAppData({ timeoutMs: 800 }), ev: [...ev] }; });
    check('reset blocked by a non-cooperative connection -> {status:"blocked"} within timeout + blocked event (no hang)', rr.r.status === 'blocked' && rr.ev.includes('blocked:delete') && Date.now() - t0 < 5000, JSON.stringify(rr) + ' ' + (Date.now() - t0) + 'ms');
    await b.evaluate(() => window.raw.close()); await a.waitForTimeout(500);
    check('after the blocker closes, the queued delete completes ("unblocked") and the DB is gone', (await a.evaluate(() => ev)).includes('unblocked:delete') && !(await a.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).includes('line-art-studio'));
    await ctx.close();
  }
  // 4. reset while a save is in flight: no hang, no exception
  {
    const ctx = await browser.newContext(); const { page } = await dbPage(ctx);
    const r = await page.evaluate(async () => {
      await db.openDB(); const out = {};
      const save = db.savePage({ page: new Blob(['p']), thumbnail: new Blob(['t']) }).then(() => 'saved', (e) => e.name);
      const reset = db.resetAppData().then((x) => x.status, (e) => e.name);
      out.save = await save; out.reset = await reset; out.after = (await db.listPages()).length; return out;
    });
    check('reset racing an in-flight save: both settle, no hang, library usable afterwards', r.reset === 'deleted' && ['saved', 'DbError', 'DbUnavailableError'].includes(r.save), JSON.stringify(r));
    await ctx.close();
  }
  // ---------------- UI: Help -> Reset app data (data-testid hooks; wording read from copy.js) ----------------
  if (!appHas('index.html', 'js/app.js')) return skip('UI reset flow', 'public/index.html and js/app.js missing');
  const cards = (page) => page.locator(TID('library-card'));
  const openReset = async (page) => { await page.click(TID('help-button')); await page.click(TID('reset-app-data')); await page.waitForSelector(TID('alert-dialog'), { state: 'visible' }); };
  const toasts = (page) => page.locator(TID('toast')).allInnerTexts().then((a) => a.join(' | '));
  // 1. Cancel keeps the data; confirm wipes it
  {
    const { context, page } = await newPage(browser); const hits = await watchCsp(page, context);
    await page.goto(BASE_URL + '/'); await ready(page);
    await loadPhoto(page); await savePage(page, 'Keep me');
    await openReset(page);
    check('reset dialog: title and confirm label come from copy.js', (await page.locator('#alert-title').innerText()) === await copy(page, 'reset.title') && (await page.locator(TID('reset-confirm')).innerText()) === await copy(page, 'reset.confirm'));
    check('reset dialog: Cancel is the default-focused button (destructive action is not)', await page.evaluate(() => document.activeElement && document.activeElement.id === 'alert-cancel'), await page.evaluate(() => document.activeElement.id));
    await page.click(TID('alert-cancel'));
    await page.waitForFunction(() => !document.querySelector('#dlg-alert').open);
    check('Cancel: nothing deleted (card still listed)', (await cards(page).count()) === 1);
    await page.reload(); await page.waitForSelector(TID('library-card'));
    check('Cancel: page still in the library after reload', (await cards(page).count()) === 1 && (await cards(page).first().getAttribute('data-name')) === 'Keep me');
    await ready(page);
    await openReset(page);
    await page.click(TID('reset-confirm'));
    await page.waitForFunction(() => document.querySelectorAll('[data-testid=library-card]').length === 0 && !document.querySelector('#dlg-alert').open, null, { timeout: 15000 });
    check('confirm: dialogs closed, library empty, empty state shown', await page.locator(TID('choose-photo')).isVisible() && (await cards(page).count()) === 0);
    check('confirm: toast = reset.done', (await toasts(page)).includes(await copy(page, 'reset.done')), await toasts(page));
    check('confirm: focus lands on a heading, not <body>', await page.evaluate(() => document.activeElement && document.activeElement !== document.body), await page.evaluate(() => document.activeElement.id || document.activeElement.tagName));
    await page.reload(); await page.waitForSelector(TID('choose-photo'));
    check('confirm: still empty after reload (data really deleted)', (await cards(page).count()) === 0);
    await loadPhoto(page, (await import('../lib/harness.mjs')).FIXTURES.landscape); await savePage(page, 'After reset');
    check('app usable after reset: a new page can be saved', (await cards(page).count()) === 1);
    check('reset flow: zero CSP violations / console errors', hits.length === 0, hits.join(' | ').slice(0, 300) || 'none');
    await context.close();
  }
  // 2. blocked: another tab keeps a connection open and never closes it
  {
    const { context, page: a } = await newPage(browser); const hits = await watchCsp(a, context);
    await a.goto(BASE_URL + '/'); await ready(a);
    await loadPhoto(a); await savePage(a, 'Blocked page');
    const b = await context.newPage(); await b.goto(BASE_URL + '/how-it-works.html');
    await b.evaluate(() => new Promise((res) => { const q = indexedDB.open('line-art-studio'); q.onsuccess = () => { window.__hold = q.result; res(); }; }));   // no onversionchange: never closes
    await a.bringToFront();
    await openReset(a);
    await a.click(TID('reset-confirm'));
    const blocked = await copy(a, 'reset.blocked'), queued = await copy(a, 'reset.blockedQueued');
    await a.waitForFunction(() => { const s = document.querySelector('#alert-status'); return s && !s.hidden && s.textContent.trim() !== ''; }, null, { timeout: 20000 });
    await a.waitForTimeout(400);                                  // let any deferred focus move land
    const st = await a.evaluate(() => ({ role: document.querySelector('#alert-status').getAttribute('role'), text: document.querySelector('#alert-status').textContent, cancelDisabled: document.querySelector('#alert-cancel').disabled,
      open: document.querySelector('#dlg-alert').open, confirm: document.querySelector('#alert-confirm').textContent, confirmDisabled: document.querySelector('#alert-confirm').disabled,
      active: document.activeElement === document.body ? 'BODY' : (document.activeElement.id || document.activeElement.tagName) }));
    check('blocked reset: status line has role="alert"', st.role === 'alert', st.role);
    check('blocked reset: status contains BOTH reset.blocked and reset.blockedQueued (read from copy.js)', st.text.includes(blocked) && st.text.includes(queued), st.text);
    check('blocked reset: Cancel is disabled (the queued reset cannot be undone)', st.cancelDisabled === true);
    await a.keyboard.press('Escape'); await a.waitForTimeout(300);
    check('blocked reset: Esc is ignored (dialog stays open)', await a.evaluate(() => document.querySelector('#dlg-alert').open));
    check('blocked reset: confirm button now reads button.tryAgain and is enabled', st.confirm === await copy(a, 'button.tryAgain') && !st.confirmDisabled, st.confirm);
    check('blocked reset: keyboard focus is on the "Try again" button (#alert-confirm), not <body>', st.active === 'alert-confirm', 'document.activeElement = ' + st.active);
    check('blocked reset: nothing deleted yet (card still in the library behind the dialog)', (await cards(a).count()) === 1);
    // Try again while the reset is queued: must only re-announce the status, never start a second delete
    await a.evaluate(() => { window.__delCalls = 0; const orig = indexedDB.deleteDatabase.bind(indexedDB); indexedDB.deleteDatabase = function (...args) { window.__delCalls++; return orig(...args); }; });
    await a.click('#alert-confirm'); await a.waitForTimeout(600);
    const again = await a.evaluate(() => ({ calls: window.__delCalls, active: document.activeElement.id || document.activeElement.tagName, cancelDisabled: document.querySelector('#alert-cancel').disabled,
      open: document.querySelector('#dlg-alert').open, text: document.querySelector('#alert-status').textContent, confirmDisabled: document.querySelector('#alert-confirm').disabled }));
    check('queued reset + Try again: no second deleteDatabase call', again.calls === 0, 'deleteDatabase calls = ' + again.calls);
    check('queued reset + Try again: focus stays on #alert-confirm', again.active === 'alert-confirm', again.active);
    check('queued reset + Try again: Cancel stays disabled and the status is re-announced (blocked + queued text)', again.cancelDisabled === true && again.text.includes(blocked) && again.text.includes(queued) && again.open && !again.confirmDisabled, JSON.stringify(again));
    await a.keyboard.press('Escape'); await a.waitForTimeout(300);
    check('queued reset + Try again: Esc still ignored (dialog stays open)', await a.evaluate(() => document.querySelector('#dlg-alert').open));
    check('queued reset + Try again: nothing deleted yet', (await cards(a).count()) === 1);
    await b.evaluate(() => window.__hold.close());
    await a.waitForFunction(() => document.querySelectorAll('[data-testid=library-card]').length === 0 && !document.querySelector('#dlg-alert').open, null, { timeout: 20000 });
    check('blocked reset: finishes by itself when the other tab closes (dialog closed, library empty)', await a.locator(TID('choose-photo')).isVisible());
    check('blocked reset: toast = reset.done', (await toasts(a)).includes(await copy(a, 'reset.done')), await toasts(a));
    check('blocked flow: zero CSP violations / console errors', hits.length === 0, hits.join(' | ').slice(0, 300) || 'none');
    await context.close();
  }
});
