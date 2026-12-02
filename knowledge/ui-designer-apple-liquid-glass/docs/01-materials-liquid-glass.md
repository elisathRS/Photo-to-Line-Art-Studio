# Materials and Liquid Glass

**Source:** Apple Human Interface Guidelines, *Materials*: <https://developer.apple.com/design/human-interface-guidelines/materials>
(text read from Apple's own JSON for the page, <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/materials.json>). Retrieved 2026-12-02.

## What the HIG says
- "A material is a visual effect that creates a sense of depth, layering, and hierarchy between foreground and background elements."
- Apple has two kinds: **Liquid Glass** and **standard materials**.
- "Liquid Glass forms a distinct functional layer for controls and navigation elements — like tab bars and sidebars — that floats above the content layer." Content can "scroll and peek through from beneath these elements".
- **"Don't use Liquid Glass in the content layer."** Use standard materials there. The exception is transient controls like sliders and toggles, which take on a glass look while being touched.
- **"Use Liquid Glass effects sparingly."** "Limit these effects to the most important functional elements in your app."
- **Two variants:**
  - **Regular** "blurs and adjusts the luminosity of background content to maintain legibility". Use it "when background content might create legibility issues, or when components have a significant amount of text".
  - **Clear** "is highly translucent". Use it only "for components that appear over visually rich backgrounds", such as photos and videos.
  - "If the underlying content is bright, consider adding a dark dimming layer of 35% opacity."
- The appearance responds to system settings that "reduce transparency or increase contrast".
- Standard materials:
  - "Choose materials and effects based on semantic meaning and recommended usage", not on the colour they give.
  - "Thicker materials, which are more opaque, can provide better contrast for text"; thinner ones help people keep context.

## How we translate it to the web
- The glass layer is only the floating toolbar, the slider panel and sheets. The photo and the coloring page are the content, and never glass.
- Use the regular variant for anything with text: `backdrop-filter: blur(24px) saturate(1.5)` plus a 66–72 % fill (`../examples/01-tokens.css`).
- Clear glass (a low-opacity fill) is for icon-only controls over the photo, with a dim scrim on bright images. 🧪 `../examples/02-contrast-over-glass.test.mjs` shows that white text on clear glass over a white photo fails WCAG even with the 35 % dimming layer. Text needs the regular variant.
- Reduce Transparency becomes `@media (prefers-reduced-transparency: reduce)` with a solid fill. 🧪 `../examples/01-glass-toolbar.pw.mjs` emulates it via CDP and checks for no blur and a solid fill.
- "Liquid Glass" is Apple's name for its own material. We borrow the *style*, not Apple's assets or name in the UI.
