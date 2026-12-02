---
name: performance-profiling
description: 'Measuring and improving speed: job timings, Chrome Performance panel, worker vs main thread, preview resolution and debouncing. Use when the app feels slow or before changing pipeline cost.'
metadata:
  owner: Forge (wasm-expert)
  shared-with: Iris, Loom, Vera
---
# Performance

Baselines from headless Chromium, which are relative only:
- 512 px photo: 30–170 ms per job.
- 12 MP → 2000 px: ~0.7 s.
- Full 4000×3000: ~2.4 s.
- Engine ready: ~0.5 s after the file is loaded.

Checklist:
- Measure, don't guess: `performance.now()` around each job (the worker reports `ms`), plus Chrome DevTools → Performance with the worker thread visible.
- The main thread must stay free. No `cv.*` calls in UI handlers.
- The biggest cost lever is the bilateral filter: `d` (keep it ≤ 7) and the number of passes. The next is processing resolution.
- Use a low-res preview while sliders move, and full resolution on release or save.
- `backdrop-filter` glass effects cost GPU time. Profile on a low-end device (see `glass-css-implementation`).
