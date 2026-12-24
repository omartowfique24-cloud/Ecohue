const MAX_DATA_URL_LENGTH = 145000;

export async function compressImageFile(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; keepPngAlpha?: boolean }
): Promise<string> {
  const allowedMimeTypes = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
  ]);
  if (!allowedMimeTypes.has(file.type.toLowerCase())) {
    throw new Error('শুধুমাত্র JPG, PNG, WebP বা GIF ছবির ফাইল নির্বাচন করুন।');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('ছবির সাইজ ১৫ MB-এর কম হতে হবে।');
  }

  const maxW = options?.maxWidth ?? 960;
  const maxH = options?.maxHeight ?? 720;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ছবিটি পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('ছবিটি লোড করা যায়নি।'));
    el.src = dataUrl;
  });

  let width = img.naturalWidth || maxW;
  let height = img.naturalHeight || maxH;
  const ratio = Math.min(1, maxW / width, maxH / height);
  width = Math.max(1, Math.round(width * ratio));
  height = Math.max(1, Math.round(height * ratio));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ব্রাউজারে ছবি প্রসেস করা যাচ্ছে না।');
  }

  const attemptEncode = (
    w: number,
    h: number,
    mime: 'image/webp' | 'image/jpeg' | 'image/png',
    quality: number
  ): string => {
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL(mime, quality);
  };

  if (options?.keepPngAlpha && file.type === 'image/png') {
    const pngOut = attemptEncode(width, height, 'image/png', 0.92);
    if (pngOut.length <= MAX_DATA_URL_LENGTH) return pngOut;
  }

  const qualities = [0.8, 0.68, 0.56, 0.45, 0.35];
  for (const q of qualities) {
    const webp = attemptEncode(width, height, 'image/webp', q);
    if (webp.startsWith('data:image/webp;base64,') && webp.length <= MAX_DATA_URL_LENGTH) {
      return webp;
    }
    const jpeg = attemptEncode(width, height, 'image/jpeg', q);
    if (jpeg.length <= MAX_DATA_URL_LENGTH) {
      return jpeg;
    }
  }

  // Final fallback: shrink dimensions slightly more
  const smallW = Math.max(160, Math.round(width * 0.65));
  const smallH = Math.max(120, Math.round(height * 0.65));
  const finalJpeg = attemptEncode(smallW, smallH, 'image/jpeg', 0.5);
  if (finalJpeg.length > MAX_DATA_URL_LENGTH) {
    throw new Error('ছবিটি অনেক বড়। অনুগ্রহ করে ছোট সাইজের ছবি বেছে নিন।');
  }
  return finalJpeg;
}
