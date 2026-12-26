/**
 * Fast client-side image optimization before uploading.
 * Resizes oversized photos to max 1600px on the longest edge and compresses
 * to WebP (or JPEG fallback) so large mobile camera photos upload rapidly.
 */
export async function compressImageForUpload(
  file: File,
  opts: { maxDimension?: number; quality?: number; skipBelowBytes?: number } = {}
): Promise<File> {
  const maxDimension = opts.maxDimension ?? 1600;
  const quality = opts.quality ?? 0.82;
  const skipBelowBytes = opts.skipBelowBytes ?? 350 * 1024;

  const compressible = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!compressible.includes(file.type.toLowerCase()) || file.size <= skipBelowBytes) {
    return file;
  }

  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w <= 0 || h <= 0) {
          resolve(file);
          return;
        }
        if (w > maxDimension || h > maxDimension) {
          const ratio = Math.min(maxDimension / w, maxDimension / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        const targetType = file.type === 'image/png' ? 'image/webp' : 'image/jpeg';
        const ext = targetType === 'image/webp' ? '.webp' : '.jpg';

        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^.]+$/, '') || 'product';
            resolve(new File([blob], `${baseName}${ext}`, { type: targetType, lastModified: Date.now() }));
          },
          targetType,
          quality
        );
      } catch {
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}
