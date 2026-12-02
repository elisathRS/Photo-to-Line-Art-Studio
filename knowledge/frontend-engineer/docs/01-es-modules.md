# JavaScript modules in the browser (and why the worker is not one)

**Source:** MDN *JavaScript modules*: <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules> (read from <https://github.com/mdn/content>). Retrieved 2026-12-02.

## What the docs say
- Modules "are automatically in strict mode, and you can only use `import` and `export` statements in modules".
- In HTML, mark a module with `<script type="module" src="...">`. "The file extension doesn't matter on the web — JavaScript is identified by the `Content-Type` header, and modules are identified by the `type="module"` attribute."
- Dynamic `import()` "is always available, even in script environments", including classic scripts.

## How we apply it
- App code (`app.js`, `engine.js`, `db.js`) is ES modules with no bundler. Netlify serves `.js` as JavaScript; Harbor verifies the `Content-Type`.
- `cv-worker.js` is a **classic** worker, because opencv.js is loaded with `importScripts()`, which classic workers have (Forge's `knowledge/wasm-expert/docs/04-web-workers-and-transfer.md`).
- Modules need a server, so for local development run `npx serve public` (or any static server), not `file://`.
- 🧪 `../examples/02-latest-wins-preview.html` is a module script that debounces slider input and drops stale engine replies.
