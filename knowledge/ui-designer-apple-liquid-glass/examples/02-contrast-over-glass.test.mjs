// Worked example 2: is text on glass readable? Compute it instead of eyeballing it.
// WCAG 2 relative luminance + contrast ratio (the measure HIG's Accessibility page cites,
// "Up to 17 pts → 4.5:1"), and alpha compositing of the glass fill over different backdrops.
// Shows why HIG's advice to add a dark dimming layer of 35% behind CLEAR glass over bright content exists,
// and that our regular glass + fallback tokens pass in both themes.
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = ([r, g, b], alpha, bg) => [r, g, b].map((c, i) => Math.round(alpha * c + (1 - alpha) * bg[i]));

let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${detail}`); if (!ok) failed++; };

// Sanity: the formula reproduces known values.
check('black on white is 21:1', Math.abs(contrast([0, 0, 0], [255, 255, 255]) - 21) < 1e-9, contrast([0, 0, 0], [255, 255, 255]).toFixed(2));

// Backdrops behind the toolbar: the photo can be anything. Test the extremes and a mid tone.
const backdrops = { white: [255, 255, 255], black: [0, 0, 0], midGrey: [119, 119, 119], saturated: [200, 30, 30] };

// Light theme: text #111114 on white glass at 72 % opacity (01-tokens.css).
for (const [name, bg] of Object.entries(backdrops)) {
  const surface = over([255, 255, 255], 0.72, bg);
  const r = contrast(hex('#111114'), surface);
  check(`light glass over ${name}: body text ≥ 4.5:1`, r >= 4.5, `${r.toFixed(2)}:1 (surface rgb ${surface})`);
}
// Dark theme: text #f4f4f6 on dark glass at 66 %.
for (const [name, bg] of Object.entries(backdrops)) {
  const surface = over([28, 28, 32], 0.66, bg);
  const r = contrast(hex('#f4f4f6'), surface);
  check(`dark glass over ${name}: body text ≥ 4.5:1`, r >= 4.5, `${r.toFixed(2)}:1`);
}
// Fallback (reduced transparency) surfaces.
check('light fallback: text on #f9f9fb ≥ 4.5:1', contrast(hex('#111114'), hex('#f9f9fb')) >= 4.5, contrast(hex('#111114'), hex('#f9f9fb')).toFixed(2));
check('dark fallback: text on #1c1c20 ≥ 4.5:1', contrast(hex('#f4f4f6'), hex('#1c1c20')) >= 4.5, contrast(hex('#f4f4f6'), hex('#1c1c20')).toFixed(2));
check('secondary text (light) on fallback ≥ 4.5:1', contrast(hex('#4a4a52'), hex('#f9f9fb')) >= 4.5, contrast(hex('#4a4a52'), hex('#f9f9fb')).toFixed(2));
check('white label on accent button ≥ 4.5:1', contrast([255, 255, 255], hex('#0a5bd3')) >= 4.5, contrast([255, 255, 255], hex('#0a5bd3')).toFixed(2));

// Why "clear" glass needs a scrim: white text on 20 %-white clear glass over a white photo fails;
// with HIG's 35 % dark dimming layer under it, it still fails on pure white — so on bright photos
// use the REGULAR (more opaque) variant for anything with text.
const clearOverWhite = over([255, 255, 255], 0.2, backdrops.white);
const dimmed = over([0, 0, 0], 0.35, backdrops.white);
const clearDimmed = over([255, 255, 255], 0.2, dimmed);
check('clear glass over a white photo: white text fails (expected)', contrast([255, 255, 255], clearOverWhite) < 4.5, contrast([255, 255, 255], clearOverWhite).toFixed(2));
check('…35 % dimming helps but is not enough for body text (expected)', contrast([255, 255, 255], clearDimmed) > contrast([255, 255, 255], clearOverWhite) && contrast([255, 255, 255], clearDimmed) < 4.5, contrast([255, 255, 255], clearDimmed).toFixed(2));
process.exit(failed ? 1 : 0);
