// Resize and re-encode a photo in the browser before upload. Phone cameras
// produce 3-12MB images, which exceeded the server limit and serverless request
// size caps; a 1600px JPEG is typically 200-600KB and plenty for a profile or
// problem photo. EXIF rotation is applied, so portrait shots stay upright.
const MAX_INPUT_BYTES = 25 * 1024 * 1024;
const MAX_DIMENSION = 1600;
const QUALITY = 0.82;
const PASS_THROUGH_BYTES = 700 * 1024;

export class ImageError extends Error {}

async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall back below */ }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new ImageError('This image could not be read. Please choose a JPG, PNG or WEBP photo.')); };
    img.src = url;
  });
}

export async function prepareImage(file) {
  if (!file) throw new ImageError('No image selected.');
  if (!/^image\//.test(file.type || '')) throw new ImageError('Please choose an image file (JPG, PNG or WEBP).');
  if (file.size > MAX_INPUT_BYTES) throw new ImageError('That photo is too large. Please choose one under 25MB.');

  const bitmap = await decode(file);
  const w = bitmap.width || bitmap.naturalWidth;
  const h = bitmap.height || bitmap.naturalHeight;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h));
  const okType = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
  if (scale === 1 && okType && file.size <= PASS_THROUGH_BYTES) {
    if (bitmap.close) bitmap.close();
    return file;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // flatten transparency so PNGs do not turn black as JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (bitmap.close) bitmap.close();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!blob) throw new ImageError('This image could not be processed. Please try another photo.');
  const base = (file.name || 'photo').replace(/\.[^.]+$/, '');
  return new File([blob], `${base}.jpg`, { type: 'image/jpeg' });
}
