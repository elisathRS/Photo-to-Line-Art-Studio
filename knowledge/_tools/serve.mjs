// Tiny static server for the knowledge examples. No dependencies.
// Serves knowledge/ at /, and knowledge/.cache/vendor/ at /vendor/.
// /__wrong-mime/<path> serves the same file as application/octet-stream
// (used to show that WebAssembly.instantiateStreaming rejects a wrong MIME type).
// Usage: node knowledge/_tools/serve.mjs [port]
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript',
  '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.wasm': 'application/wasm', '.md': 'text/markdown; charset=utf-8', '.txt': 'text/plain',
};

export function startServer(port = 0, extraHeaders = () => ({})) {
  const server = http.createServer(async (req, res) => {
    let url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let wrongMime = false;
    if (url.startsWith('/__wrong-mime/')) { wrongMime = true; url = url.slice('/__wrong-mime'.length); }
    let file = url.startsWith('/vendor/') ? path.join(ROOT, '.cache', url) : path.join(ROOT, url);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
      const body = await readFile(file);
      const type = wrongMime ? 'application/octet-stream' : (MIME[path.extname(file)] || 'application/octet-stream');
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extraHeaders(url) });
      res.end(body);
    } catch { res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found'); }
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await startServer(Number(process.argv[2] || 8123));
  console.log(`serving ${ROOT} at http://127.0.0.1:${s.address().port}/`);
}
