# Sliders, buttons, sheets, toolbars, printing

**Sources:** Apple HIG
- *Sliders*: <https://developer.apple.com/design/human-interface-guidelines/sliders>
- *Buttons*: <https://developer.apple.com/design/human-interface-guidelines/buttons>
- *Sheets*: <https://developer.apple.com/design/human-interface-guidelines/sheets>
- *Toolbars*: <https://developer.apple.com/design/human-interface-guidelines/toolbars>
- *Printing*: <https://developer.apple.com/design/human-interface-guidelines/printing>

JSON for each page is at <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/{page}.json>. Retrieved 2026-12-02.

## What the HIG says
- Sliders:
  - **"Use familiar slider directions."** Minimum on the leading side, maximum on the trailing side.
  - "Consider supplementing a slider with a corresponding text field and stepper", especially for wide ranges.
- Buttons:
  - "A button needs a hit region of at least 44x44 pt."
  - "Always include a press state for a custom button."
  - "Use a button that has a prominent visual style for the most likely action." "Use style — not size — to visually distinguish the preferred choice."
  - "Don't assign the primary role to a button that performs a destructive action, even if that action is the most likely choice."
  - "Consider using text when a short label communicates more clearly than an icon."
- Sheets:
  - "A sheet helps people perform a scoped task that's closely related to their current context."
  - "Display only one sheet at a time." "Avoid showing all three buttons — Cancel, Done, and Back — together." "For complex or prolonged user flows, consider alternatives to sheets."
- Toolbars:
  - "Choose items deliberately to avoid overcrowding." "Add a More menu to contain additional actions."
  - "Group navigation controls and critical actions like Done, Close, or Save in dedicated, familiar, and visually distinct sections."
- Printing:
  - **"Make printing discoverable."** In iOS, use a toolbar button.
  - **"Present a printing option only when it's possible."** Dim or hide a custom print button when printing isn't possible.
  - "Present relevant printing options."

## How we apply it
- Detail slider 1–10: "Fewer lines" on the left, "More lines" on the right, with the number shown. Thickness slider 1–5 works the same way. 🧪 `../examples/03-detail-slider.pw.mjs`.
- Bottom toolbar: *Choose photo*, *Print*, *Save page* (primary). Everything else goes under **More**.
- Settings and storage management open in a sheet with one **Done** button.
- Print is a toolbar button, disabled until a page exists. It uses the browser's print dialog, with Loom's print CSS (`knowledge/frontend-engineer/examples/03-print-page.pw.mjs`).
