// Runs 02-verify-deploy.sh against a LOCAL stand-in for Netlify that applies the [[headers]] from
// 01-netlify.toml, then proves in Chromium that opencv.js actually loads under that CSP.
// Also runs the script against a server WITHOUT the headers, to show the checks catch a bad deploy.
// Limits: this emulates Netlify's header rules (all matching rules applied in file order); it is not Netlify.
// Real deploy behaviour (compression, ETags, rule precedence) stays ❓ until checked on a Deploy Preview.
import { createRequire } from 'node:module';
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(HERE, '02-site'), VENDOR = path.join(HERE, '../../.cache');
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };

// Minimal [[headers]] reader for this file's simple shape (for = "..." then key = "value" lines).
function readHeaderRules(toml) {
  const rules = []; let cur = null;
  for (const line of toml.split('\n')) {
    const t = line.trim(); let m;
    if (t === '[[headers]]') { cur = { for: null, values: {} }; rules.push(cur); }
    else if (cur && (m = t.match(/^for\s*=\s*"(.+)"$/))) cur.for = m[1];
    else if (cur && (m = t.match(/^([A-Za-z-]+)\s*=\s*"(.*)"$/))) cur.values[m[1]] = m[2];
    else if (t.startsWith('[') && t !== '[headers.values]') cur = null;
  }
  return rules;
}
const rules = readHeaderRules(readFileSync(path.join(HERE, '01-netlify.toml'), 'utf8'));
const matches = (pattern, url) => new RegExp('^' + pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$').test(url);

function serve(withHeaders) {
  return new Promise(resolve => {
    const s = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://x').pathname;
      const file = url.startsWith('/vendor/') ? path.join(VENDOR, url) : path.join(SITE, url === '/' ? 'index.html' : url);
      if (!existsSync(file)) { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found'); return; }
      const type = file.endsWith('.html') ? 'text/html; charset=UTF-8' : 'application/javascript';
      const headers = { 'Content-Type': type, 'Cache-Control': 'public, max-age=0, must-revalidate' }; // Netlify's documented default
      if (withHeaders) for (const r of rules) if (matches(r.for, url)) Object.assign(headers, r.values);
      res.writeHead(200, headers).end(readFileSync(file));
    });
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
}
// Async on purpose: execFileSync would block this process's event loop, so the server below could never answer curl.
const run = (base) => new Promise(res => execFile('bash', [path.join(HERE, '02-verify-deploy.sh'), base], { encoding: 'utf8' }, (err, out) => res({ code: err ? err.code : 0, out })));

check('read 2 [[headers]] rules from 01-netlify.toml', rules.length === 2, rules.map(r => r.for).join(', '));
const good = await serve(true), bad = await serve(false);
const goodBase = `http://127.0.0.1:${good.address().port}`, badBase = `http://127.0.0.1:${bad.address().port}`;

const r1 = await run(goodBase);
check('verify-deploy.sh passes against the configured server', r1.code === 0, r1.out.split('\n').filter(l => l.startsWith('FAIL')).join(' | ') || `${r1.out.split('\n').filter(l => l.startsWith('PASS')).length} checks passed`);
const r2 = await run(badBase);
check('verify-deploy.sh FAILS against a server missing the headers', r2.code !== 0, `${r2.code} failing checks`);

const browser = await chromium.launch();
const page = await browser.newPage();
const cspErrors = []; page.on('console', m => { if (/Content Security Policy|EvalError/i.test(m.text())) cspErrors.push(m.text()); });
page.on('pageerror', e => cspErrors.push(String(e)));
await page.goto(goodBase + '/');
const ready = await page.waitForFunction(() => window.engineReady === true, null, { timeout: 60000 }).then(() => true, () => false);
check('opencv.js 4.13.0 initialises under the deployed CSP', ready && cspErrors.length === 0, cspErrors.join(' | ') || 'cv.Mat available, no CSP errors');
await browser.close(); good.close(); bad.close();
process.exit(failed ? 1 : 0);
