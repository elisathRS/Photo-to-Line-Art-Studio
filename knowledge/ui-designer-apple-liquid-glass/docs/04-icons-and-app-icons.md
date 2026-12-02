# Icons, app icons, and why we don't use SF Symbols

**Sources:**
- Apple HIG *Icons*: <https://developer.apple.com/design/human-interface-guidelines/icons> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/icons.json>)
- Apple HIG *App icons*: <https://developer.apple.com/design/human-interface-guidelines/app-icons> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/app-icons.json>)
- Apple HIG *SF Symbols*: <https://developer.apple.com/design/human-interface-guidelines/sf-symbols> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/sf-symbols.json>)
- SF Symbols product page: <https://developer.apple.com/sf-symbols/>

Retrieved 2026-12-02.

## What the HIG says
- Interface icons:
  - "Create a recognizable, highly simplified design."
  - "Maintain visual consistency across all interface icons in your app."
  - "In general, match the weights of interface icons and adjacent text."
  - "If you create a custom interface icon, use a vector format like PDF or SVG."
  - "Provide alternative text labels for custom interface icons."
  - "Include text in your design only when it's essential for conveying meaning."
  - "Avoid using replicas of Apple hardware products."
- App icons: "Embrace simplicity in your icon design." "Prefer illustrations to photos and avoid replicating UI components." "Keep primary content centered to avoid truncation." "Don't use replicas of Apple hardware products."
- SF Symbols are described as symbols "that integrate seamlessly with the San Francisco system font"; the product page calls SF "the system font for Apple platforms".

## Licence: ❓ not verified from a public page
- The SF Symbols terms ship inside the SF Symbols download; they are not on any page I could fetch. The project rule from the roster stays, conservatively: **no SF Symbols or other Apple glyphs on our web app.** We draw our own icons.

## How we apply it
- An original icon set in `../examples/03-icons.svg`:
  - 24×24 grid, 2 px stroke;
  - `stroke="currentColor"` so icons follow the theme;
  - a `<title>` per icon, plus a visible label or `aria-label` on the button.
- 🧪 `../examples/03-icons.test.py` checks the grid, `currentColor`, titles, and that no colours are hard-coded.
- App icon (web manifest, 192/512 plus maskable): a simple filled shape, such as a crayon line over a page outline. No photo, no text, no Apple hardware.
