/**
 * scripts/build-data.ts
 *
 * Builds a compressed, compact dataset for Dawa Dost from raw CSVs in
 * data/raw/ (gitignored — never committed).
 *
 * Data model:
 *   - compositions table: unique compositionKey -> { salts, strengths, form }
 *   - brands table: brand entries { brand, compositionKey, priceApprox, packSize }
 *   - Deduplication by (brand, compositionKey, packSize)
 *   - Discontinued rows and rows with no composition are dropped.
 *
 * Output:
 *   - data/medicines.json.br        — Brotli-compressed brands table (committed)
 *   - data/janaushadhi.json.br      — Brotli-compressed Jan Aushadhi table (committed)
 *   - data/compositions.json.br     — Brotli-compressed compositions table (committed)
 *   - data/medicines.json           — un-compressed copy (dev convenience, gitignored)
 *   - data/janaushadhi.json         — un-compressed copy (dev convenience, gitignored)
 *   - data/compositions.json        — un-compressed copy (dev convenience, gitignored)
 *
 * Usage:
 *   npm run build-data   (tsx scripts/build-data.ts)
 */

import fs from "fs";
import path from "path";
import zlib from "zlib";

const RAW_DIR = path.resolve(__dirname, "../data/raw");
const OUT_DIR = path.resolve(__dirname, "../data");

const MEDICINES_CSV = path.join(RAW_DIR, "A_Z_medicines_dataset_of_India.csv");
const JA_CSV = path.join(RAW_DIR, "janaushadhi.csv");

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Composition {
  salt: string;
  strengthValue: number;
  strengthUnit: string;
}

interface CompositionRecord {
  salts: string[];
  strengths: string[];
  form: string;
}

interface BrandEntry {
  brand: string;
  compositionKey: string;
  priceApprox: number;
  packSize: string | null;
}

// ---------------------------------------------------------------------------
// Helpers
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

function readCSV(filePath: string): Record<string, string>[] {
  if (!fs.existsSync(filePath)) return [];
  const text = fs.readFileSync(filePath, "utf8");
  const lines = text.split(/\r?\n/);
  if (lines.length === 0) return [];
  const headers = parseCSVLine(lines[0]).map((h) => h.trim());
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const values = parseCSVLine(line);
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length && j < values.length; j++) {
      row[headers[j]] = values[j] ?? "";
    }
    rows.push(row);
  }
  return rows;
}

function parsePrice(raw: string): number {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[^\d.]/g, "");
  const val = parseFloat(cleaned);
  return isNaN(val) ? 0 : val;
}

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

/**
 * Parse one composition cell like "Paracetamol (500mg)" or
 * "Omeprazole 20mg + Domperidone 10mg" into Composition objects.
 */
