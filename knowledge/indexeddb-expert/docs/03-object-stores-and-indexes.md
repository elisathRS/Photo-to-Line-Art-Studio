# Object stores, keys and indexes

**Sources:**
- MDN *IDBDatabase: createObjectStore()*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/createObjectStore>
- MDN *IDBObjectStore: createIndex()*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBObjectStore/createIndex>
- MDN *IDBIndex*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBIndex>
- MDN *Using IndexedDB* (key generators): <https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- `createObjectStore(name, { keyPath, autoIncrement })` "can be called *only* within a `versionchange` transaction". Otherwise it throws `InvalidStateError`. It also throws if `autoIncrement` is true and `keyPath` is an empty string or an array.
- Key generator: with `autoIncrement`, "the key would be generated automatically as you add the value". The counter starts at 1 when the store is created.
- `createIndex(indexName, keyPath, { unique, multiEntry })`:
  - `unique`: "the index will not allow duplicate values for a single key". Defaults to `false`.
  - `multiEntry`: "the index will add an entry in the index for each array element when the `keyPath` resolves to an array". Defaults to `false`.
- `IDBIndex`:
  - "An index is a kind of object store for looking up records in another object store".
  - "The records in an index are automatically populated whenever records in the referenced object store are inserted, updated, or deleted."
  - Use `IDBKeyRange` for ranges.

## Our schema (docs/03 §3.3)

| Store | Key | Indexes |
|---|---|---|
| `pages` | `id` (UUID) | `createdAt`, `updatedAt`, `favorite`, `tags` (multiEntry) |
| `originals` | `id` | `createdAt` |
| `settings` | `key` | none |
| `history` | `id` (autoIncrement) | `pageId`, `at` |

## Patterns
- **Newest first:** `index('createdAt').openCursor(null, 'prev')`. 🧪 Example 02 checks the order.
- **`add()` vs `put()`:** `add()` fails with `ConstraintError` if the key exists (use it for "create"); `put()` replaces (use it for "save changes").
- **Tags:** a `multiEntry` index on an array field. 🧪 Example 01 checks `index.multiEntry === true`.
