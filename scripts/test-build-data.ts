/**
 * scripts/test-build-data.ts
 *
 * Sanity-checks the output of scripts/build-data.ts:
 *   1. Prints 5 random normalised entries from medicines.json
 *   2. Prints 5 compositionKey groups that have 3 or more brands
 *
 * Usage:
   npx tsx scripts/test-build-data.ts
 */

import fs from "fs";
import path from "path";

const DATA_DIR = path.resolve(__dirname, "../data");
const MEDICINES_PATH = path.join(DATA_DIR, "medicines.json");

interface NormalisedMedicine {
  id: string;
  brand: string;
  manufacturer: string | null;
  price: number;
  packSize: string;
  form: string;
  compositions: Array<{ salt: string; strengthValue: number; strengthUnit: string }>;
  discontinued: boolean;
  compositionKey: string;
}

function loadMedicines(): NormalisedMedicine[] {
  if (!fs.existsSync(MEDICINES_PATH)) {
    console.error(`[test] medicines.json not found at ${MEDICINES_PATH}`);
    console.error("[test] Run 'npm run build-data' first.");
    process.exit(1);
  }

  const raw = fs.readFileSync(MEDICINES_PATH, "utf8");
  const parsed: unknown = JSON.parse(raw);

  // Handle split-by-letter shape (object) or flat array
  let medicines: NormalisedMedicine[] = [];
  if (Array.isArray(parsed)) {
    medicines = parsed as NormalisedMedicine[];
  } else if (typeof parsed === "object" && parsed !== null) {
    const split = parsed as Record<string, NormalisedMedicine[]>;
    for (const group of Object.values(split)) {
      medicines.push(...group);
    }
  }

  return medicines;
}

function pickRandom<T>(arr: T[], count: number): T[] {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

function main(): void {
  const medicines = loadMedicines();
  console.log(`[test] Loaded ${medicines.length} medicines\n`);

  // --- 5 random entries ---
  console.log("=== 5 RANDOM NORMALISED ENTRIES ===");
  const samples = pickRandom(medicines, 5);
  for (const m of samples) {
    console.log(`\nid: ${m.id}`);
    console.log(`  brand: ${m.brand}`);
    console.log(`  manufacturer: ${m.manufacturer ?? "—"}`);
    console.log(`  price: ₹${m.price}`);
    console.log(`  packSize: ${m.packSize}`);
    console.log(`  form: ${m.form}`);
    console.log(`  compositions: ${JSON.stringify(m.compositions)}`);
    console.log(`  discontinued: ${m.discontinued}`);
    console.log(`  compositionKey: ${m.compositionKey}`);
  }

  // --- CompositionKey groups with 3+ brands ---
  console.log("\n=== COMPOSITIONKEY GROUPS WITH 3+ BRANDS ===");
  const groups = new Map<string, NormalisedMedicine[]>();
  for (const m of medicines) {
    const list = groups.get(m.compositionKey) ?? [];
    list.push(m);
    groups.set(m.compositionKey, list);
  }

  const multiBrand = Array.from(groups.entries())
    .filter(([, list]) => list.length >= 3)
    .sort(([, a], [, b]) => b.length - a.length)
    .slice(0, 5);

  if (multiBrand.length === 0) {
    console.log("(no groups with 3+ brands found)");
  } else {
    for (const [key, list] of multiBrand) {
      console.log(`\nkey: ${key}  (${list.length} brands)`);
      for (const m of list) {
        console.log(`  • ${m.brand} — ₹${m.price} — ${m.form} — ${m.manufacturer ?? "—"}`);
      }
    }
  }

  console.log(`\n[test] Total compositionKey groups: ${groups.size}`);
  console.log(`[test] Groups with 3+ brands: ${multiBrand.length}`);
}

main();
