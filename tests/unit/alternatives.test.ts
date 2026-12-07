import { describe, expect, test } from "vitest";
import { findAlternatives } from "@/lib/alternatives";
import { matchBrand } from "@/lib/matcher";

describe("alternatives", () => {
  test("Jan Aushadhi flagged when composition matches", () => {
    const matched = matchBrand({ brandName: "Calpol 500mg Tablet" });
    const result = findAlternatives(matched);
    expect(result.alternatives.some((a) => a.janAushadhi)).toBe(true);
  });
});