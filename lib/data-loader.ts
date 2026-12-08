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

import type { CompositionRecord, Dataset, ParsedDataset } from "./types";
import {
  expandJanAushadhiRow,
  expandMedicineRow,
} from "./dataset-utils";

/**
 * Read and decompress .json.br files from the data directory.
 * Returns the raw dataset without any parsing.
 */
export async function loadData(): Promise<Dataset> {
  const dataDir = path.join(process.cwd(), "data");

  // Read medicines.json.br
  const medicinesBrPath = path.join(dataDir, "medicines.json.br");
  if (!fs.existsSync(medicinesBrPath)) {
    throw new Error("medicines.json.br not found");
  }
  const medicinesBr = fs.readFileSync(medicinesBrPath);
  const medicinesDecompressed = zlib.brotliDecompressSync(medicinesBr);
  const medicines = JSON.parse(medicinesDecompressed.toString("utf8")) as any[];

  // Read janaushadhi.json.br
  const jaBrPath = path.join(dataDir, "janaushadhi.json.br");
  if (!fs.existsSync(jaBrPath)) {
    throw new Error("janaushadhi.json.br not found");
  }
  const jaBr = fs.readFileSync(jaBrPath);
  const jaDecompressed = zlib.brotliDecompressSync(jaBr);
  const janaushadhi = JSON.parse(jaDecompressed.toString("utf8")) as any[];

  // Read compositions.json.br
  const compBrPath = path.join(dataDir, "compositions.json.br");
  if (!fs.existsSync(compBrPath)) {
    throw new Error("compositions.json.br not found");
  }
  const compBr = fs.readFileSync(compBrPath);
  const compDecompressed = zlib.brotliDecompressSync(compBr);
  const compositions = JSON.parse(compDecompressed.toString("utf8")) as Record<string, CompositionRecord>;

  return { medicines, janaushadhi, compositions };
}

/**
 * Load data and expand rows with parsed salt/strength/form fields.
 */
export async function loadParsedDataset(): Promise<ParsedDataset> {
  const data = await loadData();

  const medicines = (data.medicines ?? []).map(expandMedicineRow);
  const janaushadhi = (data.janaushadhi ?? []).map(expandJanAushadhiRow);

  return { medicines, janaushadhi, compositions: data.compositions };
}