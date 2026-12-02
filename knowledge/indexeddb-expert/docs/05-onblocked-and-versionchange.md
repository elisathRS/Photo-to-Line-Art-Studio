# Blocked upgrades: onblocked, onversionchange, close()

**Sources:**
- MDN *IDBOpenDBRequest: blocked event*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/blocked_event>
- MDN *IDBDatabase: versionchange event*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/versionchange_event>
- MDN *IDBDatabase: close()*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/close>
- MDN *Using IndexedDB* § version changes while a web app is open in another tab: <https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- `versionchange` "is fired when a database structure change (`upgradeneeded` event send on an `IDBOpenDBRequest` or `IDBFactory.deleteDatabase`) was requested elsewhere (most probably in another window/tab on the same computer)".
- "The `blocked` handler is executed when an open connection to a database is blocking a `versionchange` transaction on the same database."
- The MDN example says, verbatim:
  - in `onblocked`: "If some other tab is loaded with the database, then it needs to be closed before we can proceed."
  - in `useDatabase()`: "Make sure to add a handler to be notified if another page requests a version change. We must close the database. This allows the other page to upgrade the database. If you don't do this then the upgrade won't happen until the user closes the tab."
- `close()` "returns immediately and closes the connection in a separate thread. The connection is not actually closed until all transactions created using this connection are complete."
- Deleting a database can be blocked the same way.

## Rules we follow
- Every connection sets `db.onversionchange = () => { db.close(); showReloadBanner(); }`.
- `openReq.onblocked` shows "Close other tabs of Line-Art Studio to finish updating" (Wren owns the copy).
- Put a timeout around `openDb()` so a blocked upgrade is never an endless spinner (docs/05, failure mode F).
- 🧪 `../examples/03-blocked-upgrade.html`:
  - an old connection with no handler → `blocked(old=1, new=2)`, and the upgrade waits until it closes;
  - a connection that closes itself on `versionchange` → no `blocked`, and the upgrade runs at once.
