# Deploy Previews, redirects/shadowing, rollback

**Sources**
- Netlify, *Deploy Previews*: https://docs.netlify.com/deploy/deploy-types/deploy-previews/
- Netlify, *Manage deploys* (rollbacks, locked deploys): https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/
- Netlify, *Rewrites and proxies* (shadowing): https://docs.netlify.com/manage/routing/redirects/rewrites-proxies/#shadowing
- Netlify, *Redirect options* (404, force): https://docs.netlify.com/manage/routing/redirects/redirect-options/

## Deploy Previews ✅
- "When you open a pull / merge request in a connected site repository … Netlify automatically builds a Deploy Preview". It is reachable at a unique Deploy Preview URL until the deploy is deleted.
- **Our use:** run `../examples/02-verify-deploy.sh <preview-url>` against every preview before merging. Headers are context-independent (see 01), so a green preview means green production headers.

## Shadowing and 404 ✅
- "By default, you can't shadow a URL that actually exists within the site." An existing file wins over a rewrite unless `force = true` (or `!` in `_redirects`).
- "If you add a `404.html` page to your site, it will be picked up and displayed automatically for any failed paths."
- **Our use:** we add no SPA catch-all `/* → /index.html 200`. A missing `/vendor/...` file must give a 404, not HTML with status 200. Existing files would still be served, but any typo'd path would turn into HTML, and opencv.js would then fail with a confusing syntax error (blocked by nosniff). `01-netlify-toml.test.py` checks that no catch-all redirect exists.

## Rollback ✅
- "Use the **Publish Deploy** button on the detail page of any successful deploy. This doesn't trigger a new deploy but instead publishes a previous atomic deploy that is still available to you. Rollbacks are instantaneous."
- Locked deploys: "Lock to stop auto publishing". New deploys still build but aren't published until you unlock. Use this while investigating a bad release.

## Our runbook
1. A bad deploy is detected: `02-verify-deploy.sh` fails, or users report it.
2. Deploys → last good deploy → **Publish Deploy**.
3. Lock auto publishing.
4. Rerun `02-verify-deploy.sh https://<site>.netlify.app`.
5. Fix on a branch → Deploy Preview → verify → merge → unlock.

❓ Not executed here: we have no Netlify account in this environment, so the real UI steps are documentation-only.
