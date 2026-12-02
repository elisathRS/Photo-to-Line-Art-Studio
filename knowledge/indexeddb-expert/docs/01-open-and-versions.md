# Opening a database, versions, onupgradeneeded

**Sources:**
- MDN *IDBFactory: open()*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/open>
- MDN *IDBOpenDBRequest: upgradeneeded event*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBOpenDBRequest/upgradeneeded_event>
- MDN *Using IndexedDB*: <https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- `indexedDB.open(name)` or `open(name, version)` returns an `IDBOpenDBRequest`. On success, `request.result` is the `IDBDatabase`.
- "If the version is not provided and the database exists, then a connection to the database will be opened without changing its version. If the version is not provided and the database does not exist, then it will be created with version `1`."
- `open` throws `TypeError` "if the value of `version` is not a number greater than zero".
- "The version of the database determines the database schema — the object stores in the database and their structure."
- "The `upgradeneeded` event is fired when an attempt was made to open a database with a version number higher than its current version." It also fires when the database is created.
- "Attempting to upgrade between numbers that round to the same integer will not fire an `onupgradeneeded` event." Use integer versions.
- "If the `onupgradeneeded` event exits successfully, the `onsuccess` handler of the open database request will then be triggered."
- Schema changes (`createObjectStore`, `createIndex`, `deleteObjectStore`) are allowed **only** inside the versionchange transaction, i.e. in `onupgradeneeded` (see `03-object-stores-and-indexes.md`).

## Rules we follow
- One `DB_VERSION` constant, always increasing. Never lower it: opening with a lower version than the one on disk fails with **`VersionError`**. 🧪 Example 01 checks this.
- **Migrations by version, applied for `v` in `(oldVersion, newVersion]`.** 🧪 Lesson from example 01: a shared upgrade function that only checks `oldVersion < 2` will *also run the v2 step when creating v1* (in the example, `createIndex` hit an index that already existed and the upgrade aborted). With a single `DB_VERSION` in the app, the `if (oldVersion < N)` blocks in docs/03 are safe, because every block is ≤ `DB_VERSION`. The explicit range loop is safer anyway.
- Data migrations use `request.transaction` (the versionchange transaction) inside `onupgradeneeded`.
- 🧪 `../examples/01-open-upgrade-migrate.html`:
  - creates v1;
  - writes a v1 record;
  - upgrades to v2 (a new multiEntry index plus a data migration);
  - gets `VersionError` when reopening at v1;
  - `open(name)` with no version → current version.
