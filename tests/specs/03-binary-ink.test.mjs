// Output quality at MODULE level: opencv.js + public/js/line-art.js in a classic worker, no app UI involved.
// Per sample photo x app preset: strictly binary (0/255, alpha 255), ink within 2-25 %, deterministic (identical bytes on a 2nd run),
// size (long edge <= maxSide, aspect kept). Writes tests/results/contact-sheet-03.png (human judgement, not a test) and ink-03.json.
// UI-level steps (generate through the app, sweeps through the sliders) stay as todo() until Loom's UI exists.
import fs from 'node:fs';
import path from 'node:path';
import { run, check, skip, appHas, BASE_URL, newPage, FIXTURES, RESULTS_DIR } from '../lib/harness.mjs';
import { TID, ready, loadPhoto, setSlider, setRadio, previewStats, settle, openMore } from '../lib/ui.mjs';

const WORKER_SRC = `
importScripts(%BASE%+'/vendor/opencv-4.13.0/opencv.js', %BASE%+'/js/line-art.js');
const ready = new Promise((res) => {                       // never 'await cv' itself (thenable freeze)
  if (self.cv && self.cv.Mat) res();
  else if (self.cv instanceof Promise) self.cv.then((c) => { self.cv = c; res(); });
  else self.cv.onRuntimeInitialized = () => res();
});
const fnv = (u8) => { let h = 0x811c9dc5; for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 0x01000193) >>> 0; } return h; };
self.onmessage = async (e) => {
  const { id, bytes, presets } = e.data;
  try {
    await ready;
    const bmp = await createImageBitmap(new Blob([bytes]));
    const c = new OffscreenCanvas(bmp.width, bmp.height); const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
    const input = x.getImageData(0, 0, bmp.width, bmp.height);
    const out = [];
    for (const p of presets) {
      const a = LineArt.process(cv, input, { preset: p });
      const b = LineArt.process(cv, input, { preset: p });
      let black = 0, bad = 0; const d = a.data;
      for (let i = 0; i < d.length; i += 4) { const v = d[i]; if (d[i+1] !== v || d[i+2] !== v || d[i+3] !== 255 || (v !== 0 && v !== 255)) bad++; else if (v === 0) black++; }
      out.push({ preset: p, w: a.width, h: a.height, inkPct: 100 * black / (a.width * a.height), nonBinary: bad,
                 deterministic: a.width === b.width && a.height === b.height && fnv(a.data) === fnv(b.data), hash: fnv(a.data), heap: cv.HEAPU8.length, data: a.data.buffer });
    }
    postMessage({ id, inW: bmp.width, inH: bmp.height, out, input: input.data.buffer }, [...out.map((o) => o.data), input.data.buffer]);
  } catch (err) { postMessage({ id, error: String(err && err.message || err) }); }
};`;

