# Chrome DevTools for diagnosis: memory, Application → IndexedDB / Storage

**Sources:**
- Chrome for Developers *Fix memory problems*: <https://developer.chrome.com/docs/devtools/memory-problems> (source <https://github.com/GoogleChrome/developer.chrome.com/blob/main/site/en/docs/devtools/memory-problems/index.md>)
- Chrome for Developers *View and change IndexedDB data*: <https://developer.chrome.com/docs/devtools/storage/indexeddb>
- Chrome for Developers *Application panel overview*: <https://developer.chrome.com/docs/devtools/application>

Retrieved 2026-12-02.

## What the docs say
- Memory:
  - "Use the Chrome Task Manager as a starting point to your memory issue investigation." Open it with **Shift+Esc**, or **More tools → Task manager**.
  - Right-click the header to enable **JavaScript memory**.
  - "The **Memory** column represents native memory." The JavaScript Memory column is the JS heap; watch the live number in parentheses.
  - Use heap snapshots to "identify detached DOM trees (a common cause of memory leaks)".
- IndexedDB: in Application → IndexedDB, a database shows its origin and version; a store shows its entries. Data "does not update in real-time", so click **Refresh**. Keys and values aren't editable there; use Snippets.

## How we apply it
- **Wasm leaks don't show in the JS heap.** OpenCV memory is a single Wasm `ArrayBuffer` that grows; it doesn't appear as many JS objects. Watch the tab's and the worker's memory in Task Manager, and log `cv.HEAPU8.length` in dev builds. All OpenCV examples assert that the heap stays flat.
- The failure-mode table and user steps are in `docs/05-troubleshooting-hangs-devtools.md` (owned by Vera).
