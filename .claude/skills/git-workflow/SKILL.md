---
name: git-workflow
description: 'Git workflow for the team: feature branches, small commits with clear messages, PRs gated by Vera''s regression run, no force-push to shared branches, and who may push to main. Use when committing, branching or preparing a merge.'
metadata:
  owner: Atlas (orchestrator)
  shared-with: Iris, Forge, Ledger, Loom, Vera, Harbor
---
# Git workflow

- Work on a feature branch (`feat/<area>-<short>`), or the branch the session was assigned. Push to `main` only when the user explicitly authorizes it.
- Commits are small and single-purpose, in the imperative mood ("Add speck removal to pipeline"). The body says why and what was tested.
- Commit only files you own. If you need a change in someone else's file, hand off via Atlas.
- Before a merge: Vera's `regression-gate` is green, and the docs are updated.
- Never force-push a shared branch, never rewrite others' history, never commit secrets (there are none in this app; keep it that way).
- Don't create PRs unless the user asks.
