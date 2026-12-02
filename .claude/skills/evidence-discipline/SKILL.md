---
name: evidence-discipline
description: Marking every claim by how it was established — docs (✅), measured on the build (📏), executed (🧪), forum (💬), or unverified (❓) — and never claiming something works unless it was executed. Use whenever writing docs, reports or handoffs.
metadata:
  owner: Quill (meta-agent)
  shared-with: Atlas, Iris, Forge, Ledger, Loom, Vera, Harbor
---
# Evidence discipline

Legend (from `docs/README.md`):

| Mark | Meaning |
|---|---|
| ✅ *(docs)* | stated in linked official docs |
| 📏 *(build)* | measured on the pinned opencv.js file |
| 🧪 **TESTED** | executed in a browser in this work, with a report path |
| 💬 | Netlify forum, not docs |
| ❓ | assumption, not confirmed |

Rules:
- **Never say "works", "fixed" or "passes" without an executed run.** Name the command and the result file.
- "Reviewed" ≠ "tested". Reviewed code is still ❓ for behaviour.
- When a test fails, report the output, not a summary that hides it.
- Every handoff lists its evidence with its mark.
