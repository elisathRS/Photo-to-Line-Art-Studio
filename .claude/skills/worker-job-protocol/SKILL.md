---
name: worker-job-protocol
description: 'The CvEngine job protocol: request ids, per-job timeouts, cancellation by terminate-and-respawn, stale-result dropping, and error reporting. Use when changing how the UI submits work to the engine.'
metadata:
  owner: Forge (wasm-expert)
  shared-with: Atlas, Iris, Loom, Vera
---
# Job protocol (CvEngine)

Reference implementation (tested): docs/02 §2.3, "Main-thread client".
- Each job has a `crypto.randomUUID()` id. Resolve or reject only the matching pending entry.
- **Timeout**: remove the job from `pending` **first**, reject with `'Processing timed out'`, then `restart()`. A test found the reverse order rejected with `'cancelled'`.
- **Cancel/Reset**: `worker.terminate()`, reject all pending jobs with `'cancelled'`, then spawn a new worker. This also frees the whole Wasm heap.
- **Errors**: the worker always replies `{type:'error'}` from `catch`. It converts numeric OpenCV errors with `cv.exceptionFromPtr(err).msg`. After an error the worker keeps working (tested).
- **Sliders**: debounce ~250 ms and drop stale results (only the latest id updates the preview). Optionally render an 800 px preview while dragging and full size on release.
