# Typography

**Source:** Apple HIG *Typography*: <https://developer.apple.com/design/human-interface-guidelines/typography> (JSON: <https://developer.apple.com/tutorials/data/design/human-interface-guidelines/typography.json>). Retrieved 2026-12-02.

## What the HIG says
- "Use font sizes that most people can read easily."

  | Platform | Default size | Minimum size |
  |---|---|---|
  | iOS, iPadOS | 17 pt | 11 pt |
  | macOS | 13 pt | 10 pt |
  | visionOS | 17 pt | 12 pt |

- "In general, avoid light font weights."
- "Adjust font weight, size, and color as needed to emphasize important information." "Minimize the number of typefaces you use."
- System fonts are San Francisco (SF) and New York (NY). "You can use the constants … to access all system fonts — **don't embed system fonts** in your app or game."
- Dynamic Type: "Make sure your app's layout adapts to all font sizes." "Keep text truncation to a minimum as font size increases."

## How we apply it on the web
- `font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`. Apple devices then show SF through the system font, and we never ship SF files.
- Body 17 px, captions ≥ 13 px. Regular or medium weights only.
- Sizes in `rem`, and layouts that reflow at 200 % browser zoom. The web has no Dynamic Type, so browser zoom and font settings stand in for it.
