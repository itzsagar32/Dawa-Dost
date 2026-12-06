/**
 * lib/ocr.ts — browser-side OCR fallback using Tesseract.js.
 *
 * Clearly labelled as lower accuracy, not for handwriting.
 * Feeds raw text into the same line-parsing step on the server.
 *
 * Tesseract.js is loaded lazily (dynamic import) so it doesn't bloat the
 * initial bundle unless the user explicitly opts into the fallback.
 */

let tesseractModule: any = null;
let loadingPromise: Promise<void> | null = null;

async function ensureTesseract(): Promise<any> {
  if (tesseractModule) return tesseractModule;
  if (loadingPromise) return loadingPromise.then(() => tesseractModule);

  loadingPromise = (async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Tesseract = (await import("tesseract.js")).default;
    tesseractModule = Tesseract;
  })();

  await loadingPromise;
  return tesseractModule;
}

export interface OCRResult {
  text: string;
  confidence: number;
}

export async function runOCR(imageBase64: string): Promise<OCRResult> {
  const Tesseract = await ensureTesseract();

  const result = await Tesseract.recognize(`data:image/jpeg;base64,${imageBase64}`, "eng", {
    logger: () => {}, // suppress progress logs
  });

  return {
    text: result.data?.text ?? "",
    confidence: result.data?.confidence ?? 0,
  };
}

export function isAvailable(): boolean {
  // Tesseract.js is a browser-only library; check at runtime.
  return typeof window !== "undefined" && typeof Worker !== "undefined";
}
