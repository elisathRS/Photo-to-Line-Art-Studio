// Tiny shared helpers for the app tests. Output contract: one line per check, "PASS|FAIL|SKIP <name> — <detail>".
// SKIP means "not run" (skeleton or app part missing). It is never a pass.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');          // pre-installed Playwright; never `playwright install`
export const TESTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PUBLIC_DIR = path.resolve(TESTS_DIR, '../public');
export const FIXTURES = { pet: path.join(TESTS_DIR, 'fixtures/sample-pet.jpg'), landscape: path.join(TESTS_DIR, 'fixtures/sample-landscape.jpg') };
export const AXE_PATH = path.join(TESTS_DIR, 'vendor/axe.min.js');
export const RESULTS_DIR = path.join(TESTS_DIR, 'results');
export const BASE_URL = process.env.BASE_URL;

let failed = 0;
export const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };
export const skip = (name, why) => console.log(`SKIP ${name} — ${why}`);
export const appHas = (...rel) => rel.every((r) => fs.existsSync(path.join(PUBLIC_DIR, r)));

/** Run a spec: launches Chromium, calls fn(browser), always closes, sets the exit code. */
export async function run(fn) {
  if (!BASE_URL) { console.log('FAIL setup — BASE_URL not set (run via tests/run-all.mjs)'); process.exit(1); }
  const browser = await chromium.launch();
  try { await fn(browser); }
  catch (e) { check('spec threw', false, String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')); }
  finally { await browser.close(); }
  process.exit(failed ? 1 : 0);
}
/** Skeleton marker: documents the steps Wave 5 must implement, reports SKIP. */
export function todo(name, steps) { skip(name, 'skeleton, not implemented yet (Wave 5): ' + steps.join(' → ')); }

/** Fresh isolated context + page; collects console errors and page errors. */
export async function newPage(browser, opts = {}) {
  const context = await browser.newContext(opts);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  return { context, page, errors };
}

const routed = new WeakSet();
/** axe scan with the vendored axe-core; returns violations. Gate = no serious/critical. */
export async function axeScan(page) {
  // Inline injection (path:/content:) is blocked by script-src 'self'; serve axe from a same-origin route instead.
  if (!routed.has(page)) {
    routed.add(page);
    await page.route('**/__test/axe.min.js', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: fs.readFileSync(AXE_PATH) }));
  }
  await page.addScriptTag({ url: new URL('/__test/axe.min.js', page.url()).href });
  const r = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] }));
  return r.violations;
}

/** Image checks on a PNG/Blob in the page: returns {w,h,nonBinary,inkPct} (binary = every px 0/255 gray, alpha 255). */
export async function inkStats(page, src) {
  return page.evaluate(async (s) => {
    const img = new Image(); img.src = s; await img.decode();
    const c = new OffscreenCanvas(img.naturalWidth, img.naturalHeight); const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let black = 0, bad = 0;
    for (let i = 0; i < d.length; i += 4) {
      const v = d[i]; if (d[i + 1] !== v || d[i + 2] !== v || d[i + 3] !== 255 || (v !== 0 && v !== 255)) bad++; else if (v === 0) black++;
    }
    return { w: c.width, h: c.height, nonBinary: bad, inkPct: 100 * black / (c.width * c.height) };
  }, src);
}
