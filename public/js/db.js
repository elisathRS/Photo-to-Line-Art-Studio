// db.js (Ledger) - the library database for Photo-to-Line-Art Studio.
// Spec: docs/03-indexeddb-storage.md. DB 'line-art-studio', version 1.
// Rules: one logical action = one transaction; no non-IDB await inside a transaction;
// Blobs (never data URLs); the grid reads metadata + thumbnail only.

export const DB_NAME = 'line-art-studio';
export const DB_VERSION = 1; // bump ONLY together with a new migration block in MIGRATIONS

// ---------------------------------------------------------------- errors

/** Base class. `code` is one of: 'unavailable' | 'blocked' | 'version' | 'quota' | 'closed' | 'not-found' | 'invalid' | 'unknown'. */
export class DbError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'DbError';
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}
/** IndexedDB is missing or refused to open (private mode in old browsers, blocked storage). code 'unavailable'. */
export class DbUnavailableError extends DbError {
  constructor(message, cause) { super('unavailable', message || 'IndexedDB is not available', cause); this.name = 'DbUnavailableError'; }
}
/** Another tab still holds an older connection and did not close in time. code 'blocked'. */
export class DbBlockedError extends DbError {
  constructor(message, cause) { super('blocked', message || 'Another tab is blocking the library', cause); this.name = 'DbBlockedError'; }
}
/** The database on disk is newer than this code (VersionError). Reload to get the new app. code 'version'. */
export class DbVersionError extends DbError {
  constructor(message, cause) { super('version', message || 'The library was created by a newer version of the app', cause); this.name = 'DbVersionError'; }
}
/** QuotaExceededError: the write was rolled back. Offer to delete originals or old pages. code 'quota'. */
export class StorageFullError extends DbError {
  constructor(message, cause) { super('quota', message || 'Not enough storage space', cause); this.name = 'StorageFullError'; }
}

/** The connection was closed under us (another tab upgraded/deleted, storage cleared, tx aborted by the browser). Offer "Reload". code 'closed'. */
export class DbClosedError extends DbError {
  constructor(message, cause) { super('closed', message || 'The library connection was closed', cause); this.name = 'DbClosedError'; }
}

function wrap(err) {
  if (err instanceof DbError) return err;
  const name = err && err.name;
  if (name === 'QuotaExceededError' || (err && err.code === 22 && name !== 'DataError')) return new StorageFullError(undefined, err);
  if (name === 'VersionError') return new DbVersionError(undefined, err);
  if (name === 'AbortError' || name === 'InvalidStateError') return new DbClosedError(err.message, err);
  if (name === 'SecurityError' || name === 'UnknownError') return new DbUnavailableError(err.message, err);
  return new DbError('unknown', (err && err.message) || String(err), err);
}

// ---------------------------------------------------------------- events

const listeners = new Set();
/**
 * Subscribe to connection events. Handler gets `{ type, ... }`:
 *   'blocked'       an open/upgrade/delete is waiting for another tab (show "Close other tabs ...")
 *   'unblocked'     the waiting open/delete went through (hide that message)
 *   'versionchange' another tab upgraded or deleted the DB; our connection was closed (show "Reload")
 *   'close'         the browser closed the connection unexpectedly (storage cleared?)
 * Returns an unsubscribe function.
 */
export function onDbEvent(handler) {
  listeners.add(handler);
  return () => listeners.delete(handler);
}
function emit(event) {
  for (const h of [...listeners]) {
    try { h(event); } catch (e) { console.error('db event handler failed', e); }
  }
}

// ---------------------------------------------------------------- open / upgrade

// One block per version, applied for v in (oldVersion, newVersion]. NEVER edit a released block.
const MIGRATIONS = {
  1(db /*, tx */) {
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
  },
};

let dbPromise = null;

/**
 * Open (or return the already open) connection. Singleton.
 * A blocked upgrade emits 'blocked' and keeps waiting; after `blockedTimeoutMs` it rejects with DbBlockedError
 * so the UI never spins forever. Rejects with DbVersionError if the disk version is newer.
 */
