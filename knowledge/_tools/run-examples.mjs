// Runs every runnable example in knowledge/ and writes knowledge/_tools/report.json.
// Browser examples run in the pre-installed Playwright Chromium; node/python examples run as processes.
// Usage:  bash knowledge/_tools/fetch-deps.sh && node knowledge/_tools/run-examples.mjs [filter]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

// require() honours NODE_PATH, where the pre-installed Playwright lives; ESM import does not.
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const filter = process.argv[2] || '';

// Discover examples: *.html → browser; *.test.mjs → node; *.test.py → python; *.pw.mjs → node with BASE_URL.
const examples = [];
for (const agent of readdirSync(ROOT).filter(d => !d.startsWith('_') && !d.startsWith('.') && existsSync(path.join(ROOT, d, 'examples')))) {
  for (const f of readdirSync(path.join(ROOT, agent, 'examples')).sort()) {
    const rel = `${agent}/examples/${f}`;
    if (!rel.includes(filter)) continue;
    if (f.endsWith('.html') && !f.includes('.fixture.')) examples.push({ rel, kind: 'browser' });
    else if (f.endsWith('.test.mjs') || f.endsWith('.pw.mjs')) examples.push({ rel, kind: 'node' });
    else if (f.endsWith('.test.py')) examples.push({ rel, kind: 'python' });
  }
}

const server = await startServer(0);
const BASE = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const results = [];

for (const ex of examples) {
  const t0 = Date.now();
  let r;
  if (ex.kind === 'browser') {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    try {
      await page.goto(`${BASE}/${ex.rel}`);
      await page.waitForFunction(() => window.EXAMPLE_RESULT, null, { timeout: 60000 });
      r = await page.evaluate(() => window.EXAMPLE_RESULT);
      if (errors.length) { r.pass = false; r.checks.push({ name: 'no page errors', pass: false, detail: errors.join(' | ') }); }
    } catch (e) { r = { pass: false, checks: [{ name: 'page finished', pass: false, detail: String(e) + ' ' + errors.join(' | ') }] }; }
    await context.close();
  } else {
    const cmd = ex.kind === 'python' ? ['python3', ['-I', path.join(ROOT, ex.rel)]] : ['node', [path.join(ROOT, ex.rel)]];
    // Async spawn (not spawnSync): the example may call back into this process's HTTP server.
    const p = await new Promise((resolve) => {
      const child = spawn(cmd[0], cmd[1], { cwd: path.join(ROOT, '..'), env: { ...process.env, BASE_URL: BASE } });
      let out = ''; child.stdout.on('data', d => out += d); child.stderr.on('data', d => out += d);
      const timer = setTimeout(() => child.kill('SIGKILL'), 120000);
      child.on('close', (status) => { clearTimeout(timer); resolve({ status, out }); });
    });
    const out = p.out;
    const checks = out.split('\n').filter(l => /^(PASS|FAIL) /.test(l)).map(l => ({ name: l.slice(5), pass: l.startsWith('PASS') }));
    r = { pass: p.status === 0 && checks.length > 0 && checks.every(c => c.pass), checks, exitCode: p.status };
    if (p.status !== 0) checks.push({ name: `exit code ${p.status}`, pass: false, detail: out.slice(-800) });
  }
  results.push({ example: ex.rel, kind: ex.kind, ms: Date.now() - t0, ...r });
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${ex.rel}  (${r.checks.filter(c => c.pass).length}/${r.checks.length} checks)`);
  for (const c of r.checks.filter(c => !c.pass)) console.log(`      ✗ ${c.name} ${c.detail || ''}`);
}

await browser.close(); server.close();
const report = { ranAt: new Date().toISOString(), chromium: browser.version?.() ?? 'see playwright', node: process.version,
  total: results.length, passed: results.filter(r => r.pass).length, results };
if (!filter) writeFileSync(path.join(ROOT, '_tools', 'report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${report.passed}/${report.total} examples passed`);
process.exit(report.passed === report.total ? 0 : 1);
