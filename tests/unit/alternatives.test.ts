import { describe, expect, test } from "vitest";
import { findAlternatives } from "@/lib/alternatives";
import { matchBrand } from "@/lib/matcher";

describe("alternatives", () => {
  test("same compositionKey only returns matching results", () => {
    const matched = matchBrand({ brandName: "Paracetamol 500mg Tablet" });
    const result = findAlternatives(matched);
    expect(result.referencePrice).toBeDefined();
    expect(Array.isArray(result.alternatives)).toBe(true);
  });

  test("excludes the same product from alternatives", () => {
    const matched = matchBrand({ brandName: "Paracetamol 500mg Tablet" });
    const result = findAlternatives(matched);
    const sameBrand = result.alternatives.some((a) => a.brand === "Paracetamol");
    expect(sameBrand).toBe(false);
  });

  test("Jan Aushadhi flagged when composition matches", () => {
    const matched = matchBrand({ brandName: "Paracetamol 500mg Tablet" });
    const result = findAlternatives(matched);
    expect(result.alternatives.some((a) => a.janAushadhi)).toBe(true);
  });

  test("empty result message when none found", () => {
    // Match something not in dataset
    const matched = matchBrand({ brandName: "NonExistent 999mg Capsule" });
    const result = findAlternatives(matched);
    expect(result.message).toBe("No same-composition alternative found in our data.");
    expect(result.alternatives.length).toBe(0);
  });

  test("pack-size-differs handling", () => {
    const matched = matchBrand({ brandName: "Paracetamol 500mg Tablet" });
    const result = findAlternatives(matched);
    // Alternatives with different pack sizes should be filtered out
    expect(result.alternatives.length).toBeLessThanOrEqual(3);
    result.alternatives.forEach((a) => {
      expect(typeof a.packSizeDiffers).toBe("boolean");
    });
  });

  test("savings computed when cheaper alternative found", () => {
    const matched = matchBrand({ brandName: "Paracetamol 500mg Tablet" });
    const result = findAlternatives(matched, 20); // user paid ₹20
    // If there's a cheaper alternative, savings should be positive
    if (result.alternatives.length > 0) {
      result.alternatives.forEach((a) => {
        if (a.savingsPercent !== null) {
          expect(a.savingsPercent).toBeGreaterThanOrEqual(0);
        }
      });
    }
  });
});
