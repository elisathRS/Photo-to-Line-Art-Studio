# Color and Dark Mode

**Sources:**
- Apple HIG *Color*: <https://developer.apple.com/design/human-interface-guidelines/color> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/color.json>)
- Apple HIG *Dark Mode*: <https://developer.apple.com/design/human-interface-guidelines/dark-mode> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/dark-mode.json>)

Retrieved 2026-12-02.

## What the HIG says
- Color best practices:
  - "Avoid using the same color to mean different things."
  - "Make sure all your app's colors work well in light, dark, and increased contrast contexts."
  - "Consider how artwork and translucency affect nearby colors."
- Inclusive color: "Avoid relying solely on color to differentiate between objects, indicate interactivity, or communicate essential information."
- Liquid Glass color: "By default, Liquid Glass has no inherent color, and instead takes on colors from the content directly behind it." "Apply color sparingly to the Liquid Glass material, and to symbols or text on the material."
- Dark Mode:
  - **"Avoid offering an app-specific appearance setting."** It "creates more work for people … they may think your app is broken because it doesn't respond to their systemwide appearance choice."
  - "Ensure that your app looks good in both appearance modes." People may use Auto, which switches "potentially while your app is running".
  - "Test your content … in Dark Mode with Increase Contrast and Reduce Transparency turned on (both separately and together)."
  - "Soften the color of white backgrounds. If you display a content image that includes a white background, consider slightly darkening the image to prevent the background from glowing in the surrounding Dark Mode context."
  - "Embrace colors that adapt to the current appearance." "Aim for sufficient color contrast in all appearances."

## How we apply it
- Semantic tokens (`--color-text`, `--color-accent`, `--color-danger`), redefined under `@media (prefers-color-scheme: dark)`. There is no in-app theme switch.
- The coloring page stays white paper with black ink in both themes, because it is what gets printed. In dark mode the preview may be slightly dimmed (for example `filter: brightness(.92)`), following "soften white backgrounds". That is a proposal, not yet decided.
- 🧪 `../examples/01-glass-toolbar.pw.mjs` checks that dark mode follows the emulated system setting. `../examples/02-contrast-over-glass.test.mjs` checks text contrast in both themes.
