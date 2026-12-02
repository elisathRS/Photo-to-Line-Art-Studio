---
name: indexeddb-schema-migrations
description: IndexedDB schema for the coloring-page library (pages, originals, settings, history) and how to evolve it with versioned onupgradeneeded migrations. Use when adding stores/indexes or changing stored record shapes.
metadata:
  owner: Ledger (indexeddb-expert)
  shared-with: Vera
---
# Schema and migrations

Reference: docs/03 §3.3. Database `line-art-studio`, version 1:

| Store | Key | Indexes |
|---|---|---|
| `pages` | `id` (UUID) | `createdAt`, `updatedAt`, `favorite`, `tags` (multiEntry) |
| `originals` | `id` | `createdAt` |
| `settings` | `key` | none |
| `history` | `id` (autoIncrement) | `pageId`, `at` |

Migration rules:
- Schema changes happen **only** in `onupgradeneeded`. Use `if (event.oldVersion < N) { ... }` blocks, never edit an old block, and never lower `DB_VERSION`.
- Guard with `db.objectStoreNames.contains()`. You can't change a store's keyPath in place: create the new store, copy the data, delete the old one.
- Data migrations go through `req.transaction` (the versionchange transaction).
- Status: this code is **reviewed, not yet executed**. The first implementation needs tests (Vera).
