---
name: offline-service-worker
description: 'Optional, later: a service worker to make the app work offline (precache app shell and the pinned opencv.js), its update flow, and how it interacts with IndexedDB versions. Use only when offline support is scheduled.'
metadata:
  owner: Loom (frontend-engineer)
  shared-with: Atlas, Forge, Ledger, Vera, Harbor
---
# Offline / service worker (optional, later)

Not in v1. Atlas decides when to schedule it. If built:
- Precache the app shell plus `/vendor/opencv-4.13.0/opencv.js` (versioned path, so cache-first is safe). HTML is network-first.
- Version the cache name with the app version. Delete old caches in `activate`.
- Update flow: the new SW waits, the app shows "Update available, reload", then `skipWaiting` on confirm. A stale SW plus a new DB version causes `VersionError` (docs/05 G), so coordinate with Ledger.
- Netlify: serve `/sw.js` with `Cache-Control: no-cache` (Harbor).
- Tests: Playwright `context.setOffline(true)`, reload, and the app still generates and saves (Vera).
- Note: Vera has 33 skills in the roster but `skills:` preloads at most 32, so this one is left out of Vera's preload. Invoke it explicitly when needed.
