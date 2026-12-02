# Storage quotas, eviction, estimate() and persist()

**Sources:**
- MDN *Storage quotas and eviction criteria*: <https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria>
- MDN *StorageManager: estimate()*: <https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate>
- MDN *StorageManager: persist()*: <https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- Two storage modes:
  - **Best-effort** (the default) "persists as long as the origin is below its quota, the device has enough storage space, and the user doesn't choose to delete the data".
  - **Persistent** data "is only evicted, or deleted, if the user chooses to".
- Opt in with `navigator.storage.persist()`. It resolves to `true` if granted. "The browser may or may not honor the request." "In Firefox … the user is notified with a UI popup." `persist()` is **not available in Web Workers**.
- `navigator.storage.estimate()` resolves to `{ usage, quota }` for the origin.
- Quotas:
  - **Chromium** (Chrome, Edge): "up to 60% of the total disk size in both persistent and best-effort modes".
  - **Firefox** best-effort: the smaller of 10 % of disk or "10 GiB, which is the *group limit*". Persistent: "up to 50% of the total disk size, capped at 8 TiB".
  - **Safari** (macOS 14 / iOS 17+): browser apps get "up to around 60% of total disk". Other apps that embed web content get ~15 %; a site saved to the Home Screen or Dock gets the browser-app quota.
  - Limits "may vary so as to avoid fingerprinting".
- **Safari proactive eviction:** "Safari proactively evicts data when cross-site tracking prevention is turned on. If an origin has no user interaction, such as click or tap, in the last seven days of browser use, its data created from script will be deleted."

## Rules we follow
- Call `navigator.storage.persist()` after the first saved page, from the main thread.
- Show usage from `estimate()` and warn at ~80 % of quota.
- Catch `QuotaExceededError` (it aborts the transaction) and offer to delete originals or old pages.
- Offer **Export library**. Safari's 7-day rule and private windows can wipe data however careful the code is.
- ❓ Not yet run: the examples don't exercise quota errors, because Chromium's quota is too large to hit in a quick test. Vera should test this with a small `--storage-quota` or a CDP override.
