const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage(); await p.goto(process.argv[2] + '/await.html');
  await new Promise(r => setTimeout(r, 8000));
  const s = await Promise.race([p.evaluate(() => window.state), new Promise(r => setTimeout(() => r('evaluate timed out: main thread busy (infinite microtask loop)'), 5000))]);
  console.log('state:', s); await b.close(); process.exit(0); })();
