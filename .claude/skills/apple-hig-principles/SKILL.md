---
name: apple-hig-principles
description: Applying Apple Human Interface Guidelines principles (clarity, deference, depth, hierarchy, consistency, familiar platform conventions) to a cross-platform web app. Use when making layout, navigation or control decisions.
metadata:
  owner: Wren (ux-designer-apple-hig)
  shared-with: Sable, Loom
---
# Apple HIG principles, on the web

- **Clarity:** one primary action per screen ("Choose photo", "Save page", "Print"). Labels are verbs.
- **Deference:** the image fills the view and chrome recedes (see `liquid-glass-visual-language`).
- **Hierarchy:** important controls at the top or bottom edges; detail and thickness sliders grouped with live preview; secondary options behind "More".
- **Consistency:** the same control does the same thing everywhere. Follow web platform conventions (real `<button>`, `<input type=range>`, native file picker). Never fake iOS-only widgets that confuse desktop users.
- **Feedback:** every action answers within 100 ms (pressed state, progress, or result).
- **Forgiveness:** undo or confirm before destructive actions (delete a page, clear the library).
- **Touch:** targets ≥ 44×44 pt. Respect safe areas (`env(safe-area-inset-*)`).
- These are principles, not Apple's assets, so don't use Apple trademarks, glyphs or copied screens.
