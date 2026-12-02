# Validates the REAL team in .claude/ (plus the two samples above) against the Claude Code docs
# (knowledge/meta-agent/docs/) and our own team rules (CLAUDE.md). Run before committing any agent or skill change.
import re, sys
from pathlib import Path
import yaml
HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
AGENTS, SKILLS, KNOW = REPO / ".claude/agents", REPO / ".claude/skills", REPO / "knowledge"
failed = 0
def check(name, ok, detail=""):
    global failed
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    failed += 0 if ok else 1

def split(path):
    text = path.read_text()
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    if not m: raise ValueError(f"{path}: no YAML frontmatter")
    return yaml.safe_load(m.group(1)), m.group(2)
def tools_of(fm):
    t = fm.get("tools", "")
    return [x.strip() for x in (t if isinstance(t, list) else re.split(r",\s*(?![^()]*\))", t)) if x.strip()]

# ---- skills ----
skills = {}
for d in sorted(p for p in SKILLS.iterdir() if p.is_dir()):
    fm, body = split(d / "SKILL.md"); skills[d.name] = (fm, body)
sample_skill = split(HERE / "02-example-skill/SKILL.md")
def skill_problems(folder, fm, body):
    p = []
    if fm.get("name") != folder: p.append(f"{folder}: name {fm.get('name')!r} ≠ folder")
    desc = (fm.get("description") or "") + (fm.get("when_to_use") or "")
    if not desc: p.append(f"{folder}: no description")
    if len(desc) > 1536: p.append(f"{folder}: description {len(desc)} chars > 1536")
    if len(body.splitlines()) >= 500: p.append(f"{folder}: body ≥ 500 lines")
    return p
check("47 project skills", len(skills) == 47, str(len(skills)))
probs = [x for k, (fm, b) in skills.items() for x in skill_problems(k, fm, b)]
check("every skill: name = folder, has a description ≤ 1,536 chars, body < 500 lines", not probs, "; ".join(probs[:5]))
check("sample skill passes the same rules", not skill_problems("02-example-skill", *sample_skill))
no_preload = {k for k, (fm, _) in skills.items() if fm.get("disable-model-invocation")}

# ---- agents ----
agents = {p.stem: split(p) for p in sorted(AGENTS.glob("*.md"))}
sample_agent = split(HERE / "01-example-agent.md")
check("10 agents", len(agents) == 10, ", ".join(agents))
def agent_problems(stem, fm, body, knowledge_required=True):
    p = []
    name = fm.get("name", "")
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name) or ":" in name: p.append(f"{stem}: bad name {name!r}")
    if name != stem: p.append(f"{stem}: name ≠ filename")
    if not fm.get("description"): p.append(f"{stem}: no description")
    if not tools_of(fm): p.append(f"{stem}: no tools")
    sk = fm.get("skills") or []
    if len(sk) > 32: p.append(f"{stem}: {len(sk)} skills > 32 preload limit")
    if len(set(sk)) != len(sk): p.append(f"{stem}: duplicate skills")
    missing = [s for s in sk if s not in skills]
    if missing: p.append(f"{stem}: unknown skills {missing}")
    blocked = [s for s in sk if s in no_preload]
    if blocked: p.append(f"{stem}: cannot preload {blocked} (disable-model-invocation)")
    if "HANDOFF" not in body: p.append(f"{stem}: no HANDOFF block")
    sec = re.search(r"^## Before you answer\n(.*?)(?=^## |\Z)", body, re.S | re.M)
    if not sec: p.append(f"{stem}: no '## Before you answer' section")
    elif f"knowledge/{name}/" not in sec.group(1) or "prefer it over memory" not in sec.group(1):
        p.append(f"{stem}: 'Before you answer' must point to knowledge/{name}/ and say 'prefer it over memory'")
    if knowledge_required:
        for sub in ("docs", "examples"):
            d = KNOW / name / sub
            if not d.is_dir() or not any(d.iterdir()): p.append(f"{stem}: knowledge/{name}/{sub}/ missing or empty")
    return p
probs = [x for k, (fm, b) in agents.items() for x in agent_problems(k, fm, b)]
check("every agent: valid name, description, tools, ≤ 32 known preloadable skills, HANDOFF, 'Before you answer', knowledge docs+examples", not probs, "; ".join(probs[:6]))
check("sample agent passes the same rules", not agent_problems("print-layout-reviewer", *sample_agent, knowledge_required=False),
      "; ".join(agent_problems("print-layout-reviewer", *sample_agent, knowledge_required=False)))

