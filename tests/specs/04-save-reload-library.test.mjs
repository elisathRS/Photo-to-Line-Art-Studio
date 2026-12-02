// Save -> reload -> library persists. MODULE LEVEL (db.js in a blank page; ported from Ledger's scratch tests + new checks).
// UI-level steps stay pending until Loom's markup exists. Fresh context per test (isolated IndexedDB).
import { run, check, todo, newPage, appHas, BASE_URL, skip } from '../lib/harness.mjs';
import { dbPage, reimport, MK_PNG } from '../lib/dbpage.mjs';

await run(async (browser) => {
  // ---- schema, straight from the browser (independent of db.js code)
  {
    const ctx = await browser.newContext(); const { page, errors } = await dbPage(ctx);
    await page.evaluate(() => window.db.openDB());
    const s = await page.evaluate(() => new Promise((res) => {
      const q = indexedDB.open('line-art-studio'); q.onsuccess = () => {
        const d = q.result; const out = { version: d.version, stores: {} };
        for (const n of d.objectStoreNames) { const st = d.transaction(n).objectStore(n); out.stores[n] = { keyPath: st.keyPath, auto: st.autoIncrement, idx: [...st.indexNames].sort(), multi: [...st.indexNames].filter((i) => st.index(i).multiEntry) }; }
        d.close(); res(out);
      };
    }));
    const want = { pages: ['createdAt', 'favorite', 'tags', 'updatedAt'], originals: ['createdAt'], settings: [], history: ['at', 'pageId'] };
    const ok = s.version === 1 && Object.keys(want).every((n) => s.stores[n] && JSON.stringify(s.stores[n].idx) === JSON.stringify(want[n]))
      && Object.keys(s.stores).length === 4 && s.stores.pages.keyPath === 'id' && s.stores.settings.keyPath === 'key'
      && s.stores.history.auto === true && s.stores.pages.multi.join() === 'tags';
    check('db schema: line-art-studio v1, 4 stores, keyPaths + indexes per docs/03', ok, JSON.stringify(s));
    check('no page errors while opening', errors.length === 0, errors.join('|'));
    await ctx.close();
  }

  // ---- save -> reload -> list/get/rename/delete
  const ctx = await browser.newContext(); const { page } = await dbPage(ctx);
  await page.evaluate(async (src) => {
    const mk = () => eval(src); const o = await mk(), pg = await mk(), th = await mk();
    await db.savePage({ name: 'Cat', original: o, page: pg, thumbnail: th, settings: { detail: 5 }, width: 64, height: 64 });
    await new Promise((r) => setTimeout(r, 5)); // distinct createdAt (ties are tested separately)
    await db.savePage({ name: 'Dog', page: pg, thumbnail: th, settings: {} });
  }, MK_PNG);
  await page.reload(); await reimport(page);
  const r = await page.evaluate(async () => {
    const list = await db.listPages(); const full = await db.getPage(list[1].id);
    const orig = await db.getOriginal(list[1].originalId); const bmp = await createImageBitmap(full.pageBlob);
    return { names: list.map((x) => x.name), noPageBlob: list.every((x) => !('pageBlob' in x)), thumbIsBlob: list.every((x) => x.thumbBlob instanceof Blob && x.thumbBlob.size > 0),
      pageType: full.pageBlob.type, pageSize: full.pageBlob.size, w: bmp.width, origIsBlob: orig.blob instanceof Blob && orig.blob.size > 0, origType: orig.mimeType,
      origNone: await db.getOriginal(list[0].originalId), settings: full.settings, dims: [full.width, full.height], fav: full.favorite };
  });
  check('after reload: 2 pages, newest first', r.names.join() === 'Dog,Cat', r.names);
  check('listPages omits pageBlob, has non-empty thumbBlob', r.noPageBlob && r.thumbIsBlob);
  check('Blob round-trip: page Blob image/png, size > 0, decodes to 64 px', r.pageType === 'image/png' && r.pageSize > 0 && r.w === 64, JSON.stringify([r.pageType, r.pageSize, r.w]));
  check('original stored as Blob; page saved without original -> getOriginal undefined', r.origIsBlob && r.origNone === undefined);
  check('settings, width/height, favorite (0) round-trip', r.settings.detail === 5 && r.dims.join() === '64,64' && r.fav === 0, JSON.stringify(r));

  // second tab in same context sees it; new context is isolated
  const tab2 = await dbPage(ctx);
  check('second tab in same context sees both pages', await tab2.page.evaluate(async () => (await db.listPages()).length) === 2);
  const other = await browser.newContext(); const o = await dbPage(other);
  check('new browser context is isolated (empty library)', await o.page.evaluate(async () => (await db.listPages()).length) === 0);
  await other.close();

  const r2 = await page.evaluate(async () => {
    const list = await db.listPages(); const cat = list.find((x) => x.name === 'Cat');
    await db.renamePage(cat.id, '  Kitty '); const renamed = await db.getPage(cat.id);
    let nf, empty; try { await db.renamePage('zzz', 'x'); } catch (e) { nf = e.code; }
    try { await db.renamePage(cat.id, '   '); } catch (e) { empty = e.code; }
    const del = await db.deletePage(cat.id); const del2 = await db.deletePage(cat.id);
    return { name: renamed.name, upd: renamed.updatedAt >= renamed.createdAt, nf, empty, del, del2, orig: await db.getOriginal(cat.originalId), left: (await db.listPages()).length };
  });
  check('rename trims + bumps updatedAt; unknown id -> not-found; empty -> invalid', r2.name === 'Kitty' && r2.upd && r2.nf === 'not-found' && r2.empty === 'invalid', JSON.stringify(r2));
  check('delete removes page + its original; second delete -> false', r2.del === true && r2.del2 === false && r2.orig === undefined && r2.left === 1, JSON.stringify(r2));

  // history written inside the same transactions
  const hist = await page.evaluate(() => new Promise((res) => { const q = indexedDB.open('line-art-studio'); q.onsuccess = () => { const d = q.result; const g = d.transaction('history').objectStore('history').getAll(); g.onsuccess = () => { d.close(); res(g.result.map((h) => h.action)); }; }; }));
  check('history rows: 2 create, 1 rename, 1 delete (written atomically with each action)', hist.sort().join() === 'create,create,delete,rename', hist);

  // atomicity / validation
  const r3 = await page.evaluate(async () => { let c; try { await db.savePage({ page: 'data:...', thumbnail: new Blob(['x']) }); } catch (e) { c = e.code; } return { c, n: (await db.listPages()).length }; });
  check('data URL rejected as invalid, nothing written', r3.c === 'invalid' && r3.n === 1, JSON.stringify(r3));
  const r4 = await page.evaluate(async () => {
    let c; try { await db.savePage({ original: new Blob(['o']), page: new Blob(['p']), thumbnail: new Blob(['t']), settings: { f() {} } }); } catch (e) { c = e.name + ':' + (e.cause && e.cause.name); }
    const rows = await new Promise((res) => { const q = indexedDB.open('line-art-studio'); q.onsuccess = () => { const d = q.result; const t = d.transaction(['originals', 'pages', 'history']); const o = t.objectStore('originals').count(), p = t.objectStore('pages').count(), h = t.objectStore('history').count(); t.oncomplete = () => { d.close(); res({ o: o.result, p: p.result, h: h.result }); }; }; });
    return { c, rows };
  });
  check('failed save (DataCloneError) rolls back originals + pages + history (originals 0, pages 1, history 4 unchanged)', r4.rows.o === 0 && r4.rows.p === 1 && r4.rows.h === 4, JSON.stringify(r4));

  // newest-first when saves land in the same millisecond (createdAt is strictly monotonic per tab: Math.max(Date.now(), last+1))
  const r5 = await page.evaluate(async () => {
    const b = () => new Blob(['x']); const now = Date.now; const t = now.call(Date); Date.now = () => t; // freeze clock: same ms for every save
    try { for (const n of ['A', 'B', 'C']) await db.savePage({ name: n, page: b(), thumbnail: b() }); } finally { Date.now = now; }
    const l = (await db.listPages()).filter((x) => 'ABC'.includes(x.name));
    return { order: l.map((x) => x.name).join(''), distinct: new Set(l.map((x) => x.createdAt)).size };
  });
  check('same-millisecond saves list newest-saved first (C,B,A), createdAt all distinct', r5.order === 'CBA' && r5.distinct === 3, JSON.stringify(r5));
  // closed connection: db.js reopens once (self-heal); DbClosedError appears when the browser aborts the tx or the connection stays unusable
  const rc = await page.evaluate(async () => {
    const out = {};
    const h = await db.openDB(); h.close(); // connection closed under the module
    try { out.healed = (await db.listPages()).length; } catch (e) { out.healed = 'threw ' + e.name; }
    const proto = IDBDatabase.prototype, orig = proto.transaction;
    try {
      proto.transaction = function (...a) { const tx = orig.apply(this, a); queueMicrotask(() => tx.abort()); return tx; }; // browser aborts the tx
      try { await db.listPages(); out.abort = 'no throw'; } catch (e) { out.abort = [e.code, e.name, e instanceof db.DbClosedError].join('/'); }
      proto.transaction = function () { throw new DOMException('closed', 'InvalidStateError'); }; // connection unusable even after reopen
      try { await db.listPages(); out.invalid = 'no throw'; } catch (e) { out.invalid = [e.code, e.name, e instanceof db.DbClosedError].join('/'); }
    } finally { proto.transaction = orig; }
    out.after = (await db.listPages()).length >= 0;
    return out;
  });
  check('connection closed under the module: next call reopens transparently', typeof rc.healed === 'number', JSON.stringify(rc));
  check("aborted tx (AbortError) -> DbClosedError, code 'closed'", rc.abort === 'closed/DbClosedError/true', JSON.stringify(rc));
  check("InvalidStateError after reopen retry -> DbClosedError, code 'closed'; module usable afterwards", rc.invalid === 'closed/DbClosedError/true' && rc.after === true, JSON.stringify(rc));
  const r6 = await page.evaluate(async () => (await db.listPages({ limit: 2 })).length);
  check('listPages({limit:2}) returns 2', r6 === 2, r6);

  // settings, storage
  const r7 = await page.evaluate(async () => { await db.setSetting('ui', { theme: 'dark' }); return { ui: await db.getSetting('ui'), d: await db.getSetting('nope', 7) }; });
  check('settings round-trip + fallback', r7.ui.theme === 'dark' && r7.d === 7);
  const info = await page.evaluate(async () => ({ est: await db.storageEstimate(), per: await db.requestPersist() }));
  check('storageEstimate returns usage/quota/percent', info.est.supported && info.est.quota > 0 && typeof info.est.percent === 'number', JSON.stringify(info.est));
  check('requestPersist returns boolean|null', info.per === null || typeof info.per === 'boolean', String(info.per));

  // quota via CDP
  const qctx = await browser.newContext(); const q = await dbPage(qctx);
  try {
    const cdp = await qctx.newCDPSession(q.page);
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: BASE_URL, quotaSize: 1 });
    const res = await q.page.evaluate(async () => { try { await db.savePage({ page: new Blob([new Uint8Array(3_000_000)]), thumbnail: new Blob(['t']) }); return 'saved'; } catch (e) { return e.name + '/' + e.code + '/' + (e.cause && e.cause.name) + '/n=' + (await db.listPages()).length; } });
    check('QuotaExceededError -> StorageFullError (code quota), nothing written', res === 'StorageFullError/quota/QuotaExceededError/n=0', res);
  } catch (e) { check('quota test', false, 'cdp failed: ' + e.message); }
  await qctx.close(); await ctx.close();

  // ---- UI level: pending Loom's markup
  if (!appHas('index.html', 'js/app.js')) {
    skip('UI: generate + save page, library shows it after reload', 'public/index.html and js/app.js do not exist yet (Loom)');
  } else {
    todo('generate + save a page', ['choose sample', 'generate', 'click Save', 'toast shown']);
    todo('page still in library after reload', ['page.reload()', 'library shows 1 page', 'open it: image + settings restored']);
  }
});
