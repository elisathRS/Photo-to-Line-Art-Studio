# Visual spec: Photo-to-Line-Art Studio

Owner: Sable. Tokens live in [`public/css/tokens.css`](../../public/css/tokens.css) and are the only source of values. Components (Loom, `public/css/styles.css`) read `var(--token)` and hard-code nothing except 1 px hairlines. Flows and states are Wren's ([`ux-flows.md`](ux-flows.md)); this file says how each state *looks*.

Evidence marks: ✅ docs (knowledge folder, with Apple HIG links in `knowledge/ui-designer-apple-liquid-glass/docs/`), 📏 measured, 🧪 executed, ❓ unverified. **Nothing in this file has been executed or screenshotted yet** (the design session had no shell). All contrast numbers are hand-calculated with the WCAG formula, rounded, and marked ❓ until Vera runs the check (see "Verification").

## 1. Principles

1. **The page is the hero.** The photo and the line art are opaque content on a quiet background. Glass is chrome only ✅ (HIG Materials: "Don't use Liquid Glass in the content layer"; "use sparingly").
2. **Three layers:** (a) content: canvas/paper and cards, never glass; (b) glass: toolbar, controls panel, bottom sheet, toast; (c) overlay: dialogs over a scrim. Glass never sits on glass more than one level (a glass chip inside a glass panel uses solid-tinted fills, not blur).
3. **Budget:** at most 3 blurred surfaces visible at once (toolbar + panel/sheet + toast). Never blur full-screen layers or anything that animates every frame. The dialog scrim is a plain dim layer, not a blur.
4. **Text lives on thick glass or solid.** Thin glass (toolbar) carries icons and short labels only. Anything longer than a short label sits on `--glass-fill-thick` or `--color-surface`.
5. **Fallbacks are designed first.** Every glass surface looks intentional as a solid tinted surface with the same layout (section 8).
6. **Style influence only.** No Apple fonts, glyphs, wallpapers or trademarks. The UI never says "Liquid Glass". Icons are original (section 9).

## 2. Tokens at a glance

Full list and values: `tokens.css`. Names Loom will use most:

| Group | Tokens |
|---|---|
| Type | `--font-ui`, `--text-caption` 13, `--text-small` 15, `--text-body` 17, `--text-title-3` 22, `--text-title-2` 28, `--text-title-1` 34 (px, in rem); `--leading-tight/normal/relaxed`; `--weight-regular/medium/semibold` |
| Colour | `--color-bg`, `--color-surface`, `--color-surface-sunken`, `--color-text`, `--color-text-secondary`, `--color-text-on-accent`, `--color-text-on-danger`, `--color-separator`, `--color-accent`, `--color-accent-hover/-pressed/-text/-soft`, `--color-danger` (+ `-hover/-pressed/-text/-soft`), `--color-success(-soft)`, `--color-warning(-soft)`, `--color-control-edge`, `--color-control-track`, `--color-control-fill`, `--color-paper`, `--color-ink` |
| Glass | `--glass-fill` (thin), `--glass-fill-thick`, `--glass-stroke`, `--glass-edge`, `--glass-highlight`, `--glass-filter`, `--glass-blur`, `--glass-fallback-fill`, `--scrim` |
| Shape | `--radius-xs` 6, `-s` 10, `-m` 14, `-l` 22, `-xl` 28, `-capsule` |
| Space | `--space-1..8` = 4, 8, 12, 16, 20, 24, 32, 48 px |
| Size (see 10c) | `--dialog-max`, `--dialog-max-wide`, `--toast-max`, `--toast-bottom`, `--dock-height`, `--shutter-size`, `--sheet-max-height`, `--opacity-disabled`, `--opacity-dimmed`, `--float-fill`, `--float-filter`, `--spinner-duration`, `--hover-lift` |
| Size | `--target-min` 44, `--control-height`, `--control-height-s` 36, `--icon-size` 24, `--toolbar-height` 56, `--slider-track-height` 6, `--slider-thumb-size` 28, `--panel-width` 340, `--card-min` 160, `--content-max`, `--reading-max`, `--safe-*` |
| Elevation | `--shadow-1` (cards), `--shadow-2` (glass), `--shadow-3` (dialogs), `--paper-shadow` |
| Focus | `--focus-color`, `--focus-width`, `--focus-offset`, `--focus-halo` |
| Motion | `--motion-fast` 150, `--motion-base` 200, `--motion-slow` 250 ms; `--ease-out`; `--press-scale` |
| Layers | `--z-content/-chrome/-sheet/-toast/-overlay` |

