// Worked example 3: automated accessibility scan with axe-core in Playwright (the accessibility-audit skill).
// axe-core 4.14.1 is fetched by knowledge/_tools/fetch-deps.sh into knowledge/.cache (not committed).
// API per dequelabs/axe-core doc/API.md: axe.run(context, options) → results.violations[].
// Automated scans find only part of the problems: keyboard and screen-reader passes stay manual.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const AXE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.cache/node_modules/axe-core/axe.min.js');
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };

async function scan(page, file) {
  await page.goto(`${process.env.BASE_URL}/qa-test-engineer/examples/${file}`);
  await page.addScriptTag({ path: AXE });
  return page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] }, resultTypes: ['violations'] }));
}
const browser = await chromium.launch();
const page = await browser.newPage();

const bad = await scan(page, '03-a11y-bad.fixture.html');
const ids = bad.violations.map(v => v.id).sort();
check('axe version is the pinned 4.14.1', bad.testEngine.version === '4.14.1', bad.testEngine.version);
for (const rule of ['image-alt', 'label', 'color-contrast', 'button-name'])
  check(`broken page: "${rule}" violation found`, ids.includes(rule), ids.join(', '));

const good = await scan(page, '03-a11y-good.fixture.html');
const serious = good.violations.filter(v => ['serious', 'critical'].includes(v.impact));
check('fixed page: zero serious/critical violations (the gate)', serious.length === 0, serious.map(v => v.id).join(', ') || 'none');
await browser.close();
process.exit(failed ? 1 : 0);
