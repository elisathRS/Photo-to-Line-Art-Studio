---
name: agent-evaluation
description: 'Evaluating agent output and running retrospectives: checking handoffs for evidence, scope and ownership violations, spotting prompt gaps, and proposing definition changes. Use after a feature lands or when an agent''s output was wrong.'
metadata:
  owner: Quill (meta-agent)
  shared-with: Atlas, Vera
---
# Agent evaluation

After each feature (or a failed task), Quill reviews with Atlas and Vera:
1. **Scope:** did the agent edit only the files it owns? Did it hand off instead of doing others' work?
2. **Evidence:** were claims marked correctly? Was anything called "tested" that wasn't executed?
3. **Handoff quality:** done / files / evidence / next all present and accurate?
4. **Outcome:** did Vera's gate pass on the first try? If not, why: a missing skill, an unclear prompt, or a missing doc?
5. **Fix:** propose a concrete edit to the agent or skill file (with a diff). Atlas approves it; Quill applies it.
- Keep a short log in `docs/retros/YYYY-MM-DD-<feature>.md`.
