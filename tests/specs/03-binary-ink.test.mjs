// Output quality (reuses image-output-verification): binary pixels, ink coverage 3-20 % (fail <1 % or >40 %), monotonic detail/thickness, determinism.
import { run, check, todo, appHas, skip, BASE_URL, newPage, inkStats, FIXTURES } from '../lib/harness.mjs';
await run(async (browser) => {
  if (!appHas('index.html', 'js/line-art.js')) return skip('binary + ink', 'app files missing in public/');
  const { page } = await newPage(browser);
  await page.goto(BASE_URL + '/');
  // inkStats(page, objectUrlOrDataUrl) is ready in lib/harness.mjs.
  todo('output is binary (0/255, alpha 255)', ['generate each sample', 'inkStats().nonBinary === 0']);
  todo('ink coverage in band', ['inkStats().inkPct in [1,40], aim 3-20']);
  todo('monotonic: ink(detail d+1) >= ink(d); ink(thickness t+1) >= ink(t)', ['sweep detail 1..10 and thickness 1..5 per sample and style']);
  todo('deterministic: same input+settings -> identical bytes', ['generate twice, compare PNG bytes']);
});
