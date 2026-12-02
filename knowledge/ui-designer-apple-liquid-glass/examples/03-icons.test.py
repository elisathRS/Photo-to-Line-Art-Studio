# Checks 03-icons.svg: valid XML, every icon is a <symbol> on a 24×24 grid, uses currentColor
# (theme-aware), has a <title>, and hard-codes no colours.
import re, sys, xml.etree.ElementTree as ET
from pathlib import Path
NS = {"s": "http://www.w3.org/2000/svg"}
failed = 0
def check(name, ok, detail=""):
    global failed
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    failed += 0 if ok else 1
path = Path(__file__).with_name("03-icons.svg")
root = ET.parse(path).getroot()
check("SVG parses as XML", root.tag.endswith("svg"))
symbols = root.findall("s:symbol", NS)
check("defines at least 6 icons", len(symbols) >= 6, str(len(symbols)))
for s in symbols:
    sid = s.get("id")
    check(f"{sid}: viewBox 0 0 24 24", s.get("viewBox") == "0 0 24 24")
    check(f"{sid}: stroke=currentColor, fill=none", s.get("stroke") == "currentColor" and s.get("fill") == "none")
    check(f"{sid}: has a <title>", s.find("s:title", NS) is not None and s.find("s:title", NS).text.strip() != "")
text = path.read_text()
check("no hard-coded colours (#hex or rgb())", not re.search(r'(fill|stroke)="(#|rgb)', text))
sys.exit(1 if failed else 0)
