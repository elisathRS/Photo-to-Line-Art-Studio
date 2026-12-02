# Validates 01-feature-plan.yaml against the REAL ownership table in the repo's CLAUDE.md,
# then proves the checker catches three classic planning mistakes.
import re, sys, copy
from pathlib import Path
import yaml
HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
failed = 0
def check(name, ok, detail=""):
    global failed
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    failed += 0 if ok else 1

def ownership():
    """agent id → list of owned path prefixes, read from the CLAUDE.md team table."""
    owners = {}
    for line in (REPO / "CLAUDE.md").read_text().splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) != 4 or not cells[1].startswith("`"): continue
        agent = cells[1].strip("`")
        owned = re.findall(r"`([^`]+)`", cells[3])
        owned += [f"docs/{n}-" for n in re.findall(r"\bdocs/(0\d)\b", cells[3])]   # "docs/01" → docs/01-*
        owners[agent] = owned
    return owners

def owns(prefixes, f):
    return any(f == p or (p.endswith("/") and f.startswith(p)) or (p.endswith("-") and f.startswith(p)) for p in prefixes)

def problems(plan, owners):
    out, wave_of = [], {}
    for w in plan["waves"]:
        for t in w["tasks"]: wave_of[t["id"]] = w["wave"]
    for w in plan["waves"]:
        seen = {}
        for t in w["tasks"]:
            if t["owner"] not in owners: out.append(f"{t['id']}: unknown owner {t['owner']}")
            for f in t["files"]:
                if not owns(owners.get(t["owner"], []), f): out.append(f"{t['id']}: {t['owner']} does not own {f}")
                if f in seen: out.append(f"wave {w['wave']}: {f} edited by both {seen[f]} and {t['id']}")
                seen[f] = t["id"]
            for d in t.get("depends_on", []):
                if d not in wave_of: out.append(f"{t['id']}: unknown dependency {d}")
                elif wave_of[d] >= w["wave"]: out.append(f"{t['id']}: depends on {d} in the same or a later wave")
    return out

owners = ownership()
check("read 10 agents from the CLAUDE.md ownership table", len(owners) == 10, ", ".join(sorted(owners)))
plan = yaml.safe_load((HERE / "01-feature-plan.yaml").read_text())
p = problems(plan, owners)
check("the worked plan has no ownership, collision or ordering problems", not p, "; ".join(p))
check("wave 1 runs 3 experts in parallel", len(plan["waves"][0]["tasks"]) == 3)
check("the regression gate (Vera) comes before the deploy (Harbor)",
      [t["owner"] for w in plan["waves"] for t in w["tasks"]].index("qa-test-engineer") <
      [t["owner"] for w in plan["waves"] for t in w["tasks"]].index("netlify-release-engineer"))

# The checker must catch the mistakes it exists for.
bad = copy.deepcopy(plan); bad["waves"][0]["tasks"][1]["files"].append("public/js/app.js")
check("catches an expert editing a file it does not own", any("does not own public/js/app.js" in x for x in problems(bad, owners)))
bad = copy.deepcopy(plan); bad["waves"][0]["tasks"][2]["owner"] = "opencv-js-expert"; bad["waves"][0]["tasks"][2]["files"] = ["public/js/line-art.js"]
check("catches two parallel tasks editing the same file", any("edited by both" in x for x in problems(bad, owners)))
bad = copy.deepcopy(plan); bad["waves"][0]["tasks"][0]["depends_on"] = ["ui"]
check("catches a dependency on a later wave", any("same or a later wave" in x for x in problems(bad, owners)))
sys.exit(1 if failed else 0)
