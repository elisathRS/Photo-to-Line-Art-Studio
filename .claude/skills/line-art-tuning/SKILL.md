---
name: line-art-tuning
description: 'Tuning the photo-to-line-art pipeline: how detail level, line thickness and style map to OpenCV parameters, presets for pets/portraits/landscapes, and how to judge output quality. Use when changing parameters, adding presets, or evaluating drawings.'
metadata:
  owner: Iris (opencv-js-expert)
  shared-with: Sable, Wren, Vera
---
# Line-art tuning

Source of truth: `docs/01-opencv-js-functions-and-loading.md` §1.3 (tested pipeline) and `docs/validation/README.md`.

Current mapping (tested to be monotonic on 5 photos × 3 styles):
- **Detail 1–10**:
  - Canny thresholds = image median × (1.5 − 0.1·detail).
  - Adaptive `C` = 4 + 1.2·(10 − detail), block 9.
  - Bilateral σ = 40 + 10·(10 − detail), with 2 passes when detail ≤ 4.
  - Speck `minArea` = (11 − detail)·area/100000 + 4.
- **Thickness 1–5**: `dilate` with an ellipse kernel of thickness × thickness.
- **Style**: `contour` (Canny), `sketch` (adaptive), `both` (OR of the two).
- Always clamp settings before they reach OpenCV.

Evaluate every change with:
1. Ink coverage (% black pixels). Aim for roughly 3–20 % for a colorable page.
2. Monotonicity: ink must rise with detail and with thickness.
3. A contact sheet that a human (Sable/Wren) judges. Visual quality is a judgement, so say so.

Known gaps:
- The pet preset at detail 4 is too sparse.
- Outlines aren't guaranteed closed (`MORPH_CLOSE` is untested).
- Tuned at ≤ 2000 px only.
- Report changes with before/after numbers. Never claim "looks better" without the sheet.
