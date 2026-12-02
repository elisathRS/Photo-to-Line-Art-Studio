// Generate from each sample photo (pet, landscape): choose file -> preview appears -> output image visible; settings change the result.
import { run, check, todo, appHas, skip, BASE_URL, newPage, FIXTURES } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html', 'cv-worker.js', 'js/engine.js', 'js/line-art.js')) return skip('generate', 'app files missing in public/');
  for (const [name, file] of Object.entries(FIXTURES)) {
    const { page } = await newPage(browser);
    await page.goto(BASE_URL + '/');
    // TODO(Wave 5): page.setInputFiles('input[type=file]', file); wait for output; assert size + ms reported.
    todo(`generate from sample-${name}`, [`setInputFiles(${file})`, 'wait for result', 'result long edge <= maxSide, aspect kept', 'no console errors']);
  }
});
