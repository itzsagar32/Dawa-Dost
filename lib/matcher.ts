/**
 * lib/matcher.ts — Fuzzy brand matching with dataset.
 *
 * Server-side: auto-loads .br files on first import (Node.js only).
 * Client-side: expects data to be pre-configured via configureMatchData()
 *   (e.g. from server bundle) or call the /api/match route.
 */

import Fuse from "fuse.js";
import { MatchItem } from "./schemas";

// ---------------------------------------------------------------------------
// Types for the data format
// ---------------------------------------------------------------------------

export interface BrandEntry {
  brand: string;
  compositionKey: string;
  priceApprox: number;
  packSize: string | null;
}

export interface CompositionRecord {
  salts: string[];
  strengths: string[];
  form: string;
}

export interface JanAushadhiEntry extends BrandEntry {
  url?: string;
}

// ---------------------------------------------------------------------------
// Module state (populated by configureMatchData or server auto-loader)
// ---------------------------------------------------------------------------

let _medicineData: BrandEntry[] = [];
let _janAushadhiData: JanAushadhiEntry[] = [];
let _compositionData: Record<string, CompositionRecord> = {};

let allBrands: string[] = [];
let fuse: Fuse<string> | null = null;
let _dataLoadAttempted = false;

/**
 * Configure matcher with pre-loaded data (called by server bundle or tests).
 */
export function configureMatchData(data: {
  medicines: BrandEntry[];
  janaushadhi: JanAushadhiEntry[];
  compositions: Record<string, CompositionRecord>;
}): void {
  _medicineData = data.medicines;
  _janAushadhiData = data.janaushadhi;
  _compositionData = data.compositions;
  buildSearchIndex();
  _dataLoadAttempted = true;
}

/**
 * Attempt to load data from .br files (server-side only).
 * Safe to call multiple times; only loads once.
 */
export async function loadDataFromFiles(): Promise<void> {
  if (_dataLoadAttempted) return;
  _dataLoadAttempted = true;

  // Only run in Node.js environment with fs
  if (typeof process === "undefined" || !process.versions?.node) {
    return;
  }

  try {
    // Dynamic imports to avoid bundling Node.js modules into client
    const fs = await import("fs");
    const path = await import("path");
    const zlib = await import("zlib");

    const dataDir = path.join(process.cwd(), "data");

    function readBr(filePath: string): any {
      if (!fs.existsSync(filePath)) return [];
      const buf = fs.readFileSync(filePath);
      try {
        return JSON.parse(zlib.brotliDecompressSync(buf).toString("utf8"));
      } catch {
        return JSON.parse(buf.toString("utf8"));
      }
    }

    const medicines = readBr(path.join(dataDir, "medicines.json.br"));
    const janaushadhi = readBr(path.join(dataDir, "janaushadhi.json.br"));
    const compositions = readBr(path.join(dataDir, "compositions.json.br"));

    const brandEntries = (medicines || []).map((m: any) => ({
      brand: m.brand,
      compositionKey: m.compositionKey,
      priceApprox: m.priceApprox,
      packSize: m.packSize,
    }));

    const janEntries = (janaushadhi || []).map((j: any) => ({
      brand: j.brand,
      compositionKey: j.compositionKey,
      priceApprox: j.priceApprox,
      packSize: j.packSize,
    }));

    configureMatchData({
      medicines: brandEntries,
      janaushadhi: janEntries,
      compositions,
    });
  } catch {
    // If files missing or any error, keep empty state.
  }
}

// Auto-initialize on server-side module import
loadDataFromFiles();

function buildBrandIndex(entries: BrandEntry[]): string[] {
  const seen = new Set<string>();
  for (const e of entries) {
    seen.add(e.brand.toLowerCase());
  }
  return Array.from(seen);
}

function buildSearchIndex(): void {
  allBrands = [
    ...buildBrandIndex(_medicineData),
    ...buildBrandIndex(_janAushadhiData),
  ];
  fuse = new Fuse(allBrands, {
    threshold: 0.35,
    includeScore: true,
    minMatchCharLength: 2,
  });
}

export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
}

function findComposition(compKey: string): CompositionRecord | undefined {
  return _compositionData[compKey];
}

function findJanAushadhi(
  salt: string,
  strength: string,
  form: string
): JanAushadhiEntry | undefined {
  const nSalt = normalize(salt);
  const nStrength = normalize(strength);
  const nForm = normalize(form);
  return _janAushadhiData.find((j) => {
    const comp = findComposition(j.compositionKey);
    if (!comp) return false;
    return (
      comp.salts.some((s) => normalize(s) === nSalt) &&
      comp.strengths.some((s) => normalize(s) === nStrength) &&
      normalize(comp.form) === nForm
    );
  });
}

export interface MatchOptions {
  brandName: string;
  strength?: string;
  dosageForm?: string;
}

/**
 * Match a single brand name against the dataset.
 */
export function matchBrand(opts: MatchOptions): MatchItem {
  const { brandName } = opts;

  if (!fuse) {
    return {
      brandName,
      datasetMatch: false,
      janAushadhi: false,
      janAushadhiUrl: undefined,
      janAushadhiSlug: undefined,
      note: "We could not find this medicine in our dataset.",
    };
  }

  // Fuse search on unique brand names
  const results = fuse.search(brandName);
  if (!results.length) {
    return {
      brandName,
      datasetMatch: false,
      janAushadhi: false,
      janAushadhiUrl: undefined,
      janAushadhiSlug: undefined,
      note: "We could not find this medicine in our dataset.",
    };
  }

  const bestBrandName = results[0].item as string;

  // Find the full entry for this brand (match exact or case-insensitive)
  const bestEntry: BrandEntry | undefined = _medicineData.find(
    (e) => e.brand.toLowerCase() === bestBrandName.toLowerCase()
  ) ?? _janAushadhiData.find(
    (e) => e.brand.toLowerCase() === bestBrandName.toLowerCase()
  );

  if (!bestEntry) {
    return {
      brandName,
      datasetMatch: false,
      janAushadhi: false,
      janAushadhiUrl: undefined,
      janAushadhiSlug: undefined,
      note: "We could not find this medicine in our dataset.",
    };
  }

  const comp = findComposition(bestEntry.compositionKey);
  const firstSalt = comp?.salts[0] ?? "";
  const firstStrength = comp?.strengths[0] ?? "";
  const form = comp?.form ?? "unknown";

  const jan = findJanAushadhi(firstSalt, firstStrength, form);

  let janAushadhiUrl: string | undefined;
  if (jan) {
    const saltSlug = firstSalt.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, "-");
    const formSlug = form.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, "-");
    const strengthNum = firstStrength.replace(/\D/g, "");
    janAushadhiUrl = `https://janaushadhidava.com/search?q=${saltSlug}-${formSlug}-ip-${strengthNum}-mg`;
  }

  return {
    brandName,
    datasetMatch: true,
    composition: bestEntry.compositionKey,
    priceApprox: bestEntry.priceApprox,
    janAushadhi: Boolean(jan),
    janAushadhiSlug: jan?.url ?? undefined,
    janAushadhiUrl: janAushadhiUrl,
    note: jan
      ? "A Jan Aushadhi generic is available for this composition."
      : undefined,
  };
}

/**
 * Match all provided brand names.
 */
export function matchAll(
  lines: Array<{ brandName: string; strength?: string; dosageForm?: string }>
): MatchItem[] {
  return lines.map((l) => matchBrand(l));
}

// Export indices for alternatives module
export { _medicineData as medicineIndex, _janAushadhiData as janAushadhiIndex, _compositionData as compositionIndex };