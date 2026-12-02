# CLAUDE.md: what every session and subagent loads

**Source:** Claude Code docs, *How Claude remembers your project*: https://code.claude.com/docs/en/memory

## What the docs say ✅
- "CLAUDE.md and CLAUDE.local.md files in the directory hierarchy above the working directory are loaded at launch. Files in subdirectories load on demand."
- Size: "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence."
- Keep it to "facts Claude should hold in every session". Multi-step procedures belong in a skill or a path-scoped rule.
- Imports: "CLAUDE.md files can import additional files using `@path/to/import` syntax." Relative paths resolve from the importing file, with a "maximum depth of four hops". Imports "don't reduce its context cost". To mention a path without importing it, put it in backticks.
- "If two instructions contradict each other, Claude may pick one arbitrarily". Review regularly.
- Subagents load the same CLAUDE.md hierarchy (sub-agents doc, "What loads at startup"), unless they set `omitClaudeMd`.

## Atlas's rules (Atlas owns CLAUDE.md)
- Keep `CLAUDE.md` under 200 lines. 🧪 Checked by `knowledge/meta-agent/examples/03-validate-team.test.py`.
- Paths in CLAUDE.md are written in backticks or as links, not as `@imports`, so CLAUDE.md doesn't pull every doc into every expert's context.
- A new team-wide hard-won fact goes in CLAUDE.md "Rules for every agent". Area-specific facts go in that expert's skill or knowledge folder.
