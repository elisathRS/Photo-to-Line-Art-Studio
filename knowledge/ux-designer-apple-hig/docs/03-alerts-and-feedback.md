# Alerts and feedback

**Sources:**
- Apple HIG *Alerts*: <https://developer.apple.com/design/human-interface-guidelines/alerts> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/alerts.json>)
- Apple HIG *Feedback*: <https://developer.apple.com/design/human-interface-guidelines/feedback> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/feedback.json>)

Retrieved 2026-12-02.

## What the HIG says
- Feedback:
  - Feedback tells people the status of something, the success or failure of an important action, warnings about actions with negative consequences, and the chance to correct a mistake.
  - "The most effective feedback tends to match the significance of the information to the way it's delivered."
  - "Make sure all feedback is accessible." "Consider integrating status feedback into your interface." "Use alerts to deliver critical — and ideally actionable — information."
  - "Warn people when they initiate a task that can cause data loss that's unexpected and irreversible." In contrast, "don't warn people when data loss is the expected result of their action".
  - "When it makes sense, confirm that a significant action or task has completed." "Show people when a command can't be carried out and help them understand why."
- Alerts:
  - "Use alerts sparingly." "Avoid using an alert merely to provide information."
  - **"Avoid displaying alerts for common, undoable actions, even when they're destructive."**
  - **"Avoid showing an alert when your app starts."** For a start-up problem such as no network, "show cached or placeholder data and a nonintrusive label".
  - Content: a title, optional text, up to three buttons. "Be direct, and use a neutral, approachable tone." "Write a title that clearly and succinctly describes the situation."
  - Buttons:
    - "Avoid using OK as the default button title unless the alert is purely informational."
    - "Use the destructive style to identify a button that performs a destructive action people didn't deliberately choose."
    - "If there's a destructive action, include a Cancel button."
    - Esc cancels (macOS).

## How we apply it
- Deleting one page gives an **Undo toast**, not an alert. "Delete all pages" gives an alert with a destructive button and Cancel.
- Engine-loading or storage problems at start-up get a **non-blocking banner**, never an alert.
- A finished save gets a short toast with **Open**.
- 🧪 `../examples/02-copy-lint.test.mjs` enforces: the single delete is a toast with Undo, alerts with a destructive action include Cancel, there is no "OK", and the destructive button repeats the verb.
