# Who can start whom: Agent(…) allowlist and nesting depth

**Source:** Claude Code docs, *Create custom subagents*, sections "Restrict which subagents can be spawned" and "Let subagents spawn their own subagents": https://code.claude.com/docs/en/sub-agents

## What the docs say ✅
- "When an agent runs as the main thread with `claude --agent`, it can spawn subagents using the Agent tool. To restrict which subagent types it can spawn, use `Agent(agent_type)` syntax in the `tools` field."
- "The `Agent(agent_type)` allowlist syntax applies only to an agent running as the main thread with `claude --agent`. In a subagent definition, listing `Agent` in `tools` lets that subagent spawn subagents of its own while the depth limit allows it, but any type list inside the parentheses is ignored."
- "If you omit `Agent` from the `tools` list entirely, the agent can't spawn any subagents with the Agent tool."
- "By default, a subagent can spawn subagents of its own, up to three layers below the main conversation. At the depth limit, Claude Code withholds the `Agent` tool". The limit can be changed with `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`.
- To block a subagent everywhere: `permissions.deny: ["Agent(name)"]`.

## What this means for our team
- **Experts have no `Agent` in `tools`**, so they can never start another agent. All routing goes expert → Atlas → expert. 🧪 `knowledge/meta-agent/examples/03-validate-team.test.py` checks this on every run.
- **Atlas's `Agent(opencv-js-expert, …)` list is enforced only with `claude --agent orchestrator`.** That's why CLAUDE.md recommends that launch.
- When Atlas is started as a subagent ("use the orchestrator to …"), the type list is ignored. Atlas is at layer 1 and its experts at layer 2, still within the 3-layer limit. Atlas must then hold itself to the roster.
