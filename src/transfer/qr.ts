import QRCode from 'qrcode';
import jsQR from 'jsqr';

// Integer module scale: non-integer scaling (width: 560) failed jsQR decoding at the 900-byte limit.
export const QR_OPTIONS = { errorCorrectionLevel: 'M' as const, margin: 4, scale: 8, color: { dark: '#000000', light: '#ffffff' } };

/** Render envelope text to a PNG data URL (black on white, 4-module quiet zone). */
export function qrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, QR_OPTIONS);
}

export function decodeImageData(img: ImageData): string | null {
  const r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
  return r ? r.data : null;
}

/** Decode a locally selected image file. Image never leaves the device. */
export async function decodeFile(file: File): Promise<string | null> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (PNG or JPEG).');
  if (file.size > 15 * 1024 * 1024) throw new Error('Image is larger than 15 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    for (const max of [1600, 800, 2400]) {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(bitmap, 0, 0, w, h);
      const text = decodeImageData(ctx.getImageData(0, 0, w, h));
      if (text) return text;
    }
    return null;
  } finally {
    bitmap.close();
  }
}
