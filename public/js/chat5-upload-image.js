// The socket accepts 10 MiB. The private raster validator also limits each
// side to 8192 pixels and the area to 16 MP before Chat5 normalizes the image.
const CHAT5_UPLOAD_BYTES = 10 * 1024 * 1024;

function chat5PhotoType(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';

  const view = new DataView(buffer);
  const tag = offset => String.fromCharCode(...bytes.subarray(offset, offset + 4));
  if (bytes.length >= 8 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) {
    // Only resize still PNGs. An APNG declares its animation before IDAT.
    for (let offset = 8; offset + 12 <= bytes.length;) {
      const size = view.getUint32(offset);
      if (offset + 12 + size > bytes.length) break;
      const chunk = tag(offset + 4);
      if (chunk === 'acTL') break;
      if (chunk === 'IDAT') return 'image/png';
      offset += 12 + size;
    }
  }

  if (bytes.length >= 21 && tag(0) === 'RIFF' && tag(8) === 'WEBP') {
    const chunk = tag(12);
    if (chunk === 'VP8 ' || chunk === 'VP8L' || (chunk === 'VP8X' && !(bytes[20] & 2))) return 'image/webp';
  }
  return null;
}

function readChat5Image(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Unable to read the selected image.'));
    reader.readAsArrayBuffer(blob);
  });
}

async function prepareChat5Image(file) {
  if (file.size > 64 * 1024 * 1024) throw new Error('This file exceeds 64 MiB. Choose a smaller copy.');
  const original = await readChat5Image(file);
  const type = chat5PhotoType(original);
  const unchanged = { original, buffer: original, name: file.name };
  if (!type) {
    if (file.size > CHAT5_UPLOAD_BYTES) throw new Error('This format exceeds the 10 MiB upload limit. Export a JPEG copy.');
    return unchanged;
  }

  const image = new Image();
  const url = URL.createObjectURL(file.slice(0, file.size, type));
  let canvas;
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    const { naturalWidth: width, naturalHeight: height } = image;
    if (file.size <= CHAT5_UPLOAD_BYTES && Math.max(width, height) <= 8192 && width * height <= 16000000) return unchanged;

    // Match the long-side ceiling used for the final chat attachment.
    const scale = Math.min(1, 2048 / Math.max(width, height));
    canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob || blob.type !== 'image/jpeg' || !blob.size || blob.size > CHAT5_UPLOAD_BYTES) throw new Error();
    return { original, buffer: await readChat5Image(blob), name: file.name.replace(/\.[^.]*$/, '') + '.jpg' };
  } catch {
    throw new Error('The browser could not prepare this photo. Choose a smaller JPEG copy.');
  } finally {
    URL.revokeObjectURL(url);
    if (canvas) canvas.width = canvas.height = 0;
  }
}
