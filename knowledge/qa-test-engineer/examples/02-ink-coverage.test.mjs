// Worked example 2: numeric checks for line-art output (the image-output-verification skill), as pure
// functions over RGBA pixels so they run in Node, in the browser, or inside the harness.
// The harness does the same kinds of check inside docs/validation/harness/site/test.html (ink %, monotonic sweeps).
// Here they are pure functions, tested on synthetic images,
// including images that MUST fail, so we know each check can actually catch a problem.
export function inspect({ data, width, height }) {
  let black = 0, white = 0, other = 0, opaque = true;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    if (a !== 255) opaque = false;
    if (r === 0 && g === 0 && b === 0) black++; else if (r === 255 && g === 255 && b === 255) white++; else other++;
  }
  const n = width * height;
  return { binary: other === 0 && opaque, ink: black / n, other };
}
export const isMonotonic = (xs) => xs.every((x, i) => i === 0 || x >= xs[i - 1]);

function image(width, height, inkAt) {           // black where inkAt(x,y) is true, white elsewhere
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const v = inkAt(x, y) ? 0 : 255, i = (y * width + x) * 4; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  return { data, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let failed = 0;
  const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== '' ? ' — ' + detail : ''}`); if (!ok) failed++; };

  // Lines every 10 px, thickness t → ink ≈ t/10 per axis.
  const lines = (t) => image(100, 100, (x, y) => (x % 10) < t || (y % 10) < t);
  const r1 = inspect(lines(1));
  check('clean line art is strictly binary', r1.binary);
  check('ink coverage measured correctly (thickness 1 → 19 %)', Math.abs(r1.ink - 0.19) < 1e-9, (r1.ink * 100).toFixed(1) + '%');
  const inks = [1, 2, 3].map(t => inspect(lines(t)).ink);
  check('ink rises with thickness (monotonic)', isMonotonic(inks), inks.map(v => (v * 100).toFixed(0) + '%').join(' → '));

  // Must-fail cases: prove the checks bite.
  const grey = lines(1); grey.data[0] = grey.data[1] = grey.data[2] = 128;
  check('a single grey pixel is caught (not binary)', inspect(grey).binary === false);
  const transparent = lines(1); transparent.data[3] = 0;
  check('a transparent pixel is caught (not binary)', inspect(transparent).binary === false);
  check('a non-monotonic slider is caught', isMonotonic([0.05, 0.08, 0.07]) === false);
  const blank = image(50, 50, () => false), flooded = image(50, 50, () => true);
  const inBand = (ink) => ink >= 0.01 && ink <= 0.40;      // "colorable page" band from the skill: fail < 1 % or > 40 %
  check('an all-white page is flagged as out of band', !inBand(inspect(blank).ink));
  check('an all-black page is flagged as out of band', !inBand(inspect(flooded).ink));
  process.exit(failed ? 1 : 0);
}
