# Loading and onboarding

**Sources:**
- Apple HIG *Loading*: <https://developer.apple.com/design/human-interface-guidelines/loading> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/loading.json>)
- Apple HIG *Onboarding*: <https://developer.apple.com/design/human-interface-guidelines/onboarding> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/onboarding.json>)

Retrieved 2026-12-02.

## What the HIG says
- Loading:
  - "The best content-loading experience finishes before people become aware of it."
  - **"Show something as soon as possible."** If people see nothing, "they can interpret the lack of content as a problem with your app". Use placeholders.
  - "Let people do other things in your app or game while they wait for content to load."
  - "Clearly communicate that content is loading and how long it might take to complete." Use a determinate indicator when the duration is known, and an indeterminate one when it isn't.
  - "Improve installation and launch time by downloading large assets in the background."
- Onboarding:
  - "Teach through interactivity." "Consider providing a collection of context-specific tips instead of a single onboarding flow." "If it makes sense to offer a separate tutorial, consider making it optional."
  - "Don't let large downloads hinder onboarding."
  - "Postpone nonessential setup flows or customization steps."
  - "If your app or game needs access to private data or resources before it can function, consider integrating the permission request into your onboarding flow."
  - "Prefer letting people experience your app or game before prompting them for ratings or purchases."

## How we apply it
- The ~3.5 MB (compressed) opencv.js engine downloads **in the background** from the first paint. The library and the photo picker work at once; only **Generate** waits, with an "engine loading" status.
- First run: no tutorial. The empty library shows one sentence and two buttons (`library.empty`). Tips appear in context, e.g. a hint about the Detail slider the first time it's shown.
- Ask for the camera only when the user taps **Use camera**, never at launch. The HIG's onboarding-permission advice is for apps that *can't function* without access; ours works fully with a chosen photo, so the camera is optional.
- Processing over ~1 s shows an indeterminate progress indicator plus **Cancel**. The timeout path is in the flow spec.