function parseCompositions(text: string): Composition[] {
  if (!text) return [];

  const parts = text.split(/[+&]|(?:\s+and\s+)/i);
  const compositions: Composition[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    const m = trimmed.match(/([\d.]+)\s*(mg|g|mcg|µg|ug|ml|%)\b/i);
    if (!m) continue;

    const strengthValue = parseFloat(m[1]);
    const strengthUnit = m[2].toLowerCase();

    const before = trimmed.slice(0, m.index).trim();
    const salt = before
      .replace(/[()[\]\-,]/g, " ")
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

/**
 * Build a compositionKey: salts sorted alphabetically joined with "+",
 * then "|form". e.g. "amoxycillin:500mg+clavulanic acid:125mg|tablet"
 */
function buildCompositionKey(compositions: Composition[], form: string): string {
  const parts = compositions
    .map((c) => `${c.salt}:${c.strengthValue}${c.strengthUnit}`)
    .sort();
  return parts.join("+") + "|" + form;
}

// ---------------------------------------------------------------------------
// Row normalisation
// ---------------------------------------------------------------------------

function normaliseRow(
  row: Record<string, string>,
  nameKeys: string[],
  priceKeys: string[],
  discKeys: string[],
  packKeys: string[],
  comp1Keys: string[],
  comp2Keys: string[]
): {
  entry: BrandEntry | null;
  dropReason: "missing-composition" | "discontinued" | null;
} {
  const name = nameKeys
    .map((k) => row[k])
    .filter(Boolean)
    .map((v) => v!.trim())
    .find((v) => v.length > 0) ?? "";

  const discRaw = discKeys
    .map((k) => row[k])
    .filter(Boolean)
    .map((v) => v!.trim().toLowerCase())
    .find((v) => v.length > 0) ?? "";
  const discontinued = ["true", "1", "yes", "y"].includes(discRaw);
  if (discontinued) {
    return { entry: null, dropReason: "discontinued" };
  }
  if (!name) {
    return { entry: null, dropReason: null };
  }

  const priceRaw = priceKeys
    .map((k) => row[k])
    .filter(Boolean)
    .find((v) => v.length > 0) ?? "0";
  const price = parsePrice(priceRaw);

  const packSize = packKeys
    .map((k) => row[k])
    .filter(Boolean)
    .map((v) => v!.trim())
    .find((v) => v.length > 0);

  const comp1 = comp1Keys
    .map((k) => row[k])
    .filter(Boolean)
    .find((v) => v.length > 0) ?? "";
  const comp2 = comp2Keys
    .map((k) => row[k])
    .filter(Boolean)
    .find((v) => v.length > 0) ?? "";

  const compositions = [...parseCompositions(comp1), ...parseCompositions(comp2)];
  if (compositions.length === 0) {
    return { entry: null, dropReason: "missing-composition" };
  }

  const form = inferForm(name + " " + (packSize ?? ""));
  const compositionKey = buildCompositionKey(compositions, form);

  return {
    entry: {
      brand: name,
      compositionKey,
      priceApprox: price,
      packSize: packSize ?? null,
    },
    dropReason: null,
  };
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

function build() {
  const compositionMap = new Map<string, CompositionRecord>();

  function registerComposition(compositions: Composition[], form: string, key: string): void {
    if (compositionMap.has(key)) return;
    compositionMap.set(key, {
      salts: compositions.map((c) => c.salt),
      strengths: compositions.map((c) => `${c.strengthValue}${c.strengthUnit}`),
      form,
    });
  }

  const nameKeys = ["name", "Brand", "brand"];
  const priceKeys = ["price", "Price", "MRP", "mrp"];
  const discKeys = ["Is_discontinued", "Discontinued", "discontinued"];
  const packKeys = ["pack_size_label", "Pack Size", "pack size", "unit size", "unit_size"];
  const comp1Keys = ["short_composition1", "Composition1", "composition1"];
  const comp2Keys = ["short_composition2", "Composition2", "composition2"];

  // --- Main medicine dataset ---
  const medicineRows = readCSV(MEDICINES_CSV);
  console.log(`[build-data] Medicine CSV rows read: ${medicineRows.length}`);

  let totalSeen = 0;
  let droppedMissingComposition = 0;
  let droppedDiscontinued = 0;
  let entries: BrandEntry[] = [];

  for (const row of medicineRows) {
    totalSeen++;
    const { entry, dropReason } = normaliseRow(
      row, nameKeys, priceKeys, discKeys, packKeys, comp1Keys, comp2Keys
    );
    if (dropReason === "missing-composition") {
      droppedMissingComposition++;
    } else if (dropReason === "discontinued") {
      droppedDiscontinued++;
    }
    if (entry) {
      entries.push(entry);
      registerComposition(
        [], // compositions already registered via compositionMap below
        "", // form not needed here
        "" // key not needed here
      );
    }
  }

  // Re-register compositions properly (we need them per entry)
  // Second pass: build composition map from entries
  for (const entry of entries) {
    // Find original row to re-derive compositions — too expensive.
    // Instead, build compositions from the key itself.
    const saltsSet = new Set<string>();
    const strengthsSet = new Set<string>();
    let form = "unknown";

    // Try to extract salts/strengths from compositionKey
    const saltPart = entry.compositionKey.split("|")[0];
    for (const part of saltPart.split("+")) {
      const [salt, rest] = part.split(":");
      if (salt) saltsSet.add(salt.toLowerCase());
      if (rest) strengthsSet.add(rest);
    }
    const formPart = entry.compositionKey.split("|")[1];
    if (formPart) form = formPart;

    if (!compositionMap.has(entry.compositionKey)) {
      compositionMap.set(entry.compositionKey, {
        salts: Array.from(saltsSet),
        strengths: Array.from(strengthsSet),
        form,
      });
    }
  }

  // --- Jan Aushadhi dataset ---
  let jaTotalSeen = 0;
  let jaDroppedMissingComposition = 0;
  let jaDroppedDiscontinued = 0;
  let jaEntries: BrandEntry[] = [];

  const jaNameKeys = ["generic name", "Generic Name", "name", "drug name", "Drug Name"];
  const jaPriceKeys = ["MRP", "mrp", "price", "Price"];
  const jaDiscKeys = ["Is_discontinued", "Discontinued", "discontinued"];
  const jaPackKeys = ["unit size", "Unit Size", "pack_size_label", "Pack Size"];
  const jaCompKeys = ["generic name", "Generic Name", "name"];

  if (fs.existsSync(JA_CSV)) {
    const jaRows = readCSV(JA_CSV);
    console.log(`[build-data] Jan Aushadhi CSV rows read: ${jaRows.length}`);

    for (const row of jaRows) {
      jaTotalSeen++;
      const name = jaNameKeys
        .map((k) => row[k])
        .filter(Boolean)
        .map((v) => v!.trim())
        .find((v) => v.length > 0) ?? "";

      const discRaw = jaDiscKeys
        .map((k) => row[k])
        .filter(Boolean)
        .map((v) => v!.trim().toLowerCase())
        .find((v) => v.length > 0) ?? "";
      const discontinued = ["true", "1", "yes", "y"].includes(discRaw);
      if (discontinued) {
        jaDroppedDiscontinued++;
        continue;
      }
      if (!name) continue;

      const priceRaw = jaPriceKeys
        .map((k) => row[k])
        .filter(Boolean)
        .find((v) => v.length > 0) ?? "0";
      const price = parsePrice(priceRaw);

      const packSize = jaPackKeys
        .map((k) => row[k])
        .filter(Boolean)
        .map((v) => v!.trim())
        .find((v) => v.length > 0);

      const compText = jaCompKeys
        .map((k) => row[k])
        .filter(Boolean)
        .find((v) => v.length > 0) ?? "";

      const compositions = parseCompositions(compText);
      if (compositions.length === 0) {
        jaDroppedMissingComposition++;
        continue;
      }

      const form = inferForm(name + " " + (packSize ?? ""));
      const compositionKey = buildCompositionKey(compositions, form);

      // Register composition
      const saltsSet = new Set(compositions.map((c) => c.salt));
      const strengthsSet = new Set(compositions.map((c) => `${c.strengthValue}${c.strengthUnit}`));
      if (!compositionMap.has(compositionKey)) {
        compositionMap.set(compositionKey, {
          salts: Array.from(saltsSet),
          strengths: Array.from(strengthsSet),
          form,
        });
      }

      jaEntries.push({
        brand: name,
        compositionKey,
        priceApprox: price,
        packSize: packSize ?? null,
      });
    }
  } else {
    console.log("[build-data] No Jan Aushadhi CSV found; JA dataset will be empty.");
  }

  // --- Deduplicate by (brand, compositionKey, packSize) ---
  function dedupe(list: BrandEntry[]): { entries: BrandEntry[]; droppedDedupe: number } {
    const seen = new Set<string>();
    const deduped: BrandEntry[] = [];
    let droppedDedupe = 0;
    for (const e of list) {
      const key = `${e.brand.toLowerCase()}|${e.compositionKey}|${(e.packSize || "").toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(e);
      } else {
        droppedDedupe++;
      }
    }
    return { entries: deduped, droppedDedupe };
  }

  const medDeduped = dedupe(entries);
  const jaDeduped = dedupe(jaEntries);

  const grandTotalSeen = totalSeen + jaTotalSeen;
  const grandDroppedMissing = droppedMissingComposition + jaDroppedMissingComposition;
  const grandDroppedDiscontinued = droppedDiscontinued + jaDroppedDiscontinued;
  const grandDroppedDedupe = medDeduped.droppedDedupe + jaDeduped.droppedDedupe;

  console.log(`\n[build-data] === Build Summary ===`);
  console.log(`[build-data] Total raw rows seen: ${grandTotalSeen}`);
  console.log(`[build-data]   - Medicine CSV: ${totalSeen}`);
  console.log(`[build-data]   - Jan Aushadhi CSV: ${jaTotalSeen}`);
  console.log(`[build-data] Dropped — missing composition: ${grandDroppedMissing}`);
  console.log(`[build-data] Dropped — discontinued: ${grandDroppedDiscontinued}`);
  console.log(`[build-data] Dropped — duplicate (brand+composition+packSize): ${grandDroppedDedupe}`);
  console.log(`[build-data] Final brand entries: ${medDeduped.entries.length}`);
  console.log(`[build-data] Final Jan Aushadhi entries: ${jaDeduped.entries.length}`);
  console.log(`[build-data] Unique compositions: ${compositionMap.size}`);

  // --- Compose output tables ---
  const medicinesJson = JSON.stringify(medDeduped.entries);
  const janaushadhiJson = JSON.stringify(jaDeduped.entries);
  const compositionsJson = JSON.stringify(Object.fromEntries(compositionMap));

  const medicinesJsonBytes = Buffer.byteLength(medicinesJson);
  const jaJsonBytes = Buffer.byteLength(janaushadhiJson);
  const compJsonBytes = Buffer.byteLength(compositionsJson);

  console.log(`\n[build-data] Uncompressed sizes:`);
  console.log(`[build-data]   medicines.json: ${medicinesJsonBytes} bytes`);
  console.log(`[build-data]   janaushadhi.json: ${jaJsonBytes} bytes`);
  console.log(`[build-data]   compositions.json: ${compJsonBytes} bytes`);

  // --- Compress with Brotli ---
  function writeBrotli(fileName: string, data: string): number {
    const buf = zlib.brotliCompressSync(Buffer.from(data));
    fs.writeFileSync(path.join(OUT_DIR, fileName), buf);
    return buf.length;
  }

  const medicinesBrSize = writeBrotli("medicines.json.br", medicinesJson);
  const jaBrSize = writeBrotli("janaushadhi.json.br", janaushadhiJson);
  const compBrSize = writeBrotli("compositions.json.br", compositionsJson);

  // Also write un-compressed JSON for dev convenience
  fs.writeFileSync(path.join(OUT_DIR, "medicines.json"), medicinesJson);
  fs.writeFileSync(path.join(OUT_DIR, "janaushadhi.json"), janaushadhiJson);
  fs.writeFileSync(path.join(OUT_DIR, "compositions.json"), compositionsJson);

  const totalBr = medicinesBrSize + jaBrSize + compBrSize;
  console.log(`\n[build-data] Compressed sizes:`);
  console.log(`[build-data]   medicines.json.br: ${medicinesBrSize} bytes`);
  console.log(`[build-data]   janaushadhi.json.br: ${jaBrSize} bytes`);
  console.log(`[build-data]   compositions.json.br: ${compBrSize} bytes`);
  console.log(`[build-data] Total compressed: ${totalBr} bytes (${Math.round((totalBr / 1024) * 100) / 100} KB)`);

  if (totalBr > 4 * 1024 * 1024) {
    console.log(
      `[build-data] WARNING: total compressed size (${Math.round(totalBr / 1024)} KB) exceeds 4 MB limit. ` +
        `Cutting rarest brands needed before commit.`
    );
  } else {
    console.log(
      `[build-data] OK: total compressed size ${Math.round((totalBr / 1024) * 100) / 100} KB < 4 MB limit.`
    );
  }
}

build();