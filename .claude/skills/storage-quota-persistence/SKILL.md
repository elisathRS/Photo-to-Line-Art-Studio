---
name: storage-quota-persistence
description: 'Browser storage limits for this app: per-browser quotas, navigator.storage.estimate/persist, eviction rules (incl. Safari''s 7-day rule), QuotaExceededError handling. Use when saving data or designing storage UI.'
metadata:
  owner: Ledger (indexeddb-expert)
  shared-with: Wren, Vera
---
# Quota and persistence

Reference: docs/03 §3.4 (MDN).
- Chrome/Edge: up to 60 % of disk per origin.
- Firefox: best-effort is min(10 % of disk, 10 GiB); persistent is up to 50 % of disk.
- Safari 17+: about 60 % for browser apps. It also **deletes script-written data after 7 days without user interaction** when tracking prevention is on.
- Incognito/private: different quotas, and the data is wiped when the session ends.
- Call `navigator.storage.persist()` after the first saved page (Chrome and Safari decide silently; Firefox prompts).
- Show `navigator.storage.estimate()` usage in the UI and warn at about 80 %.
- `QuotaExceededError` aborts the transaction. Catch it and offer to delete originals or old pages.
