# Subagent files: location, frontmatter, tools

**Source:** Claude Code docs, *Create custom subagents*: https://code.claude.com/docs/en/sub-agents (read from the `.md` version on 2026-12-02)

## What the docs say ✅
- Project subagents live in `.claude/agents/*.md`: YAML frontmatter, then the markdown body, which becomes the system prompt.
- "Project subagents are discovered by walking up from the current working directory". If two of them define the same `name`, the one closest to the working directory wins.
- Frontmatter fields we use:
  | Field | Required | What the doc says |
  |---|---|---|
  | `name` | Yes | "Unique identifier of at most 256 characters … The filename doesn't have to match. Names can't contain `:`" |
  | `description` | Yes | "When Claude should delegate to this subagent" |
  | `tools` | No | Comma-separated string or YAML list. "Inherits every tool available to subagents if omitted." If none resolve, the subagent "usually fails to launch" |
  | `model` | No | `sonnet`, `opus`, `haiku`, `fable`, a full ID, or `inherit` |
  | `skills` | No | "Skills to preload into the subagent's context at startup. The full skill content is injected" |
  | `color` | No | `red`, `blue`, `green`, `yellow`, `purple`, `orange`, `pink`, `cyan` |
- "Multi-word field names use camelCase … Claude Code ignores a field it doesn't recognize without reporting an error." **A typo fails silently.** Debug with `claude --debug` and search the log for `does not recognize or apply`.
- `tools` and `disallowedTools`: "If both are set, `disallowedTools` is applied first". "If you omit `Agent` from the `tools` list entirely, the agent can't spawn any subagents".
- Background subagents (the default when spawned from the main conversation) keep `Read`, `Grep`, `Glob`, `Bash`, `Edit`, `Write` and others. Other built-ins are removed silently.

## Our conventions (stricter than the docs)
- `name` = filename stem = the agent id in `docs/expert-roster.md`.
- Least-privilege `tools`. The designers get no `Bash`. Only the orchestrator gets `Agent(...)`.
- `model:` is `opus`, `sonnet` or `haiku`, chosen per agent and justified in `docs/agent-brains.md` (never `inherit`). A `model` parameter on the Agent call overrides it (docs, "Choose a model"), so Atlas doesn't pass one.
- Every body has a `## Personality` section (first name and traits) and a `## Before you answer` section pointing at `knowledge/<name>/`, and ends with the HANDOFF format.
- 🧪 All of this is enforced by `../examples/03-validate-team.test.py`.
