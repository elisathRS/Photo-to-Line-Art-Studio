# Chrome DevTools: view and change IndexedDB data

**Source:** Chrome for Developers, *View and change IndexedDB data*: <https://developer.chrome.com/docs/devtools/storage/indexeddb>
(read from <https://github.com/GoogleChrome/developer.chrome.com/blob/main/site/en/docs/devtools/storage/indexeddb/index.md>). Retrieved 2026-12-02.

## What the page says
- **View:**
  - Open the **Application** panel and expand **IndexedDB**. An entry like **notes - https://mdn.github.io** means database `notes`, accessible from that origin.
  - Click a database "to see its origin and version number".
  - Click an object store "to see its key-value pairs". **Total entries** is the record count. **Key generator value** "is the next available key", shown only for key generators (our `history` store).
  - Click a cell in **Value** to expand it. Click an index to sort the store by that index.
- **Refresh:** "IndexedDB values in the Application panel do not update in real-time." Click **Refresh**, or **Refresh database** on the database view.
- **Edit:** "IndexedDB keys and values are not editable from the Application panel." Run JavaScript instead; the page recommends **Snippets**.
- **Delete:** delete a selected key-value pair, clear an object store, or delete the whole database. You can also clear all storage from the storage pane with **Clear site data**.
- **Known limitation:** "Third-party databases are not visible" (for example, inside an ad `<iframe>`).

## How we use it
- When the library won't open (docs/05, failure modes F and G), compare the **version** shown in DevTools with `DB_VERSION`.
- After a save, click **Refresh** before deciding that "nothing was saved".
- The user-facing step-by-step guide is in `docs/05-troubleshooting-hangs-devtools.md` §5.3 (owned by Vera, wording by Wren).
