// Worked example 1: the most important product promise — "saved pages are still there after a refresh" —
// as an automated browser test. Also shows Playwright's isolation: a NEW browser context starts with empty storage.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };
const URL = `${process.env.BASE_URL}/qa-test-engineer/examples/01-library.fixture.html`;
const browser = await chromium.launch();

const context = await browser.newContext();               // fresh profile: empty IndexedDB
const page = await context.newPage();
await page.goto(URL); await page.waitForFunction(() => window.ready);
const items = page.getByRole('list', { name: 'Library' }).getByRole('listitem');
check('starts empty in a fresh context', await items.count() === 0);

await page.getByRole('button', { name: 'Save page' }).click();
await page.getByRole('button', { name: 'Save page' }).click();
await page.waitForFunction(() => document.querySelectorAll('#list li').length === 2);
check('two saves → two pages listed', await items.count() === 2);

await page.reload(); await page.waitForFunction(() => window.ready);
check('after reload the two pages are still there', await items.count() === 2);

const page2 = await context.newPage();                    // a second tab in the same profile
await page2.goto(URL); await page2.waitForFunction(() => window.ready);
check('a second tab in the same context sees the same library', await page2.locator('#list li').count() === 2);

const other = await browser.newContext();                 // another user / a clean test
const page3 = await other.newPage();
await page3.goto(URL); await page3.waitForFunction(() => window.ready);
check('a new browser context is isolated (empty library)', await page3.locator('#list li').count() === 0);

await browser.close();
process.exit(failed ? 1 : 0);
