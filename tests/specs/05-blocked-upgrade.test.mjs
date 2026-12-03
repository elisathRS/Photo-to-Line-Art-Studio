// Blocked upgrade / versionchange / VersionError (docs/03 §3.3, docs/05 F/G). MODULE LEVEL (ported from Ledger's scratch tests + new checks).
// Two pages in one context = two tabs. UI banner steps stay pending for Loom.
import { run, check, skip, appHas, BASE_URL, newPage } from '../lib/harness.mjs';
import { TID, copy, watchCsp } from '../lib/ui.mjs';
import { dbPage, reimport, DB_SRC } from '../lib/dbpage.mjs';

const V2_SRC = DB_SRC.replace('DB_VERSION = 1;', 'DB_VERSION = 2;').replace('  1(db /*, tx */) {', '  2(db, tx) { tx.objectStore("pages").createIndex("name", "name"); },\n  1(db /*, tx */) {');
const openRaw = (page, name, ver, handler) => page.evaluate(({ name, ver, handler }) => new Promise((res, rej) => {
  const ev = []; const q = indexedDB.open(name, ver);
  q.onupgradeneeded = () => { ev.push('upgrade'); if (handler === 'extra') q.result.createObjectStore('extra'); if (handler === 'hold') q.result.createObjectStore('pages', { keyPath: 'id' }); };
  q.onblocked = () => ev.push('blocked');
  q.onsuccess = () => { ev.push('v' + q.result.version); if (handler === 'hold') window.raw = q.result; else q.result.close(); res(ev); };
  q.onerror = () => rej(q.error.name);
}), { name, ver, handler });

