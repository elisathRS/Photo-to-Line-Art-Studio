#!/usr/bin/env python3
"""Serve the static site locally with the header rules from netlify.toml.

Owner: Harbor (netlify-release-engineer). Stdlib only; needs Python 3.11+ for tomllib.

What it emulates (so you can test real headers locally, e.g. with curl -I):
- [[headers]] rules from netlify.toml, applied in file order; a later rule wins for the same header name.
- Netlify's default Cache-Control (public, max-age=0, must-revalidate) when no rule sets one.
- No SPA fallback: a missing file returns 404.
- A directory serves its index.html.

What it does NOT emulate: ETag/304, compression, redirects, Deploy Previews. Those need Netlify itself (docs/04).

Usage:
  python3 scripts/serve-local.py                 # serves <publish dir> from netlify.toml on 127.0.0.1:8888
  python3 scripts/serve-local.py --port 8899
  curl -I http://127.0.0.1:8888/vendor/opencv-4.13.0/opencv.js
"""
import argparse
import mimetypes
import posixpath
import re
import sys
import tomllib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

REPO = Path(__file__).resolve().parent.parent
NETLIFY_DEFAULT_CACHE_CONTROL = "public, max-age=0, must-revalidate"

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript",
    ".mjs": "application/javascript",
    ".wasm": "application/wasm",
    ".json": "application/json",
    ".webmanifest": "application/manifest+json",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
}


def load_config(path):
    with open(path, "rb") as fh:
        return tomllib.load(fh)


def build_rules(cfg):
    """Return [(pattern, regex, values)] in file order. Netlify '*' matches any characters."""
    rules = []
    for rule in cfg.get("headers", []):
        pattern = rule["for"]
        regex = re.compile("^" + ".*".join(re.escape(part) for part in pattern.split("*")) + "$")
        rules.append((pattern, regex, rule.get("values", {})))
    return rules


def headers_for(path, rules):
    """Header values from every matching rule, in file order. Keys are lower-cased for merging."""
    merged = {}
    for _pattern, regex, values in rules:
        if regex.match(path):
            for name, value in values.items():
                merged[name.lower()] = (name, value)
    return merged


def resolve_file(root, url_path):
    rel = posixpath.normpath("/" + unquote(url_path)).lstrip("/")
    target = (root / rel).resolve()
    if target != root and root not in target.parents:
        return None  # path escapes the publish directory
    if target.is_dir():
        target = target / "index.html"
    return target if target.is_file() else None


class Handler(BaseHTTPRequestHandler):
    server_version = "serve-local"
    sys_version = ""

    def do_GET(self):
        self._respond(send_body=True)

    def do_HEAD(self):
        self._respond(send_body=False)

    def _respond(self, send_body):
        path = urlsplit(self.path).path
        target = resolve_file(self.server.root, path)
        if target is None:
            status = 404
            body = b"Not Found\n"
            defaults = {"Content-Type": "text/plain; charset=utf-8"}
        else:
            status = 200
            body = target.read_bytes()
            ctype = CONTENT_TYPES.get(target.suffix.lower()) or mimetypes.guess_type(target.name)[0]
            defaults = {"Content-Type": ctype or "application/octet-stream"}

        # Netlify default first, then the netlify.toml rules on top (they win per header name).
        merged = {"cache-control": ("Cache-Control", NETLIFY_DEFAULT_CACHE_CONTROL)}
        merged.update({k.lower(): (k, v) for k, v in defaults.items()})
        merged.update(headers_for(path, self.server.rules))

        self.send_response(status)
        for _key, (name, value) in merged.items():
            self.send_header(name, value)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if send_body:
            self.wfile.write(body)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))


def main():
    parser = argparse.ArgumentParser(description="Serve the site with netlify.toml headers (local emulation).")
    parser.add_argument("--config", default=str(REPO / "netlify.toml"), help="path to netlify.toml")
    parser.add_argument("--root", help="directory to serve (default: [build] publish from netlify.toml)")
    parser.add_argument("--host", default="127.0.0.1", help="bind address (default 127.0.0.1: a secure context)")
    parser.add_argument("--port", type=int, default=8888)
    args = parser.parse_args()

    cfg = load_config(args.config)
    root = Path(args.root) if args.root else REPO / cfg.get("build", {}).get("publish", "public")
    root = root.resolve()
    if not root.is_dir():
        sys.exit(f"serve-local: publish directory not found: {root}")

    server = ThreadingHTTPServer((args.host, args.port), Handler)
    server.root = root
    server.rules = build_rules(cfg)
    print(f"serve-local: http://{args.host}:{args.port}/ serving {root} with {len(server.rules)} header rules", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
