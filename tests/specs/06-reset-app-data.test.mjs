// Reset app data: MODULE LEVEL (db.resetAppData). Export prompt / confirm / Cancel steps stay pending for Loom's UI.
import { run, check, todo, skip, appHas } from '../lib/harness.mjs';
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
  if (!appHas('index.html', 'js/app.js')) skip('UI: Settings -> Delete all data -> confirm / Cancel keeps data / export prompt first', 'public/index.html and js/app.js do not exist yet (Loom)');
  else todo('UI reset flow', ['save a page', 'Settings -> Delete all data -> Cancel -> page still listed', 'confirm -> library empty']);
});
