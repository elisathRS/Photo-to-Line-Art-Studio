#!/usr/bin/env node
// Entry point: node tests/run-all.mjs [filter]   (e.g. `node tests/run-all.mjs 09`)
// Serves public/ (or uses APP_URL, e.g. Harbor's header server), runs every specs/*.test.mjs in its own process,
// prints a table (PASS / FAIL / SKIP = not run) and writes tests/results/report.json. Exit 1 on any FAIL.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './lib/server.mjs';
import net from 'node:net';

const here = path.dirname(fileURLToPath(import.meta.url));
const filter = process.argv[2] || '';
const specs = fs.readdirSync(path.join(here, 'specs')).filter((f) => f.endsWith('.test.mjs') && f.includes(filter)).sort();
const external = process.env.APP_URL;
// Default: start scripts/serve-local.py so the gate always sees the real netlify.toml headers (CSP).
// APP_URL=... uses an already running server; STATIC_NO_HEADERS=1 falls back to the header-less server (debug only).
async function startHeaderServer() {
  const port = await new Promise((r) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
  const py = spawn('python3', [path.join(here, '../scripts/serve-local.py'), '--port', String(port)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('serve-local.py did not start in 10 s')), 10000);
    py.stdout.on('data', (d) => { if (String(d).includes('serve-local:')) { clearTimeout(t); resolve(); } });
    py.on('exit', (c) => { clearTimeout(t); reject(new Error('serve-local.py exited ' + c)); });
  });
  return { url: `http://127.0.0.1:${port}`, close: async () => { py.removeAllListeners('exit'); py.kill(); } };
}
const srv = external ? { url: external.replace(/\/$/, ''), close: async () => {} }
  : process.env.STATIC_NO_HEADERS ? await startServer() : await startHeaderServer();
console.log(`Serving ${external ? 'APP_URL' : process.env.STATIC_NO_HEADERS ? 'public/ (NO headers)' : 'serve-local.py (netlify.toml headers)'} at ${srv.url}\n`);

const rows = [];
for (const spec of specs) {
  const out = await new Promise((resolve) => {
    let buf = ''; const p = spawn(process.execPath, [path.join(here, 'specs', spec)], { env: { ...process.env, BASE_URL: srv.url } });
    p.stdout.on('data', (d) => (buf += d)); p.stderr.on('data', (d) => (buf += d));
    const t = setTimeout(() => { p.kill('SIGKILL'); buf += '\nFAIL timeout — spec exceeded 180 s'; }, 180000);
    p.on('close', (code) => { clearTimeout(t); resolve({ buf, code }); });
  });
  const lines = out.buf.split('\n').filter((l) => /^(PASS|FAIL|SKIP) /.test(l));
  if (!lines.length || (out.code && !lines.some((l) => l.startsWith('FAIL')))) lines.push(`FAIL ${spec} — exit ${out.code}, no result lines: ${out.buf.trim().split('\n').slice(-2).join(' | ')}`);
  for (const l of lines) { const [status, ...rest] = l.split(' '); rows.push({ spec, status, check: rest.join(' ') }); }
}
await srv.close();

const count = (s) => rows.filter((r) => r.status === s).length;
console.log('status | spec | check');
for (const r of rows) console.log(`${r.status} | ${r.spec.replace('.test.mjs', '')} | ${r.check}`);
const summary = { pass: count('PASS'), fail: count('FAIL'), notRun: count('SKIP'), browsers: { chromium: 'run', firefox: 'not run', webkit: 'not run' } };
console.log(`\nPASS ${summary.pass}  FAIL ${summary.fail}  NOT RUN ${summary.notRun}  (firefox, webkit: not run, only Chromium is installed)`);
fs.mkdirSync(path.join(here, 'results'), { recursive: true });
fs.writeFileSync(path.join(here, 'results/report.json'), JSON.stringify({ at: new Date().toISOString(), summary, rows }, null, 2));
process.exit(summary.fail ? 1 : 0);
