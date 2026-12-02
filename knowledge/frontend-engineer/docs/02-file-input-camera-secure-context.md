# Photo input: <input type=file>, getUserMedia, secure contexts

**Sources:**
- MDN *<input type="file">*: <https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/file>
- MDN *MediaDevices: getUserMedia()*: <https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia>
- MDN *Secure contexts*: <https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts>

All were read from <https://github.com/mdn/content>. Retrieved 2026-12-02.

## What the docs say
- File input: `accept` limits the offered file types (for example `accept="image/png, image/jpeg"`). `capture` is "a string that specifies which camera to use for capture of image or video data, if the `accept` attribute indicates that the input should be of one of those types" (`user` or `environment`). It "was previously a Boolean attribute".
- `getUserMedia()` "prompts the user for permission to use a media input which produces a `MediaStream`". "If the user denies permission, or matching media is not available, then the promise is rejected with `NotAllowedError` or `NotFoundError` `DOMException` respectively."
- It "can only be used in secure contexts; in insecure contexts, `navigator.mediaDevices` is `undefined`".
- Secure contexts: "Many Web APIs and features are accessible only in a secure context."

  | URL | Secure? |
  |---|---|
  | `https://example.com` | ✅ |
  | `http://localhost` | ✅ |
  | `file:///…` | ✅ |
  | `http://example.com` | ❌ |

## How we apply it
- `<input type="file" accept="image/*" capture="environment">` with a visible label "Choose photo". On phones it offers the camera directly.
- The **Use camera** button only shows when `navigator.mediaDevices?.getUserMedia` exists. `NotAllowedError` or `NotFoundError` → Wren's `error.cameraDenied` copy, with *Choose photo* as the fallback.
- Testing the camera from a phone on a LAN IP (`http://192.168…`) fails, because that is not a secure context. Use a Netlify Deploy Preview, which is HTTPS.
- 🧪 `../examples/01-file-to-preview.pw.mjs` checks the label, `accept` and `capture`, a decoded and scaled preview, object-URL revocation, and the non-image error copy. The live camera is ❓ not testable headless here.
