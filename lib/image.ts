/**
 * lib/image.ts — client-side image resize and compression.
 * Runs in the browser only; images never leave the client until upload.
 */

/**
 * Resize an image file to max 1600px on the long edge and compress to
 * ~0.8 JPEG quality. Returns a base64 data URL (without the data: prefix).
 *
 * Small images (< 1600px and < 500KB) skip canvas entirely and are
 * read directly — this makes the preview appear instantly.
 */
export async function resizeAndCompress(
  file: File,
  opts?: { maxSize?: number; quality?: number }
): Promise<string> {
  const maxSize = opts?.maxSize ?? 1600;
  const quality = opts?.quality ?? 0.8;

  // Fast path: small image, skip canvas, read file directly.
  if (file.size < 500 * 1024) {
    try {
      const img = await loadImage(file);
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w <= maxSize && h <= maxSize) {
        // Small enough — return original file as base64 directly.
        return await fileToBase64(file);
      }
    } catch {
      // If we can't load, fall through to canvas path.
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let width = img.width;
      let height = img.height;

      if (width > height && width > maxSize) {
        height = Math.round((height * maxSize) / width);
        width = maxSize;
      } else if (height > width && height > maxSize) {
        width = Math.round((width * maxSize) / height);
        height = maxSize;
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Could not create canvas context"));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Could not compress image"));
            return;
          }
          const reader = new FileReader();
          reader.onloadend = () => {
            const data = reader.result as string;
            const base64 = data.split(",")[1];
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** Helper: load a File into an HTMLImageElement. */
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/** Helper: read a File as base64 (without data: prefix). */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const data = reader.result as string;
      resolve(data.split(",")[1]);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Accepted MIME types for upload.
 */
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Extensions we accept when the browser reports no MIME type
 * (some Android/iOS photo pickers send an empty file.type).
 */
const ACCEPTED_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];

export function isAcceptedFile(file: File): boolean {
  if (file.type) {
    return ACCEPTED_TYPES.includes(file.type.toLowerCase());
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ACCEPTED_EXTENSIONS.includes(ext);
}
