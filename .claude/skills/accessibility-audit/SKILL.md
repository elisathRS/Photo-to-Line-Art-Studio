---
name: accessibility-audit
description: 'Verifying accessibility: automated axe-core scans in Playwright, keyboard-only walkthroughs, screen-reader passes (VoiceOver, NVDA), contrast checks over glass, reduced-motion/transparency emulation. Use before any UI change is marked done.'
metadata:
  owner: Vera (qa-test-engineer)
  shared-with: Sable, Wren, Loom
---
# Accessibility audit

1. **Automated:** inject axe-core (a pinned version vendored for tests) in Playwright on every screen state (empty, adjust, library, error). Zero serious or critical violations is the gate.
2. **Emulation:** `page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark', forcedColors: 'active' })`. Check that layouts and focus stay visible.
   - `prefers-reduced-transparency` can't be emulated everywhere, so test it in the CSS by forcing the fallback class.
3. **Keyboard-only:** complete the full flow (choose photo → adjust → save → open → print) with Tab, arrows, Enter and Esc. Focus is never lost or trapped.
4. **Screen reader:** a VoiceOver (Safari) or NVDA (Firefox) pass on a real machine. It's manual, so report it as such.
5. **Contrast:** sample text over glass against the busiest backdrop (4.5:1).
- Report findings to Wren (design) and Loom (code) via Atlas.
