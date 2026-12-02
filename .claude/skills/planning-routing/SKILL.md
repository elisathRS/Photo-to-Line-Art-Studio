---
name: planning-routing
description: 'Orchestration: decomposing a goal into tasks, mapping each to the owning expert, finding which tasks are independent (run in parallel) or dependent (sequence), and tracking hand-offs to completion. Use when planning work or deciding who does what next.'
metadata:
  owner: Atlas (orchestrator)
  shared-with: Quill
---
# Planning and routing

1. **Decompose** the goal into tasks small enough for one expert, each with a **done condition** (a test, a file, a doc section).
2. **Route** by file ownership (CLAUDE.md "Who owns what"). A task touching two owners' files is split, or sequenced with a contract between them.
3. **Dependency graph:** tasks with no shared files and no input/output dependency run in **parallel**: several Agent calls in one turn. Dependent ones run in sequence, and the output of one is passed into the prompt of the next.
   - Typical waves: (1) Sable + Wren + Iris + Forge + Ledger in parallel; (2) Loom integrates; (3) Vera gates; (4) Harbor ships.
4. **Hand-offs:** read each agent's handoff block (done / files / evidence / next). Route "next" yourself; experts never call each other.
5. **Track:** keep a short task list with owner, status and blocker. Close a task only when its evidence is in.
6. **Escalate** to the user only for product decisions or conflicts the docs can't settle.
