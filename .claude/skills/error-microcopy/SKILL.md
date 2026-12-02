---
name: error-microcopy
description: 'Writing user-facing messages that name the fix: engine loading failure, timeouts, blocked database upgrades, storage full, camera denied, unsupported image. Use whenever code surfaces an error, warning or empty state to the user.'
metadata:
  owner: Wren (ux-designer-apple-hig)
  shared-with: Iris, Forge, Ledger, Loom
---
# Error microcopy

Rule: **what happened + what to do**, in plain words, with one action button. No error codes in the main text (put them in "Details").

| Situation (docs/05) | Message | Action |
|---|---|---|
| A: engine didn't load | "The drawing engine didn't load. Check your connection and try again." | Retry |
| C: job timed out | "This photo is taking too long. Try a smaller photo or reset the engine." | Reset engine |
| F: blocked upgrade | "Another tab of Line-Art Studio is using an older version of your library. Close it and this page will continue." | none (auto-continue) |
| G: VersionError | "Your library was updated in a newer version. Reload to continue." | Reload |
| H: storage full | "Your device is out of space for new pages. Delete old pages or originals to make room." | Manage storage |
| I: Incognito | "Pages saved in a private window are deleted when you close it." | Export |
| Camera denied | "Camera access is off. Allow it in your browser settings, or choose a photo instead." | Choose photo |
| Decode failure | "This file type can't be opened here. Try a JPEG or PNG." | Choose photo |

Wren owns the wording. Engineers own the triggers and propose new cases.
