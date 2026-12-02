# Caching on Netlify + Cache-Control

**Sources**
- Netlify, *Caching overview*: https://docs.netlify.com/build/caching/caching-overview/
- MDN, *Cache-Control*: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control

## Netlify's defaults ✅
- "Static asset responses on Netlify are cached on Netlify's global edge nodes and automatically invalidated whenever a deploy changes the content."
- Netlify's own CDN treats static responses "as fresh for up to one year and ignore[s] any attempts to set cache control headers with a shorter `max-age`". **That applies to the edge, not to the browser.**
- Default headers when you set none:
  ```
  Cache-Control: public, max-age=0, must-revalidate
  Netlify-CDN-Cache-Control: public, s-maxage=31536000, must-revalidate
  ```
  So browsers revalidate HTML/JS on every load, which is right for `index.html` and `app.js`.
- "All new deploys invalidate the cache for the given deploy context by default." Each Deploy Preview number has its own cache.

## MDN on `immutable` ✅
- "The `immutable` response directive indicates that the response will not be updated while it's fresh."
- "When you use a cache-busting pattern for resources and apply them to a long `max-age`, you can also add `immutable` to avoid revalidation."
- MDN's example: `Cache-Control: max-age=31536000, immutable`. "When you update the library … new content should have a new URL." This is the cache-busting pattern.

## Our policy
- **Only** the versioned path `/vendor/opencv-4.13.0/` gets `max-age=31536000, immutable`. The 10.96 MB engine downloads once per browser.
- Upgrading OpenCV means a **new folder name**, e.g. `/vendor/opencv-4.14.0/`. Never replace a file inside an existing versioned folder. Browsers would keep the old copy for a year.
- Everything else keeps Netlify's default (`max-age=0, must-revalidate`).
- `01-netlify-toml.test.py` enforces "immutable only on the versioned vendor path" 🧪.
