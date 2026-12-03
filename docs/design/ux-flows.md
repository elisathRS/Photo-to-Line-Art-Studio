# UX flows and states

Owner: Wren. This is the checklist Atlas uses for "feature complete". All text is in `docs/design/copy.md` and referenced by key. Visual tokens are Sable's (`docs/design/visual-spec.md`).

Evidence: principles ✅ `knowledge/ux-designer-apple-hig/docs/*.md` (HIG notes, retrieved 2026-12-02). Failure modes ✅ docs/05 §5.1. Worker/settings contract ✅ docs/decisions/0001. Nothing in this file has been run in a browser; Vera verifies flows (🧪 pending).

## 0. Principles applied

- One primary action per screen: Choose photo, Save page, Print. Labels are verbs.
- The image is the content; chrome recedes. Controls sit at the edges.
- Every action answers within 100 ms (pressed state, then progress or result).
- Single delete is undoable (toast, no alert). Only "Reset app data" and "Delete original photos" get a confirmation dialog.
- No start-up alerts. Start-up problems are non-blocking banners.
- Targets 44 by 44 CSS px minimum. Respect safe-area insets.
- The camera permission is requested only when the user taps Use camera.

## 1. Screens and routes

Single-page app plus two static pages.

| Id | Screen | URL | Primary action |
|---|---|---|---|
| S1 | Library (home, includes empty state) | `/` | Choose photo |
| S2 | Camera | `/` (overlay view) | Take photo |
| S3 | Adjust (new page, or editing a saved page) | `/` (view) | Save page |
| S4 | Page view (one saved page, large) | `/` (view) | Print |
| S5 | Print dialog (paper options, centred at all widths) | `/` (dialog over S4, or opened from a library card menu) | Print |
| S6 | Help (bottom sheet under 900 px, dialog above; includes Reset app data; Storage replaces its content in place) | `/` (sheet) | Done |
| S7 | How it works | `/how-it-works.html` | Back to Line-Art Studio |
| S8 | Resources | `/resources.html` | Back to Line-Art Studio |

Views inside `/` can be switched with in-memory state and the History API (so the browser Back button leaves a view, closes a sheet, or returns from S3 to S1). Loom owns the mechanism; the behavior below is the contract.

## 2. Navigation (app, How it works, Resources, and back)

```
Library (S1) -- header "Help" --> Help sheet (S6) -- "How it works" --> /how-it-works.html (S7)
                                                  -- "Resources"    --> /resources.html (S8)
S7 <--> S8 via footer links ("Resources" / "How it works")
S7 and S8 top-left link "Back to Line-Art Studio" --> /
```

- Header of S1 shows: wordmark, "New page" (when library not empty), "Help". Footer of S1 always shows two plain links, "How it works" and "Resources", so the pages are discoverable without opening a sheet.
- S7 and S8 are real pages (not sheets). Each has a skip link, the first focusable element is "Back to Line-Art Studio" (`nav.backToApp`), then the content, then footer links. The browser Back button also returns to the app; the app comes back in the state it had if no work was in progress.
- Unsaved work: v1 does not keep an unsaved preview across navigation. So from S3 the Help sheet links to S7/S8 open in a **new tab** (`target="_blank"`, `rel="noopener"`, hidden link-text suffix " (opens in a new tab)") and the work stays put. On S1 and S4 they open in the same tab. The footer links are shown on S1 only.
- S7 and S8 use the same header chrome (wordmark links to `/`) and the same theme tokens as the app.
- **Header at narrow widths (320 to 479 px):** "New page" (`nav.newPage`) and "Help" (`nav.help`) become icon-only buttons, 44 by 44 px, each with `aria-label` equal to its text (Sable supplies the icons). The engine status chip moves out of the header row into its own row directly under it, full width, so the wordmark never truncates. From 480 px up, both buttons show icon plus text and the chip sits in the header row.
- **Static pages, jump list:** Resources (S8, 33 links in 9 groups) opens with a "On this page" jump list (`nav.onThisPage`), a `nav` of in-page links to each h2, right after the intro. How it works (S7) gets the same list. Every external link shows an external-link icon (`icon-external`, decorative, `aria-hidden`) after its text, plus the hidden suffix " (opens another site)".

## 3. Main flow

### 3.1 First run and empty library (S1)

| # | User | App shows | Copy |
|---|---|---|---|
| 1 | Opens the site | Page paints at once with the wordmark, a heading, the empty state card, and a small status chip. The engine downloads in the background. No tutorial, no alert. | `library.empty`, `library.emptyPrivacy`, `engine.loading` |
| 2 | (nothing) | Library opens from IndexedDB; while opening, a skeleton in place of the grid | `library.loading` |
| 3 | Taps **Choose photo** | Native file picker (`accept="image/*"`) | `input.choose` |
| 3b | Drags a photo over the window | Full-window drop overlay | `library.dropHint` |
| 3c | Taps **Use camera** | Camera view (S2) | `input.camera` |

