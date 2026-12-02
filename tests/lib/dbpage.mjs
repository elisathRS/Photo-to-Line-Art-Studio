// Module-level IndexedDB test helpers: a blank same-origin page (no app UI needed) that imports public/js/db.js as `window.db`.
// The blank page is served by page.route, so these specs run before public/index.html exists.
import fs from 'node:fs';
import path from 'node:path';
import { BASE_URL, PUBLIC_DIR } from './harness.mjs';

export const BLANK = '/__blank.html';
export const DB_SRC = fs.readFileSync(path.join(PUBLIC_DIR, 'js/db.js'), 'utf8');

/** Tiny PNG Blob factory source, eval'd in the page. */
export const MK_PNG = `(async()=>{const c=document.createElement('canvas');c.width=c.height=64;c.getContext('2d').fillRect(0,0,32,32);return new Promise(r=>c.toBlob(r,'image/png'))})()`;

/**
 * Open a page on the blank route and import db.js into window.db.
 * opts.dbSource: serve this text instead of public/js/db.js (e.g. a copy with DB_VERSION = 2) for this page only.
 * opts.noImport: do not import the module (raw IndexedDB tests).
 */
export async function dbPage(context, opts = {}) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.route(BASE_URL + BLANK, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>t</title>' }));
  if (opts.dbSource) await page.route(BASE_URL + '/js/db.js', (r) => r.fulfill({ contentType: 'text/javascript', body: opts.dbSource }));
  await page.goto(BASE_URL + BLANK);
  if (!opts.noImport) await page.evaluate(async () => { window.db = await import('/js/db.js'); });
  return { page, errors };
}
export const reimport = (page) => page.evaluate(async () => { window.db = await import('/js/db.js'); });
