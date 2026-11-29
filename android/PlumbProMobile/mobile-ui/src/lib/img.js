// Resize + re-encode photos before upload (phone cameras produce 3-12MB files).
const MAX = 1600; const QUALITY = 0.82; const PASS = 700 * 1024;
async function decode(file) {
  if (typeof createImageBitmap === 'function') { try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fallback */ } }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read. Choose a JPG, PNG or WEBP photo.')); };
    img.src = url;
  });
}
export async function prepareImage(file) {
  if (!file || !/^image\//.test(file.type || '')) throw new Error('Please choose an image file.');
  if (file.size > 25 * 1024 * 1024) throw new Error('That photo is too large (max 25MB).');
  const bmp = await decode(file);
  const w = bmp.width || bmp.naturalWidth; const h = bmp.height || bmp.naturalHeight;
  const scale = Math.min(1, MAX / Math.max(w, h));
  if (scale === 1 && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size <= PASS) { bmp.close?.(); return file; }
  const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', QUALITY));
  if (!blob) throw new Error('That image could not be processed. Try another photo.');
  return new File([blob], `${(file.name || 'photo').replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
}
