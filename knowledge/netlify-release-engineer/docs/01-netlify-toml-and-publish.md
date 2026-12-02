# netlify.toml: publish directory, no build, contexts

**Sources**
- Netlify, *File-based configuration*: https://docs.netlify.com/build/configure-builds/file-based-configuration/
- Netlify, *Deploy overview* (atomic deploys): https://docs.netlify.com/deploy/deploy-overview/

Read from the live `.md` versions of these pages on 2026-12-02.

## What the docs say ✅
- `netlify.toml` sits in the base directory (the repo root by default). "All paths configured in the `netlify.toml` should be absolute paths relative to the base directory, which is the root by default (`/`)."
- `[build]` takes `base`, `publish` and `command`. `publish` is "the publish directory". `command` is optional: without it, the publish directory is deployed exactly as committed. This is our case: **no build step**.
- Context-aware keys: "Certain keys, such as `[build]` and `[[plugins]]` but not `[[redirects]]` or `[[headers]]`, allow you to set `[context]` properties". **Headers are the same for every context**, including Deploy Previews.
- Netlify publishes a JSON schema for `netlify.toml` that editors can use to flag invalid values before you deploy.
- Atomic deploys: "your site is never in an inconsistent state while you're uploading a new deploy." Every deploy is a full, immutable snapshot.

## What this means for us
- `publish = "public"`, with no `command` and no functions. See `../examples/01-netlify.toml`.
- Because headers can't vary by context, a Deploy Preview gets exactly the production headers. That makes it a faithful test of CSP and caching.
- A TOML syntax error fails the deploy. `../examples/01-netlify-toml.test.py` parses the file with Python's `tomllib` before every push 🧪.
