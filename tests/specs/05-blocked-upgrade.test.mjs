// Blocked upgrade handled (docs/03 §3.3, docs/05 F/G): two pages, one context. Old tab holds DB v1 open; new code opens v2 -> blocked.
import { run, check, todo, appHas, skip, BASE_URL, newPage } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html', 'js/db.js')) return skip('blocked upgrade', 'app files missing in public/');
  const { context, page } = await newPage(browser);
  await page.goto(BASE_URL + '/');
  todo('old tab gets versionchange -> closes db + shows reload banner', ['tab A open v1', 'tab B: indexedDB.open(name, 2) via page.evaluate', 'assert tab A banner/onversionchange fired']);
  todo('tab without onversionchange handler -> open request fires blocked, UI shows "close other tabs", no infinite spinner', ['open with timeout', 'assert message within timeout']);
  todo('VersionError (disk version newer than code) -> "Reload to get the latest version", never downgrades', ['create DB v99 first', 'load app', 'assert message']);
  todo('deleteDatabase blocked by another tab handled', ['hold a connection', 'reset app data', 'assert message not hang']);
});
