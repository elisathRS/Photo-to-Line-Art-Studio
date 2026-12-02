# 3. IndexedDB: storing coloring pages, photos, settings and history

> Sources: MDN *IndexedDB API*, *Using IndexedDB*, *Basic Terminology*, `IDBOpenDBRequest: blocked event`, `IDBDatabase: versionchange event`, `IDBDatabase.transaction()`, `IDBTransaction`, *Storage quotas and eviction criteria*, `StorageManager.estimate()`, `StorageManager.persist()`.

## 3.1 Why IndexedDB

MDN storage page: "IndexedDB is a Web API for storing large data structures in the browser and indexing them for high-performance searching." Web Storage (`localStorage`) is string-only and "limited to 10 MiB of data maximum on all browsers… 5 MiB of local storage". That is far too small for images. IndexedDB stores **structured-clonable values, including `Blob` and `File`**, so PNGs and JPEGs are stored as binary rather than as ~33 % larger base64 data URLs. Data is per **origin** (scheme + host + port), so `https://<site>.netlify.app` and a custom domain have **separate** libraries.

## 3.2 Core concepts (MDN)

- **Basic pattern:** open a database, create an object store in an upgrade, "start a transaction and make a request to do some database operation", then listen for the DOM event that signals completion.
- **Versioned schema:** `indexedDB.open(name, version)`. "The version of the database determines the database schema… If the database doesn't already exist, it is created by the open operation, then an `onupgradeneeded` event is triggered and you create the database schema in the handler." "`onupgradeneeded` is the only place where you can alter the structure of the database." Version numbers are integers (2.1 and 2.4 both round to 2).
- Opening with a **lower** version than the one on disk fails with `VersionError` ("must always be handled by the error handler").
- **Object stores:** `db.createObjectStore(name, { keyPath, autoIncrement })`. Creating an existing store (or deleting a missing one) throws, so guard with `db.objectStoreNames.contains()`. To change a store's `keyPath` you must delete and recreate it.
- **Indexes:** `store.createIndex(name, keyPath, { unique, multiEntry })`. Compound indexes take an array key path. Objects missing the indexed property are stored but don't appear in that index.
- **Transactions:** `db.transaction(storeNames, mode, { durability })`. Modes are `readonly` (default), `readwrite`, and `versionchange` (only via `open()` with a higher version).
  - "You can concurrently run multiple `readonly` transactions with overlapping scopes, but you can have only one `readwrite` transaction for an object store." Scope transactions to just the stores you need.
  - **Auto-commit / lifetime:** "Transactions are tied very closely to the event loop. If you make a transaction and return to the event loop without using it then the transaction will become inactive. The only way to keep the transaction active is to make a request on it." Practical consequence: **never `await` a non-IndexedDB promise (fetch, `blob.arrayBuffer()`, the worker) in the middle of a transaction.** Prepare all data first, then open the transaction and issue all requests synchronously.
  - "The default behavior of an error is to abort the transaction in which it occurred." Error events bubble request → transaction → database, so one `db.onerror` can log everything.
  - `durability`: `"strict"` is "recommended where the risk of data loss outweighs the impact… on performance"; `"relaxed"` "offers better performance… recommended for ephemeral data". Use the default/`strict` for saved pages and `relaxed` for history and telemetry.
- **Reading many records:** `getAll()`, cursors (`openCursor()`, `openKeyCursor()`), and `IDBKeyRange.only/lowerBound/upperBound/bound`, with direction `'prev'` for newest-first. MDN notes cursor `value` objects are created lazily, so key cursors are cheaper when you only need keys. This matters a lot here: **don't load every full-size Blob just to render the library grid** (see the schema below).
- **Atomicity:** "always leave your database in a consistent state at the end of every transaction… combine the clear and the write into a single transaction." Saving a page (original + page + history entry) must be **one transaction across three stores**.
- **Shutdown:** on browser quit or storage loss, transactions abort with `AbortError` and the `IDBDatabase` receives a `close` event. "You should never tie database transactions to unload events."

## 3.3 Proposed schema: database `line-art-studio`, version 1

