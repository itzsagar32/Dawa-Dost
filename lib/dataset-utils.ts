/**
 * lib/dataset-utils.ts — Shared dataset utilities (no server-only code).
 * Safe to import from both client and server components.
 */

import type { CompositionRecord, ParsedJanAushadhiRow, ParsedMedicineRow } from "./types";

/**
 * Parse compositionKey like "paracetamol:500mg|tablet" into salt/strength/form.
 * Format: "salt:strength|form" or "salt1:str1+salt2:str2|form"
 */
export function parseCompositionKey(key: string): { salt: string; strength: string; form: string } {
  const [saltsPart, form] = key.split("|");
  const salts = saltsPart.split("+");
  const firstSalt = salts[0];
  const [salt, strength] = firstSalt.split(":");
  return { salt: salt ?? "", strength: strength ?? "", form: form ?? "" };
}

/**
 * Normalize text for comparison (lowercase, remove non-alphanumeric).
 */
export function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "").trim();
}

/**
 * Parse a medicine row to add salt/strength/form fields plus janAushadhi flag.
 */
export function expandMedicineRow(m: any): ParsedMedicineRow {
  const parsed = parseCompositionKey(m.compositionKey);
  return {
    brand: m.brand,
    compositionKey: m.compositionKey,
    priceApprox: m.priceApprox,
    packSize: m.packSize,
    salt: parsed.salt,
    strength: parsed.strength,
    form: parsed.form,
    janAushadhi: false,
  };
}

/**
 * Parse a jan aushadhi row to add salt/strength/form fields.
 */
export function expandJanAushadhiRow(j: any): ParsedJanAushadhiRow {
  const parsed = parseCompositionKey(j.compositionKey);
  return {
    brand: j.brand,
    compositionKey: j.compositionKey,
    priceApprox: j.priceApprox,
    packSize: j.packSize,
    salt: parsed.salt,
    strength: parsed.strength,
    form: parsed.form,
    url: j.url,
  };
}

/**
 * Find a Jan Aushadhi entry matching salt, strength, and form.
 */
export function findJanAushadhi(
  rows: ParsedJanAushadhiRow[],
  salt: string,
  strength: string,
  form: string
): ParsedJanAushadhiRow | undefined {
  const nSalt = normalizeText(salt);
  const nStrength = normalizeText(strength);
  const nForm = normalizeText(form);
  return rows.find((j) =>
    normalizeText(j.salt) === nSalt &&
    normalizeText(j.strength) === nStrength &&
    normalizeText(j.form) === nForm
  );
}

/**
 * Simple local explanation template for a medicine.
 */
export function localExplainOne(input: { brandName: string; composition?: string }) {
  return {
    plainName: input.brandName,
    usedFor: ["As directed by your doctor"],
    bodySystem: "Unknown",
    organs: [],
    howItWorks: "This medicine is listed in the dataset.",
    pros: ["Listed in dataset"],
    cons: ["No detailed information available"],
    commonSideEffects: ["Consult your doctor or pharmacist"],
    callDoctorIf: ["If you have questions about this medicine"],
    takeWithFood: "any",
    cautions: ["Consult your doctor"],
  };
}