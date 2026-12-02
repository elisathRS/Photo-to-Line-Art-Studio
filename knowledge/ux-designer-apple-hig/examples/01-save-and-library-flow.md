# Worked example 1: flow spec for "Save a page → find it in the library → print it"

This shows the format Wren writes in `docs/design/ux-flows.md`: steps, every state, the copy key for each message, and the HIG rule behind each decision. It is a design document and is not run. Its copy keys are checked by `02-copy-lint.test.mjs`.

## Entry condition
The user has a preview on screen (the engine is ready and generation has finished).

## Steps

| # | User does | App shows | HIG basis |
|---|---|---|---|
| 1 | Taps **Save page** (primary button, bottom toolbar) | Button press state at once, then a short progress indicator on the button | Buttons: "Always include a press state". Loading: "Show something as soon as possible" |
| 2 | (nothing) | Toast `save.success` "Saved to your library" with an **Open** action; it disappears after 4 s | Feedback: "confirm that a significant action or task has completed" (saving the first page is significant) |
| 3 | Opens **Library** | Grid of thumbnails, newest first; each card shows title and date | Layout: "Order content by relative importance" |
| 4 | Swipes or uses **⋯ → Delete** | Card disappears; toast `delete.undo` "Page deleted" with **Undo** for 6 s. **No alert.** | Alerts: "Avoid displaying alerts for common, undoable actions, even when they're destructive" |
| 5 | Taps **Delete all pages** (in Settings) | Alert `deleteAll.confirm`: destructive button + Cancel | Alerts: warn for "uncommon destructive action that they can't undo"; "include a Cancel button" |
| 6 | Opens a page → **Print** | System print dialog; only the page prints (no app chrome) | Printing: "Make printing discoverable"; "present a printing option only when it's possible" |

## States

| State | When | What the user sees | Copy key |
|---|---|---|---|
| Empty library | First run, no pages | One sentence plus two buttons: *Choose photo* and *Use camera* | `library.empty` |
| Saving | Step 1 | Progress on the button; other controls stay usable | `save.inProgress` |
| Storage nearly full | `estimate()` > 80 % | Non-blocking banner with a **Manage storage** button | `storage.nearlyFull` |
| Storage full | `QuotaExceededError` | Inline error near the Save button | `error.storageFull` |
| Library blocked | `onblocked` during upgrade | Banner; continues by itself once the other tab closes | `error.dbBlocked` |
| Private window | Detected or suspected | Info banner with an **Export** action | `info.privateWindow` |

## Accessibility notes for this flow
- The toast is announced through `aria-live="polite"`, and its Undo button can be reached by keyboard before it disappears. Keyboard focus pauses the timer.
- Print is disabled (`aria-disabled`, dimmed) while there is no page to print.
- Each library card is one link labelled with its title and date ("Coloring page: Luna the cat, 2 Dec").
