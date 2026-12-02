# Transactions: scope, lifetime, errors, durability

**Sources:**
- MDN *Using IndexedDB*: <https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB>
- MDN *IDBDatabase: transaction()*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBDatabase/transaction>
- MDN *IDBTransaction: complete event*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event>
- MDN *IDBTransaction: durability*: <https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/durability>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- `db.transaction(storeNames, mode, options)` "immediately returns a transaction object". `mode` is `"readonly"` (the default) or `"readwrite"`.
- **Lifetime:** "Transactions are tied very closely to the event loop. If you make a transaction and return to the event loop without using it then the transaction will become inactive. The only way to keep the transaction active is to make a request on it … As long as there are pending requests the transaction remains active."
- **Errors:** "the default behavior of an error is to abort the transaction in which it occurred. Unless you handle the error by first calling `stopPropagation()` … the entire transaction is rolled back." Error events bubble, so "you can always add a catchall error handler to the database".
- `complete` "is fired when the transaction has successfully committed, which is either after you explicit call `IDBTransaction.commit()` or when all requests have been successfully completed".
- `durability` options:
  - `"strict"`: committed only after changes are verified on persistent storage; "recommended where the risk of data loss outweighs" performance.
  - `"relaxed"`: committed once changes reach the OS; "recommended for ephemeral data such as caches or quickly changing records".
  - `"default"`: the default.

## Rules we follow (each one tested)
- **One logical action = one transaction over every store it touches.** A failure then rolls back all of it. 🧪 Example 02: a duplicate `add()` gives `ConstraintError`, and neither the page nor the history row is written.
- **Prepare everything first** (Blobs, thumbnails, worker results), *then* open the transaction. 🧪 Example 02:
  - after one non-IDB `await` inside a transaction, `put()` throws **`TransactionInactiveError`**;
  - `tx.objectStore()` on the now-finished transaction throws **`InvalidStateError`**.
- **Resolve on `complete`, not on the request's `success`.**
- **Reject with the request's error:** in `tx.onerror` use `e.target.error`. `tx.error` is still `null` when `error` fires; it is set when `abort` fires. 🧪 Found in example 02.
  - ⚠️ The `txDone` helper in `docs/03-indexeddb-storage.md` (line 93) does `rej(tx.error)` and so rejects with `null`. Fix it when `db.js` is written.
- Use `durability: "relaxed"` for `history` and the default for `pages`.
