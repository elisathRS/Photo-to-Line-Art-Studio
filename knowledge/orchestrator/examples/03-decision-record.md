# Worked example 3: a decision record (docs/decisions/NNNN-title.md)

A short, dated record for a choice the team might otherwise argue about again. Atlas owns `docs/decisions/`. This one records a real choice already tested in this repo.

---

# 0003 — Allow `data:` in `connect-src`

- **Status:** accepted
- **Date:** 2026-12-02
- **Deciders:** Atlas (orchestrator), on evidence from Harbor and Forge

## Context
- The single-file opencv.js 4.13.0 embeds its Wasm as base64 and `fetch()`es it from a `data:` URL.
- With `connect-src 'self'`, Chromium logs *"Refused to connect because it violates the document's Content Security Policy"*.
- 🧪 `node knowledge/_tools/run-examples.mjs netlify`: the CSP check failed until `data:` was added.
- docs/04 records that the engine still loads through a fallback, but with a console error on every load.

## Options
1. `connect-src 'self' data:`: one extra source. It can't reach any server, so photos still can't leave the device.
2. Switch to the split build (`opencv.js` + `opencv_js.wasm`, `--disable_single_file`). Removes the need, but means a custom build and MIME config (docs/02).
3. Leave the violation and rely on the fallback. Noisy logs, and it depends on undocumented behaviour.

## Decision
Option 1. Revisit if we move to the split build (option 2) for file-size reasons.

## Consequences
- `netlify.toml` CSP gains `data:` in `connect-src` (Harbor).
- `01-netlify-toml.test.py` asserts that `connect-src` is exactly `'self' data:`, so any widening fails the gate (Vera).
- ✅ / 🧪 marks above. Nothing in this record is ❓.
