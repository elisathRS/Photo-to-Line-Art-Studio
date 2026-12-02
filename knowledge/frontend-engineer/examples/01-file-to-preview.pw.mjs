import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${process.env.BASE_URL}/frontend-engineer/examples/01-file-to-preview.fixture.html`);

// Make two real PNGs in the browser (1200×800 and 300×600) to use as "photos".
const makePng = (w, h) => page.evaluate(async ([w, h]) => {
  const c = new OffscreenCanvas(w, h); const g = c.getContext('2d'); g.fillStyle = '#4a7'; g.fillRect(0, 0, w, h);
  return Array.from(new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()));
}, [w, h]);
const input = page.getByLabel('Choose photo');
check('file input is labelled "Choose photo"', await input.count() === 1);
check('input accepts images and prefers the rear camera on phones', (await input.getAttribute('accept')) === 'image/*' && (await input.getAttribute('capture')) === 'environment');

await input.setInputFiles({ name: 'landscape.png', mimeType: 'image/png', buffer: Buffer.from(await makePng(1200, 800)) });
await page.waitForFunction(() => window.decoded);
check('decoded at full size 1200×800', JSON.stringify(await page.evaluate(() => window.decoded)) === '{"width":1200,"height":800}');
check('preview scaled to fit 400 px, aspect kept (400×267)', JSON.stringify(await page.$eval('#preview', c => [c.width, c.height])) === '[400,267]');
const firstUrl = await page.evaluate(() => window.currentUrl);
check('original shown via a blob: object URL', firstUrl.startsWith('blob:'));

await page.evaluate(() => { window.decoded = null; });
await input.setInputFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: Buffer.from(await makePng(300, 600)) });
await page.waitForFunction(() => window.decoded);
check('second photo: preview 200×400', JSON.stringify(await page.$eval('#preview', c => [c.width, c.height])) === '[200,400]');
check('previous object URL was revoked', (await page.evaluate(() => window.revoked)).includes(firstUrl));

await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
await page.waitForTimeout(200);
check('non-image file shows the copy from Wren, with a next step', (await page.getByRole('alert').textContent()).includes('Choose a JPEG or PNG'));
await browser.close();
process.exit(failed ? 1 : 0);
