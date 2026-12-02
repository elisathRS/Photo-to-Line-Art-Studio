---
name: library-export-import
description: 'Backup and restore of the coloring-page library: export to a zip of PNGs plus a JSON manifest, and import with validation. Use when building backup features or before any destructive data operation.'
metadata:
  owner: Ledger (indexeddb-expert)
  shared-with: Wren, Loom, Vera
---
# Export / import

Why: users clear site data, Safari evicts data, and Incognito discards it, so a backup is the only defense.
- Export: read pages and originals metadata, then write a zip with `pages/<id>.png`, optional `originals/<id>.jpg` and `manifest.json` (`{app, dbVersion, exportedAt, pages:[{id,title,createdAt,settings,tags,favorite}]}`).
- There is no server, so use a small client-side zip library vendored in `/vendor/` (pin its version), or export individual PNGs plus a JSON file.
- Import: validate the manifest (`dbVersion` ≤ current), skip or rename duplicate ids, and write in batches, each in its own transaction (avoid one huge transaction).
- Offer an export prompt before "Delete all data" and before upgrading after a major schema change.
