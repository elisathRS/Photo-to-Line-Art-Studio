---
name: line-art-tuning
description: 'Tuning the photo-to-line-art pipeline: how detail level, line thickness and style map to OpenCV parameters, presets for pets/portraits/landscapes, and how to judge output quality. Use when changing parameters, adding presets, or evaluating drawings.'
metadata:
  owner: Iris (opencv-js-expert)
  shared-with: Sable, Wren, Vera
---
# Line-art tuning

Source of truth: `docs/01-opencv-js-functions-and-loading.md` §1.3 (tested pipeline) and `docs/validation/README.md`.

Current mapping (line-art **v5**; ink tested non-decreasing in 63 of 63 sweeps, docs/01 §1.3):
- **Detail 1–10** only lowers thresholds:
  - Canny thresholds = image median × (1.5 − 0.1·detail).
  - Adaptive `C` = 5 + (10 − detail), block 9.
  - Speck `minArea` = (11 − detail)·area/100000 + 4.
- **Smoothing is fixed:** bilateral `d` 7, σ 90, one pass, the same for every detail. It does not depend on Detail.
- **Analysis size is fixed:** lines are found at a long edge of `LineArt.ANALYSIS_SIDE` = 800 px, then scaled to the output size. Any output ≥ 800 px is the same drawing.
- **Colour edges:** Canny also runs on the Lab a/b channels (thresholds × 0.4) for styles `outline` and `both`.
- **Presets** (`LineArt.PRESETS`, `{detail, thickness, style}`): pet `{6, 3, 'outline'}`, portrait `{5, 2, 'both'}`, landscape `{5, 3, 'outline'}`.
- **Thickness 1–5**: `dilate` with an ellipse kernel of thickness × thickness, in analysis pixels.
- **Style**: `outline` (Canny; `contour` is accepted as an alias), `sketch` (adaptive), `both` (OR of the two).
- **Monotonic rule:** every threshold must be non-increasing in detail, so lines nest (the lines at detail d+1 contain those at d) and ink rises monotonically. Never add a stage that varies with detail other than through a threshold (v4 varied σ and passes and produced dips and a 5x cliff).
- Always clamp settings before they reach OpenCV.

Evaluate every change with:
1. Ink coverage (% black pixels). Aim for roughly 3–20 % for a colorable page.
2. Monotonicity: ink must rise with detail and with thickness.
3. A contact sheet that a human (Sable/Wren) judges. Visual quality is a judgement, so say so.

Known gaps:
- Detail 1 is less sparse than in v4 (a judgement call for the contact sheet).
- Outlines aren't guaranteed closed (`MORPH_CLOSE` is untested).
- Tuned at ≤ 2000 px only.
- Report changes with before/after numbers. Never claim "looks better" without the sheet.
