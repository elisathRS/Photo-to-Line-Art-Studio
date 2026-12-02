---
name: netlify-config
description: 'Netlify static-site configuration: netlify.toml (publish dir, no build command), _headers syntax, redirects, Git-based deploys and Deploy Previews. Use when creating or changing deployment config.'
metadata:
  owner: Harbor (netlify-release-engineer)
  shared-with: Vera
---
# Netlify configuration

Verified details and links: `docs/04-netlify-deployment.md`.
```toml
[build]
  publish = "public"
  # no build command: static files served as-is
```
- Headers go in `netlify.toml` `[[headers]]` **or** `public/_headers`. Pick one place (we use `netlify.toml`) to avoid confusion. Netlify can't set `Content-Encoding`; compression is automatic.
- **No SPA catch-all redirect** (`/* /index.html 200`) unless it's needed. Shadowing means real files win, but a typo'd vendor path would then return HTML with status 200 (docs/05 A).
- Deploys: Git-based from `main`, and Deploy Previews on PRs (HTTPS URL for camera tests).
- Limits: 54,000 files per directory; 25,000 files per zip deploy.
