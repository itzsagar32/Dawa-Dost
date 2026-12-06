/**
 * lib/matcher.ts — matches extracted brand names to our dataset.
 * Composition and price come ONLY from the dataset. The LLM never invents them.
 */

import Fuse from "fuse.js";
import { MatchItem } from "./schemas";

// Dataset types (mirrors generated medicines.json / janaushadhi.json)
// Composition and price come ONLY from these JSON files — never from LLM memory.
interface MedicineRow {
  brand: string;
  composition: string;
  salt: string;
  strength: string;
  form: string;
  priceApprox: number;
  janAushadhi: boolean;
  uses?: string[];
  sideEffects?: string[];
  takeWithFood?: string;
}

interface JanAushadhiRow {
  salt: string;
  strength: string;
  form: string;
  brand: string;
  priceApprox: number;
  url?: string;
}

// Loaded at runtime from the JSON files built by scripts/build-data.ts.
import medicineData from "../data/medicines.json";
import janAushadhiData from "../data/janaushadhi.json";

const medicineIndex: MedicineRow[] = medicineData;
const janAushadhiIndex: JanAushadhiRow[] = janAushadhiData;

const fuse = new Fuse(medicineIndex, {
  keys: ["brand", "salt", "composition"],
  threshold: 0.35,
  includeScore: true,
});

// Base URL for Jan Aushadhi medicine details
const JANAUSHADHI_BASE_URL = "https://janaushadhidava.com";

// Confirmed format: /medicine/<numeric-id>/<slug>-ip-<dosage>-mg
// e.g. /medicine/2060/paracetamol-tablets-ip-1000-mg
// Since we don't have access to their internal ID database, we use a search URL
// that works for any medicine: /search?q=<slug>

function makeSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

export function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
}

export function findJanAushadhi(salt: string, strength: string, form: string): JanAushadhiRow | undefined {
  const nSalt = normalize(salt);
  const nStrength = normalize(strength);
  const nForm = normalize(form);
  return janAushadhiIndex.find(
    (j) => normalize(j.salt) === nSalt && normalize(j.strength) === nStrength && normalize(j.form) === nForm
  );
}

export interface MatchOptions {
  brandName: string;
  strength?: string;
  dosageForm?: string;
}

export function matchBrand(opts: MatchOptions): MatchItem {
  const { brandName, strength, dosageForm } = opts;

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

  const best = results[0].item!;
  const jan = findJanAushadhi(best.salt, best.strength, best.form);

  // Use the URL directly from the dataset if available, otherwise construct it
  let janAushadhiUrl: string | undefined;
  if (jan?.url) {
    janAushadhiUrl = jan.url;
  } else {
    const saltSlug = makeSlug(best.salt);
    const formSlug = makeSlug(best.form);
    const strengthNum = best.strength.replace(/\D/g, "");
    janAushadhiUrl = `${JANAUSHADHI_BASE_URL}/search?q=${saltSlug}-${formSlug}-ip-${strengthNum}-mg`;
  }

  return {
    brandName,
    datasetMatch: true,
    composition: best.composition,
    priceApprox: best.priceApprox,
    janAushadhi: best.janAushadhi || Boolean(jan),
    janAushadhiSlug: jan?.url ?? undefined,
    janAushadhiUrl: janAushadhiUrl,
    note: jan
      ? "A Jan Aushadhi generic is available for this composition."
      : undefined,
  };
}

export function matchAll(lines: Array<{ brandName: string; strength?: string; dosageForm?: string }>): MatchItem[] {
  return lines.map((l) => matchBrand(l));
}

export { medicineIndex, janAushadhiIndex };
