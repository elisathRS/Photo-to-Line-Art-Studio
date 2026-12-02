const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [base, outDir] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = []; page.on('console', m => logs.push(m.type() + ': ' + m.text().slice(0, 200))); page.on('pageerror', e => logs.push('pageerror: ' + e.message));
  await page.goto(base + '/main.html');
  await page.waitForFunction(() => window.result && (window.result.done || window.result.error), null, { timeout: 120000 });
  const main = await page.evaluate(() => window.result);
  await page.goto(base + '/test.html');
  const R = await page.evaluate(() => window.runAll());
  for (const [k, v] of Object.entries(R.samples)) fs.writeFileSync(path.join(outDir, k + '.png'), Buffer.from(v.split(',')[1], 'base64'));
  delete R.samples;
  const report = { userAgent: await page.evaluate(() => navigator.userAgent), main, ...R, consoleTail: logs.slice(-15) };
  fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
})().catch(e => { console.error('RUN FAILED', e); process.exit(1); });
