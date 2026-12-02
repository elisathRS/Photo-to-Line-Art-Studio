# Retrospectives: where a lesson should go

**Sources**
- Claude Code docs, *How Claude remembers your project*: https://code.claude.com/docs/en/memory
- Claude Code docs, *Extend Claude with skills*: https://code.claude.com/docs/en/skills

## What the docs say ✅
- CLAUDE.md holds "facts Claude should hold in every session". "If an entry is a multi-step procedure or only matters for one part of the codebase, move it to a skill or a path-scoped rule instead."
- CLAUDE.md: "target under 200 lines". "If two instructions contradict each other, Claude may pick one arbitrarily."
- Skills load their full content only when invoked (or preloaded), so they are the right home for procedures.

## Where Quill puts a lesson after a retrospective
| Lesson | Goes to | Owner |
|---|---|---|
| A fact every agent must know ("never `await cv`") | `CLAUDE.md` › Rules for every agent | Atlas (Quill proposes) |
| A procedure for one area (how to bump `DB_VERSION`) | the relevant `.claude/skills/<name>/SKILL.md` | Quill |
| A source-backed reference or a tested example | `knowledge/<agent>/docs/` or `examples/` | that agent |
| A change to an agent's tools or scope | `.claude/agents/<agent>.md` + `docs/expert-roster.md` | Quill |

Every change ends with `python3 knowledge/meta-agent/examples/03-validate-team.test.py` green 🧪.
