# Skills: SKILL.md format and limits

**Source:** Claude Code docs, *Extend Claude with skills*: https://code.claude.com/docs/en/skills

## What the docs say ✅
- A skill is a folder with a `SKILL.md`: YAML frontmatter plus instructions. Project skills live in `.claude/skills/<name>/SKILL.md`.
- `name`: "Command name shown in the `/` menu. Defaults to the directory name."
- `description` (recommended): "Claude uses this to decide when to apply the skill … Put the key use case first: the combined `description` and `when_to_use` text is truncated at **1,536 characters** in the skill listing".
- "Keep `SKILL.md` under **500 lines**. Move detailed reference material to separate files."
- `disable-model-invocation: true`: Claude can't invoke the skill on its own. It "**also prevents the skill from being preloaded into subagents**".
- `user-invocable: false`: hidden from the `/` menu. Only Claude invokes it. Use it for background knowledge.
- In a regular session only the descriptions are in context, and "full skill content only loads when invoked". For subagents with preloaded skills, "the full skill content is injected at startup".
- `context: fork` + `agent`: runs the skill inside a subagent (the inverse of preloading).

## Our conventions
- `name` equals the folder name. The description says *what* and then *"Use when …"*. `metadata.owner` / `shared-with` mirror the ★/✓ matrix in `docs/expert-roster.md`.
- No skill sets `disable-model-invocation`, because every skill is meant to be preloadable.
- Worked sample: `../examples/02-example-skill/SKILL.md`.
