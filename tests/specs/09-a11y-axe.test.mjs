// axe-core 4.14.1 (vendored in tests/vendor) on every screen state. Gate: zero serious/critical violations.
// Real scan of the landing page runs as soon as public/index.html exists; the other states are skeletons.
import { run, check, todo, appHas, skip, BASE_URL, newPage, axeScan } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html')) return skip('axe scan', 'public/index.html missing');
  const { page } = await newPage(browser);
  await page.goto(BASE_URL + '/');
  const v = (await axeScan(page)).filter((x) => ['serious', 'critical'].includes(x.impact));
  check('axe: initial/empty state has no serious/critical violations', v.length === 0, v.map((x) => `${x.id}(${x.nodes.length})`).join(', ') || 'none');
  todo('axe: adjust state (photo loaded)', ['load sample', 'axeScan']);
  todo('axe: library state (>=1 page)', ['save page', 'open library', 'axeScan']);
  todo('axe: error state', ['force an error (bad file)', 'axeScan']);
  todo('axe: dark + reduced-motion + forced-colors emulation', ['page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce",forcedColors:"active"})', 'axeScan + focus visible']);
  todo('keyboard-only full flow', ['Tab/arrows/Enter/Esc: choose -> adjust -> save -> open -> print']);
});