Empty state: the view's `h1` is `library.emptyTitle` (replacing `library.title`, which is the h1 only when the grid shows), then the short body `library.empty`, then two buttons: Choose photo (primary, prominent style) and Use camera (secondary). The drop hint `input.dropZone` sits below and is hidden when `(hover: none)` (phones and tablets can't drag from another window), so touch users never see an instruction they can't follow. The full-window drop overlay still works wherever a drop is possible.
If the library is not empty the home screen is the grid (§3.7) and a "New page" button in the header does the same as Choose photo; the empty state is not shown. **The camera must stay reachable once the library has pages** (Wave 4 review: the first build only offered Use camera in the empty state): the row under the "Your pages" heading holds a secondary button Use camera (`input.camera`, hidden when there is no camera API or the page is not a secure context). Header "New page" keeps opening the file picker.

### 3.2 Choose a photo (file picker and drag-drop)

- File picker: any `image/*`. Drag-drop: accepted anywhere on S1 and S3 (on S3 it replaces the current photo after a "Start over" style confirmation only if there are unsaved changes: a toast with Undo, `work.cancelled` is not used; see §3.5).
- Multiple files dropped: the first image is used; others ignored with no error (v1).
- Decode starts at once: status `input.reading` with Cancel if slower than 1 s. Decoding uses EXIF orientation (Loom/Forge detail).
- Failure: not an image or unreadable → `error.unsupportedFile` inline on S1 with button Choose photo. A huge photo that can't decode → `error.photoTooBig`.
- Success: go to S3 with the photo shown and the engine status visible.

### 3.3 Take a photo (S2) and permission denied

