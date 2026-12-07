/**
 * lib/alternatives.ts — Same-composition alternative engine.
 *
 * Given a matched medicine, finds all products in medicines.json and
 * janaushadhi.json with the SAME compositionKey (same salts, same strengths,
 * same form). Computes price per unit, returns the cheapest 3 options,
 * flags Jan Aushadhi items, and computes savings vs what the user paid.
 *
 * All prices and compositions come ONLY from the dataset — never from LLM
 * memory or scraping.
 */

import { medicineIndex, janAushadhiIndex, normalize } from "./matcher";
import { MatchItem } from "./schemas";
import { buyLinkFor } from "./buyLinks";

/**
 * Shape of a row from either dataset (new compact format).
 */
interface AltRow {
  brand: string;
  compositionKey: string;
  priceApprox: number;
  packSize: string | null;
}

/**
 * Extended row with optional fields added during candidate preparation.
 */
interface ExtendedAltRow extends AltRow {
  manufacturer?: string;
  janAushadhi?: boolean;
}

export interface Alternative {
  brand: string;
  manufacturer: string | null;
  priceApprox: number;
  packSize: string | null;
  pricePerUnit: number | null;
  janAushadhi: boolean;
  compositionKey: string;
  packSizeDiffers: boolean;
  savingsPercent: number | null;
  savingsPerPack: number | null;
  buyLink: string;
}

export interface AlternativesResult {
  alternatives: Alternative[];
  message?: string;
  referencePrice: number | null;
  referencePackSize: string | null;
}

/**
 * Try to parse a pack count from brand / pack size text.
 * Matches patterns like "x10", "10 tablets", "10s", "strip of 10".
 * Returns null when not parseable.
 */
function parsePackCount(brand: string, packSize?: string | null): number | null {
  const text = (packSize ?? brand).toLowerCase();

  const m = text.match(/(\d+)\s*(tablet|capsule|s|strip|pack|pcs?|pc\b)/);
  if (m) return parseInt(m[1], 10);

  const m2 = text.match(/x(\d+)\b/);
  if (m2) return parseInt(m2[1], 10);

  return null;
}

/**
 * Find same-composition alternatives for a matched medicine.
 *
 * @param matched - A MatchItem from the matcher (datasetMatch must be true).
 * @param userPaidPrice - What the user actually paid (from bill). Falls back
 *   to the matched brand's dataset price if not provided.
 */
export function findAlternatives(
  matched: MatchItem,
  userPaidPrice?: number
): AlternativesResult {
  if (!matched.datasetMatch || !matched.composition) {
    return {
      alternatives: [],
      message: "No same-composition alternative found in our data.",
      referencePrice: userPaidPrice ?? matched.priceApprox ?? null,
      referencePackSize: null,
    };
  }

  // Locate the source row in our dataset to get salt/strength/form/packSize.
  const sourceRow = medicineIndex.find(
    (m) => m.brand.toLowerCase() === matched.brandName.toLowerCase()
  ) as AltRow | undefined;
  if (!sourceRow) {
    return {
      alternatives: [],
      message: "No same-composition alternative found in our data.",
      referencePrice: userPaidPrice ?? matched.priceApprox ?? null,
      referencePackSize: null,
    };
  }

  const refKey = matched.composition;
  const refPackCount = parsePackCount(sourceRow.brand, sourceRow.packSize);
  const refPackSize = sourceRow.packSize ?? null;
  // What the user paid (from bill) is the baseline for savings.
  const referencePrice = userPaidPrice ?? matched.priceApprox ?? sourceRow.priceApprox;

  // Combine both datasets into one candidate list.
  const janRows: ExtendedAltRow[] = (janAushadhiIndex as AltRow[]).map((j) => ({
    ...j,
    janAushadhi: true,
    manufacturer: "Jan Aushadhi",
  }));
  const candidates: ExtendedAltRow[] = [...(medicineIndex as AltRow[]), ...janRows];

  const ranked = candidates
    .filter((c) => c.brand.toLowerCase() !== matched.brandName.toLowerCase()) // exclude same product
    .filter((c) => c.compositionKey === refKey) // same compositionKey
    .map((c): Alternative => {
      const packCount = parsePackCount(c.brand, c.packSize);
      const packSizeEqual =
        refPackSize && c.packSize ? normalize(refPackSize) === normalize(c.packSize) : false;
      const packSizeDiffers = refPackSize && c.packSize && !packSizeEqual;

      const pricePerUnit = packCount ? c.priceApprox / packCount : null;
      const refPricePerUnit = refPackCount ? referencePrice / refPackCount : null;

      let savingsPercent: number | null = null;
      let savingsPerPack: number | null = null;

      if (refPricePerUnit && pricePerUnit && pricePerUnit < refPricePerUnit) {
        savingsPerPack = refPricePerUnit - pricePerUnit;
        savingsPercent = (savingsPerPack / refPricePerUnit) * 100;
      }

      return {
        brand: c.brand,
        manufacturer: c.manufacturer ?? null,
        priceApprox: c.priceApprox,
        packSize: c.packSize ?? null,
        pricePerUnit,
        janAushadhi: c.janAushadhi ?? false,
        compositionKey: refKey,
        packSizeDiffers: Boolean(packSizeDiffers),
        savingsPercent,
        savingsPerPack,
        buyLink: buyLinkFor(c.brand),
      };
    })
    // Cheapest first by price per unit, then by pack price.
    .sort(
      (a, b) =>
        (a.pricePerUnit ?? a.priceApprox) - (b.pricePerUnit ?? b.priceApprox)
    );

  const alternatives = ranked.slice(0, 3);

  // Always surface a Jan Aushadhi option when one exists for this composition,
  // even if it is not among the three absolute cheapest brands.
  const cheapestJan = ranked.find((a) => a.janAushadhi);
  if (cheapestJan && !alternatives.some((a) => a.janAushadhi)) {
    if (alternatives.length < 3) {
      alternatives.push(cheapestJan);
    } else {
      alternatives[alternatives.length - 1] = cheapestJan;
      alternatives.sort(
        (a, b) =>
          (a.pricePerUnit ?? a.priceApprox) - (b.pricePerUnit ?? b.priceApprox)
      );
    }
  }

  const result: AlternativesResult = {
    alternatives,
    referencePrice,
    referencePackSize: refPackSize,
  };

  if (alternatives.length === 0) {
    result.message = "No same-composition alternative found in our data.";
  }

  return result;
}