| Store | keyPath | Indexes | Value |
|---|---|---|---|
| `pages` | `id` (UUID string) | `createdAt`, `updatedAt`, `favorite`, `tags` (`multiEntry: true`) | `{ id, title, createdAt, updatedAt, originalId, settings, width, height, pageBlob /* PNG */, thumbBlob /* small WebP/PNG ~256 px */, favorite, tags[] }` |
| `originals` | `id` | `createdAt` | `{ id, createdAt, fileName, mimeType, width, height, blob /* the uploaded/captured photo, downscaled to ≤ 3000 px */ }` |
| `settings` | `key` | none | `{ key: 'defaults', detail, thickness, style, maxSide, … }`, `{ key: 'ui', theme, lastPreset }` |
| `history` | `id` (autoIncrement) | `pageId`, `at` | `{ id, at, action: 'create'|'regenerate'|'rename'|'delete'|'export'|'print', pageId, settings }` |

Design notes:
- **Blobs, not data URLs.** Display with `URL.createObjectURL(blob)` and `revokeObjectURL` when the thumbnail leaves the DOM.
- **Thumbnails** keep the library fast. The grid reads only `thumbBlob` plus metadata. An optional split into a separate `thumbs` store means the grid never deserializes the full page. At small scale, `getAll()` on `pages` is acceptable, but a split store or a cursor is better past ~100 pages.
- Keeping the **original** lets the user re-generate a page with new detail or thickness later. Make it optional ("Keep original photo"), since originals dominate storage use.
- Settings save the per-page `settings` object so "regenerate" and "duplicate with thicker lines" are deterministic.
- Generate `id`s with `crypto.randomUUID()`.

### Open and upgrade code

```js
const DB_NAME = 'line-art-studio';
const DB_VERSION = 1;          // bump ONLY with a new `if (oldVersion < N)` block below

export function openDb({ onBlocked, onVersionChange } = {}) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (event) => {
      const db = req.result;
      const tx = req.transaction;              // the versionchange transaction
      const old = event.oldVersion;            // 0 when the DB is brand new
      if (old < 1) {
        const pages = db.createObjectStore('pages', { keyPath: 'id' });
        pages.createIndex('createdAt', 'createdAt');
        pages.createIndex('updatedAt', 'updatedAt');
        pages.createIndex('favorite', 'favorite');
        pages.createIndex('tags', 'tags', { multiEntry: true });
        db.createObjectStore('originals', { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
        db.createObjectStore('settings', { keyPath: 'key' });
        const h = db.createObjectStore('history', { keyPath: 'id', autoIncrement: true });
        h.createIndex('pageId', 'pageId');
        h.createIndex('at', 'at');
      }
      // if (old < 2) { tx.objectStore('pages').createIndex('title', 'title'); }   // future migration
    };

    req.onblocked = () => onBlocked?.();       // another tab holds an older version open
    req.onerror = () => reject(req.error);     // includes VersionError (on-disk version is newer)
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {             // a newer tab wants to upgrade: get out of its way
        db.close();
        onVersionChange?.();                   // e.g. show "App updated. Reload this tab."
      };
      db.onclose = () => console.warn('IndexedDB closed unexpectedly');
      resolve(db);
    };
  });
}
```

MDN on multi-tab upgrades: "When you call `open()` with a greater version than the actual version of the database, all other open databases must explicitly acknowledge the request before you can start making changes… (an `onblocked` event is fired until they are closed or reloaded)." "If you don't do this [close on `onversionchange`] then the upgrade won't happen until the user closes the tab." See [topic 5](05-troubleshooting-hangs-devtools.md) for what this looks like when it goes wrong.

### Promise helper and an atomic save

```js
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const txDone = (tx) => new Promise((res, rej) => {
  tx.oncomplete = res;
  tx.onerror = () => rej(tx.error);
  tx.onabort = () => rej(tx.error || new DOMException('Aborted', 'AbortError'));
});

export async function savePage(db, { original, page }) {
  // Everything async (encoding blobs, thumbnails) happens BEFORE the transaction opens.
  const tx = db.transaction(['pages', 'originals', 'history'], 'readwrite');
  if (original) tx.objectStore('originals').put(original);
  tx.objectStore('pages').put(page);
  tx.objectStore('history').add({ at: Date.now(), action: 'create', pageId: page.id, settings: page.settings });
  await txDone(tx);                                   // resolves only after commit
}

export async function listPagesNewestFirst(db, limit = 50) {
  const idx = db.transaction('pages').objectStore('pages').index('createdAt');
  const out = [];
  return new Promise((res, rej) => {
    const r = idx.openCursor(null, 'prev');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const c = r.result;
      if (!c || out.length >= limit) return res(out);
      const { pageBlob, ...meta } = c.value;          // the full page is not needed for the grid
      out.push(meta);
      c.continue();
    };
  });
}

export async function deletePage(db, id) {
  const tx = db.transaction(['pages', 'originals', 'history'], 'readwrite');
  const pages = tx.objectStore('pages');
  const page = await reqP(pages.get(id));             // an IDB request keeps tx alive
  if (page) {
    pages.delete(id);
    if (page.originalId) tx.objectStore('originals').delete(page.originalId);
    tx.objectStore('history').add({ at: Date.now(), action: 'delete', pageId: id });
  }
  await txDone(tx);
}
```

