#!/usr/bin/env node
// Human-judgement artifact (NOT a test): contact sheet of Detail 1,3,5,7,10 (outline, thickness 2) on 3 photos.
// Usage: node tests/tools/contact-sheet-detail.mjs   -> tests/results/contact-sheet-detail.png (+ copy in docs/validation/results/)
import fs from 'node:fs'; import path from 'node:path';
import { chromium, FIXTURES, RESULTS_DIR, PUBLIC_DIR, TESTS_DIR } from '../lib/harness.mjs';
import { startServer } from '../lib/server.mjs';
const BARBOON = path.resolve(TESTS_DIR, '../docs/validation/harness/site/images/baboon.jpg');
const files = [['sample-pet', FIXTURES.pet], ['sample-landscape', FIXTURES.landscape], ['baboon', BARBOON]];
const DETAILS = [1, 3, 5, 7, 10];
const srv = await startServer(); const browser = await chromium.launch(); const page = await (await browser.newContext()).newPage();
const WORKER = `importScripts(${JSON.stringify(srv.url)}+'/vendor/opencv-4.13.0/opencv.js', ${JSON.stringify(srv.url)}+'/js/line-art.js');
const ready = new Promise((res) => { if (self.cv && self.cv.Mat) res(); else if (self.cv instanceof Promise) self.cv.then((c) => { self.cv = c; res(); }); else self.cv.onRuntimeInitialized = () => res(); });
self.onmessage = async (e) => { try { await ready; const { bytes, details } = e.data; const bmp = await createImageBitmap(new Blob([bytes]));
  const c = new OffscreenCanvas(bmp.width, bmp.height); const x = c.getContext('2d'); x.drawImage(bmp, 0, 0); const input = x.getImageData(0, 0, bmp.width, bmp.height);
  const out = details.map((d) => { const r = LineArt.process(cv, input, { detail: d, thickness: 2, style: 'outline' }); let k = 0; for (let i = 0; i < r.data.length; i += 4) if (r.data[i] === 0) k++; return { d, w: r.width, h: r.height, ink: 100 * k / (r.width * r.height), data: r.data.buffer }; });
  postMessage({ inW: bmp.width, inH: bmp.height, input: input.data.buffer, out }, [input.data.buffer, ...out.map((o) => o.data)]); } catch (err) { postMessage({ error: String(err && err.message || err) }); } };`;
await page.route(srv.url + '/__w.js', (r) => r.fulfill({ contentType: 'text/javascript', body: WORKER }));
await page.goto(srv.url + '/js/line-art.js');
const res = await page.evaluate(async ({ url, files, details }) => {
  const w = new Worker(url); const T = 320, H = 240, L = 22;
  const sheet = document.createElement('canvas'); sheet.width = T * (details.length + 1); sheet.height = (H + L) * files.length; const sx = sheet.getContext('2d');
  sx.fillStyle = '#777'; sx.fillRect(0, 0, sheet.width, sheet.height); sx.font = '14px sans-serif'; const ink = {};
  let row = 0;
  for (const [name, b64] of files) {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const r = await new Promise((ok, no) => { w.onmessage = (e) => (e.data.error ? no(new Error(e.data.error)) : ok(e.data)); w.onerror = (e) => no(new Error(e.message)); w.postMessage({ bytes, details }); });
    const draw = (buf, wd, ht, col, label) => { const c = document.createElement('canvas'); c.width = wd; c.height = ht; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf), wd, ht), 0, 0);
      const sc = Math.min((T - 4) / wd, (H - 4) / ht); sx.drawImage(c, col * T + 2, row * (H + L) + L, wd * sc, ht * sc); sx.fillStyle = '#fff'; sx.fillText(label, col * T + 4, row * (H + L) + 15); };
    draw(r.input, r.inW, r.inH, 0, name + ' (input)');
    r.out.forEach((o, i) => draw(o.data, o.w, o.h, i + 1, `Detail ${o.d}  ink ${o.ink.toFixed(1)}%`));
    ink[name] = r.out.map((o) => +o.ink.toFixed(2)); row++;
  }
  w.terminate(); return { ink, png: sheet.toDataURL('image/png') };
}, { url: srv.url + '/__w.js', files: files.map(([n, f]) => [n, fs.readFileSync(f).toString('base64')]), details: DETAILS });
fs.mkdirSync(RESULTS_DIR, { recursive: true });
const out = path.join(RESULTS_DIR, 'contact-sheet-detail.png'); fs.writeFileSync(out, Buffer.from(res.png.split(',')[1], 'base64'));
fs.copyFileSync(out, path.resolve(TESTS_DIR, '../docs/validation/results/contact-sheet-detail.png'));
console.log('ink % at Detail', DETAILS.join(','), JSON.stringify(res.ink)); console.log('wrote', out);
await browser.close(); await srv.close();
