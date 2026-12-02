# Custom headers ([[headers]] and _headers)

**Source:** Netlify, *Custom headers*: https://docs.netlify.com/manage/routing/headers/

## What the docs say ✅
- Two ways to declare headers: a `_headers` file in the **publish directory**, or `[[headers]]` in `netlify.toml`:
  ```toml
  [[headers]]
    for = "/*"
    [headers.values]
      X-Frame-Options = "DENY"
  ```
- "Custom headers apply only to files Netlify serves from our own backing store." Proxied URLs and function responses don't get them. That's irrelevant for us, because we have neither.
- Headers "are global for all builds and cannot be scoped for specific branches or deploy contexts".
- Paths: "Wildcards (`*`) can be used at any place inside of a path segment to match any character." Placeholders (`:name`) can only start a segment, and the two can't share a segment.
- Multi-value headers: repeating a field name makes Netlify "concatenate the values of those headers into a single header".

## Our rules
| Path | Headers | Why |
|---|---|---|
| `/*` | CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` | see `04-security-headers.md` |
| `/vendor/opencv-4.13.0/*` | `Cache-Control: public, max-age=31536000, immutable` | see `03-caching.md` |

❓ **Which rule wins when two rules set the same header on one path** (e.g. both set `Cache-Control`) isn't stated on this page. Our two rules never set the same header, so the question doesn't come up. Keep it that way, or verify it on a Deploy Preview with `../examples/02-verify-deploy.sh`.

🧪 `../examples/02-verify-deploy.pw.mjs` applies these rules on a local stand-in server, using every matching rule in file order. It then runs the verification script, and Chromium loads opencv.js under the CSP: 4/4 checks pass. This emulates Netlify. It is not Netlify.