Awaiting `reqP(store.get())` inside a transaction is fine because the continuation runs in the same microtask checkpoint as the request's success event. Awaiting anything **non-IDB** there is not. A small wrapper such as `idb` (Jake Archibald) encodes these rules if the team prefers a library.

## 3.4 Storage limits, persistence and eviction

From MDN *Storage quotas and eviction criteria*:

| Browser | Per-origin limit |
|---|---|
| Chrome / Edge (Chromium) | "up to **60% of the total disk size** in both persistent and best-effort modes." Chrome uses "at most 80% of the total disk size" overall. |
| Firefox | Best-effort: the smaller of 10% of disk or 10 GiB (group limit). Persistent: up to 50% of disk, capped at 8 TiB. |
| Safari (macOS 14 / iOS 17+) | Browser apps: ~60% of disk per origin. Embedded WebViews: ~15%. Earlier versions start at 1 GiB and prompt. |
| Private / Incognito | "may apply different quotas, and stored data is usually deleted when the private browsing mode ends." |

- **Best-effort vs persistent:** data is best-effort by default and "persists as long as the origin is below its quota, the device has enough storage space, and the user doesn't choose to delete the data." Persistent data "is only evicted… if the user chooses to." Request it with `navigator.storage.persist()`. Firefox shows a prompt. Chrome and Safari "automatically approve or deny the request based on the user's history of interaction with the site."
- **Eviction:** under storage pressure browsers evict best-effort origins in LRU order. Persistent origins are skipped. **Safari** proactively deletes script-written data if the origin had no user interaction in the last 7 days of browser use (with tracking prevention on). Tell Safari users to export favorites.
- **Quota exceeded:** "Attempting to store more than an origin's quota using IndexedDB… fails with a `QuotaExceededError` exception… wrap… within try...catch… Freeing up space by deleting data before storing new data is also recommended." In IndexedDB this surfaces as the transaction aborting with `tx.error.name === 'QuotaExceededError'`.
- **Monitoring:** `navigator.storage.estimate()` → `{ usage, quota }` is an estimate, padded for cross-origin data.

```js
async function storageStatus() {
  const { usage, quota } = await navigator.storage.estimate();
  const persisted = await navigator.storage.persisted?.();
  return { usageMB: usage / 1e6, quotaMB: quota / 1e6, pct: usage / quota, persisted };
}
// After the user saves their first page:
if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
```

Sizing: a 2000×1500 black-and-white PNG is typically a few hundred KB (line art compresses well). A downscaled JPEG original is about 0.5–2 MB, and a thumbnail about 10–30 KB. Hundreds of pages fit comfortably. Show usage in a "Library → Storage" panel, warn at about 80% of quota, and offer "delete originals only" as a space saver.

## 3.5 Checklist for the storage agent

- [ ] One `db.js` module owns the connection (a singleton promise). The worker does not open the DB unless there is a reason.
- [ ] `onupgradeneeded` uses `if (oldVersion < N)` migration blocks. Never edit an old block.
- [ ] `onblocked` shows "Close other tabs of this app". `onversionchange` calls `db.close()` and prompts a reload. `VersionError` prompts a reload (an old cached app against a newer DB).
- [ ] All multi-store writes happen in one transaction. No non-IDB `await` inside transactions.
- [ ] `QuotaExceededError` gets a friendly message plus a clean-up suggestion.
- [ ] Call `persist()` after the first save. Show `estimate()` in the UI.
- [ ] Revoke object URLs. The grid never loads full-size Blobs.
- [ ] Export/import (zip of PNGs + JSON) as a backup path, because users can and will "Clear site data".
