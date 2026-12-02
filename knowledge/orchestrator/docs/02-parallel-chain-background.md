# Parallel research, chaining, background runs

**Source:** Claude Code docs, *Create custom subagents*, sections "Common patterns" and "Run subagents in foreground or background": https://code.claude.com/docs/en/sub-agents

## What the docs say ✅
- **Run parallel research:** "For independent investigations, spawn multiple subagents to work simultaneously … Each subagent explores its area independently, then Claude synthesizes the findings."
- Warning: "Running many subagents that each return detailed results can consume significant context, and each subagent spends tokens of its own while it runs."
- **Chain subagents:** "For multi-step workflows, ask Claude to use subagents in sequence. Each subagent completes its task and returns results to Claude, which then passes relevant context to the next subagent."
- **Foreground vs background:** foreground subagents "block the main conversation until complete". Background subagents "run concurrently while you continue working". With nothing configured, a custom subagent spawned from the main conversation **starts in the background**.
- Background subagents keep `Read`, `Grep`, `Glob`, `Bash`, `Edit`, `Write` (among others). "Don't rely on other built-in tools in a background subagent".
- When to use the main conversation instead: "frequent back-and-forth", "multiple phases share significant context", "quick, targeted change".

## How Atlas applies this
| Situation | Pattern |
|---|---|
| Wave 1 of a feature: design, pipeline and storage are independent | **Parallel.** Several `Agent` calls in one turn |
| Loom needs Forge's and Ledger's APIs | **Chain.** Wait for both hand-offs, then pass their APIs on |
| One-line copy fix in docs/design/copy.md | **No subagent.** Ask Wren directly, or do it in the main thread |
| Long test run with verbose output | **Delegate to Vera.** Only the summary comes back |

Keep hand-offs short. A large result from every parallel expert fills Atlas's context, so ask for the HANDOFF block, not full logs.
