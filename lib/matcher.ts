/**
 * lib/matcher.ts — pure client-side fuzzy matching logic.
 *
 * NO Node.js imports. Data must be configured via configureMatchData()
 * from the server bundle (e.g. by the /api/match route on first request).
 *
 * Client-side usage: call matchBrand / matchAll after data is loaded.
 * Server-side usage: the /api/match route calls configureMatchData() on first hit.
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
// Module state (populated by configureMatchData from server bundle)
// ---------------------------------------------------------------------------

let _medicineData: BrandEntry[] = [];
let _janAushadhiData: JanAushadhiEntry[] = [];
let _compositionData: Record<string, CompositionRecord> = {};

let allBrands: string[] = [];
let fuse: Fuse<string> | null = null;

/**
 * Configure matcher with pre-loaded data (called by server bundle or API route).
 *
 * This is idempotent — safe to call multiple times.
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
}

/**
 * Simple brand index builder (lower-case deduplication).
 */
function buildBrandIndex(entries: BrandEntry[]): string[] {
  const seen = new Set<string>();
  for (const e of entries) {
    seen.add(e.brand.toLowerCase());
  }
  return Array.from(seen);
}

/**
 * Rebuild the Fuse search index from current data.
 */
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

// Export indices for alternatives module (these are populated by configureMatchData)
export { _medicineData as medicineIndex, _janAushadhiData as janAushadhiIndex, _compositionData as compositionIndex };