Dark mode follows the system (`prefers-color-scheme`); there is no in-app theme switch ✅ (HIG Dark Mode: "Avoid offering an app-specific appearance setting"). Breakpoint: two panes at `min-width: 900px` (media queries can't read tokens).

### The glass recipe (one rule, all fallbacks included)

```css
.glass        { background: var(--glass-fill);       border: 1px solid var(--glass-stroke);
                box-shadow: var(--glass-highlight), var(--shadow-2);
                -webkit-backdrop-filter: var(--glass-filter); backdrop-filter: var(--glass-filter); }
.glass-thick  { background: var(--glass-fill-thick); /* same border, shadow, filter */ }
```

Because the reduced-transparency, no-`backdrop-filter`, forced-colors and `html[data-glass="solid"]` routes are resolved **in the tokens**, Loom needs no `@media`/`@supports` for glass. Light: white 72 % thin / 88 % thick, blur 24 px, saturate 1.5. Dark: near-black 78 % / 90 %. These follow the skill's 55-70 % light / 45-60 % dark guide but are deliberately more opaque, because the contrast check over the worst backdrop (below) failed at 66-72 %.

## 3. Surfaces and layout

| Surface | Material | Radius | Shadow | Notes |
|---|---|---|---|---|
| Page background | `--color-bg` solid | n/a | n/a | Calm, flat. No gradients behind the paper. |
| Paper / preview canvas | `--color-paper` solid, `filter: var(--paper-filter)` | `--radius-m` | `--paper-shadow` | Never glass. Black ink `--color-ink`. Letterboxed, `object-fit: contain`. |
| Header / toolbar | `.glass` thin | `--radius-capsule` (floating) or 0 (full-width top bar) | `--shadow-2` | Height `--toolbar-height`; padding `--space-2 --space-4`; sticky, `z-index: var(--z-chrome)`, `padding-top: var(--safe-top)`. |
| Controls panel (>= 900 px) | `.glass-thick` | `--radius-l` | `--shadow-2` | Right column, width `--panel-width`; sits on the page background, so there is no photo behind it. |
| Bottom sheet (< 900 px) | `.glass-thick` | `--radius-xl` top corners only | `--shadow-3` | `padding-bottom: calc(var(--space-4) + var(--safe-bottom))`; grabber 36x5 px capsule `--color-separator`; max-height 70 vh; `z-index: var(--z-sheet)`. |
| Library card | solid `--color-surface` | `--radius-m` | `--shadow-1` | Content layer, not glass (it holds user art). |
| Toast / banner | `.glass-thick` | `--radius-l` (toast), `--radius-m` (banner) | `--shadow-2` | Bottom-centre above safe area; `z-index: var(--z-toast)`. |
| Dialog | `.glass-thick` on `--scrim` | `--radius-xl` | `--shadow-3` | Max width 420 px; `z-index: var(--z-overlay)`. |
| Static content pages | `--color-surface` card column, max `--reading-max` | `--radius-l` | `--shadow-1` | No glass except the shared header. |

Layout (✅ HIG Layout; by width, not by device): below 900 px the preview fills the top, the controls open in the bottom sheet, and the header is a single glass bar. At 900 px and above, two panes: preview left (flexible, max `--content-max`), controls panel right. Page padding `--space-4` on phones, `--space-6` wider. No horizontal scroll at 320 px or at 200 % zoom. Use rem for type and px tokens for chrome.

## 4. Typography

`--font-ui` (system stack; Apple devices show their own system font, we ship no font files ✅ HIG Typography: "don't embed system fonts"). Regular, medium and semibold only; no light weights ✅.

| Role | Size | Weight | Line height |
|---|---|---|---|
| Page title (static pages, empty state) | `--text-title-1` 34 | semibold | tight, `--tracking-title` |
| Section / dialog title | `--text-title-3` 22 | semibold | tight |
| Body, button labels | `--text-body` 17 | regular / medium (buttons) | normal |
| Secondary text, chip labels, slider values | `--text-small` 15 | medium | normal |
| Captions, card meta, helper text | `--text-caption` 13 | regular | relaxed |

Slider value readouts use `font-variant-numeric: tabular-nums` so the number doesn't jitter.

## 5. Components

All interactive controls have a hit area of at least 44x44 (`--target-min`), no hover-only actions, and the states: default, hover (pointer only), pressed, focus-visible, disabled. Press feedback appears within 100 ms (✅ HIG Feedback via `apple-hig-principles`). Suggested class names are for Loom to adopt or adapt; the tokens are the contract.

### 5.1 Focus ring (all components)

```css
:focus-visible { outline: var(--focus-width) solid var(--focus-color); outline-offset: var(--focus-offset);
                 box-shadow: 0 0 0 calc(var(--focus-width) + var(--focus-offset)) var(--focus-halo); }
```

The coloured ring is 3:1 or better against the page and thin glass (numbers in section 7). The outer halo (white in light, black in dark) keeps it visible over a busy photo. Never remove the outline; under forced colours the ring becomes `Highlight`, 3 px. Mouse clicks don't show it (`:focus-visible`).

### 5.2 Buttons

Shared: height `--control-height` (44), padding-inline `--space-5`, `--radius-capsule`, `--text-body` medium, icon (24, `currentColor`) with `--space-2` gap, transition `background-color, transform, box-shadow` over `--motion-fast` `--ease-out`. Pressed: `transform: scale(var(--press-scale))`.

| Variant | Class | Fill | Label | Edge | Use |
|---|---|---|---|---|---|
| Primary | `.btn.btn-primary` | `--color-accent` (hover `-hover`, pressed `-pressed`) | `--color-text-on-accent` | none | One per screen: Choose photo / Save page / Print. |
| Secondary | `.btn.btn-secondary` | `--color-accent-soft` over the surface | `--color-accent-text` | none | Use camera, Download, Cancel. |
| Plain (glass toolbar) | `.btn.btn-plain` | transparent; pressed `--color-accent-soft` | `--color-text` | none | Header and toolbar items. |
| Destructive | `.btn.btn-danger` | `--color-danger` (hover/pressed tokens) | `--color-text-on-danger` | none | Confirm-delete buttons inside dialogs only. |
| Destructive, quiet | `.btn.btn-danger-quiet` | `--color-danger-soft` | `--color-danger-text` | none | Delete / Reset app data trigger in lists and settings. |
| Icon-only | `.btn.btn-icon` | as plain | icon | none | 44x44 circle; needs `aria-label`. |

Disabled: `opacity: var(--opacity-disabled)`, `cursor: not-allowed`, no hover, and `aria-disabled`/`disabled` set. Disabled controls are exempt from contrast rules but must still be distinguishable by more than colour (the lower opacity does it). Busy primary button: label stays, a 20 px spinner (section 9) replaces the icon, `aria-busy="true"`. Under forced colours add `border: 1px solid ButtonText` to every `.btn` so shapes stay visible.

### 5.3 Sliders (Detail 1-10, Line thickness 1-5)

Native `<input type="range">` only (real keyboard and screen-reader behaviour). Style with `appearance: none`.
- Row: label left (`--text-small` medium, `--color-text`), value right (`--text-small`, `--color-text-secondary`, tabular), then the track full width. Row min-height `--target-min`.
- Track: height `--slider-track-height`, `--radius-capsule`, unfilled `--color-control-track` with a `1px solid var(--color-control-track-edge)` border (3:1 boundary, S-7; edge `#5c5c66` light / `#a0a0ac` dark, ❓ hand-calculated about 3.2-3.3 over the busiest thin glass), filled portion `--color-accent` (via a `--fill` custom property set by JS from `(value-min)/(max-min)`, or `linear-gradient`). 
- Thumb: `--slider-thumb-size` (28) circle, `--color-control-fill`, `1px solid var(--color-control-edge)`, `--shadow-1`. While dragging: thumb gains a faint thin-glass look (`--glass-fill-thick`, same size; no blur needed) and scale 1.0. **No animation during drag**, the preview just updates ✅ (knowledge docs/05). Hit area of the input is the full 44 px row.
- Tick marks: optional 1 px ticks every step in `--color-control-edge` at 50 % opacity (decorative).
- The preview shows a subtle `Generating…` indicator (5.9), never a blocking overlay, while the worker runs.
- Accessible text (Wren owns the copy): `aria-valuetext="Detail 6 of 10"`.

### 5.4 Segmented control (Style: Outline / Sketch / Both)

`role="radiogroup"` of native radio inputs styled as segments (not `tablist`: they set a value, they don't switch panels).
- Container: height 44, `--radius-capsule`, background `--color-surface-sunken`, padding 3 px (hairline allowed), `1px solid var(--color-control-edge)` so the shape reads in all themes and over glass.
- Segment: flex 1, min-width 72, `--text-small` medium, `--color-text`, radius capsule, transitions `background-color` over `--motion-fast`.
- Selected: `--color-control-fill` pill, `--shadow-1`, text `--color-text`. Selection is shown by the raised pill **and** `font-weight: var(--weight-semibold)`, so it isn't colour-only. The pill slides between segments over `--motion-base` `--ease-out` (disabled under reduced motion; selection then changes instantly).
- Focus ring around the segment that has focus; arrow keys move selection (native radio behaviour).
- Forced colours: selected segment `background: Highlight; color: HighlightText`.

### 5.5 Preset chips (Pet / Portrait / Landscape)

Native `<button aria-pressed>` or radio, as chips in a wrapping row, `gap: var(--space-2)`.
- Visual height `--control-height-s` (36) with `::before` padding to reach a 44 px hit area, or simply height 44 on touch (`@media (pointer: coarse)`).
- Padding-inline `--space-4`, `--radius-capsule`, `--text-small` medium, icon optional (none by default).
- Default: `--color-surface-sunken` fill, `1px solid var(--color-control-edge)`, text `--color-text`.
- Selected: `--color-accent-soft` fill, `1px solid var(--color-accent)`, text `--color-accent-text`, plus a leading 16 px check icon (so it is not colour-only).
- A chip changes the sliders and style; it is a preset, not a mode. After the user moves a slider the chip deselects (Wren decides the exact rule).

### 5.6 Before/after (compare) toggle

A two-state toggle button on the preview (`aria-pressed`), icon + label "Original", thin glass capsule floating bottom-left over the paper edge (not over the line art: keep 12 px inset), 44 px high. This is one of only two glass items that may overlap the photo; it is icon + one short word, which is within the thin-glass rule. A dim scrim isn't needed because the paper is white and the label sits on `--glass-fill` (worst case checked, section 7). Pressed state shows the original photo, in the same canvas frame, crossfade `--motion-fast`.

### 5.7 Library card

Solid content card: `--color-surface`, `--radius-m`, `--shadow-1`, overflow hidden. Grid: `repeat(auto-fill, minmax(var(--card-min), 1fr))`, `gap: var(--space-4)`.
- Thumbnail: aspect 4/5 on `--color-paper`, `object-fit: contain`, `padding: var(--space-2)`, 1 px `--color-separator` bottom hairline. Alt text "Coloring page: <title>".
- Meta row: `padding: var(--space-3)`; title `--text-small` medium, single line ellipsis; date `--text-caption` `--color-text-secondary`.
- Actions: the whole card is a `<button>`/link that opens the page. A trailing 44x44 `More` icon button opens a menu with Rename, Favorite, Print, Download, Delete (destructive item last, `--color-danger-text`). No hover-only actions: the More button is always visible.
- No Favorite and no bookmark marker in v1. Card menu items, in order: Open, Rename, Download PNG, Print, Delete (last, `--color-danger-text`, `icon-trash`).
- Hover (pointer): `--shadow-2`, `transform: translateY(var(--hover-lift))` over `--motion-fast` (token is 0 under reduced motion). Pressed: scale `--press-scale`.
- Delete / restore motion: on delete the card collapses (opacity to 0 and width/height to 0, `--motion-base` `--ease-out`) and the grid reflows; Undo reverses it. Under reduced motion both are instant (the tokens are 0 ms).
- Selected/focused: standard focus ring, outside the card.
- Empty library: no card; a centred block with a 64 px original line icon, one sentence, and the primary button.

### 5.8 Dialogs and sheets

Native `<dialog>` with `showModal()`.
- Scrim: `::backdrop { background: var(--scrim); }`. Plain dim, no blur.
- Panel: `.glass-thick`, `--radius-xl`, padding `--space-6`, max-width 420 px, width `min(420px, calc(100vw - 2 * var(--space-4)))`. Title `--text-title-3` semibold; message `--text-body`, `--color-text-secondary`.
- Buttons: stacked, full width, 44 px, on phones; inline right-aligned at >= 480 px. Order: primary/confirm first in DOM only if it's safe; for destructive dialogs, **Cancel is the default-focused, primary-looking (secondary style) button** and the destructive action is `.btn-danger`.
- Enter: opacity 0 to 1 and scale .96 to 1 over `--motion-slow` `--ease-out`, origin at the trigger. Exit `--motion-base`. Reduced motion: instant.
- Settings sheet (Reset app data): same material; at < 900 px it is a bottom sheet (section 3), above 900 px a centred dialog. Reset app data lives in a "Danger zone" group at the bottom: `.btn-danger-quiet`, then a confirm dialog with `.btn-danger`. The dialog text states what will be deleted.
- Esc closes, focus returns to the trigger (Loom/Vera).

### 5.9 Toasts and banners (loading engine / working / done / error)

Thick glass, `--radius-l`, padding `--space-3 --space-4`, max-width 480 px, icon 24 + text `--text-small` medium + optional action `.btn-plain` (Retry, Undo, Cancel). Status is conveyed by **icon + text**, never colour alone; colour appears only on the icon and a 3 px leading edge.

| State | Icon (section 9) | Icon colour | Role / live region |
|---|---|---|---|
| Loading engine | spinner | `--color-accent` | `role="status"`, `aria-live="polite"`; banner stays until ready; after timeout adds Retry |
| Working (generating) | spinner | `--color-accent` | `role="status"`; has Cancel; preview dims to 0.6 opacity only on the paper |
| Done / saved | check | `--color-success` | `role="status"`; Saved auto-dismisses after `--toast-duration-action` (6 s, it carries Open); hover/focus pauses (see 10c) |
| Error | alert | `--color-danger-text` | `role="alert"`; no auto-dismiss; shows the fix and Retry |
| Info (offline, storage nearly full) | info | `--color-warning` | `role="status"` |
| Undo (after delete) | undo | `--color-text` | action "Undo", stays `--toast-duration-action` (6 s) |

Position: a banner (loading, offline, storage) spans under the header; transient toasts stack bottom-centre, `bottom: calc(var(--space-4) + var(--safe-bottom))`, one visible at a time. Enter: translateY(8px) to 0 and fade, `--motion-base` `--ease-out`. The spinner rotates continuously (1 s linear); under reduced motion it stays static (no rotation) and the text "Working…" carries the state.

## 6. Motion

| What | Duration | Easing | Reduced motion |
|---|---|---|---|
| Press, hover, chip toggle | `--motion-fast` 150 ms | `--ease-out` | instant (0 ms), no scale |
| Segmented pill slide, toast, popover | `--motion-base` 200 ms | `--ease-out` | instant |
| Sheet and dialog morph from trigger | `--motion-slow` 250 ms | `--ease-out` | instant (opacity swap only is fine at 0 ms) |
| Slider drag | none | n/a | n/a |
| Preview refresh | crossfade `--motion-fast` | `--ease-out` | instant |

Motion only follows a user action. No parallax, no looping decoration, no animation of blurred layers per frame (spinner animates a small unblurred icon only). ✅ HIG Motion: purposeful, brief, optional.

## 7. Contrast numbers (WCAG 2.2 AA)

Method: relative luminance with the WCAG formula; glass surface = fill alpha composited over the backdrop. Worst-case backdrops tested: pure black, pure white, mid grey 119, saturated red (200,30,30). Within the tables, "worst" is the lowest of the four, which for light glass is **black**, for dark glass is **white**. All values ❓ hand-calculated (rounded to 0.1), not executed; the old example in `knowledge/.../02-contrast-over-glass.test.mjs` covers the earlier 72 %/66 % fills only.

**Why the fills changed from the example:** at light 72 %, secondary text `#4a4a52` over a black photo is about 4.4:1 (fails), accent `#0a5bd3` as text is about 3.1:1 (fails); at dark 66 %, secondary `#b8b8c2` over a white photo is about 2.7:1 (fails). Fixes: dark thin 78 % and thick 90 %, light thick 88 %, a lighter dark secondary `#d0d0d8`, a darker light secondary `#3f3f46`, and separate `--color-accent-text` (`#063d96` / `#9ac7ff`).

| Pair | Light, worst case | Dark, worst case | Need |
|---|---|---|---|
| `--color-text` on thin glass | about 9.5 (over black) | about 7.4 (over white) | 4.5 |
| `--color-text-secondary` on thin glass | about 5.3 | about 5.3 | 4.5 |
| `--color-accent-text` on thin glass | about 5.0 | about 4.7 | 4.5 |
| `--color-text` on thick glass | about 14 | about 11 | 4.5 |
| `--color-text-secondary` on thick glass | about 8 | about 8 | 4.5 |
| `--color-accent-text` on thick glass | about 7 | about 7 | 4.5 |
| `--color-danger-text` on thick glass | about 4.9 | about 5.5 | 4.5 |
| `--color-success` / `--color-warning` as text on thick glass | about 4.8 / 4.8 | about 6.6 / 7.6 | 4.5 (icons need 3) |
| Primary button label (`--color-text-on-accent` on `--color-accent`) | about 6.1 | about 7.6 | 4.5 |
| Danger button label | about 6.5 | about 7.0 | 4.5 |
| `--color-control-edge` on thin glass | about 3.3 | about 3.2 | 3 (UI component) |
| `--color-accent` as focus ring / slider fill on thin glass | about 3.1 | about 3.2 | 3 |
| Focus ring vs page `--color-bg` | about 5.4 | about 7.3 | 3 |
| Fallback: `--color-text` on `--glass-fallback-fill` | about 17 | about 15 | 4.5 |
| Fallback: `--color-text-secondary` | about 9.9 | about 11 | 4.5 |
| Secondary text on `--color-bg` | about 9.4 | about 13 | 4.5 |

Tight spots (do not weaken): focus ring and accent fill on thin glass over a black photo (3.1 against 3.0), `--color-accent-text` on dark thin glass over a white photo (4.7). Both rely on the fill opacities in tokens.css; if anyone lowers `--glass-fill` alpha, rerun the check.

**Rule against the peeve:** white text on busy glass is never used. Text colours come only from the tokens above; thin glass in light mode is white-ish with dark text; in dark mode it is near-black with light text. The compare toggle and any other glass item that overlaps the photo use thin glass with dark/light text per theme and a 1 px `--glass-edge`.

Verification needed (Vera or anyone with a shell): extend `knowledge/ui-designer-apple-liquid-glass/examples/02-contrast-over-glass.test.mjs` with the token values above (thin 0.72 / 0.78, thick 0.88 / 0.90, the four backdrops) and assert the "Need" column, then update this table from 🧪 output. Also run axe-core on the built screens.

## 8. Fallbacks and preference matrix

All of these resolve in `tokens.css`; no component code changes.

| Condition | Effect |
|---|---|
| `prefers-color-scheme: dark` | Dark tokens; paper stays white; `--paper-filter: brightness(.94)` softens the white in the UI only. Decision (not a proposal): applied to the preview, library thumbnails and the page view; **not** to the original photo, not to saved/exported/printed pixels |
| `prefers-reduced-transparency: reduce` | `--glass-filter: none`, fills become `--glass-fallback-fill` (solid `#f9f9fb` / `#1c1c20`), stroke `--glass-fallback-stroke`, no highlight, stronger scrim. MDN marks the query experimental, so also see the next two rows |
| No `backdrop-filter` support (`@supports not`) | same as above (Firefox older, etc.) |
| Test hook `html[data-glass="solid"]` | same as above; lets Vera force the fallback where the media query can't be emulated |
| `prefers-contrast: more` | Thin glass uses the thick fill, strokes become `--color-control-edge`, focus width 3 px |
| `prefers-reduced-motion: reduce` | all `--motion-*` 0 ms, `--press-scale: 1`; no spinner pulse; sliding pill and morphs are instant |
| `forced-colors: active` | System colours: `Canvas`/`CanvasText`/`Highlight`/`ButtonText`/`LinkText`; glass drops blur and shadow, gets a `CanvasText` border; Loom adds `border: 1px solid ButtonText` on buttons and chips; selection uses `Highlight` fill and a check, never colour alone |
| Print | light scheme, no glass/shadows, ink `#000` on `#fff` (see below) |

Print: tokens force a white, shadowless page. Loom's `@media print` hides `.app-chrome` and fits the image. Line weight recommendation (thickness >= 2 for crayons) is in `print-layout`, unverified on real printers ❓.

## 9. Icons (original, for `public/icons/`)

Draw rules ✅ `original-iconography` skill and HIG Icons notes (`knowledge/.../docs/04`): 24x24 viewBox, 2 px stroke, round caps and joins, `fill="none"`, `stroke="currentColor"` so they follow the theme. Match stroke weight to adjacent medium-weight text. Each icon gets a `<title>` in the sprite, and the button carries a visible label or `aria-label`; decorative icons next to a label get `aria-hidden="true"`. No text in icons. None are traced from, or modelled on, SF Symbols; they are plain geometric primitives (lines, rectangles, circles). Provide one sprite `public/icons/icons.svg` with `<symbol id="icon-NAME">` (the knowledge example `03-icons.svg` shows the format and is already original) and usage `<svg class="icon" aria-hidden="true"><use href="/icons/icons.svg#icon-camera"/></svg>`; `.icon { width: var(--icon-size); height: var(--icon-size); }`.

Path data (each inside `viewBox="0 0 24 24"`; `rx` etc. as written):

| id | Meaning | SVG content |
|---|---|---|
| `icon-camera` | Use camera | `<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>` |
| `icon-photo` | Choose photo | `<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.5"/>` |
| `icon-sliders` | Adjust (opens panel/sheet) | `<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>` |
| `icon-save` | Save page to library | `<path d="M7 4h10v16l-5-3.5L7 20z"/>` (bookmark; filled with `fill="currentColor"` for Favorite) |
| `icon-library` | Library | `<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>` |
| `icon-print` | Print | `<path d="M7 8V4h10v4M7 17H4v-8h16v8h-3"/><rect x="7" y="14" width="10" height="6"/>` |
| `icon-download` | Download PNG | `<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>` |
| `icon-trash` | Delete | `<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13"/>` |
| `icon-undo` | Undo | `<path d="M9 6L4 11l5 5"/><path d="M4 11h9.5a5.5 5.5 0 0 1 0 11H10"/>` |
| `icon-more` | More (three dots) | `<circle cx="5" cy="12" r="1.25"/><circle cx="12" cy="12" r="1.25"/><circle cx="19" cy="12" r="1.25"/>` (stroke 2 plus tiny radius reads as dots) |
| `icon-close` | Close | `<path d="M6 6l12 12M18 6L6 18"/>` |
| `icon-compare` | Before/after | `<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14M7 10v4"/>` |
| `icon-check` | Done / selected chip | `<path d="M5 12.5l4.5 4.5L19 7.5"/>` |
| `icon-alert` | Error | `<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.01"/>` |
| `icon-info` | Info (offline, storage) | `<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.01"/>` |
| `icon-settings` | Settings | `<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>` |
| `icon-chevron-left` | Back / compare handle | `<path d="M15 5l-7 7 7 7"/>` |
| `icon-plus` | New page (icon-only header button) | `<path d="M12 5v14M5 12h14"/>` |
| `icon-external` | External link marker | `<path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/>` |
| `icon-spinner` | Working (rotate 1 s linear) | `<path d="M12 3a9 9 0 1 0 9 9"/>` (three-quarter ring; the only animated icon) |
| `icon-help` | How it works | `<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.01"/>` |
| `icon-book` | Resources | `<path d="M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h9"/>` |

The existing knowledge sprite already passes `03-icons.test.py` for its 6 icons (🧪 as recorded in the knowledge folder; not rerun by me). The remaining 14 are new and ❓ not yet rendered or checked; Loom or Vera should render the sprite once and run the same test, and I will review the screenshot for optical balance (the dot glyphs `v.01` zero-length strokes need `stroke-linecap="round"` to show, which the sprite sets).

Sizes: 24 in toolbars and buttons, 20 in toasts and chips' leading icon, 16 for the check inside chips, 64 (stroke scaled to 1.5 via `stroke-width`) in empty states.

**App icon** (favicon SVG, PNG 192/512, maskable 512, apple-touch-icon 180). Concept, all flat vector, no photo, no text, no Apple hardware ✅ HIG App icons: a white rounded "page" (portrait rectangle, `rx` 12 % of width, centred, 62 % of the canvas height) on a solid `#0a5bd3` square; on the page, one continuous black 6 %-of-width line that draws a simple loop-the-loop scribble ending in a crayon tip (a diagonal capsule in `#ffb84d`) at the lower right. Maskable: keep all artwork inside the central 80 % circle and let the blue fill bleed edge to edge. `theme-color` meta: `#f2f2f7` light, `#0f0f12` dark. **Drawn:** `public/icons/app-icon.svg` (512x512, original, flat, no text). Full-bleed blue square so it doubles as the maskable source; all artwork sits inside the central 80 % circle (radius 204 px, farthest point about 199 px ❓ hand-computed). Exports for Loom: `icon-192.png`, `icon-512.png` rendered with 22 % rounded corners (`rx=112` clip) as purpose "any"; `icon-maskable-512.png` rendered from the square as is; `apple-touch-icon.png` 180 from the square (iOS rounds it itself; no transparency). Favicon: `<link rel="icon" href="/icons/app-icon.svg" type="image/svg+xml">` plus a 32 px PNG `favicon-32.png` and a 48 px `favicon.ico` fallback; at 16 and 32 px the crayon and thin details vanish, so for those sizes render only the white page and a 36 px-stroke scribble (drop the crayon); **Drawn:** `public/icons/favicon.svg` (32x32 viewBox, blue rounded tile, white page, one 2.6-unit scribble, no crayon; hand-designed for 16/32 px, ❓ not yet rendered). Nothing here has been rendered ❓.

## 10. Screen notes (what Wren's screens look like)

- **Header:** thin glass bar: wordmark (`--text-body` semibold), status chip, "New page", "Help" (see 10b and 10c). No Studio/Library tabs; How it works and Resources are footer links and Help-sheet links.
- **Photo input:** a large dashed drop zone (`1px dashed var(--color-control-edge)` is not enough for a 3:1 shape: use 2 px), `--radius-l`, `--color-surface` fill, centred title-3 headline, one sentence, then primary "Choose photo" and secondary "Use camera". Drag-over: border `--color-accent` + `--color-accent-soft` fill, no motion.
- **Camera:** live video in the paper frame (`--radius-m`), a 72 px shutter button as a capsule with a 4 px `--color-text-on-accent` ring, inside a thin-glass bar at the bottom of the frame. This is the one place glass overlaps the photo for a long time, so the bar uses `--glass-fill-thick`.
- **Preview:** paper frame centred on `--color-bg`; compare toggle (5.6); Generating indicator as a small thick-glass capsule at the top of the frame.
- **Controls panel / sheet:** order Detail, Line thickness, Style, Presets, then primary Save page. Group spacing `--space-5`, row spacing `--space-3`, 1 px `--color-separator` between groups.
- **Library:** title-2 page title, then the card grid (5.7). No filter or sort in v1 (Wren's decision); the grid is newest-first.
- **Static pages:** single reading column on `--color-surface`, h1 title-1, h2 title-3, body 17/1.45, links `--color-accent-text` underlined.

## 10b. Wave 2 additions (review of `ux-flows.md` and `copy.md`, 2026-12-02)

These **supersede** conflicting lines in sections 3, 5 and 10 above (the older text stays for history; where they differ, this section wins). All ❓ unrendered.

**Reconciled with Wren's flows**
- Header = wordmark, status chip, "New page" (hidden when library empty), "Help". No Studio/Library/How it works/Resources tabs (those are footer links on S1 and Help-sheet links). Below 480 px "New page" (icon-plus) and "Help" (icon-help) are icon-only with `aria-label`; the status chip then drops to its own row under the header.
- Controls order (visual and tab) is Wren's: Preset, Style, Detail, Thickness, tip, Save. Replaces the order in section 10.
- Favorite is out of v1 (Wren's card menu has none): no bookmark badge on cards.
- Toast timers follow Wren: Undo 6 s, Saved 6 s (not 4: it carries the Open action), hover or focus pauses. Queue toasts, one at a time.
- Style segmented control shows selection by raised pill plus semibold, **no check icon** (a check does not fit 72 px segments). Preset chips keep the check.

**Glass budget fixes** (S3 on a phone would otherwise be header + panel + compare + working capsule + toast + banner = 6 blurred surfaces)
- Only three surfaces blur: header, the docked controls panel / Help bottom sheet, and a toast.
- In-flow banners, the compare toggle, the working capsule (`work.inProgress` + Cancel, `work.updating`), menus and dialogs use **solid** `--glass-fallback-fill` with `--glass-fallback-stroke` and `--shadow-2` (class `.float-solid`). They sit on white paper or the solid page, where blur adds nothing.
- Dialogs/alerts are solid `--color-surface` on `--scrim`, never glass: an alert opened over the Help sheet would otherwise be glass on glass.
- Save, Rename, Print are **centred dialogs at all widths** (one field or two radio groups), not bottom sheets, so they never stack on the docked S3 panel. Only Help/Storage is a bottom sheet below 900 px. Storage (S6b) replaces the Help sheet content in place with a Back button (a pushed view, not a second sheet).

**S3 layout**
- Below 900 px: the controls panel is docked, not modal, with two detents. Collapsed (default): Detail, Thickness, Save page (about 220 px). Expanded: adds Preset and Style under a disclosure "More options" (needs copy `adjust.moreOptions`). Full content is about 520 px ❓ estimate, over the 70 vh cap on a 667 px phone, so one detent is not enough. Save sits in a sticky footer of the panel; there is no separate bottom toolbar (that would stack two glass bars).
- At 900 px and above: two panes, preview left, panel right (`--panel-width`), all controls expanded, Save as the last row. Start over sits top-left of the header (replaces wordmark role, still a link-sized plain button, no chevron: a chevron promises "back", this discards).
- Compare toggle: `.float-solid` capsule bottom-left, 12 px inset from the paper edge. Press-and-hold on the preview needs `touch-action: manipulation; -webkit-touch-callout: none; user-select: none` so it doesn't open the image menu.
- `adjust.firstHint` is an inline caption under the Detail label (`--text-caption`, secondary), removed on the slider's `change` event, not `input`. `adjust.printTip` is an inline message (info) directly under Thickness; it is the last row above the footer, so its appearing never moves the slider under the user's finger.
- Slider visible value: label `Detail` left, value `6` plus muted ` / 10` right; full `aria-valuetext` unchanged. End labels (`Fewer lines`, `More lines`) are 13 px captions under the track ends.

**New components**
| Component | Recipe |
|---|---|
| Status chip (engine) | `.float-solid` capsule, height 36, `--icon-size-s` spinner + `--text-small` text, ellipsis allowed on one line; slow state swaps text and shows the progress bar below it |
| Progress bar | native `<progress>`; track `--slider-track-height`, `--radius-capsule`, `--color-control-track`, value `--color-accent`; indeterminate = static 40 % segment under reduced motion, sliding otherwise (the only looping motion, tiny, unblurred) |
| Inline message (error, warning, info) | row on `--color-danger-soft` / `--color-warning-soft` / `--color-accent-soft`; icon 20 in the status colour; **text always `--color-text`** (not the tint colour); one action button (secondary); optional "Details" `<details>` below in `--text-caption` mono for technical text |
| Banner | in flow under the header, `.float-solid` look but full width, `--radius-m`, 3 px leading edge in status colour; text wraps (up to 4 lines at 320 px for `error.dbBlocked`, about 110 chars); action button sits below the text under 480 px, trailing above it. Info banners (offline, private window) get a 44x44 close button (needs copy `nav.dismiss` "Dismiss"); error banners do not |
| Text field | height 44, `--radius-m`, `--color-surface-sunken` fill, `1px solid var(--color-control-edge)`, `--text-body`; label above (`--text-small` medium); focus ring as 5.1; error: border `--color-danger`, icon + inline message under it (never colour alone) |
| Menu (card More, S4 More) | popover, `.float-solid`, `--radius-m`, items 44 high, `--text-body`, destructive item last in `--color-danger-text` with `icon-trash`; opens bottom-aligned sheet-like list under 480 px |
| Skeleton | static `--color-surface-sunken` blocks in card shape, no shimmer (motion only after a user action); `aria-hidden`, with `library.loading` as the live text |
| Drop overlay | full-window `--scrim` plus a 2 px dashed `--color-accent` inset frame (`--space-4` from the edges) and a centred solid `--color-surface` card holding `library.dropHint` in `--text-title-3`. Text never sits on the scrim directly (peeve). No motion |
| Empty state | 64 px original line icon, heading (title-1 clamp to title-2 on phones), sentence, then buttons; centred column max 36 ch; buttons stack full width under 480, inline above. Drop caption `input.dropZone` hidden when `(hover: none)` |
| Camera | S2 header row (Close camera, plain, above the frame, not over the video). Frame in `--radius-m`. Thick-glass bar docked at the bottom of the frame holds the 72 px shutter (`--shutter-size`); after capture it holds Retake and Use this photo. "Choose photo instead" is a secondary button under the frame, hidden while an error with its own Choose photo is shown (no duplicate) |
| S4 page view | Below 900: header with Back and a More menu (Rename, Adjust, Delete); a docked capsule bar at the bottom with Print (primary) and Download. At 900 and above: image left, right panel with title, date and the full action list (Print primary, Download, Rename, Adjust, Delete as quiet danger). Seven icon buttons in one toolbar do not fit at 320 px |
| External link | `--color-accent-text`, underlined, followed by `icon-external` (16, `aria-hidden`); the hidden text " (opens another site)" stays for screen readers |

**Static pages (S7, S8)**
- Shared header (wordmark links to `/`). First in content: visible "Back to Line-Art Studio" with `icon-chevron-left`, then a single card column on `--color-surface`, `--reading-max`, padding `--space-6` (`--space-4` under 480).
- How it works: h1 title-1, intro in `--text-body` at `--leading-relaxed`, h2 title-3 with `--space-7` above, `--space-3` below. Bracketed technical names stay inside the heading text. No images needed in v1 (an original three-step line illustration may follow). Step headings are plain h2.
- Resources: about 45 links in 9 groups. Each group is a `<ul>` with no bullets; item = link (`--text-body`, medium) and the description under it (`--text-small`, secondary), `--space-3` between items, 44 px minimum link height by padding. Long link text wraps; URLs are not shown. At 900 px and above add a sticky left "On this page" list of the 9 h2 anchors (200 px wide); below 900 a `<details>` "On this page" at the top (needs copy `nav.onThisPage`). Footer links as one row, wrapping.
- Both pages read the same tokens, so dark, reduced-transparency, forced-colors and print all work. In dark mode the page is the solid surface (no glass but the header).

**Dark mode paper (accepted by Atlas):** `--paper-filter: brightness(0.94)` applies to every on-screen paper element (preview, card thumbnails, S4 image) and never to exported or printed pixels. Not a proposal any more.

## 10c. Wave 3: Wren's review S-1 to S-18 (2026-12-03)

Supersedes anything above that conflicts. Already covered by my earlier follow-up (commit 59371db, section 10b) and only refined here: S-2 header, the Favorite removal in S-8, the dark-paper decision in S-16, the Undo/Saved 6 s part of S-3, and the first drafts of the S-4 recipes and S-5 end labels. All ❓ unrendered.

**S-1 phones (below 900 px).** The controls are a **docked, non-modal panel**: no scrim, no focus trap, page behind stays usable. The preview shrinks to fit above it: `.preview { height: calc(100dvh - var(--toolbar-height) - var(--dock-height) - safe areas) }`, and Loom writes the measured panel height to `--dock-height` (ResizeObserver). The word "sheet" is used **only for the modal Help/Storage sheet** (`--sheet-max-height`, `--dialog-max-wide`, grabber `--grabber-width` x `--grabber-height`, scrim). Save, Rename and Print are centred solid dialogs at all widths (`--dialog-max`). Replace "bottom sheet (< 900 px)" in section 3 with "docked panel" for controls.

**S-2 header.** Wordmark, status chip, "New page", "Help". Nothing else. How it works and Resources are footer links plus links inside the Help sheet.

**S-3 feedback channels.**
| Situation | Where it shows | Timing |
|---|---|---|
| Undo, Saved (carry an action) | toast | `--toast-duration-action` 6 s |
| Other info toasts | toast | `--toast-duration` 4 s |
| Any toast | pauses on hover and on focus-within; resumes on leave/blur; keyboard-reachable action | n/a |
| Engine loading | header status chip only (no banner) | until ready |
| Engine timeout or failure | in-flow banner with Retry | until resolved |
| Generating | inline "Drawing your page…" capsule over the preview with Cancel (`.float-solid`: `--float-fill`, `--float-filter: none`), paper dims to `--opacity-dimmed` | while working |
Toast position: `bottom: var(--toast-bottom)` (includes safe area and `--dock-height`) so it never covers the docked panel.

**S-4 recipes (complete set).**
| Component | Recipe |
|---|---|
| Status chip | `.status-chip`: capsule, `--control-height-s` high, `--float-fill`, `--glass-fallback-stroke` border, `--icon-size-s` icon + `--text-small`; reserved icon slot so text doesn't shift. Below 480 px it drops to **its own row** under the header, full width, centred |
| Drop overlay | full-window `--scrim`; 2 px dashed `--color-accent` frame inset `--space-4`; centred solid `--color-surface` card with the hint in `--text-title-3`; `pointer-events: none` so the drop lands; no motion |
| Skeleton | `.skeleton`: static `--color-surface-sunken` blocks in card shape (4/5 thumb + two text lines), `aria-hidden`, no shimmer |
| Text field | height `--control-height`, `--radius-m`, fill `--color-surface-sunken`, `1px solid var(--color-control-edge)`, label above, error = `--color-danger` border + icon + message below, focus ring 5.1 |
| Popover menu | `.menu`: `--float-fill`, `--radius-m`, `--shadow-2`, items `--control-height` high, destructive last; closes on Esc and outside click, focus returns to trigger |
| Progress bar | native `<progress>`; determinate: value fills `--color-accent` over `--color-control-track` with `--color-control-track-edge` border; indeterminate: a 40 % segment sliding over `--indeterminate-duration` linear; **under reduced motion a static 40 % segment** (the global reduced-motion rule in tokens.css ends the keyframe and the base style shows the segment) |
| Inline error block | `.inline-error`: `--color-danger-soft` row, `icon-alert` 20 in `--color-danger-text`, message in `--color-text`, one secondary action, optional Details disclosure |
| Hint / tip callout | `.hint`: `--color-accent-soft` row, `icon-info` 20, `--text-caption`/`--text-small` in `--color-text`; inline in the flow, never a toast |
| Inline status line (inside sheets and dialogs) | `.inline-status`: one line, `--text-small`, icon + text, `role="status"`; success/error/working variants; sits above the buttons of the dialog |
| Details disclosure | native `<details>`/`<summary>`: summary 44 px high with a chevron that rotates 90 degrees over `--motion-fast` (instant under reduced motion); body `--text-caption` `--font-mono` on `--color-surface-sunken`, `--radius-s`, selectable |

**S-5 slider.** Caption row under the track: left end label, right end label, `--text-caption`, `--color-text-secondary`, `justify-content: space-between`; the row is `aria-hidden` (values are in `aria-valuetext`). The focus ring is drawn **on the thumb** (`:focus-visible` of the input styles `::-webkit-slider-thumb` / `::-moz-range-thumb` with the 5.1 outline and halo), not only on the track.

**S-6 top layer.** A modal `<dialog>` sits in the browser top layer above everything, including toasts. Therefore feedback produced while a modal is open (saving, error, saved) appears as the dialog's **inline status line**, not as a toast behind it. Toasts resume after the dialog closes. Docked-panel offset: `--dock-height` (set by Loom); toasts use `--toast-bottom`.

**S-8 library card menu.** Open, Rename, Download PNG, Print, Delete. See 5.7 for the delete/restore motion.

**S-9 chips.** Every chip reserves `--chip-check-slot` (16 px) at its leading edge, `visibility: hidden` until selected, so selecting never changes width or reflows the row. Wrapped rows have `row-gap: var(--chip-row-gap)` (8 px) at least; chip hit area is 44 px, so rows with `--control-height-s` visuals still need 8 px between hit areas on touch (use `--control-height` under `(pointer: coarse)`).

**S-10 sizing.** Controls use `min-height: var(--control-height)`, never `height`, so 200 % text zoom grows them. Segmented control: `display: flex; flex-wrap: wrap` (or `grid` stacking to one column) when labels no longer fit, each segment `min-height: var(--control-height)` and `min-width: var(--segment-min-width)`, and the **label is the hit area**: segments fill the full 44 px, the container padding is `--segment-padding`. Section 5.4 "height 44" is replaced by min-height.

**S-11 forced colours.** Paper frames (`.paper`, `.paper-frame`, `.thumb`, `.page-view`, `.camera-frame`) get `forced-color-adjust: none` and a `CanvasText` border (rule lives in tokens.css) so the artwork stays white with black ink. `--color-text-on-accent` becomes `HighlightText`, `--color-text-on-danger` `Canvas`. Selected segment: `Highlight` fill + `HighlightText`.

**S-12 floating items.** The compare toggle and the Generating capsule use `background: var(--float-fill); backdrop-filter: var(--float-filter)` (thick fill, no blur). This replaces `--glass-fallback-fill` in the `.float-solid` description in 10b; the reduced-transparency and forced-colour routes still resolve automatically because `--float-fill` aliases `--glass-fill-thick`.

**S-13 no-shadow value.** Shadow tokens never use `none` (it breaks comma lists such as `var(--glass-highlight), var(--shadow-2)`); they use `0 0 0 0 transparent` in forced-colors and print.

**S-14 reduced motion.** Tokens: `--spinner-duration` 1 s with `--spinner-play-state` (paused when reduced), `--hover-lift` -2 px (0 when reduced), `--capture-flash-duration` 120 ms (0 when reduced). Loom writes `animation: spin var(--spinner-duration) linear infinite; animation-play-state: var(--spinner-play-state)`. tokens.css also has a global reduced-motion rule (duration 0.01 ms, one iteration) so no keyframe loops. Camera: the capture shows the freeze-frame instantly and skips the white flash.

**S-15 tokens for raw values.** `--dialog-max`, `--dialog-max-wide` (replace `--dialog-width*`), `--toast-max`, `--shutter-size`, `--opacity-disabled` 0.45, `--opacity-dimmed` 0.6, `--sheet-max-height`, `--grabber-*`, `--segment-*`, `--chip-*`, `--toast-duration*`, `--print-footer-size`. Components must not hard-code these.

**S-16 paper softening (decision).** `filter: var(--paper-filter)` applies to the preview, library thumbnails and the page view. It does not apply to the original photo (the compare view of the photo, the camera frame, the photo input) and never to exported or printed pixels.

**S-17 print.** The footer line is 9 pt (`--print-footer-size`), pure black, one line. The compare-original image is never printed: `@media print { .compare-original, .compare-toggle { display: none !important } }` (Loom, styles.css), and the printed image is always the line art whatever the toggle state.

**S-18 camera.** Header row of the camera screen: **Close** top-left (plain button, `icon-close` + label), nothing else competing. "Choose photo instead" is a secondary button **below** the frame (not beside Close). Shutter bar rules in 10b stay.

**Library:** no filter or sort in v1 (Wren). Section 10 updated.

## 10d. Wave 4: peer review of Loom's build (2026-12-03)

Tokens changed (Sable): `--z-chrome` is now 20 and `--z-sheet` 10 (header and its menu sit above docked and sticky panels); new `--camera-max`, `--menu-min-width`, `--preview-min-height`, `--dock-max-height`, `--work-indicator-width` replace raw values in styles.css. Full-width sticky bars (header) should use `--shadow-1`, not `--shadow-2`: the 24 px shadow reads as a grey band over the paper. This supersedes the Shadow column for "Header / toolbar" in section 3 when the header is full width. All ❓ not re-rendered after the token change.

## 11. Hand-off checklist for Loom

1. Link `/css/tokens.css` before `styles.css`; set `<meta name="color-scheme" content="light dark">` and `theme-color` for both schemes.
2. Use `.glass` / `.glass-thick` recipe in section 2; do not add your own `@supports` or reduced-transparency rules for glass.
3. Never put a `backdrop-filter` on the page-level container, on `<body>`, or on anything that animates every frame; keep to the 3-surface budget.
4. The preview canvas and the saved/printed PNG are always white with black ink; `filter: var(--paper-filter)` is only on the on-screen element.
5. Add `html[data-glass="solid"]` toggling support only for tests (a URL param `?glass=solid` that sets it is enough, optional).
6. Provide the icon sprite from section 9, `LICENSES.md` stating the icons are original, and PNG/favicon/maskable exports.
7. Send screenshots (light, dark, reduced-transparency via the hook, forced colors, 320 / 390 / 900 / 1280 widths) to Sable via Atlas for visual review.
