import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${process.env.BASE_URL}/frontend-engineer/examples/03-print-page.fixture.html`);

check('on screen the app chrome is visible', await page.locator('.app-chrome').isVisible());
await page.emulateMedia({ media: 'print' });
check('in print media the app chrome is hidden', !(await page.locator('.app-chrome').isVisible()));
check('in print media the coloring page is visible', await page.locator('img.page').isVisible());

// Chromium's real print path: honour the CSS @page size.
const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
const text = pdf.toString('latin1');
const boxes = [...text.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map(m => [+m[1], +m[2]]);
check('PDF has exactly one page', boxes.length === 1, `${boxes.length} page(s)`);
check('page size is A4 portrait (595.92 × 842.88 pt ≈ 210 × 297 mm)', boxes.length === 1 && Math.abs(boxes[0][0] - 595.9) < 2 && Math.abs(boxes[0][1] - 842.9) < 2, JSON.stringify(boxes[0]));
await browser.close();
process.exit(failed ? 1 : 0);
