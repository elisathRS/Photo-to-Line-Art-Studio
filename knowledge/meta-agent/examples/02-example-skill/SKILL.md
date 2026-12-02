---
name: 02-example-skill
description: 'Choosing JPEG vs PNG for stored images: PNG for line art (lossless, small for 2-colour), JPEG q=0.85 for original photos, WebP only after a cross-browser check. Use when saving or exporting any image.'
metadata:
  owner: Ledger (indexeddb-expert)
  shared-with: Loom, Iris
---
<!--
  Worked example 2: a well-formed skill. A SAMPLE kept under knowledge/, not in .claude/skills/.
  Good because: the description leads with the key use case and says when to use it, and stays
  far below the 1,536-character listing cap; the body is short (< 500 lines) and points to deeper
  reference files instead of inlining them; no disable-model-invocation, so it can be preloaded.
  The `name` matches its folder name, as for the real skills.
-->
# Image formats for storage and export

## Rules
1. **Line art → PNG.** It is lossless; black-and-white pages compress well. JPEG would add grey ringing around every line.
2. **Original photos → JPEG, quality 0.85** (`canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 })`).
3. **WebP** only after `cross-browser-testing` confirms encode support in every target browser.
4. Always store a `type` with the Blob and check it on read.

## Verify
- Re-decode the stored Blob with `createImageBitmap` and compare width and height.
- For line art, check that every pixel is 0 or 255 (`image-output-verification`).

## Deeper reference
- `knowledge/indexeddb-expert/docs/04-blobs.md`
