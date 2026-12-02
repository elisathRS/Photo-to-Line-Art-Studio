# Subagents: what each expert starts with

**Source:** Claude Code docs, *Create custom subagents*: https://code.claude.com/docs/en/sub-agents (read from the `.md` version on 2026-12-02)

## What the docs say ✅
- "Each subagent runs in its own context window with a custom system prompt, specific tool access, and your permission rules."
- "Claude uses each subagent's description to decide when to delegate tasks."
- What loads at startup: "Each subagent starts with a fresh, isolated context window. It doesn't see your conversation history, the skills you've already invoked, or the files Claude has already read." A non-fork subagent gets:
  - its own system prompt (the agent file's markdown body);
  - the **task message** Atlas writes;
  - the **CLAUDE.md files**;
  - a git status snapshot;
  - the **preloaded skills** from `skills:`.
- "If a rule must [reach the subagent] … restate it in the prompt you give Claude when delegating."
- With `claude --agent <name>`, "the main thread itself takes on that subagent's tool restrictions and model". The agent's prompt "replaces the default Claude Code system prompt entirely".

## Rules for Atlas
1. **The delegation prompt is the whole hand-off.** Put in the goal, the exact API or copy from earlier experts, the files the agent may edit, and "end with a HANDOFF block". Example: `../examples/02-handoff-routing.md`.
2. CLAUDE.md reaches every expert, so the team rules (evidence marks, Mat deletion, no non-IDB awaits in a transaction) don't need repeating. Task-specific constraints do.
3. Each expert's `knowledge/<agent-id>/` folder is listed in its "Before you answer" section, so the expert reads it on its own. Atlas doesn't paste it.
