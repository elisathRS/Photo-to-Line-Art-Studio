# Checks 01-netlify.toml: valid TOML and the rules our deploy depends on.
import sys, tomllib
from pathlib import Path
failed = 0
def check(name, ok, detail=""):
    global failed
    print(("PASS " if ok else "FAIL ") + name + (f" — {detail}" if detail else ""))
    failed += 0 if ok else 1
cfg = tomllib.loads(Path(__file__).with_name("01-netlify.toml").read_text())
check("parses as TOML", True)
check("publish directory is public/", cfg["build"].get("publish") == "public")
check("no build command (static files only)", "command" not in cfg["build"])
rules = {h["for"]: h["values"] for h in cfg.get("headers", [])}
site = rules.get("/*", {})
csp = site.get("Content-Security-Policy", "")
check("CSP present on every page", bool(csp))
check("CSP script-src allows 'unsafe-eval' (needed by opencv.js 4.13.0)", "'unsafe-eval'" in csp.split("script-src", 1)[1].split(";")[0] if "script-src" in csp else False)
connect = csp.split("connect-src", 1)[1].split(";")[0].split() if "connect-src" in csp else []
check("connect-src is only 'self' + data: (photos stay on the device; data: for the embedded Wasm)", sorted(connect) == sorted(["'self'", "data:"]), " ".join(connect))
check("CSP allows blob: images (object-URL thumbnails)", "blob:" in csp.split("img-src", 1)[1].split(";")[0])
check("X-Content-Type-Options: nosniff", site.get("X-Content-Type-Options") == "nosniff")
check("camera allowed for our own origin only", "camera=(self)" in site.get("Permissions-Policy", ""))
vendor = rules.get("/vendor/opencv-4.13.0/*", {})
cc = vendor.get("Cache-Control", "")
check("pinned opencv.js cached for a year and immutable", "max-age=31536000" in cc and "immutable" in cc, cc)
check("immutable caching only on the versioned vendor path", all("immutable" not in v.get("Cache-Control", "") for k, v in rules.items() if k != "/vendor/opencv-4.13.0/*"))
check("no SPA catch-all redirect", not any(r.get("from") == "/*" for r in cfg.get("redirects", [])))
sys.exit(1 if failed else 0)
