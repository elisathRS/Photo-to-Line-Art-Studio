// Reset app data: export prompt first, then deletes DB + caches/storage; library empty after; engine still works.
import { run, check, todo, appHas, skip, BASE_URL, newPage } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html', 'js/db.js', 'js/app.js')) return skip('reset app data', 'app files missing in public/');
  const { page } = await newPage(browser);
  await page.goto(BASE_URL + '/');
  todo('reset removes all pages', ['save a page', 'Settings -> Delete all data -> confirm', 'library empty', 'indexedDB.databases() has no line-art-studio or it is empty']);
  todo('cancel at the confirm step keeps data', ['click Delete all data -> Cancel', 'page still listed']);
  todo('app usable after reset without reload', ['generate + save again']);
});
