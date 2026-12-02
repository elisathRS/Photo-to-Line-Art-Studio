# Photo-to-Line-Art Studio: team guide

A coloring-page generator. The user uploads a photo or takes one with the webcam. The app turns it into black-and-white line art with **OpenCV.js** (OpenCV compiled to WebAssembly) running in a **Web Worker**, and keeps every page in an **IndexedDB** library.

## Fixed architecture (do not change)

- Everything runs **in the browser**.
- It's deployed on **Netlify as a static site**: no servers, no API keys, no build step.
- Photos never leave the device.

Background research, tested code and decisions are in [`docs/`](docs/README.md). Start there.

Each agent also has its own knowledge folder, [`knowledge/<agent-id>/`](knowledge/README.md). It holds `docs/` (notes from the official documentation, with source links) and `examples/` (small worked examples, all runnable ones tested). Every agent file has a **Before you answer** section: read that folder first and prefer it over memory.

## The team

Ten project subagents live in [`.claude/agents/`](.claude/agents/). They share 47 project skills in [`.claude/skills/`](.claude/skills/). Each agent preloads its skills through the `skills:` field, which follows the ★/✓ matrix in [`docs/expert-roster.md`](docs/expert-roster.md).

| Persona | Agent id | Job | Owns |
|---|---|---|---|
| **Atlas** | `orchestrator` | Runs the team: plans, routes, runs experts in parallel, passes hand-offs, decides when work is done | `CLAUDE.md`, `docs/README.md` decisions, `docs/decisions/`, the roster |
| **Quill** | `meta-agent` | Builds and improves the team: agent and skill definitions, retrospectives | `.claude/agents/`, `.claude/skills/` |
| **Iris** | `opencv-js-expert` | The line-art pipeline and its quality | `public/js/line-art.js`, docs/01 |
| **Forge** | `wasm-expert` | `opencv.js` loading, the worker, `CvEngine`, Wasm memory, performance | `public/cv-worker.js`, `public/js/engine.js`, `public/vendor/`, docs/02 |
| **Ledger** | `indexeddb-expert` | The library database: schema, transactions, Blobs, quotas, backups | `public/js/db.js`, docs/03 |
| **Sable** | `ui-designer-apple-liquid-glass` | The Liquid Glass visual design, tokens and icons | `public/css/tokens.css`, `docs/design/visual-spec.md` |
| **Wren** | `ux-designer-apple-hig` | Flows, states, accessibility design, copy, printing | `docs/design/ux-flows.md`, `docs/design/copy.md` |
| **Loom** | `frontend-engineer` | The app shell; wires the UI to the engine and the DB | `public/index.html`, `public/js/app.js`, `public/css/styles.css`, `public/icons/` |
| **Vera** | `qa-test-engineer` | Tests, audits, and the regression gate | `tests/`, `docs/validation/`, docs/05 |
| **Harbor** | `netlify-release-engineer` | Netlify config, headers, deploys and post-deploy checks | `netlify.toml`, docs/04 |

Each agent edits **only the files it owns**. That's what lets several agents work at the same time without collisions.

## How the team works

### Atlas runs experts in parallel

The orchestrator splits each request into tasks with one owner each.
- **Independent tasks run in parallel:** Atlas starts them with several Agent calls in the **same turn**. Typical waves for a new feature:
  1. Sable + Wren + Iris + Forge + Ledger, in parallel (design, pipeline, engine, storage).
  2. Loom integrates their outputs.
  3. Vera runs the regression gate.
  4. Harbor deploys and verifies.
- **Dependent tasks run in sequence:** Atlas waits for the earlier result and passes it into the next agent's prompt. For example, Loom needs Forge's engine API and Ledger's database API.

### Agents hand work to each other only through the orchestrator

- Only `orchestrator` has the `Agent` tool. **Experts can't start other agents**, so they never call each other directly.
- Every expert ends its turn with a `HANDOFF` block: `done`, `files`, `evidence`, `next` (the agent to run next and what it needs), and `blocked`.
- Atlas reads the block, checks the evidence, and starts the `next` agent (or several in parallel) with that context. Every hand-off goes **expert → Atlas → expert**.

### Starting the team

Recommended: run the orchestrator as the main session, so Atlas's `Agent(...)` allowlist applies:
```bash
claude --agent orchestrator
```
In a normal session, ask for it by name ("Use the orchestrator to …" or `@agent-orchestrator`). Atlas then starts the experts as nested subagents. You can also call one expert directly for a small task in its own area, e.g. "Use opencv-js-expert to tune the pet preset".

## Rules for every agent

1. **Evidence discipline.** Mark claims as follows:

   | Mark | Meaning |
   |---|---|
   | ✅ | from the docs |
   | 📏 | measured |
   | 🧪 | executed, with the command and result path |
   | 💬 | from the forum |
   | ❓ | unverified |

   Never say something works unless it was executed.
2. **The docs are the source of truth.** Code and the matching docs change together. The tested snippets in docs/01 and docs/02 are executed by `docs/validation/harness/run-tests.sh`, so rerun it when you change them.
3. **Regression gate.** Nothing merges until Vera's gate is green (harness, app tests, a11y scan, docs updated).
4. **Hard-won facts. Don't relearn these:**
   - Never `await cv`: it freezes the page.
   - A CSP needs `'unsafe-eval'`.
   - No `imread`/`imshow` in the worker.
   - Every `cv.Mat` is deleted in `finally`.
   - IndexedDB transactions contain no non-IDB `await`.
5. **No Apple proprietary assets** (SF Symbols etc.). Liquid Glass and HIG are style influences only.
6. **Git:** feature branches, small commits, only your own files, no force-push, no PRs unless the user asks. Push to `main` only with the user's permission.

## Notes on the agent setup

- **Models and personalities.** Each agent sets its own `model:`: `opus` for Atlas, Iris and Forge, `haiku` for Harbor, `sonnet` for the rest. Each has a **Personality** section. Both are listed in [`docs/agent-brains.md`](docs/agent-brains.md). Atlas never passes a `model` parameter when starting an expert, because that would override the agent's own choice.
- **Preload limit.** `skills:` preloads at most 32 skills per agent. Vera has 33 in the roster, so `offline-service-worker` (optional, later) isn't preloaded for Vera. Any agent can still use it with the Skill tool.
- **Changing the team.** Ask Quill (`meta-agent`) to make the change, keeping `docs/expert-roster.md` and the `skills:` lists in sync. Then run `python3 knowledge/meta-agent/examples/03-validate-team.test.py`.
