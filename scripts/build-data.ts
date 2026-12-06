/**
 * scripts/build-data.ts
 *
 * Builds data/medicines.json and data/janaushadhi.json from raw CSVs in
 * data/raw/. Composition and price come ONLY from these CSVs — never from
 * LLM memory or scraping.
 *
 * Usage:
   npm run build-data   (tsx scripts/build-data.ts)
 */

import fs from "fs";
import path from "path";

const RAW_DIR = path.resolve(__dirname, "../data/raw");
const OUT_DIR = path.resolve(__dirname, "../data");

const MEDICINES_CSV = path.join(RAW_DIR, "medicines-india.csv");
const JA_CSV = path.join(RAW_DIR, "janaushadhi.csv");

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Composition {
  salt: string;          // lowercased, trimmed, e.g. "paracetamol"
  strengthValue: number; // e.g. 500
  strengthUnit: string;  // e.g. "mg"
}

interface NormalisedMedicine {
  id: string;
  brand: string;
  manufacturer: string | null;
  price: number;                 // approximate, in rupees
  packSize: string;
  form: string;                  // tablet | capsule | syrup | injection | cream | drops | unknown
  compositions: Composition[];
  discontinued: boolean;
  compositionKey: string;        // e.g. "paracetamol:500mg|tablet"
  source?: string;               // "janaushadhi" for Jan Aushadhi list
}

interface BuildResult {
  kept: NormalisedMedicine[];
  droppedMissingComposition: number;
  droppedDiscontinued: number;
  droppedOther: number;
  totalSeen: number;
}

// ---------------------------------------------------------------------------
// CSV parsing (dependency-free, handles quoted fields)
// ---------------------------------------------------------------------------

function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === '"') {
      i++; // skip opening quote
      let field = "";
      while (i < line.length) {
        if (line[i] === '"') {
          if (i + 1 < line.length && line[i + 1] === '"') {
            field += '"';
            i += 2;
          } else {
            i++; // skip closing quote
            break;
          }
        } else {
          field += line[i];
          i++;
        }
      }
      if (i < line.length && line[i] === ",") i++;
      fields.push(field);
    } else {
      let field = "";
      while (i < line.length && line[i] !== ",") {
        field += line[i];
        i++;
      }
      if (i < line.length && line[i] === ",") i++;
      fields.push(field);
    }
  }
  return fields;
}

function parseCSV(csvText: string): Record<string, string>[] {
  const lines = csvText.split(/\r?\n/);
  if (lines.length === 0) return [];
  const headers = parseCSVLine(lines[0]).map((h) => h.trim());
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const values = parseCSVLine(line);
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = (values[j] ?? "").trim();
    }
    rows.push(row);
  }
  return rows;
}

function readCSV(filePath: string): Record<string, string>[] {
  if (!fs.existsSync(filePath)) {
    console.warn(`[build-data] File not found, skipping: ${filePath}`);
    return [];
  }
  const text = fs.readFileSync(filePath, "utf8");
  return parseCSV(text);
}

// ---------------------------------------------------------------------------
// Normalisation helpers
// ---------------------------------------------------------------------------

const FORM_RULES: Array<{ keywords: string[]; form: string }> = [
  { keywords: ["tablet", "tab", "tabs"], form: "tablet" },
  { keywords: ["capsule", "cap", "caps"], form: "capsule" },
  { keywords: ["syrup", "suspension", "liq"], form: "syrup" },
  { keywords: ["injection", "inj", "ampoule", "vial"], form: "injection" },
  { keywords: ["cream", "ointment", "gel"], form: "cream" },
  { keywords: ["drop"], form: "drops" },
];

function inferForm(text: string): string {
  const t = text.toLowerCase();
  for (const { keywords, form } of FORM_RULES) {
    for (const kw of keywords) {
      if (t.includes(kw)) return form;
    }
  }
  return "unknown";
}

function parsePrice(raw: string): number {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[^\d.]/g, "");
  const val = parseFloat(cleaned);
  return isNaN(val) ? 0 : val;
}

/**
 * Parse one composition cell like "Paracetamol (500mg)" or
 * "Omeprazole 20mg + Domperidone 10mg" into composition objects.
 */
