# Preloading skills into agents (max 32) and the roster matrix

**Source:** Claude Code docs, *Create custom subagents*, section "Preload skills into subagents": https://code.claude.com/docs/en/sub-agents#preload-skills-into-subagents

## What the docs say ✅
- "The full content of each listed skill is injected into the subagent's context at startup, **up to the first 32 distinct names** in the list."
- "This field controls which skills are preloaded, not which skills the subagent can access: without it, the subagent can still discover and invoke project, user, and plugin skills through the Skill tool".
- "You can't preload skills that set `disable-model-invocation: true`".
- Preloaded content uses context: every preloaded skill costs tokens on every start.

## What this means for us
- Vera has 33 skills in the roster matrix. `offline-service-worker` (optional, later) is left out of her `skills:` list so she stays at 32, and she can still invoke it with the Skill tool. This is documented in CLAUDE.md "Notes on the agent setup".
- Changing the team: update `docs/expert-roster.md` (★/✓) **and** the `skills:` lists together, then run `../examples/03-validate-team.test.py`. It checks:
  - ≤ 32 skills per agent;
  - every listed skill exists;
  - every skill is preloaded by someone (except `offline-service-worker`).
