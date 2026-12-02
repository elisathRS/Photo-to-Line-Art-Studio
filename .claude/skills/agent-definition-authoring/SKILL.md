---
name: agent-definition-authoring
description: 'Writing and maintaining Claude Code subagents (.claude/agents/*.md) and skills (.claude/skills/<name>/SKILL.md): frontmatter fields, tool scoping, skills preloading (max 32), personas, and consistency with docs/expert-roster.md. Use when adding or changing an agent or skill.'
metadata:
  owner: Quill (meta-agent)
  shared-with: Atlas
---
# Authoring agents and skills

Official references: code.claude.com/docs/en/sub-agents and /skills.

**Subagent file** `.claude/agents/<id>.md`:
- Frontmatter: `name` (= id, lowercase-hyphens), `description` (when to delegate), `tools`, `model`, `color`, `skills` (list of skill names; **full content is preloaded**, max 32), then the system prompt as the body.
- Only `orchestrator` gets the `Agent` tool. Experts can't spawn agents, so all hand-offs route through Atlas.
- `Agent(type, …)` allowlists apply only when the agent is the main thread (`claude --agent orchestrator`).

**Skill file** `.claude/skills/<name>/SKILL.md`:
- `name` = directory name; a `description` that states *what* and *when*; body under 500 lines.
- Never set `disable-model-invocation: true` on a preloaded skill (preloading would fail).

**Consistency:** the skills matrix in `docs/expert-roster.md` is the source. ★ and ✓ marks become each agent's `skills:` list. Update both together, and validate (frontmatter parses, every listed skill exists, ≤ 32 per agent).