export function openDB({ blockedTimeoutMs = 15000 } = {}) {
  if (dbPromise) return dbPromise;
  const p = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new DbUnavailableError());
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { return reject(wrap(e)); }
    let settled = false;
    let blockedTimer = null;
    let wasBlocked = false;

    req.onupgradeneeded = (event) => {
      const db = req.result;
      const tx = req.transaction; // the versionchange transaction
      for (let v = event.oldVersion + 1; v <= (event.newVersion || DB_VERSION); v++) {
        if (MIGRATIONS[v]) MIGRATIONS[v](db, tx);
      }
    };
    req.onblocked = () => {
      wasBlocked = true;
      emit({ type: 'blocked', operation: 'open' });
      if (!blockedTimer && blockedTimeoutMs > 0) {
        blockedTimer = setTimeout(() => {
          if (settled) return;
          settled = true;
          reject(new DbBlockedError());
        }, blockedTimeoutMs);
      }
    };
    req.onerror = (e) => {
      e.preventDefault?.();
      clearTimeout(blockedTimer);
      if (settled) return;
      settled = true;
      reject(wrap(req.error));
    };
    req.onsuccess = () => {
      clearTimeout(blockedTimer);
      const db = req.result;
      if (settled) { // we already gave up (timeout): tell the UI the block is over, don't leak the connection
        emit({ type: 'unblocked', operation: 'open' });
        db.close();
        return;
      }
      settled = true;
      db.onversionchange = (e) => { // another tab wants to upgrade/delete: get out of its way
        db.close();
        if (dbPromise === p) dbPromise = null;
        emit({ type: 'versionchange', oldVersion: e.oldVersion, newVersion: e.newVersion });
      };
      db.onclose = () => { // unexpected closure (e.g. user cleared site data)
        if (dbPromise === p) dbPromise = null;
        emit({ type: 'close' });
      };
      db.onerror = (e) => console.warn('IndexedDB request failed:', e.target && e.target.error);
      if (wasBlocked) emit({ type: 'unblocked', operation: 'open' });
      resolve(db);
    };
  });
  dbPromise = p;
  p.catch(() => { if (dbPromise === p) dbPromise = null; });
  return p;
}

// ---------------------------------------------------------------- transaction helper

function txDone(tx) {
  return new Promise((resolve, reject) => {
    let last = null;
    tx.oncomplete = () => resolve();
    tx.onerror = (e) => { last = e.target && e.target.error; }; // tx.error is still null here
    tx.onabort = () => reject(tx.error || last || new DOMException('Transaction aborted', 'AbortError'));
  });
}

/**
 * Run ONE transaction. `work(tx)` must issue its requests synchronously (or from request callbacks)
 * and may return a thunk `() => value`, evaluated after the transaction has committed.
 * No non-IDB await may happen inside `work`.
 */
async function withTx(stores, mode, work, options) {
  for (let attempt = 0; ; attempt++) {
    const db = await openDB();
    let tx;
    try {
      tx = db.transaction(stores, mode, options);
    } catch (e) {
      if (e.name === 'InvalidStateError' && attempt === 0) { dbPromise = null; continue; } // connection was closing: reopen once
      throw wrap(e);
    }
    const done = txDone(tx);
    let thunk;
    try {
      thunk = work(tx);
    } catch (e) {
      try { tx.abort(); } catch { /* already finished */ }
      done.catch(() => {});
      throw wrap(e);
    }
    try { await done; } catch (e) { throw wrap(e); }
    return typeof thunk === 'function' ? thunk() : undefined;
  }
}

let lastCreatedAt = 0;
/** Strictly increasing per tab, so two saves in the same millisecond still sort newest-first. */
const nextCreatedAt = () => (lastCreatedAt = Math.max(Date.now(), lastCreatedAt + 1));
const newId = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID()
  : 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10));
const isBlob = (b) => typeof Blob !== 'undefined' && b instanceof Blob;

// ---------------------------------------------------------------- pages

/**
 * Save a page atomically: `originals` (optional) + `pages` + `history` in ONE transaction.
 * Everything async (encoding, thumbnails) must be done by the caller before this call.
 * @param {{name?:string, original?:Blob|null, page:Blob, thumbnail:Blob, settings?:object, width?:number, height?:number}} input
 * @returns {Promise<{id:string, originalId:string|null, createdAt:number}>}
 * @throws {StorageFullError} on QuotaExceededError (nothing was written)
 */
