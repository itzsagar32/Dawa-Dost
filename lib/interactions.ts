/**
 * lib/interactions.ts — Hand-curated table of well-known dangerous medicine
 * pairs.
 *
 * Kept small and accurate rather than large and risky. NOT exhaustive — only
 * pairs we are confident about are listed. Every warning is phrased as "ask
 * your doctor or pharmacist", never as a directive to stop or change a dose.
 *
 * Sources: general pharmacological knowledge (NSAID+NSAID, NSAID+anticoagulant,
 * duplicate paracetamol). This table is not a substitute for professional
 * drug-interaction software.
 */

import { MatchItem } from "./schemas";

// A salt pair that should not be taken together without professional advice.
// severity: "major" | "moderate"
interface InteractionPair {
  salts: string[];           // lowercased, trimmed salt names
  severity: "major" | "moderate";
  why: string;               // plain-language explanation
  advice: string;            // what to tell the user
}

// Curated list — add only pairs we are confident about.
const INTERACTION_TABLE: InteractionPair[] = [
  {
    salts: ["ibuprofen", "diclofenac"],
    severity: "major",
    why: "Taking two NSAIDs together raises the risk of stomach bleeding and kidney problems.",
    advice: "Do not take two NSAIDs at the same time unless a doctor says to.",
  },
  {
    salts: ["ibuprofen", "naproxen"],
    severity: "major",
    why: "Taking two NSAIDs together raises the risk of stomach bleeding and kidney problems.",
    advice: "Do not take two NSAIDs at the same time unless a doctor says to.",
  },
  {
    salts: ["diclofenac", "naproxen"],
    severity: "major",
    why: "Taking two NSAIDs together raises the risk of stomach bleeding and kidney problems.",
    advice: "Do not take two NSAIDs at the same time unless a doctor says to.",
  },
  {
    salts: ["ibuprofen", "warfarin"],
    severity: "major",
    why: "NSAIDs with blood thinners can greatly increase bleeding risk.",
    advice: "Please ask your doctor or pharmacist before combining these.",
  },
  {
    salts: ["diclofenac", "warfarin"],
    severity: "major",
    why: "NSAIDs with blood thinners can greatly increase bleeding risk.",
    advice: "Please ask your doctor or pharmacist before combining these.",
  },
  {
    salts: ["naproxen", "warfarin"],
    severity: "major",
    why: "NSAIDs with blood thinners can greatly increase bleeding risk.",
    advice: "Please ask your doctor or pharmacist before combining these.",
  },
  {
    salts: ["paracetamol", "paracetamol"],
    severity: "moderate",
    why: "Taking more than one product containing paracetamol can lead to an accidental overdose and liver damage.",
    advice: "Please ask your doctor or pharmacist before using more than one paracetamol product.",
  },
];

const SALT_ALIASES: Record<string, string> = {
  // Common alternate spellings / brand-associated names map to canonical salt.
  "acetaminophen": "paracetamol",
  "nimesulide": "nimesulide",
  "aspirin": "aspirin",
  "acetylsalicylic acid": "aspirin",
};

function canonicalSalt(salt: string): string {
  const s = salt.toLowerCase().trim();
  return SALT_ALIASES[s] ?? s;
}

/**
 * Extract the set of canonical salts from a list of match items.
 * Each match's composition string is like "Paracetamol 500mg" or
 * "Omeprazole 20mg + Domperidone 10mg". We split on "+" and take the
 * first token of each part as the salt name.
 */
function saltsFromMatch(item: MatchItem): string[] {
  if (!item.composition) return [];
  return item.composition
    .split("+")
    .map((part) => part.trim().split(/\s+/)[0])
    .filter(Boolean)
    .map(canonicalSalt);
}

/**
 * Compare matched medicines and return interaction warnings.
 *
 * Returns an array of { medicines: string[], severity, why, advice }.
 * Each warning ends with "Please ask your doctor or pharmacist".
 */
export function findInteractions(items: MatchItem[]): Array<{
  medicines: string[];
  severity: "major" | "moderate";
  why: string;
  advice: string;
}> {
  const warnings: Array<{
    medicines: string[];
    severity: "major" | "moderate";
    why: string;
    advice: string;
  }> = [];

  // Build salt sets per medicine.
  const perMedicine: Array<{ brand: string; salts: Set<string> }> = items.map(
    (i) => ({ brand: i.brandName, salts: new Set(saltsFromMatch(i)) })
  );

  // Check each curated pair against every pair of medicines.
  for (const rule of INTERACTION_TABLE) {
    const [saltA, saltB] = rule.salts.map(canonicalSalt);
    const sameSalt = saltA === saltB;

    for (let i = 0; i < perMedicine.length; i++) {
      for (let j = sameSalt ? i + 1 : 0; j < perMedicine.length; j++) {
        if (i === j) continue;

        const mi = perMedicine[i];
        const mj = perMedicine[j];

        const hasA = sameSalt ? mi.salts.has(saltA) : mi.salts.has(saltA);
        const hasB = sameSalt ? mj.salts.has(saltB) : mj.salts.has(saltB);

        if (hasA && hasB) {
          warnings.push({
            medicines: [mi.brand, mj.brand],
            severity: rule.severity,
            why: rule.why,
            advice: rule.advice,
          });
        }
      }
    }
  }

  // Deduplicate identical (medicines pair + salt pair) warnings.
  const seen = new Set<string>();
  return warnings.filter((w) => {
    const k = `${w.medicines.sort().join("|")}:${w.why}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
