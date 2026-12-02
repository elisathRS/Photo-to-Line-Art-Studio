// Drives 03-detail-slider.fixture.html like a keyboard and screen-reader user would.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${process.env.BASE_URL}/ux-designer-apple-hig/examples/03-detail-slider.fixture.html`);

const slider = page.getByRole('slider', { name: 'Detail' });
check('slider is found by role + accessible name "Detail"', await slider.count() === 1);
check('accessible description comes from the hint', (await slider.getAttribute('aria-describedby')) === 'detail-hint');
const box = await slider.boundingBox();
check('touch target is at least 44 px tall', box.height >= 44, `${box.height}px`);

await page.keyboard.press('Tab');
check('Tab moves focus to the slider', await slider.evaluate(el => el === document.activeElement));
check('focus ring is visible (:focus-visible outline)', await slider.evaluate(el => getComputedStyle(el).outlineStyle !== 'none' && el.matches(':focus-visible')));

await page.keyboard.press('ArrowRight');
check('ArrowRight increases the value (min leading, max trailing)', await slider.inputValue() === '7');
check('aria-valuetext describes the value in words', (await slider.getAttribute('aria-valuetext')) === '7 of 10, many lines');
check('visible value updates', (await page.locator('#detail-value').textContent()) === '7');
await page.keyboard.press('Home');
check('Home jumps to the minimum (1)', await slider.inputValue() === '1' && (await slider.getAttribute('aria-valuetext')) === '1 of 10, fewer lines');
await page.keyboard.press('End');
check('End jumps to the maximum (10)', await slider.inputValue() === '10');
await slider.dispatchEvent('change');
check('status is announced via a polite live region', (await page.getByRole('status').textContent()) === 'Updating preview…');
await browser.close();
process.exit(failed ? 1 : 0);