# ---- team routing rules (CLAUDE.md) ----
with_agent = sorted(k for k, (fm, _) in agents.items() if any(t.startswith("Agent") for t in tools_of(fm)))
check("only the orchestrator has the Agent tool", with_agent == ["orchestrator"], ", ".join(with_agent))
orch = next(t for t in tools_of(agents["orchestrator"][0]) if t.startswith("Agent"))
allowed = set(re.findall(r"[a-z0-9-]+", orch[orch.index("(") + 1:])) if "(" in orch else set()
check("orchestrator's Agent(...) allowlist = the other 9 agents", allowed == set(agents) - {"orchestrator"}, ", ".join(sorted(allowed ^ (set(agents) - {"orchestrator"}))) or "")
check("no Bash for the two designers (they write specs, not code)",
      all("Bash" not in tools_of(agents[a][0]) for a in ("ui-designer-apple-liquid-glass", "ux-designer-apple-hig")))
used = {s for fm, _ in agents.values() for s in (fm.get("skills") or [])}
check("every skill is preloaded by at least one agent", used == set(skills) or (set(skills) - used) <= {"offline-service-worker"}, ", ".join(sorted(set(skills) - used)))
lines = len((REPO / "CLAUDE.md").read_text().splitlines())
check("CLAUDE.md under 200 lines", lines < 200, f"{lines} lines")

# ---- brains: model + personality, and docs/agent-brains.md agrees ----
MODELS = {"opus", "sonnet", "haiku"}
bad_models = {k: fm.get("model") for k, (fm, _) in agents.items() if fm.get("model") not in MODELS}
check("every agent sets model: opus, sonnet or haiku", not bad_models, str(bad_models))
want = {"orchestrator": "opus", "opencv-js-expert": "opus", "wasm-expert": "opus"}
check("hard-reasoning agents (orchestrator, OpenCV.js, WebAssembly) run on opus",
      all(agents[k][0].get("model") == v for k, v in want.items()))
pers = [k for k, (fm, b) in agents.items() if not re.search(r"^## Personality\n.*?first name is \*\*\w+\*\*", b, re.S | re.M)]
check("every agent file has a Personality section with its first name", not pers, ", ".join(pers))
brains = REPO / "docs/agent-brains.md"
table = {}
if brains.exists():
    for line in brains.read_text().splitlines():
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) == 6 and c[0].startswith("`"):
            table[c[0].strip("`")] = (c[1].strip("*"), c[2].strip("`"), c[5])
mism = []
for k, (fm, b) in agents.items():
    row = table.get(k)
    first = re.search(r"first name is \*\*(\w+)\*\*", b)
    if not row: mism.append(f"{k}: missing from docs/agent-brains.md"); continue
    if row[1] != fm.get("model"): mism.append(f"{k}: table says {row[1]}, file says {fm.get('model')}")
    if not first or row[0] != first.group(1): mism.append(f"{k}: name differs")
    if f"knowledge/{k}/" not in row[2]: mism.append(f"{k}: knowledge folder column wrong")
check("docs/agent-brains.md lists all 10 agents with the same name, model and knowledge folder as the agent files", not mism and len(table) == 10, "; ".join(mism))

# ---- the validator must catch mistakes ----
fm, body = sample_agent
bad = dict(fm, skills=list(skills)[:33])
check("catches > 32 preloaded skills", any("> 32" in x for x in agent_problems("print-layout-reviewer", bad, body, False)))
bad = dict(fm, skills=["no-such-skill"])
check("catches an unknown skill", any("unknown skills" in x for x in agent_problems("print-layout-reviewer", bad, body, False)))
bad_brains = {k: (dict(fm, model="inherit") if k == "wasm-expert" else fm) for k, (fm, _) in agents.items()}
check("catches an agent left on model: inherit", [k for k, fm in bad_brains.items() if fm.get("model") not in MODELS] == ["wasm-expert"])
check("catches a missing 'Before you answer' section",
      any("Before you answer" in x for x in agent_problems("print-layout-reviewer", fm, body.replace("## Before you answer", "## Notes"), False)))
sys.exit(1 if failed else 0)
