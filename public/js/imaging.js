// imaging.js (Loom): main-thread image helpers that are NOT OpenCV: decode check, thumbnails,
// downsized originals, file names. cv.* is never called here (that is engine.js's job).

const MAX_PIXELS = 150e6;          // above this a photo is "too large to open"
const ORIGINAL_MAX_SIDE = 3000;    // stored originals are downscaled (skill: blob-storage-thumbnails)

export class PhotoError extends Error {
  constructor(kind, message) { super(message); this.name = 'PhotoError'; this.kind = kind; }
}

/** Decode once (EXIF orientation applied) to validate and measure. Throws PhotoError kind 'unsupported' | 'too-big'. */
export async function inspectPhoto(file) {
  const looksImage = (file.type && file.type.startsWith('image/')) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(file.name || '');
  if (!looksImage) throw new PhotoError('unsupported', 'Not an image: ' + (file.type || file.name));
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch (err) {
    const tooBig = err && (err.name === 'RangeError' || /memory|too large|size/i.test(err.message || ''));
    throw new PhotoError(tooBig ? 'too-big' : 'unsupported', (err && err.message) || 'Decode failed');
  }
  const { width, height } = bmp;
  bmp.close();
  if (width * height > MAX_PIXELS) throw new PhotoError('too-big', `${width}x${height} is too large`);
  return { width, height };
}

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function canvasToBlob(canvas, type, quality) {
  if (canvas.convertToBlob) return canvas.convertToBlob({ type, quality });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality));
}

async function drawScaled(blob, maxSide, { whiteBg = false } = {}) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  try {
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale));
    const h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext('2d');
    if (whiteBg) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    return { canvas, width: w, height: h, sourceWidth: bmp.width, sourceHeight: bmp.height };
  } finally {
    bmp.close();
  }
}

/** ~320 px PNG thumbnail of a finished page (black lines on white). */
export async function makeThumbnail(pageBlob, maxSide = 320) {
  const { canvas } = await drawScaled(pageBlob, maxSide, { whiteBg: true });
  return canvasToBlob(canvas, 'image/png');
}

/** The original to store: unchanged if already modest, else a JPEG downscaled to <= 3000 px (orientation baked in). */
export async function prepareOriginal(file) {
  if (file.size <= 2.5 * 1024 * 1024 && /^image\/(jpeg|png|webp)$/.test(file.type)) {
    try {
      const bmp = await createImageBitmap(file);
      const ok = Math.max(bmp.width, bmp.height) <= ORIGINAL_MAX_SIDE;
      bmp.close();
      if (ok) return file;
    } catch { /* fall through to re-encode */ }
  }
  const { canvas } = await drawScaled(file, ORIGINAL_MAX_SIDE, { whiteBg: true });
  const blob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
  return new File([blob], (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
}

export const baseName = (fileName) => String(fileName || '').replace(/\.[^.]+$/, '').trim();

export function truncate(text, max = 30) {
  const s = String(text);
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

/** Safe `<title>.png` file name. */
export function pngFileName(title) {
  const clean = String(title || 'page').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'page';
  return clean + '.png';
}

export function formatBytes(n) {
  if (!Number.isFinite(n)) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return (i === 0 ? v.toFixed(0) : v.toFixed(v >= 100 ? 0 : 1)) + ' ' + units[i];
}
