# Copy: every word the user reads

Owner: Wren. Source of truth for user-facing text. Loom pastes strings from here and must not reword them; propose changes through Atlas.

**Voice:** calm, plain, friendly to a parent or a child. Sentence case. Buttons start with a verb. No "OK", no "oops", no blame, no error codes in the main text (codes go under a "Details" disclosure). Every error says what happened, then the fix, in about 15 words. The only technical word in the app UI is "drawing engine", explained once on the How it works page.

**Name:** the app is "Line-Art Studio" in the UI (wordmark). Page title tag: "Line-Art Studio".

Evidence: wording rules ✅ `knowledge/ux-designer-apple-hig/docs/02-writing.md` and `03-alerts-and-feedback.md`. Error cases follow docs/05 §5.1 (failure modes A, C, F, G, H, I). Copy keys are not executed against a linter here; the example linter (`knowledge/ux-designer-apple-hig/examples/02-copy-lint.test.mjs`) only reads its own JSON ❓.

Kinds: toast = auto-dismiss, `aria-live="polite"`; banner = non-blocking, stays until fixed; inline = next to the control; alert = modal dialog (only for destructive, uncommon actions).

---

## 1. App chrome and navigation

| Key | Text |
|---|---|
| `nav.appName` | Line-Art Studio |
| `nav.library` | Library |
| `nav.newPage` | New page |
| `nav.help` | Help |
| `nav.skip` | Skip to content |
| `nav.howItWorks` | How it works |
| `nav.resources` | Resources |
| `nav.backToApp` | Back to Line-Art Studio |
| `nav.backToPage` | Back |
| `nav.more` | More |
| `nav.dismiss` | Dismiss (icon button on info banners; accessible name "Dismiss") |
| `nav.onThisPage` | On this page (jump list heading on How it works and Resources) |
| `nav.newTab` | Visually hidden suffix on Help links that open in a new tab (only while Adjust is open): " (opens in a new tab)" |
| `nav.otherSite` | Visually hidden suffix on external links on the static pages: " (opens another site)" |
| `nav.aboutLinks` | About (accessible name of the footer `nav` on the app and on both static pages) |

Below 480 px, `nav.newPage` and `nav.help` are icon-only; their text is the `aria-label`. External links on the static pages show `icon-external` (decorative) plus the hidden text `nav.otherSite`.

## 1b. Shared button labels

These labels appear in the "Button" column of the tables below. Loom keeps them in `copy.js` as `button.*`. Use these exact strings.

| Key | Text | Used for |
|---|---|---|
| `button.tryAgain` | Try again | Every retry (engine, save, camera busy, reset blocked, download, `error.drawFailed`) |
| `button.resetEngine` | Reset engine | `error.engineFailed`, `error.timeout`, Help |
| `button.reload` | Reload | `error.dbUpgradeStuck`, `error.versionNewer`, `error.dbOpenFailed`, `error.dbClosed` |
| `button.manageStorage` | Manage storage | `error.storageFull`, `storage.nearlyFull` |
| `button.cancel` | Cancel | Every Cancel (dialogs, alerts, reading, working). Not the slow-engine-load chip: that uses `button.hide` |
| `button.hide` | Hide | `engine.loadingSlow` chip. It only hides the chip; the engine keeps loading, so it must not say Cancel |
| `button.save` | Save | Save and Rename dialogs (the page-level action is `adjust.save`, "Save page") |
| `button.open` | Open | `save.success` toast action |
| `button.undo` | Undo | `delete.undo` toast action |
| `button.details` | Details | Disclosure under an error that holds the technical text |

Rule: a button that retries is always "Try again", never "Retry" or "OK".

## 2. Library and first run

| Key | Kind | Text | Buttons |
|---|---|---|---|
| `library.emptyTitle` | h1 when the library is empty | Turn a photo into a coloring page | none |
| `library.empty` | empty state body | Choose a photo or use your camera to start. | Choose photo, Use camera |
| `library.emptyPrivacy` | caption under empty state | Your photos stay on this device. | none |
| `library.title` | heading | Your pages | none |
| `library.count` | status | {n} pages | none |
| `library.countOne` | status | 1 page | none |
| `library.loading` | status | Opening your library… | none |
| `library.cardLabel` | card accessible name | Coloring page: {title}, {date} | none |
| `library.cardMenu` | button label | More actions for {title} | none |
| `library.sort` | caption | Newest first | none |
| `library.dropHint` | drop overlay | Drop a photo to start | none |

