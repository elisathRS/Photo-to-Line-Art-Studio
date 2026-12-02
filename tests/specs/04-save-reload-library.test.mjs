// Save -> reload -> library persists. Fresh context per test (isolated IndexedDB); a second tab in the same context sees the page.
import { run, check, todo, appHas, skip, BASE_URL, newPage, FIXTURES } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html', 'js/db.js', 'js/app.js')) return skip('library persistence', 'app files missing in public/');
  const { context, page } = await newPage(browser);
  await page.goto(BASE_URL + '/');
  todo('generate + save a page', ['choose sample', 'generate', 'click Save', 'toast shown']);
  todo('page still in library after reload', ['page.reload()', 'library shows 1 page', 'open it: image + settings restored']);
  todo('second tab in same context sees it', ['context.newPage()', 'library count 1']);
  todo('new context is isolated', ['browser.newContext()', 'library empty']);
  todo('db schema: name line-art-studio v1, stores pages/originals/settings/history, indexes per docs/03', ['indexedDB.open in page.evaluate', 'compare objectStoreNames + indexNames']);
  todo('Blob round-trip: stored thumbnail/output Blob type + size > 0', ['read from pages store']);
});
