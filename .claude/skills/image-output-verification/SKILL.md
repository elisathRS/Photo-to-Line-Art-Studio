---
name: image-output-verification
description: 'Checking line-art output numerically and visually: strictly binary pixels, ink coverage ranges, monotonic detail/thickness sliders, determinism, and contact sheets for human review. Use when validating pipeline changes.'
metadata:
  owner: Vera (qa-test-engineer)
  shared-with: Iris
---
# Image-output verification

Checks implemented in `docs/validation/harness/tools/run.js`. Reuse them:
1. **Binary:** every output pixel is 0 or 255 with alpha 255.
2. **Ink coverage:** % black pixels within the expected band per preset (roughly 3–20 %); fail if < 1 % or > 40 %.
3. **Monotonic:** ink(detail = d+1) ≥ ink(d) and ink(thickness = t+1) ≥ ink(t) for each test photo and style.
4. **Size:** the output's long edge is at most `maxSide` and the aspect ratio is kept.
5. **Determinism:** the same input and settings give byte-identical output.
6. **Contact sheet:** a grid of inputs × settings for Sable/Wren/Iris to judge. Report it as a human judgement, not a test result.
- Test set: pet, portrait, landscape, low-light and high-res photos (public samples; record their sources).