export async function savePage({ name, original = null, page, thumbnail, settings = {}, width, height } = {}) {
  if (!isBlob(page)) throw new DbError('invalid', 'savePage: `page` must be a Blob');
  if (!isBlob(thumbnail)) throw new DbError('invalid', 'savePage: `thumbnail` must be a Blob');
  if (original != null && !isBlob(original)) throw new DbError('invalid', 'savePage: `original` must be a Blob');
  const now = nextCreatedAt();
  const id = newId();
  const originalId = original ? newId() : null;
  const record = {
    id, name: name || 'Untitled page', createdAt: now, updatedAt: now, originalId,
    settings: settings || {}, width, height,
    pageBlob: page, thumbBlob: thumbnail,
    favorite: 0, // 0/1: booleans are not valid IndexedDB keys, so they would never appear in the `favorite` index
    tags: [],
  };
  await withTx(['pages', 'originals', 'history'], 'readwrite', (tx) => {
    if (original) {
      tx.objectStore('originals').add({
        id: originalId, createdAt: now, fileName: original.name || '', mimeType: original.type || '', blob: original,
      });
    }
    tx.objectStore('pages').add(record);
    tx.objectStore('history').add({ at: now, action: 'create', pageId: id, settings: record.settings });
  });
  return { id, originalId, createdAt: now };
}

/**
 * Library grid data, newest first. Returns metadata + `thumbBlob` and NOT `pageBlob`.
 * @param {{limit?:number}} [opts]
 * @returns {Promise<Array<{id,name,createdAt,updatedAt,originalId,settings,width,height,thumbBlob,favorite,tags}>>}
 */
export async function listPages({ limit = Infinity } = {}) {
  const out = [];
  return withTx('pages', 'readonly', (tx) => {
    const req = tx.objectStore('pages').index('createdAt').openCursor(null, 'prev');
    req.onsuccess = () => {
      const c = req.result;
      if (!c || out.length >= limit) return;
      const { pageBlob, ...meta } = c.value; // eslint-disable-line no-unused-vars
      out.push(meta);
      c.continue();
    };
    return () => out;
  });
}

/** The full page record including `pageBlob`, or `undefined`. */
export function getPage(id) {
  return withTx('pages', 'readonly', (tx) => {
    const r = tx.objectStore('pages').get(id);
    return () => r.result;
  });
}

/** The original photo record `{id, createdAt, fileName, mimeType, blob}` or `undefined`. */
export function getOriginal(id) {
  if (!id) return Promise.resolve(undefined);
  return withTx('originals', 'readonly', (tx) => {
    const r = tx.objectStore('originals').get(id);
    return () => r.result;
  });
}

/** Rename a page (one transaction: pages + history). Throws DbError code 'not-found' if the id is unknown. */
export async function renamePage(id, name) {
  const clean = String(name ?? '').trim();
  if (!clean) throw new DbError('invalid', 'renamePage: name is empty');
  let found = false;
  await withTx(['pages', 'history'], 'readwrite', (tx) => {
    const pages = tx.objectStore('pages');
    pages.get(id).onsuccess = (e) => {
      const rec = e.target.result;
      if (!rec) return;
      found = true;
      rec.name = clean;
      rec.updatedAt = Date.now();
      pages.put(rec);
      tx.objectStore('history').add({ at: rec.updatedAt, action: 'rename', pageId: id });
    };
  });
  if (!found) throw new DbError('not-found', 'No page with id ' + id);
}

/** Delete a page and its original (one transaction over pages + originals + history). Resolves true if it existed. */
export async function deletePage(id) {
  let found = false;
  await withTx(['pages', 'originals', 'history'], 'readwrite', (tx) => {
    const pages = tx.objectStore('pages');
    pages.get(id).onsuccess = (e) => {
      const rec = e.target.result;
      if (!rec) return;
      found = true;
      pages.delete(id);
      if (rec.originalId) tx.objectStore('originals').delete(rec.originalId);
      tx.objectStore('history').add({ at: Date.now(), action: 'delete', pageId: id });
    };
  });
  return found;
}

