# Worked example 2: routing a hand-off (expert → Atlas → expert)

How Atlas reads one HANDOFF block, checks it, and decides what runs next. This is a worked example of the format in every agent file in `.claude/agents/`.

## 1. Iris (opencv-js-expert) ends her turn with:
```
HANDOFF
done:      Added PRESETS.pet to line-art.js; documented in docs/01 §Presets.
files:     public/js/line-art.js, docs/01-opencv-js-functions-and-loading.md
evidence:  🧪 bash docs/validation/harness/run-tests.sh → 14/14 pass (docs/validation/results/run-2026-12-02.json)
           📏 ink coverage on pet fixtures: 6.1 %, 7.4 %, 9.8 % (target 4–12 %)
           ❓ not yet seen on a real long-haired cat photo
next:      frontend-engineer — call processImage(src, { style: 'pet', detail, thickness }); no API change otherwise
blocked:   none
```

## 2. Atlas checks it before routing
| Check | Result |
|---|---|
| Are the files only Iris's? (`public/js/line-art.js`, docs/01) | ✅ yes |
| Is every claim marked? Does each 🧪 name its command and result path? | ✅ yes |
| Is the ❓ acceptable for this step? | Yes, but it becomes a task for Vera (an image-output check on a real photo) |
| Is `next` waiting on anything else? | Loom also needs Ledger's and Wren's hand-offs (plan wave 1). **Wait for all three.** |

Had the evidence said "works" with no 🧪, Atlas would send the task back to Iris rather than pass it on. Rule: "Never say something works unless it was executed."

## 3. When wave 1 is complete, Atlas starts Loom with the combined context
Subagents start **without the conversation history** ✅ (sub-agents doc). So Atlas copies what Loom needs into the prompt:
```
Agent(frontend-engineer):
  Goal: add the "Pet" style to the style menu.
  From Iris:  processImage(src, { style: 'pet', detail, thickness }) — unchanged otherwise.
  From Ledger: savePage({ …, style: 'pet' }) accepted; no DB version bump (test: tests/db-style.spec.mjs).
  From Wren:  label "Pet", hint "Softer lines for fur" (docs/design/copy.md §Styles).
  Files you may edit: public/index.html, public/js/app.js, public/css/styles.css.
  End with a HANDOFF block; next is qa-test-engineer.
```

## 4. Parallel vs sequence: the decision rule
- **Parallel** (several `Agent` calls in one turn): the tasks share no files, and neither needs the other's output. Iris, Ledger and Wren in wave 1.
- **Sequence:** a task needs another task's API, copy or evidence. Loom needs all three. Vera needs Loom. Harbor needs Vera's green gate.
- `01-check-plan.test.py` enforces both rules mechanically.
