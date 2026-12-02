---
name: secure-context-https
description: 'Secure-context requirements: which features need HTTPS (getUserMedia, storage.persist, service workers, crypto.randomUUID) and how localhost and Netlify satisfy them. Use when a feature works locally but not deployed, or vice versa.'
metadata:
  owner: Loom (frontend-engineer)
  shared-with: Forge, Ledger, Harbor
---
# Secure context

- Features that need a secure context (`window.isSecureContext === true`):
  - `getUserMedia` (camera)
  - `navigator.storage.persist()` / `estimate()`
  - service workers
  - `crypto.randomUUID()`
  - the Clipboard API
- `http://localhost` and `http://127.0.0.1` count as secure for development. A LAN IP such as `http://192.168.x.x` does **not**, so the camera fails when testing on a phone that way. Use a Netlify Deploy Preview instead.
- Netlify serves every site and Deploy Preview over HTTPS automatically.
- Feature-detect and degrade: hide "Use camera" when `!navigator.mediaDevices?.getUserMedia`.
- `Permissions-Policy: camera=(self)` (Harbor) must allow the camera for our own origin.
