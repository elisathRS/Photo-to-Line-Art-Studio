---
name: interaction-flow-design
description: 'The app''s user flows: capture/upload → adjust → save → library → print/export, including empty, loading, busy, error and first-run states. Use when designing screens, writing flow specs, or checking feature completeness.'
metadata:
  owner: Wren (ux-designer-apple-hig)
  shared-with: Atlas, Sable, Loom, Vera
---
# Interaction and flow design

Main flow (spec in `docs/design/ux-flows.md`, owned by Wren):
1. **Start / empty library:** explain in one sentence and show two actions: *Choose photo*, *Use camera*.
2. **Input:** file picker or webcam preview with a shutter. Handle permission denied with a fallback to upload.
3. **Adjust:** live preview; sliders *Detail* (1–10) and *Line thickness* (1–5); style (*Outline / Sketch / Both*); presets *Pet / Portrait / Landscape*; a before/after toggle.
4. **Save:** saves the page plus a thumbnail and optional original. Confirm with a toast; the page appears in the library.
5. **Library:** a grid newest-first with open, rename, favorite, delete (undo) and print.
6. **Print / export:** see `print-layout`; download PNG.

Required states for every screen:
- empty;
- loading engine (with a timeout and Retry);
- busy (progress, Cancel);
- error (message names the fix, see `error-microcopy`);
- offline;
- storage nearly full.

Atlas uses this list as the definition of "feature complete".