function parseCompositions(text: string): Composition[] {
  if (!text) return [];

  // Split multi-salt cells by +, &, or "and"
  const parts = text.split(/[+&]|(?:\s+and\s+)/i);

  const compositions: Composition[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    // Find strength: number + unit
    const m = trimmed.match(/([\d.]+)\s*(mg|g|mcg|µg|ug|ml|%)\b/i);
    if (!m) continue;

    const strengthValue = parseFloat(m[1]);
    const strengthUnit = m[2].toLowerCase();

    // Salt is the text before the strength
    const before = trimmed.slice(0, m.index).trim();
    const salt = before
      .replace(/[\(\)\[\],\-]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .filter((w) => !["and", "with", "plus"].includes(w.toLowerCase()))
      .map((w) => w.toLowerCase())
      .join(" ")
      .trim();

    if (!salt) continue;

    const key = `${salt}:${strengthValue}${strengthUnit}`;
    if (seen.has(key)) continue;
    seen.add(key);

    compositions.push({ salt, strengthValue, strengthUnit });
  }

  return compositions;
}

function buildCompositionKey(compositions: Composition[], form: string): string {
  const parts = compositions
    .map((c) => `${c.salt}:${c.strengthValue}${c.strengthUnit}`)
    .sort(); // salts sorted alphabetically
  return parts.join("+") + "|" + form;
}

function normalizeId(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
}

// ---------------------------------------------------------------------------
// Normalisers
// ---------------------------------------------------------------------------

function normaliseMedicineRow(
  row: Record<string, string>,
  idPrefix: string
): { medicine: NormalisedMedicine | null; dropReason: "missing-composition" | "discontinued" | "other" | null } {
  const name = (row["name"] || row["Brand"] || row["brand"] || "").trim();
  const manufacturer =
    (row["manufacturer_name"] || row["Manufacturer"] || row["manufacturer"] || "").trim() || null;
  const priceRaw =
    row["price"] || row["Price"] || row["MRP"] || row["mrp"] || "0";
  const packSize =
    (row["pack_size_label"] || row["Pack Size"] || row["pack size"] || row["unit size"] || "").trim();
  const discontinuedRaw =
    row["Is_discontinued"] || row["Discontinued"] || row["discontinued"] || "";
  const comp1 = row["short_composition1"] || row["Composition1"] || row["composition1"] || "";
  const comp2 = row["short_composition2"] || row["Composition2"] || row["composition2"] || "";

  const price = parsePrice(priceRaw);
  const compositions = [...parseCompositions(comp1), ...parseCompositions(comp2)];

  // Drop rows with missing composition
  if (compositions.length === 0) {
    return { medicine: null, dropReason: "missing-composition" };
  }

  // Drop discontinued items
  const discontinued = ["true", "1", "yes", "y"].includes(
    String(discontinuedRaw).trim().toLowerCase()
  );
  if (discontinued) {
    return { medicine: null, dropReason: "discontinued" };
  }

  const form = inferForm(name + " " + packSize);
  const compositionKey = buildCompositionKey(compositions, form);

  const medicine: NormalisedMedicine = {
    id: `${idPrefix}-${normalizeId(name)}-${normalizeId(compositionKey)}`,
    brand: name,
    manufacturer,
    price,
    packSize,
    form,
    compositions,
    discontinued: false,
    compositionKey,
  };

  return { medicine, dropReason: null };
}

function normaliseJanAushadhiRow(
  row: Record<string, string>
): { medicine: NormalisedMedicine | null; dropReason: "missing-composition" | "discontinued" | "other" | null } {
  const drugCode = (row["drug code"] || row["Drug Code"] || row["code"] || "").trim();
  const genericName = (row["generic name"] || row["Generic Name"] || row["name"] || "").trim();
  const unitSize = (row["unit size"] || row["Unit Size"] || row["pack_size_label"] || "").trim();
  const mrpRaw = row["MRP"] || row["mrp"] || row["price"] || "0";

  const compositions = [...parseCompositions(genericName)];
  if (compositions.length === 0) {
    return { medicine: null, dropReason: "missing-composition" };
  }

  const price = parsePrice(mrpRaw);
  const form = inferForm(genericName + " " + unitSize);
  const compositionKey = buildCompositionKey(compositions, form);

  const medicine: NormalisedMedicine = {
    id: `ja-${drugCode || normalizeId(genericName)}-${normalizeId(compositionKey)}`,
    brand: genericName,
    manufacturer: "Jan Aushadhi",
    price,
    packSize: unitSize,
    form,
    compositions,
    discontinued: false,
    compositionKey,
    source: "janaushadhi",
  };

  return { medicine, dropReason: null };
}

// ---------------------------------------------------------------------------
// Main build
// ---------------------------------------------------------------------------

function build(): BuildResult {
  const result: BuildResult = {
    kept: [],
    droppedMissingComposition: 0,
    droppedDiscontinued: 0,
    droppedOther: 0,
    totalSeen: 0,
  };

  // --- Main medicine dataset ---
  const medicineRows = readCSV(MEDICINES_CSV);
  for (const row of medicineRows) {
    result.totalSeen++;
    const { medicine, dropReason } = normaliseMedicineRow(row, "med");
    if (medicine) {
      result.kept.push(medicine);
    } else if (dropReason === "missing-composition") {
      result.droppedMissingComposition++;
    } else if (dropReason === "discontinued") {
      result.droppedDiscontinued++;
    } else {
      result.droppedOther++;
    }
  }

  // --- Jan Aushadhi dataset ---
  const jaRows = readCSV(JA_CSV);
  for (const row of jaRows) {
    result.totalSeen++;
    const { medicine, dropReason } = normaliseJanAushadhiRow(row);
    if (medicine) {
      result.kept.push({ ...medicine, source: "janaushadhi" });
    } else if (dropReason === "missing-composition") {
      result.droppedMissingComposition++;
    } else if (dropReason === "discontinued") {
      result.droppedDiscontinued++;
    } else {
      result.droppedOther++;
    }
  }

  return result;
}

function writeJson(filePath: string, data: unknown): void {
  fs.writeFileSync(filePath, JSON.stringify(data), "utf8");
}

function fileSizeKB(filePath: string): number {
  const stat = fs.statSync(filePath);
  return Math.round((stat.size / 1024) * 100) / 100;
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

function main(): void {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const result = build();

  // Split medicines by source for output
  const regular = result.kept.filter((m) => m.source !== "janaushadhi");
  const janaushadhi = result.kept.filter((m) => m.source === "janaushadhi");

  const medicinesPath = path.join(OUT_DIR, "medicines.json");
  const jaPath = path.join(OUT_DIR, "janaushadhi.json");

  let medicinesPayload: unknown = regular;

  // If > ~15MB, split by first letter of brand for lazy loading
  const approxSize = JSON.stringify(regular).length;
  const SPLIT_THRESHOLD = 15 * 1024 * 1024; // 15 MB

  if (approxSize > SPLIT_THRESHOLD) {
    const split: Record<string, NormalisedMedicine[]> = {};
    for (const m of regular) {
      const letter = m.brand.charAt(0).toLowerCase();
      const key = /[a-z]/.test(letter) ? letter : "other";
      if (!split[key]) split[key] = [];
      split[key].push(m);
    }
    writeJson(medicinesPath, split);
    console.log(`[build-data] Split medicines.json by first letter (${Object.keys(split).length} groups)`);
  } else {
    writeJson(medicinesPath, regular);
  }

  writeJson(jaPath, janaushadhi);

  console.log(`[build-data] Total rows seen: ${result.totalSeen}`);
  console.log(`[build-data] Kept: ${result.kept.length} (medicines: ${regular.length}, janaushadhi: ${janaushadhi.length})`);
  console.log(`[build-data] Dropped — missing composition: ${result.droppedMissingComposition}, discontinued: ${result.droppedDiscontinued}, other: ${result.droppedOther}`);
  console.log(`[build-data] Wrote ${medicinesPath} (${fileSizeKB(medicinesPath)} KB)`);
  console.log(`[build-data] Wrote ${jaPath} (${fileSizeKB(jaPath)} KB)`);
}

main();
