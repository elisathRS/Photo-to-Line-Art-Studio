---
name: indexeddb-transactions
description: 'Correct IndexedDB transactions: atomic multi-store writes, transaction lifetime/auto-commit, no non-IDB awaits, durability, and error/abort handling. Use for any read or write to the library.'
metadata:
  owner: Ledger (indexeddb-expert)
  shared-with: Loom, Vera
---
# Transactions

Reference: docs/03 §3.2–3.3.
- One logical action = **one transaction** across every store it touches. For example, a save writes `pages` + `originals` + `history` together.
- **Lifetime**: a transaction auto-commits when it has no pending requests at the end of a task. **Never `await` a non-IDB promise** (fetch, `blob.arrayBuffer()`, the worker) inside one. Prepare all data first. Awaiting IDB requests is fine.
- Resolve on `tx.oncomplete`. Reject on `onerror` and `onabort` (`tx.error`).
- An error aborts the transaction by default. Use `db.onerror` as a central logger.
- Durability: default/`strict` for pages, `relaxed` for history.
- Scope narrowly. Many readonly transactions can run at once; only one readwrite per store.
- Never write in `unload`. Warn in `beforeunload` while a save is pending.
