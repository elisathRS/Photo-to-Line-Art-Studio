# Accessibility

**Source:** Apple HIG *Accessibility*: <https://developer.apple.com/design/human-interface-guidelines/accessibility> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json>). Retrieved 2026-12-02.

## What the HIG says
- Accessible interfaces are **intuitive, perceivable and adaptable**. "As you design your app, audit the accessibility of your interface."
- Vision:
  - "Support larger text sizes." Default and minimum sizes: iOS 17 pt / 11 pt; macOS 13 pt / 10 pt.
  - "Bear in mind that font weight can also impact how easy text is to read."
  - **"Strive to meet color contrast minimum standards."** Following WCAG Level AA:

    | Text size | Weight | Minimum contrast |
    |---|---|---|
    | up to 17 pt | all | **4.5:1** |
    | 18 pt | all | 3:1 |
    | all | bold | 3:1 |

  - If the default can't meet this, "ensure it at least provides a higher contrast color scheme when the system setting Increase Contrast is turned on".
  - **"Convey information with more than color alone."** Red-green and blue-orange pairings are hard for colour-blind people; add shapes or icons.
  - "Describe your app's interface and content for VoiceOver."
- Mobility: **"Offer sufficiently sized controls."**

  | Platform | Default control size | Minimum control size |
  |---|---|---|
  | iOS, iPadOS | 44×44 pt | 28×28 pt |
  | macOS | 28×28 pt | 20×20 pt |
  | visionOS | 60×60 pt | 28×28 pt |

- Motion: with Reduce Motion on, reduce "automatic and repetitive animations, including zooming, scaling, and peripheral motion". Be careful with "fast-moving and blinking animations".
- Hearing: "Augment audio cues with visual cues."

## How we apply it (web)
- Targets ≥ 44×44 CSS px; text contrast ≥ 4.5:1, measured over glass (Sable's `02-contrast-over-glass.test.mjs`).
- Native controls with labels: the accessible name comes from `<label>`, and value text from `aria-valuetext`. Status changes use `aria-live="polite"`.
- Never colour-only. Errors get an icon and text, and the selected style gets a checkmark as well as a tint.
- 🧪 `../examples/03-detail-slider.pw.mjs` checks the role and name, a 44 px target, keyboard operation (arrows, Home and End), the visible focus ring, the spoken value text, and the live-region status.