await run(async (browser) => {
  if (!appHas('js/line-art.js', 'vendor/opencv-4.13.0/opencv.js')) return skip('binary + ink (module level)', 'public/js/line-art.js or opencv.js missing');
  const { page } = await newPage(browser);
  // The worker script is served from a same-origin route (CSP worker-src 'self' blocks blob: workers); no bypassCSP.
  const WORKER_PATH = '/__test/worker-03.js';
  await page.route(BASE_URL + WORKER_PATH, (route) => route.fulfill({ status: 200, contentType: 'text/javascript',
    body: WORKER_SRC.replaceAll('%BASE%', JSON.stringify(BASE_URL)) }));
  await page.goto(BASE_URL + '/js/line-art.js');            // same-origin blank document to host the worker
  const presets = ['pet', 'portrait', 'landscape'];
  const results = await page.evaluate(async ({ workerUrl, files, presets }) => {
    const w = new Worker(workerUrl);
    const res = {}; const sheetCells = [];
    const call = (m) => new Promise((ok, no) => { w.onmessage = (e) => (e.data.error ? no(new Error(e.data.error)) : ok(e.data)); w.onerror = (e) => no(new Error('worker error: ' + e.message)); w.postMessage(m); });
    const T = 360; const sheet = document.createElement('canvas'); sheet.width = T * 4; sheet.height = Math.round(T * 0.75) * files.length; const sx = sheet.getContext('2d');
    sx.fillStyle = '#888'; sx.fillRect(0, 0, sheet.width, sheet.height);
    let row = 0;
    for (const [name, b64] of files) {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const r = await call({ id: name, bytes, presets });
      const draw = (buf, wd, ht, col) => { const cv2 = document.createElement('canvas'); cv2.width = wd; cv2.height = ht; cv2.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf), wd, ht), 0, 0);
        const th = Math.round(T * 0.75); sx.drawImage(cv2, col * T + 2, row * th + 2, T - 4, th - 4); };
      draw(r.input, r.inW, r.inH, 0);
      r.out.forEach((o, i) => draw(o.data, o.w, o.h, i + 1));
      res[name] = { inW: r.inW, inH: r.inH, out: r.out.map(({ data, ...o }) => o) };
      row++;
    }
    w.terminate();
    return { res, sheet: sheet.toDataURL('image/png') };
  }, { workerUrl: BASE_URL + WORKER_PATH, files: Object.entries(FIXTURES).map(([n, f]) => [n, fs.readFileSync(f).toString('base64')]), presets });

  fs.mkdirSync(RESULTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(RESULTS_DIR, 'contact-sheet-03.png'), Buffer.from(results.sheet.split(',')[1], 'base64'));
  const table = [];
  for (const [name, r] of Object.entries(results.res)) for (const o of r.out) {
    const tag = `${name}/${o.preset}`;
    table.push({ sample: name, preset: o.preset, size: `${o.w}x${o.h}`, inkPct: +o.inkPct.toFixed(2), nonBinary: o.nonBinary, deterministic: o.deterministic });
    check(`binary output ${tag}`, o.nonBinary === 0, `non-binary px = ${o.nonBinary}`);
    check(`ink coverage 2-25 % ${tag}`, o.inkPct >= 2 && o.inkPct <= 25, `ink = ${o.inkPct.toFixed(2)} %`);
    check(`deterministic ${tag}`, o.deterministic, `hash ${o.hash.toString(16)}`);
    const longEdge = Math.max(o.w, o.h), inLong = Math.max(r.inW, r.inH);
    check(`size/aspect ${tag}`, longEdge <= 2000 && Math.abs(o.w / o.h - r.inW / r.inH) < 0.01 && (inLong > 2000 || (o.w === r.inW && o.h === r.inH)), `${r.inW}x${r.inH} -> ${o.w}x${o.h}`);
  }
  fs.writeFileSync(path.join(RESULTS_DIR, 'ink-03.json'), JSON.stringify(table, null, 1));
  console.log('contact sheet: tests/results/contact-sheet-03.png (human judgement, not a test)');
  console.log('ink table: ' + JSON.stringify(table.map((t) => `${t.sample}/${t.preset}=${t.inkPct}%`)));
  // ---------------- UI level (through the real app) ----------------
  if (!appHas('index.html', 'js/app.js')) return skip('UI sweeps', 'app files missing');
  const uiTable = [];
  // (a) the app's PRESETS equal LineArt.PRESETS (compared through the preset radios and the controls they set)
  {
    const { page } = await newPage(browser);
    await page.goto(BASE_URL + '/'); await ready(page);
    await loadPhoto(page, FIXTURES.pet);
    await page.addScriptTag({ url: '/js/line-art.js' });          // classic script, same origin: defines window.LineArt
    const want = await page.evaluate(() => JSON.parse(JSON.stringify(window.LineArt.PRESETS)));
    const got = {};
    await openMore(page);
    for (const name of Object.keys(want)) {
      await page.locator(TID('preset-' + name)).check({ force: true });
      await page.waitForTimeout(100);
      got[name] = await page.evaluate(() => ({ detail: Number(document.querySelector('#detail').value), thickness: Number(document.querySelector('#thickness').value), style: document.querySelector('input[name=style]:checked')?.value ?? null }));
      await settle(page);
    }
    check('app PRESETS (preset-* radios -> sliders + style) match LineArt.PRESETS for pet/portrait/landscape', JSON.stringify(got) === JSON.stringify(want), 'app=' + JSON.stringify(got) + ' lineart=' + JSON.stringify(want));
    check('preset-* radios exist for every LineArt preset', Object.keys(want).length === 3 && Object.keys(got).length === 3);
    await page.close();
  }
  // (b) generate each sample x each preset through the UI: strictly binary, ink band
  for (const [name, file] of Object.entries(FIXTURES)) {
    const { page } = await newPage(browser);
    await page.goto(BASE_URL + '/'); await ready(page);
    await loadPhoto(page, file);
    for (const preset of ['pet', 'portrait', 'landscape']) {
      await setRadio(page, 'preset-' + preset);
      const st = await previewStats(page);
      uiTable.push({ sample: name, preset, inkPct: +st.inkPct.toFixed(2), nonBinary: st.nonBinary });
      check(`UI ${name}/${preset}: binary output`, st.nonBinary === 0, 'non-binary px = ' + st.nonBinary);
      check(`UI ${name}/${preset}: ink 2-25 %`, st.inkPct >= 2 && st.inkPct <= 25, st.inkPct.toFixed(2) + ' %');
    }
    await page.close();
  }
  // (c) monotonic sweeps through the sliders: ink(d+1) >= ink(d), ink(t+1) >= ink(t). pet: 3 styles; landscape: outline. Parallel pages.
  const sweep = async (name, file, styles) => {
    const { page } = await newPage(browser);
    await page.goto(BASE_URL + '/'); await ready(page);
    await loadPhoto(page, file);
    const out = [];
    for (const style of styles) {
      await setRadio(page, 'style-' + style);
      await setSlider(page, 'thickness-slider', 3);
      const dInk = [], tInk = [];
      for (let d = 1; d <= 10; d++) { await setSlider(page, 'detail-slider', d); dInk.push((await previewStats(page)).inkPct); }
      await setSlider(page, 'detail-slider', 6);
      for (let t = 1; t <= 5; t++) { await setSlider(page, 'thickness-slider', t); tInk.push((await previewStats(page)).inkPct); }
      out.push({ name, style, dInk, tInk });
    }
    await page.close();
    return out;
  };
  const sweeps = (await Promise.all([sweep('pet', FIXTURES.pet, ['outline', 'sketch', 'both']), sweep('landscape', FIXTURES.landscape, ['outline'])])).flat();
  const mono = (a) => a.every((v, i) => i === 0 || v >= a[i - 1] - 1e-9);
  for (const r of sweeps) {
    check(`UI ${r.name}/${r.style}: ink non-decreasing with Detail 1..10`, mono(r.dInk), r.dInk.map((v) => v.toFixed(2)).join(' '));
    check(`UI ${r.name}/${r.style}: ink non-decreasing with Thickness 1..5 (detail 6)`, mono(r.tInk), r.tInk.map((v) => v.toFixed(2)).join(' '));
  }
  fs.writeFileSync(path.join(RESULTS_DIR, 'ink-03-ui.json'), JSON.stringify({ presets: uiTable, sweeps }, null, 1));
});
