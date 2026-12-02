---
name: post-deploy-verification
description: 'Checking a Netlify deploy after it goes live: headers with curl -I, SHA-256 of opencv.js, content types, CSP behaviour in a real browser, and rollback via Netlify''s deploy list. Use after every production or preview deploy.'
metadata:
  owner: Harbor (netlify-release-engineer)
  shared-with: Vera
---
# Post-deploy verification

Commands (also in docs/04 §4.6):
```bash
curl -sI https://<site>/ | grep -iE 'cache-control|content-security|content-type'
curl -sI https://<site>/vendor/opencv-4.13.0/opencv.js | grep -iE 'cache-control|content-type|content-encoding'
curl -s https://<site>/vendor/opencv-4.13.0/opencv.js | sha256sum   # must be 63366510…8aa0
```
- Then run the Playwright smoke test against the deployed URL. The engine must become ready, generate must work, and a saved page must survive a reload.
- Turn every ❓ item in docs/04 (wasm MIME, ETags, header precedence) into ✅ or a documented failure, using real responses.
- Rollback: Netlify UI → Deploys → pick the last good deploy → "Publish deploy". Record what happened in `docs/04`.
