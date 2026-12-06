// Quick test script for alternatives engine
import { findAlternatives } from "@/lib/alternatives";

// Calpol 500mg Tablet - type assertion to bypass strict typing
const calpol = {
  brandName: "Calpol 500mg Tablet",
  datasetMatch: true,
  composition: "amoxicillin:500mg:Tablet",
  priceApprox: 480,
  janAushadhi: false,
};

const result = findAlternatives(calpol as any, 480);
console.log("Alternatives count:", result.alternatives.length);
console.log("Reference price:", result.referencePrice);
console.log("Reference pack size:", result.referencePackSize);
for (const alt of result.alternatives as any[]) {
  console.log(
    "  ",
    alt.brand,
    "| ₹",
    alt.priceApprox,
    "| per unit:",
    alt.pricePerUnit,
    "| JA:",
    alt.janAushadhi,
    "| savings%:",
    alt.savings
  );
}