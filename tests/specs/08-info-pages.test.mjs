// "How it works" and "Resources" pages are reachable (link or route), return 200, have a heading, and link back to the app.
import { run, check, todo, appHas, skip, BASE_URL, newPage } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html')) return skip('info pages', 'public/index.html missing');
  const { page } = await newPage(browser);
  await page.goto(BASE_URL + '/');
  todo('How it works reachable', ['click/Tab to link "How it works"', 'status 200', 'h1 present', 'way back to the app']);
  todo('Resources reachable', ['same for "Resources"', 'external links have rel="noopener"']);
  todo('keyboard-only reachable', ['Tab to the link, Enter']);
});