/**
 * Free space: delete EVERY original photo and set `originalId = null` on every page that pointed to one.
 * One transaction over originals + pages + history, so a failure leaves both stores untouched.
 * Pages keep `updatedAt` (their content did not change). Resolves the number of originals removed.
 * @returns {Promise<number>}
 */
export async function deleteOriginals() {
  let removed = 0;
  await withTx(['pages', 'originals', 'history'], 'readwrite', (tx) => {
    const originals = tx.objectStore('originals');
    originals.count().onsuccess = (e) => { removed = e.target.result; originals.clear(); };
    const req = tx.objectStore('pages').openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) {
        tx.objectStore('history').add({ at: Date.now(), action: 'delete-originals', pageId: null });
        return;
      }
      if (c.value.originalId != null) c.update({ ...c.value, originalId: null });
      c.continue();
    };
  });
  return removed;
}

// ---------------------------------------------------------------- settings

/** Read a setting value (stored as `{key, value}`), or `fallback` when missing. */
export function getSetting(key, fallback = undefined) {
  return withTx('settings', 'readonly', (tx) => {
    const r = tx.objectStore('settings').get(key);
    return () => (r.result === undefined ? fallback : r.result.value);
  });
}

/** Write a setting value (structured-clonable). */
export async function setSetting(key, value) {
  await withTx('settings', 'readwrite', (tx) => { tx.objectStore('settings').put({ key, value }); });
}

// ---------------------------------------------------------------- storage

/**
 * `{ supported, usage, quota, percent, persisted }` (bytes; percent 0..1). Show a warning at percent >= 0.8.
 * Fields are null when the browser has no StorageManager (or an insecure context).
 */
export async function storageEstimate() {
  const s = globalThis.navigator && navigator.storage;
  if (!s || !s.estimate) return { supported: false, usage: null, quota: null, percent: null, persisted: null };
  const { usage = 0, quota = 0 } = await s.estimate();
  const persisted = s.persisted ? await s.persisted() : null;
  return { supported: true, usage, quota, percent: quota ? usage / quota : null, persisted };
}

/** Ask the browser to keep our data (call after the first saved page, from the main thread). Resolves true/false, or null if unsupported. */
export async function requestPersist() {
  const s = globalThis.navigator && navigator.storage;
  if (!s || !s.persist) return null;
  try {
    if (s.persisted && await s.persisted()) return true;
    return await s.persist();
  } catch { return false; }
}

// ---------------------------------------------------------------- reset

/**
 * "Delete all data": close our connection, then deleteDatabase.
 * Other tabs get `versionchange` and (via openDB's handler) close themselves, so this normally finishes at once.
 * A connection that does not close makes the delete wait: we emit 'blocked' and, after `timeoutMs`,
 * resolve `{ status: 'blocked' }`. The delete stays queued and finishes by itself once the other tab closes
 * (an 'unblocked' event is then emitted). Resolves `{ status: 'deleted' }` on success.
 * @returns {Promise<{status:'deleted'|'blocked'}>}
 */
export async function resetAppData({ timeoutMs = 5000 } = {}) {
  if (typeof indexedDB === 'undefined') throw new DbUnavailableError();
  const pending = dbPromise;
  dbPromise = null;
  if (pending) {
    // Do not wait for a blocked open (up to 15 s): close it if it is open now, otherwise close it when/if it opens.
    pending.then((db) => db.close(), () => {});
    await Promise.race([pending.catch(() => {}), new Promise((r) => setTimeout(r, 250))]);
  }
  return new Promise((resolve, reject) => {
    let req;
    try { req = indexedDB.deleteDatabase(DB_NAME); } catch (e) { return reject(wrap(e)); }
    let resolved = false;
    let timer = null;
    let wasBlocked = false;
    const finish = (v) => { if (!resolved) { resolved = true; clearTimeout(timer); resolve(v); } };
    req.onblocked = () => {
      wasBlocked = true;
      emit({ type: 'blocked', operation: 'delete' });
      if (!timer) timer = setTimeout(() => finish({ status: 'blocked' }), timeoutMs);
    };
    req.onerror = () => { clearTimeout(timer); if (!resolved) { resolved = true; reject(wrap(req.error)); } };
    req.onsuccess = () => {
      if (wasBlocked) emit({ type: 'unblocked', operation: 'delete' });
      finish({ status: 'deleted' });
    };
  });
}