1. Tap Use camera. S2 opens with `camera.starting`; the browser's permission prompt appears now, not before.
2. Granted: a header row above the frame holds Close camera (`camera.close`, top-left, never over the video). Below it the live view (`camera.ready` announced), then a round shutter button (accessible name `camera.shutter`) and, beside or under it, one "Choose photo instead" link-button (`camera.chooseInstead`). That is the only place the fallback appears while the camera is live; it is not repeated inside the frame or in an error block while the live view is showing. (In the denied/none states the camera area is replaced by the message, and the message's own Choose photo button is then the only fallback, so it is still shown once.)
3. Shutter: freeze frame, show Retake and Use this photo. Use this photo goes to S3. Every track is stopped when leaving S2 (Loom).
4. Denied or blocked: `error.cameraDenied` inline in S2 with one button, Choose photo. No dead end; the camera area is replaced by the message.
5. No camera: `error.cameraNone`, same fallback. Camera busy: `error.cameraInUse`, button Try again.
6. Not a secure context (plain http): camera button is hidden and only Choose photo shows (no error).

Keyboard: Space/Enter on the shutter takes the photo; Esc closes S2 (when no dialog is open) and returns focus to the Use camera button that opened it, not to the page heading.

### 3.4 Adjust (S3)

**Layout.** The preview fills the view. Controls live in one docked, non-modal glass panel at the bottom (the page behind stays usable, no focus trap). There is **no separate bottom toolbar**: the primary action, Save page, is the panel's footer row, so the panel is the only thing at the bottom edge. The panel never covers more than about 45 % of the viewport height; the preview stays visible above it.

**Phones (under 900 px).** Space is tight (a full panel is about 520 px tall), so the panel shows only what most people need:
- Detail slider, Thickness slider, Save page (footer).
- A disclosure button "More options" (`adjust.moreOptions`, `aria-expanded`, `aria-controls`) that reveals Preset and Style. Closed by default on every visit; the open or closed state is remembered for the session only. When open, the panel body scrolls inside its own region; the Save page footer stays pinned and visible.
- Because Preset and Style are hidden by default, the first-run default (Pet preset, thickness at least 2) still applies and is simply not displayed until the disclosure is opened.

**900 px and wider.** Same panel as a right-hand column; Preset and Style are always shown (no disclosure), and Save page is still the panel footer.

**Controls, in tab order** (the header carries the first two):
1. "Start over" (`adjust.discard`), a text button at the header's leading edge. This is the **only** leave action on S3: there is no back chevron and no second "Back". It returns to S1. If settings were changed and nothing is saved, an alert asks first (`adjust.discardConfirmTitle`, `adjust.discardConfirmText`, destructive "Start over", Cancel); otherwise it returns at once. The browser Back button does the same as Start over, including the alert.
2. Compare toggle (`adjust.compare`, "Original"), a toggle button with `aria-pressed`, in the header's trailing edge. The label is short and constant ("Original" is 8 characters and fits the 44 px high target at 320 px width without wrapping); the pressed state changes (filled, not colour-only, plus `aria-pressed`). On: the same frame shows the original photo, polite announcement `adjust.showingOriginal`. Off: `adjust.showingPage`. It switches itself off when the user moves a slider, picks a preset or style (so they see the effect of the change), and is disabled until the first result exists. Press and hold on the preview on touch is an optional extra, never the only way; if built, the preview needs `touch-action: manipulation`, `-webkit-touch-callout: none` and `user-select: none` so a long press doesn't open the image menu or select text. Print and Save always use the coloring page, whatever the toggle shows.
3. Detail slider 1 to 10. Visible: the label "Detail", end labels "Fewer lines" and "More lines", and a short readout `adjust.detailReadout` ("6 / 10") at the trailing end of the label row. The long form `adjust.detailValue` ("Detail 6 of 10") is only the `aria-valuetext`, so the visible text is not repeated for a screen reader.
4. Thickness slider 1 to 5. Same pattern: label "Line thickness", end labels Thin and Thick, readout `adjust.thicknessReadout` ("3 / 5"), long form only in `aria-valuetext` (`adjust.thicknessValue`).
5. "More options" disclosure (phones) which reveals, in this order: Preset group (Pet, Portrait, Landscape; radio group) and Style group (Outline, Sketch, Both; radio group). On 900 px and wider these two groups come after Compare and before the sliders, as in the visual order.
6. Save page (primary), panel footer.

**Selection marks.** Preset chips show the selected preset with a checkmark plus tint (they can all be unselected, so a mark is needed). The Style group is a segmented control: the selected segment is shown as a raised pill (filled, with a visible edge), **not** a checkmark; exactly one segment is always selected, so there is no unselected state to explain. Neither is colour-only (WCAG 1.4.1: the pill's shape/elevation and the chip's checkmark carry the state).

Rules:
- Presets set detail, thickness and style (values from `LineArt.PRESETS`, Iris). Selecting one updates the sliders at once. **Selection is derived, not stored:** a chip shows as selected exactly while the current (detail, thickness, style) equals that preset's values. So it deselects on the first `input` event that makes any of the three differ (immediately, not after the 150 ms debounce), and it re-selects if the user lands back on the exact values. When nothing matches, no chip is selected; there is no "Custom" chip and no spoken "Custom" value (the key `adjust.presetCustom` is removed). Deselection is silent (no announcement; the user is on the slider). The chip's width must not change when its checkmark appears or goes (reserve the slot), so the row does not jump mid-drag.
- Library has no filter or sort in v1: newest first, shown as the caption `library.sort`.
- Default on entry: preset "Portrait" is not assumed; the app opens with the last used settings (from the `settings` store) or the Pet preset on first run, with thickness at least 2 (print tip).
- Live preview: each change schedules a regeneration after about 250 ms of no input (debounce; the first build uses 250 ms and I accept it, because the engine, not the delay, sets the speed); only the latest request matters; older results are dropped. While a regeneration runs the preview stays visible but dimmed with `work.updating`; the controls stay usable. A regeneration slower than 1 s shows the `work.inProgress` indicator with Cancel.
- Hint `adjust.firstHint` shows once next to the Detail slider the first time S3 appears, then never again.
- Tip `adjust.printTip` shows when thickness is 1.
- A preview of the original is a before/after toggle, not a slider.

### 3.5 Engine and work states on S3

| State | When | What the user sees | Can the user do other things | Copy |
|---|---|---|---|---|
| Loading engine | First visit, from first paint | Small status chip in the header; Save and sliders disabled until ready; the preview area shows the original photo and `engine.waiting` | Yes: library, rename, print saved pages, change photo, Help | `engine.loading`, `engine.waiting` |
| Loading, slow | after 8 s | Chip text changes; indeterminate or determinate bar if size is known | Same | `engine.loadingSlow` (button `button.hide`, "Hide": hides the chip, nothing else; the engine keeps loading) |
| Load timeout | 30 s without ready (docs/05 A) | Non-blocking banner at top (not an alert) | Same | `error.engineTimeout` + Try again |
| Load failed | worker error / 404 / offline | Banner | Same | `error.engineLoad` or, when `navigator.onLine === false`, `error.engineLoadOffline`; Try again reloads the worker |
| Ready | engine initialized | Chip hides after a short moment; live announcement | Yes | `engine.ready` |
| Working | A generation takes more than 1 s | Indeterminate indicator over the preview, Cancel button | Yes, except Save | `work.inProgress` |
| Cancelled | user pressed Cancel | Preview returns to the last good result (or original); sliders, Style and preset go back to that result's settings (Decision 1 below); toast | Yes | `work.cancelled` |
| Draw failed | OpenCV or pipeline error for this photo and these settings; the engine is fine | Inline message in the preview area; the last good result stays visible if there is one | Yes (sliders, change photo, Help) | `error.drawFailed` + Try again (`button.tryAgain`). No Reset engine (Decision 2 below) |
| Done | result arrives | Preview crossfades (instant under reduced motion); announce | Yes | `work.done` (live region only) |
| Job timeout | job exceeds the timeout (docs/05 C) | Inline message in the preview area with one button | Yes (change photo, Help) | `error.timeout`; Reset engine terminates and respawns the worker, then retries once the engine is ready |
| Engine crashed | worker `error`/`messageerror`/OOM (docs/05 C, D, E) | Inline message | Yes | `error.engineFailed` + Reset engine |

The load chip's button is "Hide" (`button.hide`), not Cancel: it never cancels the download (nothing to cancel for the user). Cancel at the working stage cancels the job.

**Decision 1: Cancel during drawing restores the settings.** When the user cancels a drawing, the Detail slider, Thickness slider, Style and preset selection go back to the settings of the drawing still on screen (the last good result). If there is no result yet, they go back to the entry defaults. Reason: Save stores what is shown, so the controls, the preview and the saved page must always agree. The restore is announced only by the existing `work.cancelled` toast; slider `aria-valuetext` updates silently. When Cancel disappears, focus moves to the control that held focus before the drawing started, else the Detail slider.

**Decision 2: Reset engine is offered only for a timeout or a crash.** Reset engine appears only with `error.timeout` (case C) and `error.engineFailed` (crash, OOM). An OpenCV or pipeline error on one photo gets `error.drawFailed` with Try again, because the engine is healthy, so resetting it would not fix the problem and would only make the user wait for a restart. Help keeps its own Reset engine in the Trouble section.

### 3.6 Save to library (S3 to S1/S4)

0. **Sheets and dialogs, all widths (applies to the whole file).** Save, Rename and Print are **centred dialogs** at every width (solid surface, not glass; `role="dialog"`, modal, focus trapped). Help is a **bottom sheet under 900 px** and a centred dialog from 900 px up. Storage (S6b) **replaces the Help content in place** inside the same sheet, with a Back button (`nav.backToPage`) at its top-left that returns to Help; it is not a second sheet. Alerts (Reset, Start over, Delete originals) are `alertdialog`, solid, centred. Glass is for the docked panel, header and toolbars only, never for dialogs or alerts, so text on them keeps full contrast.
1. User taps **Save page**. A centred dialog opens (one dialog) with a text field "Name" (`save.nameLabel`) prefilled with the file name without extension, or "Untitled page" (`save.namePlaceholder`), and buttons Save (primary) and Cancel. Enter in the field submits. Name max 80 characters; empty becomes "Untitled page" with no error (v1: `page.renameError` is used only on Rename).
2. Pressed state at once; the Save button shows `save.inProgress`. One transaction writes page, thumbnail and (optionally) the original (Ledger).
3. Success: dialog closes, toast `save.success` with **Open** for 6 s (toasts with an action last 6 s, others 4 s); the view returns to S1 and the new card is first (newest first). After the first-ever save the app calls `navigator.storage.persist()`; if (and only if) it resolves true, show `save.firstPersist` once, **after** `save.success` ends (see toast rules below).

**Toast rules.** One toast at a time; others wait in a queue and appear when the current one ends (so `save.firstPersist` follows `save.success`, never covers it). Timers: 4 s, or 6 s when the toast has an action (Saved has Open, so 6 s). Pointer hover and keyboard focus both pause the timer and it restarts at full length on leave. The `{title}` in toast text is truncated to about 30 characters with an ellipsis (`page.downloadStarted`); the full title stays in the library. A toast never holds the only copy of important information.
4. Failures: `error.storageFull` inline in the sheet (button Manage storage, which opens S6 Storage); `error.saveFailed` (button Try again); `error.dbBlocked` / `error.dbOpenFailed` banners as in §6. The user's preview and settings are kept on any failure.
5. Quota check: if `estimate()` is over 80 % after a save, the banner `storage.nearlyFull` appears on S1.

### 3.7 Library grid (S1)

- Grid of cards, newest first, each: thumbnail (alt `page.imageAlt`), title, date. A card is a **container** (not itself a link or button). Inside it, one link wraps the thumbnail and title (accessible name `library.cardLabel`) and a **sibling** "More actions" button (`library.cardMenu`) sits in the card corner. Nothing interactive is nested inside another interactive element.
- Card actions (menu): Open, Rename, Download PNG, Print, Delete. All reachable by keyboard; no hover-only actions (the More button is always visible).
- Open: S4 shows the page large. **Header:** Back (`nav.backToPage`, leading) and a More menu (`nav.more`, trailing) containing, in order: Rename, Adjust (re-opens S3 with the saved settings if the original was kept; the item is omitted if not), Delete (last, destructive style, undoable). **Docked bottom bar:** Print (primary) and Download PNG. From 900 px up there is no bottom bar: Print and Download PNG sit at the top of the right-hand panel, and Rename, Adjust and Delete stay in the header More menu. There is no second "More" anywhere on S4.
- Adjust from a saved page: re-opens S3 from the kept original with the saved settings. In v1, Save page creates a **new** page and the old one stays; the Save dialog says so (`save.newCopy`). Start over returns to S4.
- Rename: centred dialog with a field (`page.renameTitle`); empty name → `page.renameError`; Enter saves; Esc cancels.
- Download PNG: starts a download named `<title>.png` (illegal file characters replaced); toast `page.downloadStarted`.
- Delete: card disappears with a short animation, toast `delete.undo` with Undo for 6 s, announced politely. Undo restores the card in its place and announces `delete.undone`. **Decision (Wave 2): deletion is deferred.** The card is hidden at once, but the record is only deleted when the 6 s toast expires or is dismissed. Undo just un-hides it, so nothing has to be rewritten. If the tab is closed or reloaded inside the window, the page is still there next time (forgiving; never half-deleted). A second delete while a toast is showing commits the first one immediately and shows a new toast. Print, Download and opening a hidden page are impossible during the window because it is hidden.
- Empty after deleting the last page: the empty state returns.
- Sorting: newest first only in v1 (`library.sort` caption, not a control).

### 3.8 Print (S5, from S4 or a card menu)

**Decision (Wave 4, answers Loom's question c): Print is not on S3.** S3 has one primary action, Save page. The path is Save page, then the Open action on the toast (or Enter on the new card, which already has focus), then Print on S4. Print appears only where a saved page exists: S4 (always) and the card menu. Nothing prints an unsaved preview. When there is no page, **Print is not rendered** (it is never a dead dimmed button with a hidden reason). Where a Print button must stay visible for layout reasons it is `aria-disabled` and `print.disabled` is shown as visible text next to it, also linked by `aria-describedby`.

1. Tap Print opens the print sheet (S5): paper size A4 or Letter (radio, default from locale: Letter if the browser language region is US, CA or MX; else A4), orientation Automatic (default), Portrait, Landscape. Automatic picks from the image aspect ratio (wider than tall is landscape).
2. If the page's thickness is 1, show `print.thinWarning` inline in the sheet (not blocking).
3. Tap Print (`print.go`): Loom sets the `@page` size and orientation, then calls `window.print()`. The system dialog opens. Only the page prints: the app chrome, sheets, toasts and banners are `display:none` in `@media print`.
3b. Print always prints the coloring page, never the original photo, even if the Compare toggle is on; no dimming, dark theme or shadow reaches the paper. The footer (`print.footer`) stays on in v1 (orchestrator decision).
4. Print layout (✅ skill `print-layout`; real-printer line weight ❓ unverified): margins 12 mm, the image scaled to fit inside the margins and centered, pure black lines on white, no gray fill; title and "made with Line-Art Studio" in a small footer line (`print.footer`), 9 pt, black. The page is not stretched: aspect ratio is kept.
5. After printing or cancelling the dialog, focus returns to the Print button.

## 4. Settings and Help (S6)

Opened by the header "Help" button as a single sheet with Done: a bottom sheet under 900 px, a centred dialog from 900 px (solid, not glass). "Manage storage" swaps the content in place to Storage with a Back button; Back returns to Help; Done closes either. Contents, top to bottom:

1. Links: How it works, Resources (`help.howLink`, `help.resourcesLink`).
2. Storage row: usage text (`storage.usage`) and, if used more than 80 %, `storage.nearlyFull`. Button Manage storage opens the Storage list (S6b) with the original photos total and Delete original photos (confirm alert). v1 has no library export: nothing in Help, Storage or the Reset alert may offer or promise one. Confirmations inside a modal sheet (`help.engineReset`, `storage.originalsDeleted`) are an inline status line in the sheet, not a toast, because a modal makes the page behind it inert.
3. Trouble? section: Reset engine (toast `help.engineReset`) and Reload library.
4. Reset app data section: `help.resetExplain` and the destructive-styled button `help.reset`.

Reset app data flow:

1. Tap `help.reset`. An alert opens (`reset.title`, `reset.text`, `reset.tip`) with buttons Reset app data (destructive style, not the default) and Cancel (default focus). Esc cancels.
2. Confirm: the button shows `reset.working`; the app closes its own database connection, deletes the database (`deleteDatabase`), clears saved settings, and recreates an empty library.
3. Blocked by another tab (docs/05 F): the delete stays queued and finishes by itself when the other tab closes (then step 4 runs). The alert stays open and shows one `role="alert"` status line: `reset.blocked` + `reset.blockedQueued`. The primary button becomes Try again. Cancel is disabled and Esc is ignored in this state, because a queued delete cannot be undone and Cancel would look like an undo; the status text explains this. Requirement: when the button is re-enabled as Try again, focus is put on it (a button disabled while focused can drop focus to the dialog or page). If the delete fails outright (`reset.failed`), Cancel is enabled again. The app also listens for its own `versionchange`/close events so a second open tab of the app closes its connection and shows `error.dbClosed`.
4. Success: sheet and alert close, toast `reset.done`, S1 shows the empty state, focus moves to the S1 heading.
5. The engine cache is not touched (the 11 MB download stays); only library and settings are cleared.

## 5. Complete states checklist (feature-complete definition)

For every screen, all rows must exist and be reachable (Vera tests each).

| State | S1 Library | S2 Camera | S3 Adjust | S4 Page view | S5/S6 sheets | S7/S8 pages |
|---|---|---|---|---|---|---|
| Empty | `library.empty` | n/a | n/a (needs photo) | n/a | Storage: "0 pages" row | n/a |
| First run | no tutorial; hint only (`adjust.firstHint`) | permission asked on tap | `adjust.firstHint` | n/a | n/a | n/a |
| Loading (engine) | chip | n/a | chip, waiting | Print works (no engine needed) | n/a | n/a (static) |
| Loading (library) | skeleton + `library.loading` | n/a | n/a | skeleton | n/a | n/a |
| Busy | n/a | `camera.starting` | `work.inProgress` + Cancel | `save.inProgress` on actions | `reset.working` | n/a |
| Done | `save.success` toast | `camera.captured` | `work.done` | `page.downloadStarted` | `reset.done` | n/a |
| Error | engine/storage/db banners (copy §8) | camera errors | `error.timeout`, `error.engineFailed`, `error.unsupportedFile` | `error.downloadFailed` | `error.storageFull`, `reset.blocked` | n/a |
| Offline | `offline.banner` | works (local) | works if engine loaded; else `error.engineLoadOffline` | works | works | static pages already cached by the browser only; otherwise the browser's own offline page (no service worker in v1) |
| Storage nearly full | `storage.nearlyFull` banner | n/a | banner above toolbar | n/a | Storage row highlights | n/a |
| Storage full | n/a | n/a | `error.storageFull` in Save sheet | n/a | Manage storage | n/a |
| DB blocked | `error.dbBlocked` banner, then `error.dbUpgradeStuck` after 10 s | n/a | Save disabled with banner | read-only | Reset shows `reset.blocked` | n/a |
| Private window | `info.privateWindow` banner with Dismiss (no export in v1) | n/a | n/a | n/a | n/a | n/a |

Offline behavior: listen to the `online` and `offline` events; `offline.banner` is non-blocking and announces politely; `offline.back` is announced and the banner closes. Nothing is blocked while offline except loading the engine for the first time.

`storage.nearlyFull` is a warning with an action button and uses `role="status"`, not `alert`: it would otherwise interrupt a screen-reader user at every start-up. Save and the Storage row already say more when it matters.

Banner dismissal: info banners (`info.privateWindow`, `offline.banner`) carry a Dismiss icon button (`nav.dismiss`, 44 px, accessible name "Dismiss") and use `role="status"`. Error banners that need action have their action button and use `role="alert"`; they are not dismissible until fixed. `error.dbBlocked` is short, has no button because it resolves by itself, and uses `role="status"` (not an alert, so it isn't read out assertively at every start-up); `error.dbUpgradeStuck` after 10 s is the one with Reload and `role="alert"`.

Banner stacking: at most one banner at a time, in this priority: DB errors, engine errors, storage full/nearly full, private window, offline. Higher ones replace lower ones; lower ones return when the higher is resolved.

## 6. Error handling summary (maps docs/05 to copy)

| docs/05 | Trigger | Where | Copy | Button |
|---|---|---|---|---|
| A | engine script fails, 404, HTML served, or offline | banner | `error.engineLoad` / `error.engineLoadOffline` | Try again |
| A | no ready signal in 30 s | banner | `error.engineTimeout` | Try again |
| C | job timeout | inline on S3 | `error.timeout` | Reset engine |
| C/D/E | worker crash or OOM | inline on S3 | `error.engineFailed` | Reset engine |
| n/a | OpenCV or pipeline error on one photo; engine still healthy | inline on S3 | `error.drawFailed` | Try again |
| F | `onblocked` during open or upgrade | banner | `error.dbBlocked` (auto-continues); after 10 s `error.dbUpgradeStuck` | Reload |
| F | blocked during Reset app data | in dialog | `reset.blocked` | Try again |
| G | `VersionError` | banner | `error.versionNewer` | Reload |
| G/I | open fails or `onclose` | banner | `error.dbOpenFailed` / `error.dbClosed` | Reload |
| H | `QuotaExceededError` | inline in Save sheet | `error.storageFull` | Manage storage |
| I | Private window suspected | banner | `info.privateWindow` | Dismiss |
| K | save transaction fails | inline | `error.saveFailed` | Try again |
| decode | unsupported file | inline | `error.unsupportedFile` / `error.photoTooBig` | Choose photo |
| camera | NotAllowed / NotFound / NotReadable | inline in S2 | `error.cameraDenied` / `error.cameraNone` / `error.cameraInUse` | Choose photo / Try again |

A "Details" disclosure under each error shows the technical message (not user-blaming, no photo data).

## 7. Print and page-footer decisions (for Loom)

- Footer: `print.footer`, 9 pt, centered, black. It stays inside the page margin and is excluded when the page title is empty.
- Paper default: Letter for US/CA/MX, else A4. The choice is remembered in `settings`.
- The sheet's "Print" calls `window.print()` only after the print class and `@page` rule are applied; remove them on `afterprint`.
- A saved page prints from its stored PNG Blob, not from the preview, so quality is the same as the download.

## 8. Accessibility design (✅ HIG notes `01-accessibility.md`, WCAG 2.2 AA; not yet audited, Vera runs the audit)

### Focus order (Tab)

- **Header on every view:** Help is the last header button, so it comes after the view's own header buttons and before the content (S3: Start over, Original, Help; S4: Back, More, Help; S2: Close camera, Help). The engine chip's Hide button (only when shown) follows Help.
- **S1:** Skip to content, wordmark link, New page, Help, then banners (if any; a banner is in DOM before the grid so errors are found early), then Choose photo and Use camera (empty) or Use camera and then the grid cards in order (card link, then its More button), then footer links How it works and Resources.
- **S1 (under 480 px):** the same order; New page and Help are icon-only, with aria-labels. The status chip row follows the header.
- **S2:** Close camera (header row above the frame), video (not focusable), Take photo, Choose photo instead. After capture: Retake, Use this photo.
- **S3:** Start over, Original (compare), Help (header), Detail, Thickness, More options (phones; opens Preset then Style right after it in the tab order), Save page. At 900 px and wider: Start over, Original, Help, Preset, Style, Detail, Thickness, Save page. The preview image is not focusable. (There is no "Back" on S3.)
- **S4:** Back, More (menu: Rename, Adjust if shown, Delete), Help (header), Print, Download PNG (the bottom bar, or the right panel from 900 px; same order at every width).
- **More menu (S4):** `role="menu"` opened by the More button (`aria-haspopup`, `aria-expanded`); items Rename, Adjust (omitted if no original was kept), Delete; arrows move, Esc closes and returns focus to More; Delete is last and destructive-styled, and uses the undo toast, not an alert.
- **S7 and S8:** Skip link, Back to Line-Art Studio, "On this page" jump list, content, footer links.
- **Sheets and alerts:** focus moves to the sheet heading (or the Cancel button for the reset alert); Tab is trapped inside; Esc closes; focus returns to the control that opened it. Only one sheet at a time.
- After Delete, focus moves to the next card (or the previous, or the empty state heading). After Undo, focus moves to the restored card.
- After Save, focus moves to the new card on S1 (or the toast's Open button if the toast has focus-pause).

### Labels and roles

- Native elements: `button`, `input type="range"`, `input type="file"`, radio groups in `fieldset` with `legend` (Preset, Style, Paper size, Orientation).
- Sliders: visible label plus a short visible readout ("6 / 10"; marked `aria-hidden` so it isn't read twice), and `aria-valuetext` carrying the long form ("Detail 6 of 10"); min/max labels ("Fewer lines", "More lines") are associated through `aria-describedby`.
- Icon-only buttons carry `aria-label` (Take photo, Close camera, More actions for {title}).
- Images: alt per copy §13. The `<video>` has `aria-label` "Live camera view".
- One `h1` per view; sheets use `h2`; dialogs use `role="dialog"` or `alertdialog` with `aria-labelledby`/`aria-describedby`.
- Never colour alone: errors have an icon and text; the selected preset chip has a checkmark; the selected Style segment is a raised pill with an edge.
- Icon-only header buttons at narrow widths (New page, Help) keep their text as `aria-label`.

### Live regions (polite unless noted)

| Event | Region | Text |
|---|---|---|
| Engine ready | status | `engine.ready` |
| Work starts (over 1 s) | status | `work.inProgress` |
| Work done | status | `work.done` |
| Cancelled | status | `work.cancelled` |
| Saved | status (toast) | `save.success` |
| Deleted / restored | status (toast) | `delete.undo` / `delete.undone` |
| Camera ready / captured | status | `camera.ready` / `camera.captured` |
| Offline / back online | status | `offline.banner` / `offline.back` |
| Errors needing action | `role="alert"` (assertive) | `error.*` |

The slider changes do **not** announce results every 150 ms; the preview update announces only `work.done` after input settles (500 ms).

### Keyboard paths

- Whole flow with no mouse: Tab to Choose photo, Enter (native picker) → on S3 Tab to the presets (arrow keys move inside a radio group), sliders (Left/Right or Up/Down by 1, Home/End to min/max; the browser's native keys, nothing custom) → Save page, Enter → type the name, Enter → toast Open (Tab) → card → Enter → Print → Enter.
- Esc closes the sheet, the camera, the print sheet and the alerts. Enter activates the primary button in a sheet.
- Toasts: hover or focus on a toast pauses its timer; one toast at a time (queued); Undo is reachable by Tab and also with a keyboard shortcut Ctrl or Cmd + Z right after a delete. The toast carries a visually hidden description, `delete.undoShortcut`, linked with `aria-describedby`, so a screen-reader user hears the shortcut. Because the toast sits last in the page, Tab alone may not reach it inside 6 s on a long grid; the shortcut is the reliable keyboard path, so it must work (Wave 4 review found it did not).
- Drag-drop always has a button equivalent (Choose photo).

### Preferences

- `prefers-reduced-motion`: no crossfade or morph; sheets and toasts appear and disappear without movement; the working indicator is a static "Drawing your page…" text with a non-animated bar.
- `prefers-reduced-transparency`: solid surfaces (Sable's fallback tokens). `forced-colors`: borders and focus ring stay visible (system colors).
- `prefers-color-scheme`: theme follows; paper and ink stay white and black.
- Text can scale to 200 % without loss; layouts reflow to one column at narrow widths. Target size 44 by 44 CSS px; spacing between adjacent targets at least 8 px.
- Contrast: text 4.5:1, UI components and focus rings 3:1, measured against the busiest backdrop behind glass (Sable/Vera).

## 9. Handing over

- **Loom** needs: the copy keys in `docs/design/copy.md`; screens, tab orders and states above; nav in §2; the how-it-works and resources page text in copy §11 and §12 (public/how-it-works.html, public/resources.html).
- **Sable** needs: components to style: header with status chip, banner (info, warning, error), toast, sheet, alert dialog, capsule button (primary, secondary, destructive), radio chips with a checkmark, a segmented control (raised-pill selection, no checkmark) for Style, a disclosure button (More options), a docked panel with a pinned footer, a popover menu on S4 header, sliders with end labels and a short readout, icon-only header buttons below 480 px, an external-link icon and a jump-list nav for static pages, solid (non-glass) dialogs and alerts, library card, drop overlay, skeleton, camera shutter; the Print view uses plain black and white only.
- **Vera** tests: each row of §5; link check of the resources page (several ❓ URLs); one real printer test of thickness 1 vs 2 on A4 and Letter (❓ unverified).
- **Ledger** (via Atlas): resolved in Wave 2: v1 has no library export (no export-before-reset); single delete is deferred until the 6 s Undo toast expires (Loom implements; Ledger only needs a plain delete call). Originals optional.
- **Also needed from Sable** (used by these flows, not in the list above): text field (Save name, Rename, with inline error), popover menu (card More actions), progress bar (determinate and indeterminate, static under reduced motion), inline error block (preview, camera, sheet), small callout for hint and tip, inline status line inside sheets, full-window drop overlay.

## 10. Copy gaps and open points

- Export: not in v1 (see copy §9); the reserved `export.*` keys stay unused.
- The set of resource URLs marked ❓ in copy §12 is unverified.