await run(async (browser) => {
  // 1. cooperative old tab: tab B upgrades to v2, tab A closes itself on versionchange, B is not blocked
  {
    const ctx = await browser.newContext(); const a = (await dbPage(ctx)).page; const b = (await dbPage(ctx, { noImport: true })).page;
    await a.evaluate(async () => { window.ev = []; db.onDbEvent((e) => ev.push(e.type)); await db.openDB(); await db.setSetting('k', 1); });
    const rb = await openRaw(b, 'line-art-studio', 2, 'extra');
    check('tab B upgrade to v2 is NOT blocked (tab A closed itself on versionchange)', rb.join() === 'upgrade,v2', rb);
    check('tab A received a "versionchange" event', (await a.evaluate(() => ev)).includes('versionchange'));
    const va = await a.evaluate(async () => { try { await db.getSetting('k'); return 'no error'; } catch (e) { return e.name + '/' + e.code; } });
    check('tab A afterwards: disk v2 > code v1 -> DbVersionError (code version), no downgrade', va === 'DbVersionError/version', va);
    const ver = await b.evaluate(() => new Promise((r) => { const q = indexedDB.open('line-art-studio'); q.onsuccess = () => { const v = q.result.version; q.result.close(); r(v); }; }));
    check('disk version still 2 after tab A retried (never downgraded)', ver === 2, ver);
    await ctx.close();
  }
  // 2. VersionError on first open (disk v99 created before the module loads)
  {
    const ctx = await browser.newContext(); const p = (await dbPage(ctx, { noImport: true })).page;
    await openRaw(p, 'line-art-studio', 99, 'extra');
    const r = await p.evaluate(async () => { const db = await import('/js/db.js'); try { await db.openDB(); return 'opened'; } catch (e) { return e.name + '/' + e.code; } });
    check('first open against disk v99 -> DbVersionError', r === 'DbVersionError/version', r);
    await ctx.close();
  }
  // 3. NON-cooperative old tab (raw v1 connection, no onversionchange) vs code with DB_VERSION=2 -> blocked, timeout, recovery
  {
    const ctx = await browser.newContext(); const old = (await dbPage(ctx, { noImport: true })).page;
    await openRaw(old, 'line-art-studio', 1, 'hold');
    const nw = (await dbPage(ctx, { dbSource: V2_SRC })).page;
    const t0 = Date.now();
    const r = await nw.evaluate(async () => { window.ev = []; db.onDbEvent((e) => ev.push(e.type)); let err; try { await db.openDB({ blockedTimeoutMs: 600 }); } catch (e) { err = e.name + '/' + e.code; } return { err, ev: [...ev] }; });
    check('blocked upgrade: emits "blocked", rejects with DbBlockedError after timeout (no infinite spinner)', r.err === 'DbBlockedError/blocked' && r.ev.includes('blocked') && Date.now() - t0 < 5000, JSON.stringify(r) + ' ' + (Date.now() - t0) + 'ms');
    await old.evaluate(() => window.raw.close()); await nw.waitForTimeout(400);
    const r2 = await nw.evaluate(async () => { const d = await db.openDB(); return d.version + ':' + [...d.objectStoreNames].length + ':' + d.transaction('pages').objectStore('pages').indexNames.contains('name'); });
    check('after the old tab closes: clean reopen at v2 with the migration applied, nothing leaked (old v1 had only a pages store)', r2 === '2:1:true', r2);
    const evAfter = await nw.evaluate(() => ev);
    check('late success after a timed-out open emits "unblocked" so the UI can clear its banner', evAfter.includes('unblocked'), 'events: ' + evAfter.join(',') + ' (db.js:127-131 closes silently, see findings)');
    await ctx.close();
  }
  // 4. patient case: blocked, then released inside the timeout -> resolves + unblocked
  {
    const ctx = await browser.newContext(); const old = (await dbPage(ctx, { noImport: true })).page;
    await openRaw(old, 'line-art-studio', 1, 'hold');
    const nw = (await dbPage(ctx, { dbSource: V2_SRC })).page;
    const p = nw.evaluate(async () => { window.ev = []; db.onDbEvent((e) => ev.push(e.type)); const d = await db.openDB({ blockedTimeoutMs: 8000 }); return d.version; });
    await nw.waitForFunction(() => window.ev && window.ev.includes('blocked'));
    await old.evaluate(() => window.raw.close());
    check('blocked then released within timeout: open resolves at v2 and emits "unblocked"', (await p) === 2 && (await nw.evaluate(() => ev)).join() === 'blocked,unblocked', (await nw.evaluate(() => ev)).join());
    await ctx.close();
  }
  // 5. unexpected close event path is wired (browser-initiated close can't be forced portably: report honestly)
  skip('db.onclose (storage cleared / forced close) emits "close"', 'cannot force a browser-initiated close in headless Chromium; code path reviewed only (db.js:137)');

  // ---------------- UI banners (the real app; banner-region / banner-db, texts read from copy.js) ----------------
  if (!appHas('index.html', 'js/app.js')) return skip('UI banners', 'public/index.html and js/app.js missing');
  const banner = (page) => page.locator(TID('banner-region'));
  const rawOpen = (page, ver) => page.evaluate((ver) => new Promise((res, rej) => { const q = indexedDB.open('line-art-studio', ver); q.onupgradeneeded = () => { if (ver > 1) q.result.createObjectStore('extra_' + ver); else q.result.createObjectStore('pages', { keyPath: 'id' }); }; q.onsuccess = () => { window.__raw = q.result; res(q.result.version); }; q.onerror = () => rej(q.error.name); }), ver);
  // A. versionchange: tab A (the app) is open; tab B upgrades the DB to v2 -> A shows the reload banner (role=alert) with a Reload action
  {
    const { context, page: a } = await newPage(browser); const hits = await watchCsp(a, context);
    await a.goto(BASE_URL + '/'); await a.waitForSelector(TID('library-loading'), { state: 'hidden' });
    check('A: no banner while the library is healthy', (await banner(a).innerText()).trim() === '');
    const b = await context.newPage(); await b.goto(BASE_URL + '/how-it-works.html');
    check('A: tab B upgrades to v2 without being blocked (tab A closed its connection)', (await rawOpen(b, 2)) === 2);
    await a.waitForSelector(TID('banner-db'), { timeout: 8000 });
    const want = await copy(a, 'error.versionNewer');
    const info = await a.evaluate(() => { const n = document.querySelector('[data-testid=banner-db]'); return { text: n.querySelector('.banner-text').textContent, role: n.getAttribute('role'), action: n.querySelector('button')?.textContent }; });
    check('A: versionchange banner text = error.versionNewer, role=alert, action "Reload"', info.text === want && info.role === 'alert' && info.action === await copy(a, 'button.reload'), JSON.stringify(info));
    check('A: banner-region is not hidden / empty (visible to the user)', await banner(a).isVisible());
    check('A: versionchange banner flow has no CSP violations / console errors (the app logs library errors with console.warn)', hits.length === 0, hits.join(' | ').slice(0, 200) || 'none');
    await context.close();
  }
  // B. VersionError on first open: disk is v99, code is v1 -> same banner, no downgrade
  {
    const { context, page: a } = await newPage(browser);
    const b = await context.newPage(); await b.goto(BASE_URL + '/how-it-works.html'); await rawOpen(b, 99); await b.evaluate(() => window.__raw.close());
    await a.goto(BASE_URL + '/'); await a.waitForSelector(TID('banner-db'), { timeout: 15000 });
    const text = await a.locator(TID('banner-db')).locator('.banner-text').innerText();
    check('B: disk v99 > code v1: banner = error.versionNewer (never downgrades)', text === await copy(a, 'error.versionNewer'), text);
    const v = await b.evaluate(() => new Promise((r) => { const q = indexedDB.open('line-art-studio'); q.onsuccess = () => { const x = q.result.version; q.result.close(); r(x); }; }));
    check('B: disk version still 99', v === 99, v);
    await context.close();
  }
  // C. blocked upgrade: an old tab holds a v1 connection that never closes; this tab's code is v2 (db.js served as V2) -> blocked banner, then "stuck" alert after ~10 s, then recovers when released
  {
    const { context, page: old } = await newPage(browser);
    await old.goto(BASE_URL + '/how-it-works.html'); await rawOpen(old, 1);
    const a = await context.newPage();
    await a.route(BASE_URL + '/js/db.js', (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'cache-control': 'no-store' }, body: V2_SRC }));
    await a.goto(BASE_URL + '/');
    await a.waitForSelector(TID('banner-db'), { timeout: 10000 });
    const w1 = await a.evaluate(() => { const n = document.querySelector('[data-testid=banner-db]'); return { text: n.querySelector('.banner-text').textContent, role: n.getAttribute('role'), buttons: n.querySelectorAll('button').length }; });
    check('C: blocked upgrade banner = error.dbBlocked, role=status ("Close other tabs")', w1.text === await copy(a, 'error.dbBlocked') && w1.role === 'status', JSON.stringify(w1));
    await a.waitForFunction((txt) => document.querySelector('[data-testid=banner-db] .banner-text')?.textContent === txt, await copy(a, 'error.dbUpgradeStuck'), { timeout: 20000 });
    const w2 = await a.evaluate(() => { const n = document.querySelector('[data-testid=banner-db]'); return { role: n.getAttribute('role'), action: n.querySelector('button')?.textContent }; });
    check('C: still blocked after the timeout: banner = error.dbUpgradeStuck, role=alert, Reload action (no endless spinner)', w2.role === 'alert' && w2.action === await copy(a, 'button.reload'), JSON.stringify(w2));
    // the app's banner turns to 'stuck' at 10 s; db.js gives up at 15 s (blockedTimeoutMs). After that the skeleton must be gone.
    const gone = await a.waitForSelector(TID('library-loading'), { state: 'hidden', timeout: 10000 }).then(() => true, () => false);
    check('C: library loading skeleton is gone once db.js gives up (<= 15 s; not spinning forever)', gone);
    await old.evaluate(() => window.__raw.close());
    await a.waitForFunction(() => !document.querySelector('[data-testid=banner-db]'), null, { timeout: 45000 });
    check('C: old tab closes -> banner clears by itself and the library opens at v2', await a.evaluate(() => new Promise((r) => { const q = indexedDB.open('line-art-studio'); q.onsuccess = () => { const v = q.result.version; q.result.close(); r(v); }; })) === 2 && await a.locator(TID('choose-photo')).isVisible());
    await context.close();
  }
});
