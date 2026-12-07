/**
 * lib/data-loader.ts — Server-side data loading using Brotli decompression.
 * This runs ONLY on the server (edge/server components).
 * It should NEVER be imported by client components.
 */

'use server';

import { createRequire } from "module";
const require = createRequire(import.meta.url);
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

// Server-side only: read and decompress .json.br files
export async function loadData(): Promise<{
  medicines: Array<{ brand: string; compositionKey: string; priceApprox: number; packSize: string | null }>;
  janaushadhi: Array<{ brand: string; compositionKey: string; priceApprox: number; packSize: string | null }>;
  compositions: Record<string, { salts: string[]; strengths: string[]; form: string }>;
}> {
  const dataDir = path.join(process.cwd(), "data");

  // Read medicines.json.br
  const medicinesBrPath = path.join(dataDir, "medicines.json.br");
  if (!fs.existsSync(medicinesBrPath)) {
    throw new Error("medicines.json.br not found");
  }
  const medicinesBr = fs.readFileSync(medicinesBrPath);
  const medicinesDecompressed = zlib.brotliDecompressSync(medicinesBr);
  const medicines: any[] = JSON.parse(medicinesDecompressed.toString("utf8"));

  // Read janaushadhi.json.br
  const jaBrPath = path.join(dataDir, "janaushadhi.json.br");
  if (!fs.existsSync(jaBrPath)) {
    throw new Error("janaushadhi.json.br not found");
  }
  const jaBr = fs.readFileSync(jaBrPath);
  const jaDecompressed = zlib.brotliDecompressSync(jaBr);
  const janaushadhi: any[] = JSON.parse(jaDecompressed.toString("utf8"));

  // Read compositions.json.br
  const compBrPath = path.join(dataDir, "compositions.json.br");
  if (!fs.existsSync(compBrPath)) {
    throw new Error("compositions.json.br not found");
  }
  const compBr = fs.readFileSync(compBrPath);
  const compDecompressed = zlib.brotliDecompressSync(compBr);
  const compositions: Record<string, any> = JSON.parse(compDecompressed.toString("utf8"));

  return { medicines, janaushadhi, compositions };
}