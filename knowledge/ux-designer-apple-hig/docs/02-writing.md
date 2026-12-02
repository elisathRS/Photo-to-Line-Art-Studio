# Writing (UX copy)

**Source:** Apple HIG *Writing*: <https://developer.apple.com/design/human-interface-guidelines/writing> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/writing.json>). Retrieved 2026-12-02.

## What the HIG says
- "Determine your app's voice." "Match your tone to the context." "Be clear." "Write for everyone."
- **"Be action oriented."**
  - "When labeling buttons and links, it's almost always best to use a verb."
  - "Just saying 'Send' often works better than 'Let's do it!'"
  - For links, avoid "Click here"; use descriptive text. This "is especially important for people using screen readers".
- "Build language patterns. Consistency builds familiarity." Adopt capitalization rules and "apply them consistently".
- **"Provide clear next steps on any blank screens."** "Guide people on actions they can take, and give them a button or link to do so if possible."
- **"Write clear error messages."**
  - "Display it as close to the problem as possible, avoid blame, and be clear about what someone can do to fix it." Example: "'That password is too short' isn't as helpful as 'Choose a password with at least 8 characters.'"
  - "Interjections like 'oops!' or 'uh-oh' are typically unnecessary and can sound insincere."
  - "If you find that language alone can't address an error that's likely to affect many people, use that as an opportunity to rethink the interaction."
- "Choose the right delivery method." Consider "the urgency and importance of the message".
- "If you need to direct someone to a setting, provide a direct link or button, rather than trying to describe its location."

## How we apply it
- Every message is **what happened + what to do**, with one verb button. All copy lives in `docs/design/copy.md` (format: `../examples/02-copy.json`).
- Our app's voice: calm, plain, friendly to parents and children. Sentence case. No jargon ("engine" is the only technical word, and it is explained once).
- 🧪 `../examples/02-copy-lint.test.mjs` turns these rules into checks: no interjections, verb-first buttons, no OK, every error has a next step, no blame words, and every copy key in the flow spec is defined.