Card menu items: `page.open` Open, `page.rename` Rename, `page.download` Download PNG, `page.print` Print, `page.delete` Delete.

## 3. Choosing a photo and camera

| Key | Kind | Text | Buttons |
|---|---|---|---|
| `input.choose` | button | Choose photo | none |
| `input.camera` | button | Use camera | none |
| `input.dropZone` | caption (hidden when `(hover: none)`) | Or drop a photo here | none |
| `input.reading` | status | Opening your photo… | Cancel |
| `camera.title` | heading | Take a photo | none |
| `camera.starting` | status | Starting camera… | none |
| `camera.shutter` | button (accessible name) | Take photo | none |
| `camera.retake` | button | Retake | none |
| `camera.use` | button | Use this photo | none |
| `camera.close` | button (header row above the frame) | Close camera | none |
| `camera.chooseInstead` | link-button, shown once under the live view | Choose photo instead | none |
| `camera.ready` | live announcement | Camera ready | none |
| `camera.captured` | live announcement | Photo taken | none |
| `camera.videoLabel` | `aria-label` of the video | Live camera view | none |

## 4. Adjust screen

| Key | Text |
|---|---|
| `adjust.title` | Adjust your page |
| `adjust.preview` | Preview |
| `adjust.previewAlt` | Preview of your coloring page |
| `adjust.originalAlt` | Your original photo |
| `adjust.compare` | Original (the toggle's visible and accessible name; it never changes, `aria-pressed` carries the state) |
| `adjust.showingOriginal` | Showing your original photo (live announcement on toggle on) |
| `adjust.showingPage` | Showing your coloring page (live announcement on toggle off) |
| `adjust.detail` | Detail |
| `adjust.detailLow` | Fewer lines |
| `adjust.detailHigh` | More lines |
| `adjust.detailReadout` | {n} / 10 (visible readout, `aria-hidden`) |
| `adjust.detailValue` | Detail {n} of 10 (`aria-valuetext` only, never shown) |
| `adjust.thickness` | Line thickness |
| `adjust.thicknessLow` | Thin |
| `adjust.thicknessHigh` | Thick |
| `adjust.thicknessReadout` | {n} / 5 (visible readout, `aria-hidden`) |
| `adjust.thicknessValue` | Line thickness {n} of 5 (`aria-valuetext` only, never shown) |
| `adjust.style` | Style |
| `adjust.styleOutline` | Outline |
| `adjust.styleSketch` | Sketch |
| `adjust.styleBoth` | Both |
| `adjust.preset` | Preset |
| `adjust.presetPet` | Pet |
| `adjust.presetPortrait` | Portrait |
| `adjust.presetLandscape` | Landscape |
| `adjust.moreOptions` | More options (disclosure button on phones; reveals Preset and Style) |
| `adjust.printTip` | Tip: thickness 2 or more prints best for crayons. |
| `adjust.firstHint` | Move Detail to add or remove lines. |
| `adjust.save` | Save page |
| `adjust.discard` | Start over |
| `adjust.discardConfirmTitle` | Start over? |
| `adjust.discardConfirmText` | Your changes to this page will be lost. |
| `adjust.discardConfirmYes` | Start over (destructive button; the other button is Cancel) |

Preset buttons set the sliders and style. A preset chip is selected only while Detail, Thickness and Style all equal that preset's values (derived, see ux-flows §3.4); otherwise no chip is selected. There is no "Custom" chip and no spoken "Custom" value (`adjust.presetCustom` is removed). A selected preset chip shows a checkmark as well as a tint. The Style control is a segmented control: the selected segment is a raised pill, with no checkmark. On phones Preset and Style sit behind `adjust.moreOptions`.

## 5. Working, progress, done

| Key | Kind | Text | Buttons |
|---|---|---|---|
| `engine.loading` | status (header chip) | Getting the drawing engine ready… | none |
| `engine.loadingSlow` | status | Still loading. The first visit downloads about 11 MB. | Hide (`button.hide`) |
| `engine.ready` | live announcement | Drawing engine ready | none |
| `engine.waiting` | status near Generate | Waiting for the drawing engine… | none |
| `work.inProgress` | status (indeterminate) | Drawing your page… | Cancel |
| `work.updating` | status (small, preview dims) | Updating preview… | none |
| `work.cancelled` | toast | Cancelled | none |
| `work.done` | live announcement (not visual) | Your page is ready | none |
| `save.inProgress` | status | Saving… | none |
| `save.nameLabel` | field label | Name | none |
| `save.namePlaceholder` | field hint | Untitled page | none |
| `save.success` | toast (6 s, it has an action) | Saved to your library | Open |
| `save.firstPersist` | toast (first save only, if browser grants it; queued, shows after `save.success` ends; 4 s) | Your library is now kept safe on this device. | none |
| `save.newCopy` | caption in the Save dialog, only when Adjust was opened from a saved page (v1 saves a new page and keeps the old one) | This saves a new page. The first page stays in your library. | none |
| `work.drawingLabel` | accessible name of the progress bar (no visible text) | Drawing your page | none |
| `page.untitled` | fallback title in the print footer and anywhere a name is empty (same words as `save.namePlaceholder`) | Untitled page | none |

Notes: "Getting the drawing engine ready" is shown as a small status chip; the picker and library stay usable. Under 1 s the "Drawing your page…" indicator is not shown. `engine.loadingSlow` replaces `engine.loading` after 8 s with a determinate bar if the browser reports download size, otherwise indeterminate.

## 6. Page view, rename, delete, download

| Key | Kind | Text | Buttons |
|---|---|---|---|
| `page.renameTitle` | sheet title | Rename page | Save, Cancel |
| `page.renameError` | inline | Type a name to save. | none |
| `page.imageAlt` | image alt | Coloring page: {title} | none |
| `page.adjust` | More-menu item (S4; omitted if no original kept) | Adjust | none |
| `page.downloadStarted` | toast (`{title}` cut to about 30 characters with an ellipsis) | Downloading {title}.png | none |
| `delete.undo` | toast | Page deleted | Undo |
| `delete.undone` | live announcement | Page restored | none |
| `delete.undoShortcut` | visually hidden description of the delete toast (`aria-describedby`) | To undo from the keyboard, press Ctrl+Z (Cmd+Z on a Mac). | none |
| `page.notFound` | toast, when a link or old tab points at a page that is gone | That page isn't in your library any more. | none |

Single delete never uses an alert. The toast stays 6 s; keyboard focus on it pauses the timer. Announce the deletion once: the toast region does it, so no second `announce()` call with the same words.

## 7. Print

| Key | Text |
|---|---|
| `print.button` | Print |
| `print.title` | Print page |
| `print.paper` | Paper size |
| `print.paperA4` | A4 |
| `print.paperLetter` | Letter |
| `print.orientation` | Orientation |
| `print.orientationAuto` | Automatic |
| `print.orientationPortrait` | Portrait |
| `print.orientationLandscape` | Landscape |
| `print.go` | Print |
| `print.hint` | Only the coloring page prints. |
| `print.thinWarning` | These lines are thin and may be faint on paper. Thickness 2 or more prints best. |
| `print.disabled` | Save or open a page to print. (Shown as visible text beside a Print button that has to stay on screen; otherwise Print is not rendered when there is no page.) |
| `print.footer` | {title}, made with Line-Art Studio |

`print.go` opens the browser's print dialog. The footer line is small type under the image and is on by default in v1 (see ux-flows §7); there is no setting for it.

## 8. Errors (what happened + the fix)

Each error has one primary button. "Details" (`button.details`) is a disclosure under the message for technical text. An error is shown as an inline block or a banner, never only as a toast: a toast lasts 4 s and may be missed. Use the key that matches the failed action. Do not reuse `error.saveFailed` for a delete, a rename or a print, and do not reuse `error.unsupportedFile` when the photo was fine.

| Key | Docs/05 | Kind | Text | Button |
|---|---|---|---|---|
| `error.engineLoad` | A | banner | The drawing engine didn't load. Check your connection and try again. | Try again |
| `error.engineLoadOffline` | A | banner | You're offline, so the drawing engine can't load. Connect and try again. | Try again |
| `error.engineTimeout` | A | banner | The drawing engine is taking too long to load. Check your connection and try again. | Try again |
| `error.engineFailed` | C | inline | The drawing engine stopped. Reset it and try again. | Reset engine |
| `error.timeout` | C | inline | This photo is taking too long. Try a smaller photo or reset the engine. | Reset engine |
| `error.drawFailed` | opencv / pipeline error | inline in the preview area | We couldn't draw this photo with these settings. Try different settings or another photo. | Try again (`button.tryAgain`) |
| `error.unsupportedFile` | decode | inline | This file can't be opened here. Choose a JPEG or PNG photo. | Choose photo |
| `error.photoTooBig` | E | inline | This photo is too large to open. Choose a smaller one. | Choose photo |
| `error.cameraDenied` | camera | inline | Camera access is off. Allow it in your browser settings, or choose a photo instead. | Choose photo |
| `error.cameraNone` | camera | inline | No camera found. Choose a photo instead. | Choose photo |
| `error.cameraInUse` | camera | inline | The camera is busy in another app. Close that app and try again. | Try again |
| `error.storageFull` | H | inline (near Save) | There's no space left for new pages. Delete old pages or originals to make room. | Manage storage |
| `error.saveFailed` | K | inline | Your page wasn't saved. Try again. | Try again |
| `error.dbBlocked` | F | banner, `role="status"` | Another Line-Art Studio tab is open. Close it to continue. | none (continues by itself) |
| `error.dbUpgradeStuck` | F | banner | Your library can't update yet. Close other Line-Art Studio tabs, then reload. | Reload |
| `error.dbResetBlocked` | F | inline in dialog | Another tab is still open. Close other Line-Art Studio tabs, then try again. | Try again |
| `error.versionNewer` | G | banner | Your library was updated by a newer version of the app. Reload to continue. | Reload |
| `error.dbOpenFailed` | G/I | banner | Your library couldn't open. Reload the page. | Reload |
| `error.dbClosed` | I | banner | Your library closed unexpectedly. Reload to reconnect. | Reload |
| `error.downloadFailed` | n/a | inline | The file couldn't be downloaded. Try again. | Try again |
| `error.deleteFailed` | n/a | inline (library, or `page-error` on S4) | The page couldn't be deleted. Try again. | Try again |
| `error.renameFailed` | n/a | inline in the Rename dialog | The new name wasn't saved. Try again. | Try again |
| `error.printFailed` | n/a | inline | This page couldn't be opened for printing. Try again. | Try again |
| `error.originalMissing` | n/a | inline on S4 (Adjust from a saved page) | The original photo couldn't be opened. Choose a photo to start a new page. | Choose photo |
| `error.originalsDeleteFailed` | n/a | inline in Storage | The photos couldn't be deleted. Try again. | Try again |
| `reset.failed` | F | inline in the Reset alert | App data couldn't be reset. Reload the page and try again. | Try again |
| `nojs.message` | n/a | `<noscript>` block on `/` | Line-Art Studio needs JavaScript. Turn it on in your browser settings, then reload. | none |
| `error.importFailed` | n/a | inline | (reserved, NOT used in v1: there is no import) That backup file can't be read. Choose a backup made by Line-Art Studio. | Choose file |

`error.cameraDenied` and `error.cameraNone` appear inside the camera screen with the upload fallback right below; the camera screen never dead-ends.

`error.drawFailed` is for an error from OpenCV or the pipeline on one photo with one set of settings. The engine is still healthy, so it never offers Reset engine. Reset engine appears only for `error.timeout` and `error.engineFailed`. Try again redraws with the current settings; the sliders and the other photo button stay usable, so the text's two suggestions are both one tap away.

`error.dbBlocked` has no button because it fixes itself when the other tab closes. A silent 10 s timeout upgrades it to `error.dbUpgradeStuck` with Reload.

"Details" content (shown under the disclosure, English, for support): error name and message as the browser reports them, engine/library version, and the browser name. Never the photo.

## 9. Storage and warnings

| Key | Kind | Text | Button |
|---|---|---|---|
| `storage.nearlyFull` | banner (at about 80 % used) | Your device is almost out of space for pages. Delete old pages to keep saving. | Manage storage |
| `storage.title` | sheet title | Storage | Done |
| `storage.usage` | text | Using {used} of {total} on this device. | none |
| `storage.originals` | row | Original photos: {size} | none |
| `storage.deleteOriginals` | button | Delete original photos | none |
| `storage.originalsDeleted` | toast | Original photos deleted | Undo is not offered |
| `storage.originalsConfirmTitle` | alert title | Delete original photos? | none |
| `storage.originalsConfirmText` | alert text | Your coloring pages stay. Only the photos they came from are removed. | Delete original photos, Cancel |
| `info.privateWindow` | banner, `role="status"` (dismissible for the session) | Pages saved in a private window are deleted when you close it. Download any page you want to keep. | Dismiss (`nav.dismiss`, icon button, accessible name "Dismiss") |
| `info.safari7day` | help text only (Help page, not a banner) | Some browsers delete a site's saved data after a week without use. Download pages you want to keep. | none |
| `offline.banner` | banner, `role="status"`, dismissible | You're offline. Your library still works. | Dismiss (`nav.dismiss`) |
| `offline.back` | live announcement | Back online | none |

Export: **v1 has no library export** (orchestrator decision, Wave 2). `info.privateWindow` therefore tells people to download pages one by one, and no dialog, banner or help text may promise an export. Reserved for later, not shown in v1: `export.button` Export library, `export.working` Preparing your download…, `export.done` Download ready.

Feedback inside a modal sheet or dialog (Help, Storage, Rename, Print) is an inline status line inside that sheet, not a toast: a modal makes the rest of the page inert, so a toast outside it could be hidden from, and unreachable by, keyboard and screen-reader users. That applies to `help.engineReset` and `storage.originalsDeleted`.

Toast timing: 4 s, or 6 s when the toast has an action (Open, Undo). Hover or keyboard focus pauses the timer. One toast shows at a time; the rest queue. `{title}` in any toast is cut to about 30 characters with an ellipsis. A toast never carries the only copy of important information.

## 10. Help and Reset app data

Help opens from the header (`nav.help`) as a bottom sheet under 900 px and a centred dialog above, one at a time, closed with Done or Esc. Storage replaces Help's content in place with a Back button (`nav.backToPage`, "Back"). Save, Rename and Print are centred dialogs at all widths. Dialogs and alerts use solid surfaces.

| Key | Text |
|---|---|
| `help.title` | Help |
| `help.howLink` | How it works |
| `help.resourcesLink` | Resources |
| `help.done` | Done |
| `help.storageRow` | Storage |
| `help.troubleHeading` | Trouble? |
| `help.troubleEngine` | Drawing engine stuck? Reset it. |
| `help.resetEngine` | Reset engine |
| `help.engineReset` | Drawing engine reset (toast) |
| `help.reload` | Reload library |
| `help.dangerHeading` | Reset app data |
| `help.resetExplain` | Deletes every saved page and photo from this device and returns the app to how it was on day one. |
| `help.reset` | Reset app data |

Reset confirmation alert (destructive, uncommon, irreversible, so an alert is right):

| Key | Text |
|---|---|
| `reset.title` | Reset app data? |
| `reset.text` | This deletes your whole library and all settings from this device. You can't undo this. Photos and pages are not stored anywhere else. |
| `reset.tip` | Tip: download pages you want to keep first. |
| `reset.confirm` | Reset app data |
| `reset.cancel` | Cancel |
| `reset.working` | Resetting… |
| `reset.blocked` | Another tab is still open. Close other Line-Art Studio tabs. |
| `reset.blockedQueued` | The reset is waiting and will finish by itself when those tabs close. It can't be cancelled now. |
| `reset.done` | App data reset. Your library is empty. |

Buttons: destructive "Reset app data" (destructive style, never the default focus), "Cancel" (default focus). If the database delete is blocked by another tab, the dialog stays open and shows one inline status line, `reset.blocked` followed by `reset.blockedQueued` (separated by a space, `role="alert"`). The primary button becomes "Try again". Because the delete is already queued and cannot be taken back, Cancel is disabled and Esc does nothing in this state; `reset.blockedQueued` says why. Before the delete is blocked, Esc cancels. After success: toast `reset.done`, focus moves to the empty library heading.

## 11. "How it works" page (public/how-it-works.html)

Document title: "How it works - Line-Art Studio". Heading order: one h1, h2 per section. Top: link `nav.backToApp`. Plain words first; the technical name follows in brackets.

**h1:** How it works

**Intro:** Line-Art Studio turns a photo into a black-and-white page you can print and color. It all happens inside your browser. Your photos never leave your device.

**h2: Your photo stays with you**
Nothing is uploaded. There is no account, no server that receives your pictures, and no key to sign in with. When you choose a photo or take one with your camera, it is opened in this page and nowhere else. The site only sends you the app itself, once.

**h2: Step 1. Choose or take a photo**
Pick a photo from your device, drop one onto the page, or use your camera. A pet, a portrait or a landscape works well. A photo with a clear subject makes the best coloring page.

**h2: Step 2. Draw the lines**
The app finds the edges in your photo and draws them as black lines on white paper. Detail changes how many lines appear. Line thickness changes how bold they are. Pet, Portrait and Landscape presets give you a good place to start.

**h2: The drawing engine (OpenCV.js)**
The line drawing is done by OpenCV, a well-known free library for working with images. The browser version is called OpenCV.js. It is a large file, about 11 MB, so the first visit takes a little longer. After that your browser keeps a copy.

**h2: Why it is fast (WebAssembly)**
OpenCV was written in a language that browsers don't run directly. WebAssembly lets the browser run that code at close to native speed, safely, inside the page.

**h2: Why the page never freezes (Web Worker)**
Drawing the lines is heavy work. A Web Worker is a helper that does it in the background, so you can keep scrolling, renaming and browsing while a page is being drawn. If it gets stuck, Reset engine starts a fresh helper.

**h2: Where your pages are kept (IndexedDB)**
Saved pages live in IndexedDB, a small database built into your browser. It keeps your library after you close the tab or restart your computer. It is stored only on this device and in this browser, so another browser or computer won't see it.

**h2: Keep a copy of pages you love**
Browsers can clear saved data if you clear your history, use a private window, or run low on space. Download a page as a PNG to keep a copy.

**h2: Printing**
Choose Print, pick A4 or Letter, and only the coloring page prints. Lines at thickness 2 or more are easier for crayons.

**Footer links:** Resources (`nav.resources`), Back to Line-Art Studio (`nav.backToApp`).

## 12. "Resources" page (public/resources.html)

Document title: "Resources - Line-Art Studio". Top: link `nav.backToApp`. Each link text is descriptive (no "click here"), each opens in the same tab; external links add the visually hidden text " (opens another site)" and rel="noopener". URL provenance: ✅ = appears in the repo's docs or knowledge notes; ❓ = standard page of the official site, composed from the site's URL pattern and not opened by Wren, so Vera should check them with the link check before release.

The page has 33 links in 9 groups (7, 4, 4, 4, 4, 1, 5, 2, 2). If a link is added or removed, change this sentence and the count in `ux-flows.md` §2.

**h1:** Resources
**Intro:** The tools and guides this app is built on.

**h2: OpenCV.js (the drawing engine)**
- OpenCV.js tutorials, start here ❓: https://docs.opencv.org/4.13.0/d5/d10/tutorial_js_root.html. All the official OpenCV.js tutorials in one place.
- Using OpenCV.js ✅: https://docs.opencv.org/4.13.0/d0/d84/tutorial_js_usage.html. How to load OpenCV.js on a web page.
- opencv.js 4.13.0 download ✅: https://docs.opencv.org/4.13.0/opencv.js. The single file this app uses (about 11 MB).
- Basic operations (images and memory) ✅: https://docs.opencv.org/4.13.0/de/d06/tutorial_js_basic_ops.html. Why every image must be freed after use.
- Canny edge detection ✅: https://docs.opencv.org/4.13.0/d7/de1/tutorial_js_canny.html. How outlines are found.
- Image thresholding ✅: https://docs.opencv.org/4.13.0/d7/dd0/tutorial_js_thresholding.html. How the sketch style is made.
- OpenCV on GitHub ✅: https://github.com/opencv/opencv. The source code of OpenCV.

**h2: WebAssembly**
- WebAssembly home page ✅: https://webassembly.org/. What WebAssembly is and who builds it.
- WebAssembly concepts (MDN) ✅: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts. A plain explanation of the main ideas.
- Loading and running WebAssembly (MDN) ✅: https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Loading_and_running. How browsers start a WebAssembly module.
- Emscripten, the tool that compiled OpenCV ✅: https://emscripten.org/docs/api_reference/module.html#Module.onRuntimeInitialized. How the engine tells the page it is ready.

**h2: Web Workers**
- Using Web Workers (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers. Background helpers that keep the page responsive.
- Transferable objects (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects. How big images move to the worker without copying.
- OffscreenCanvas (MDN) ❓: https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas. Drawing images away from the page.
- OffscreenCanvas convertToBlob (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas/convertToBlob. How a finished page becomes a PNG file.

**h2: Saving pages in your browser**
- IndexedDB API (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API. The built-in database that keeps your library.
- Using IndexedDB (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB. A step-by-step guide.
- Storage quotas and eviction (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria. How much a site can save, and when browsers clear it.
- View and change IndexedDB data in Chrome DevTools ✅: https://developer.chrome.com/docs/devtools/storage/indexeddb. How to look inside your library, or clear it.

**h2: Photos and camera**
- getUserMedia (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia. How a page asks to use your camera.
- File input (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file. How choosing a photo works.
- Secure contexts (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts. Why the camera needs a secure (https) page.
- createImageBitmap (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/API/Window/createImageBitmap. How photos are opened quickly.

**h2: Printing**
- The @page rule (MDN) ✅: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@page. How paper size and margins are set.

**h2: Hosting on Netlify**
- Netlify headers ✅: https://docs.netlify.com/manage/routing/headers/. How the site sets its response headers.
- Netlify file-based configuration ✅: https://docs.netlify.com/build/configure-builds/file-based-configuration/. The netlify.toml file.
- Netlify caching overview ✅: https://docs.netlify.com/build/caching/caching-overview/. Why the engine is downloaded only once.
- Netlify deploy overview ✅: https://docs.netlify.com/deploy/deploy-overview/. How the site is published.
- Netlify Content Security Policy ✅: https://docs.netlify.com/manage/security/content-security-policy/. How the site restricts what code can run.

**h2: Design and accessibility**
- Apple Human Interface Guidelines ✅: https://developer.apple.com/design/human-interface-guidelines. The design principles that shaped the app (a style influence; this app uses no Apple images or symbols).
- Web Content Accessibility Guidelines 2.2 ❓: https://www.w3.org/TR/WCAG22/. The contrast and keyboard rules the app aims to meet.

**h2: This project**
- Line-Art Studio on GitHub ✅ (given in the v1 brief): https://github.com/elisathrs/photo-to-line-art-studio. The source code and the research notes.
- Research notes in the repository ❓: https://github.com/elisathrs/photo-to-line-art-studio/blob/main/docs/README.md. How the engine, worker, storage and deploy were tested. Link path assumes the default branch is main.

**Footer links:** How it works (`nav.howItWorks`), Back to Line-Art Studio (`nav.backToApp`).

## 13. Alt text and accessible names (collected)

| Where | Text |
|---|---|
| Library card image | Empty alt (`alt=""`): the card link already says "Coloring page: {title}, {date}", so a second description would be read twice. The S4 image uses `page.imageAlt`. |
| Library card link | Coloring page: {title}, {date} |
| Preview | Preview of your coloring page |
| Original (compare) | Your original photo |
| Camera video | Live camera view |
| Detail slider | Detail (value text "Detail 6 of 10") |
| Thickness slider | Line thickness (value text "Line thickness 3 of 5") |
| Progress | Drawing your page |
| Icon-only buttons | Always carry an `aria-label` equal to the matching label above (Take photo, Close camera, More actions for {title}) |
| Toast region | `role="status"` (polite); Undo is a real button |
| Blocking banners | `role="alert"` only for errors the user must act on (error.engineLoad, error.engineTimeout, error.dbUpgradeStuck, error.versionNewer, error.dbOpenFailed, error.dbClosed); other banners, including `storage.nearlyFull` (a warning that would otherwise interrupt every start-up), use `role="status"` |
| Status lines inside dialogs | An error line that appears after an action (`reset.blocked`, `reset.failed`, `error.saveFailed`) uses `role="alert"`. A confirmation line (`help.engineReset`, `storage.originalsDeleted`, `save.inProgress`) is `role="status"` and is also passed to the live region, because a region that goes from hidden to shown is not reliably announced. |
