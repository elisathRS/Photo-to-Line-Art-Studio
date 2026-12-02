---
name: multi-tab-db-safety
description: 'Keeping IndexedDB safe across tabs and app updates: onblocked, onversionchange → db.close(), VersionError, and the UX for each. Use when bumping DB_VERSION or diagnosing a library that won''t open.'
metadata:
  owner: Ledger (indexeddb-expert)
  shared-with: Wren, Loom, Vera
---
# Multi-tab safety

Reference: docs/03 §3.3 and docs/05 failure modes F and G.
- `db.onversionchange = () => { db.close(); showReloadBanner(); }`. Without it, a newer tab's upgrade is blocked until this tab closes.
- `openReq.onblocked`: show "Close other tabs of Line-Art Studio to finish updating".
- `VersionError` (the on-disk version is newer than the code): show "Reload to get the latest version". Never downgrade.
- `db.onclose` (unexpected closure, e.g. storage cleared): reopen or ask for a reload.
- Wrap `openDb()` in a timeout so a blocked upgrade never spins forever.
- `deleteDatabase` can also be blocked by other tabs. Handle that the same way.
