// Checks 01-glass-toolbar.fixture.html in Chromium under four conditions:
// default (light), dark, reduced transparency, reduced motion.
// prefers-reduced-transparency is emulated through the Chrome DevTools Protocol
// (Emulation.setEmulatedMedia features), because page.emulateMedia has no option for it.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE_URL;
const URL = `${BASE}/ui-designer-apple-liquid-glass/examples/01-glass-toolbar.fixture.html`;
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const cdp = await page.context().newCDPSession(page);
const toolbar = () => page.$eval('.toolbar', el => { const s = getComputedStyle(el); return { bf: s.backdropFilter, bg: s.backgroundColor, color: s.color }; });
const buttons = () => page.$$eval('.toolbar button', bs => bs.map(b => { const r = b.getBoundingClientRect(); return [r.width, r.height]; }));

await page.goto(URL);
let t = await toolbar();
check('light: glass uses backdrop-filter blur', /blur\(24px\)/.test(t.bf), t.bf);
check('light: glass fill is translucent', /rgba\(255, 255, 255, 0\.72\)/.test(t.bg), t.bg);
const sizes = await buttons();
check('every toolbar button is at least 44×44 px', sizes.every(([w, h]) => w >= 44 && h >= 44), JSON.stringify(sizes));

await page.emulateMedia({ colorScheme: 'dark' });
t = await toolbar();
check('dark: follows the system setting, fill becomes dark glass', /rgba\(28, 28, 32, 0\.66\)/.test(t.bg), t.bg);
check('dark: text colour switches to light', t.color === 'rgb(244, 244, 246)', t.color);
await page.emulateMedia({ colorScheme: 'light' });

await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] });
t = await toolbar();
check('reduced transparency: no blur', t.bf === 'none', t.bf);
check('reduced transparency: solid fallback fill', t.bg === 'rgb(249, 249, 251)', t.bg);
await cdp.send('Emulation.setEmulatedMedia', { features: [] });

await page.emulateMedia({ reducedMotion: 'reduce' });
const dur = await page.$eval('.toolbar button', b => getComputedStyle(b).transitionDuration);
check('reduced motion: transitions take 0s', dur === '0s', dur);

await browser.close();
process.exit(failed ? 1 : 0);
