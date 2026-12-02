---
name: docs-source-of-truth
description: 'Keeping docs/ as the single source of truth: owners per doc, updating docs in the same change as code, decision records, and resolving conflicts between code and docs. Use whenever a change affects documented behaviour or a decision is made.'
metadata:
  owner: Atlas (orchestrator)
  shared-with: Quill, Iris, Forge, Ledger, Sable, Wren, Loom, Vera, Harbor
---
# docs/ is the source of truth

- Every topic has an owner (see the ownership table in `docs/expert-roster.md`). The owner edits it; others propose changes through Atlas.
- **Code and docs change together.** If code diverges from docs, fix one of them in the same change and say which.
- The tested snippets in docs/01 and docs/02 are extracted and executed by the harness. Editing them changes what's tested, so rerun it.
- Decisions: append to the "Decisions" list in `docs/README.md`, or add `docs/decisions/NNNN-title.md` (context, decision, consequences, date). Atlas owns them.
- Don't duplicate long content. Link to the doc section instead (skills do the same).
