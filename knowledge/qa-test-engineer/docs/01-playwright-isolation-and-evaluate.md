# Playwright: browser contexts (isolation) and page.evaluate

**Sources:**
- Playwright *Isolation*: <https://playwright.dev/docs/browser-contexts> (source <https://github.com/microsoft/playwright/blob/main/docs/src/browser-contexts.md>)
- Playwright *Evaluating JavaScript*: <https://playwright.dev/docs/evaluating> (source <https://github.com/microsoft/playwright/blob/main/docs/src/evaluating.md>)

Retrieved 2026-12-02. Installed version in this container: Playwright **1.63.0** (Chromium pre-installed; **never run `playwright install`**).

## What the docs say
- "Tests written with Playwright execute in isolated clean-slate environments called browser contexts."
- "Each test has its own local storage, session storage, cookies etc. Playwright achieves this using BrowserContexts which are equivalent to incognito-like profiles."
- Benefits: "No failure carry-over", easier debugging, and no ordering concerns when running in parallel.
- "Playwright scripts run in your Playwright environment. Your page scripts run in the browser page environment. Those environments don't intersect."
- `page.evaluate(fn)` "can run a JavaScript function in the context of the web page and bring results back". Arguments and results must be **serializable** (or JSHandles).

## How we apply it
- **One new context per test that touches storage.** A fresh context means an empty IndexedDB, so tests can't leak saved pages into each other.
- Two pages in **one** context behave like two tabs of the same user. Use that for blocked-upgrade and multi-tab tests.
- Read results out of the page as plain data (numbers, strings, arrays). For images, return counts and percentages, not `ImageData`.
- 🧪 `../examples/01-idb-persists-across-reload.pw.mjs`:
  - save → reload → pages still listed;
  - a second tab sees them;
  - a new context is empty.
