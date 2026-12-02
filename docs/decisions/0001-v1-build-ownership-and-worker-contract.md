# 0001 — v1 build: ownership of new files and the pipeline/worker contract

- **Status:** accepted
- **Date:** 2026-12-02
- **Deciders:** Atlas (orchestrator)

## Context
The v1 request adds files that the ownership table in `CLAUDE.md` does not name: a "How it works" page, a Resources page, sample photos and a root `README.md` with deploy steps. Wave 1 also runs Iris (`line-art.js`) and Forge (`cv-worker.js`) in parallel, so the interface between them must be fixed before either starts.

## Decision
1. **Ownership of new files**
   - `public/how-it-works.html`, `public/resources.html`: **Loom** (`frontend-engineer`); copy comes from **Wren** (`docs/design/copy.md`).
   - `tests/fixtures/` (the two sample photos and their `LICENSE.md`): **Vera** (already under `tests/`).
   - Root `README.md` (deploy steps): **Harbor** (`netlify-release-engineer`).
   - The `CLAUDE.md` ownership table should list these; proposed edit, pending the user's approval of CLAUDE.md changes.
2. **Pipeline/worker contract (Iris ↔ Forge)**
   - `public/js/line-art.js` is a **classic script with no DOM access**, loadable with `importScripts()`. It defines `self.LineArt = { PRESETS, clampSettings(settings), process(cv, imageData, settings) }`. `process` returns a new `ImageData` (black lines on white) and deletes every `cv.Mat` in `finally`.
   - `settings = { detail: 1–10, thickness: 1–5, style: 'outline' | 'sketch' | 'both', preset: 'pet' | 'portrait' | 'landscape' | null }`.
   - `public/cv-worker.js` loads `/vendor/opencv-4.13.0/opencv.js` and then `/js/line-art.js` with `importScripts()`, and follows the job protocol in docs/02 §2.3 and the `worker-job-protocol` skill.
3. **Commits during parallel waves.** Experts do not run `git commit`. The orchestrating session commits each owner's files separately after each wave, so parallel agents never race on the git index.

## Consequences
- The plan checker (`knowledge/orchestrator/examples/01-check-plan.test.py` logic) passes for the v1 wave plan once these two ownership additions are applied.
- Any change to the `LineArt` signature needs a matching change in `cv-worker.js` in the same wave, routed through Atlas.
